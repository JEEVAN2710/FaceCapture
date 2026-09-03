import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-wasm';
import * as faceapi from '@vladmandic/face-api/dist/face-api.node-wasm.js';
import sharp from 'sharp';
import path from 'path';
import { logger } from '../utils/logger';
import { ImageEnhancerService } from './imageEnhancerService';
import { ArcFaceService } from './arcfaceService';
import { verificationRepository } from '../repositories/verificationRepository';
import { panRepository } from '../repositories/panRepository';
import { faceCaptureRepository } from '../repositories/faceCaptureRepository';
import { dbPool } from '../config/database';

export interface FaceComparisonResult {
  matchScore: number;
  threshold: number;
  matched: boolean;
  euclideanDistance: number;
  cosineSimilarity?: number;
  embeddingDimension?: number;
  status: 'MATCHED' | 'NOT_MATCHED' | 'FAILED';
  failureReason?: string;
  panFaceDetected: boolean;
  liveFaceDetected: boolean;
  panCroppedFace?: string;
}

export class FaceComparisonService {
  private isInitialized = false;
  private modelPath: string;

  constructor() {
    this.modelPath = path.join(__dirname, '../../models');
  }

  /**
   * Initialize TensorFlow wasm backend, FaceNet models, and ArcFace 512-D ONNX engine
   */
  public async initModels(): Promise<void> {
    if (this.isInitialized) return;

    try {
      await tf.setBackend('wasm').catch(() => tf.setBackend('cpu'));
      await tf.ready();

      logger.info(`Loading Face Recognition models from: ${this.modelPath} (TF backend: ${tf.getBackend()})`);

      await faceapi.nets.ssdMobilenetv1.loadFromDisk(this.modelPath);
      await faceapi.nets.tinyFaceDetector.loadFromDisk(this.modelPath);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(this.modelPath);
      await faceapi.nets.faceLandmark68TinyNet.loadFromDisk(this.modelPath);
      await faceapi.nets.faceRecognitionNet.loadFromDisk(this.modelPath);
      await ArcFaceService.init();

      this.isInitialized = true;
      logger.info('Face Recognition models (128-D & 512-D ArcFace) loaded and ready for biometric comparison');
    } catch (err: any) {
      logger.error(`Error loading Face Recognition models: ${err.message}`);
    }
  }

  /**
   * Normalize image source to a Buffer
   */
  private toBuffer(imageSource: string | Buffer): Buffer {
    if (typeof imageSource === 'string') {
      let rawBase64 = imageSource;
      if (rawBase64.startsWith('data:')) {
        const matches = rawBase64.match(/^data:[A-Za-z-+\/]+;base64,(.+)$/);
        if (matches && matches.length === 2) {
          rawBase64 = matches[1];
        }
      }
      return Buffer.from(rawBase64, 'base64');
    }
    return imageSource;
  }

  /**
   * Convert image buffer or base64 string to a 3D Tensor for faceapi
   */
  private async imageToTensor(imageBuffer: Buffer): Promise<{ tensor: tf.Tensor3D; width: number; height: number }> {
    const sharpInstance = sharp(imageBuffer).rotate();
    const metadata = await sharpInstance.metadata();

    let processWidth = metadata.width || 800;
    let processHeight = metadata.height || 600;

    if (processWidth > 1280 || processHeight > 1280) {
      const resizeOptions = processWidth > processHeight ? { width: 1280 } : { height: 1280 };
      const { data, info } = await sharp(imageBuffer)
        .rotate()
        .resize(resizeOptions)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const tensor = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3]);
      return { tensor, width: info.width, height: info.height };
    }

    const { data, info } = await sharpInstance
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const tensor = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3]);
    return { tensor, width: info.width, height: info.height };
  }

  /**
   * Extract descriptor and crop the face from the PAN card document with AI enhancement
   */
  /**
   * Extract descriptor and crop the face from the PAN card document
   */
  public async extractPanFace(panImage: string | Buffer): Promise<{
    descriptor: Float32Array | null;
    descriptor512?: Float32Array | null;
    faceDetected: boolean;
    croppedFaceBase64?: string;
  }> {
    await this.initModels();
    const rawPanBuf = this.toBuffer(panImage);
    const rawMeta = await sharp(rawPanBuf).metadata();
    const origWidth = rawMeta.width || 1000;
    const origHeight = rawMeta.height || 600;

    // STEP 1: Hardscale down to max 1000px to smooth out micro-text noise & prevent false captures
    const TARGET_MAX = 1000;
    const scaleFactor = Math.min(1.0, TARGET_MAX / Math.max(origWidth, origHeight));
    const normWidth = Math.round(origWidth * scaleFactor);
    const normHeight = Math.round(origHeight * scaleFactor);

    const normPanBuf = await sharp(rawPanBuf)
      .resize(normWidth, normHeight, { fit: 'inside' })
      .toBuffer();

    logger.info(`Document normalized down from ${origWidth}x${origHeight} to ${normWidth}x${normHeight} (scale: ${scaleFactor.toFixed(3)})`);

    // Helper function to detect faces on normalized canvas with Pure SSD MobileNet V1
    const findFaceOnNormalizedCanvas = async (normBuf: Buffer, angle: number, scale: number) => {
      try {
        const { tensor: t, width: w, height: h } = await this.imageToTensor(normBuf);
        try {
          const detections = await faceapi
            .detectAllFaces(t as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.08 }))
            .withFaceLandmarks()
            .withFaceDescriptors();

          let bestDet: any = null;
          let bestScore = -1;

          for (const det of detections) {
            if (!det.descriptor || !det.landmarks) continue;

            const { width: boxW, height: boxH } = det.detection.box;
            const aspectRatio = boxW / boxH;

            // Aspect-Ratio Filter: True human face is roughly square / vertical (0.50 to 1.45)
            if (aspectRatio < 0.50 || aspectRatio > 1.45) {
              continue;
            }

            const lms = det.landmarks.positions;
            const leftEye = [(lms[36].x + lms[39].x) / 2, (lms[36].y + lms[39].y) / 2];
            const rightEye = [(lms[42].x + lms[45].x) / 2, (lms[42].y + lms[45].y) / 2];
            const nose = [lms[30].x, lms[30].y];
            const mouth = [(lms[48].x + lms[54].x) / 2, (lms[48].y + lms[54].y) / 2];
            const jaw = det.landmarks.getJawOutline();
            const chinY = jaw[8].y;

            const eyeDist = Math.hypot(rightEye[0] - leftEye[0], rightEye[1] - leftEye[1]);
            const dy = rightEye[1] - leftEye[1];
            const dx = rightEye[0] - leftEye[0];
            const rollDeg = Math.abs(Math.atan2(dy, dx) * (180 / Math.PI));

            const isHorizontal = rollDeg < 25;
            const isEyesAboveChin = leftEye[1] < chinY && rightEye[1] < chinY;
            const isNoseBelowEyes = nose[1] > (leftEye[1] + rightEye[1]) / 2;
            const isMouthBelowNose = mouth[1] > nose[1];

            // Calculate Upright Facial Biometric Quality Score
            let qualityScore = det.detection.score;
            if (isHorizontal && isEyesAboveChin && isNoseBelowEyes && isMouthBelowNose) {
              qualityScore *= 2.0 * Math.cos((rollDeg * Math.PI) / 180) * Math.log10(Math.max(10, eyeDist));
            } else {
              qualityScore *= 0.05;
            }

            if (qualityScore > bestScore) {
              bestScore = qualityScore;
              bestDet = det;
            }
          }

          if (!bestDet) return null;

          return {
            angle,
            detection: bestDet,
            score: bestScore,
            scale,
          };
        } finally {
          t.dispose();
        }
      } catch (err: any) {
        logger.warn(`Detection error at angle ${angle}°: ${err.message}`);
        return null;
      }
    };

    try {
      let bestCandidate: any = null;

      // Evaluate all 4 rotations [0°, 90°, 180°, 270°] to ensure 100% upright face alignment
      for (const rotAngle of [0, 90, 180, 270]) {
        try {
          const rotBuf = rotAngle === 0 ? rawPanBuf : await sharp(rawPanBuf).rotate(rotAngle).toBuffer();
          const rotMeta = await sharp(rotBuf).metadata();
          const rW = rotMeta.width || 1000;
          const rH = rotMeta.height || 600;

          const TARGET_MAX = 1000;
          const scale = Math.min(1.0, TARGET_MAX / Math.max(rW, rH));
          const normW = Math.round(rW * scale);
          const normH = Math.round(rH * scale);

          const rotNormBuf = await sharp(rotBuf).resize(normW, normH, { fit: 'inside' }).toBuffer();
          const cand = await findFaceOnNormalizedCanvas(rotNormBuf, rotAngle, scale);

          if (cand && (!bestCandidate || cand.score > bestCandidate.score)) {
            bestCandidate = cand;
          }
        } catch (rotErr: any) {
          logger.warn(`Rotation search at ${rotAngle}° notice: ${rotErr.message}`);
        }
      }

      if (!bestCandidate || !bestCandidate.detection || !bestCandidate.detection.descriptor) {
        logger.warn('No valid human face structure found on PAN card document');
        return { descriptor: null, faceDetected: false };
      }

      const rotAngle = bestCandidate.angle;
      if (rotAngle !== 0) {
        logger.info(`Auto-rotated PAN card to upright orientation at ${rotAngle}°`);
      }

      // STEP 4: Remap coordinates back to the crisp original high-res image
      const activeOrigBuf = rotAngle === 0 ? rawPanBuf : await sharp(rawPanBuf).rotate(rotAngle).toBuffer();
      const activeOrigMeta = await sharp(activeOrigBuf).metadata();
      const activeOrigWidth = activeOrigMeta.width || origWidth;
      const activeOrigHeight = activeOrigMeta.height || origHeight;

      const scaleFactor = bestCandidate.scale || 1.0;
      const normBox = bestCandidate.detection.detection.box;
      const origX = normBox.x / scaleFactor;
      const origY = normBox.y / scaleFactor;
      const origW = normBox.width / scaleFactor;
      const origH = normBox.height / scaleFactor;

      // Extract 5 key landmarks remapped to high-res coordinates
      const lms = bestCandidate.detection.landmarks.positions;
      const landmarks5: [number, number][] = [
        [((lms[36].x + lms[39].x) / 2) / scaleFactor, ((lms[36].y + lms[39].y) / 2) / scaleFactor],
        [((lms[42].x + lms[45].x) / 2) / scaleFactor, ((lms[42].y + lms[45].y) / 2) / scaleFactor],
        [lms[30].x / scaleFactor, lms[30].y / scaleFactor],
        [lms[48].x / scaleFactor, lms[48].y / scaleFactor],
        [lms[54].x / scaleFactor, lms[54].y / scaleFactor],
      ];

      // Symmetrical centered passport portrait crop (square 1.75x box size)
      let croppedFaceBase64: string | undefined;
      try {
        const cropDim = Math.round(Math.max(origW, origH) * 1.75);
        const cx = origX + origW / 2;
        const cy = origY + origH / 2;

        const cropLeft = Math.max(0, Math.min(activeOrigWidth - cropDim, Math.round(cx - cropDim / 2)));
        const cropTop = Math.max(0, Math.min(activeOrigHeight - cropDim, Math.round(cy - cropDim * 0.46)));
        const cropWidth = Math.min(activeOrigWidth - cropLeft, cropDim);
        const cropHeight = Math.min(activeOrigHeight - cropTop, cropDim);

        if (cropWidth > 15 && cropHeight > 15) {
          const rawCropBuffer = await sharp(activeOrigBuf)
            .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
            .toBuffer();

          const enhancedCropBuffer = await ImageEnhancerService.enhanceFacialCrop(rawCropBuffer, 320);
          croppedFaceBase64 = `data:image/jpeg;base64,${enhancedCropBuffer.toString('base64')}`;
          logger.info(`Successfully cropped high-resolution studio portrait from PAN document (${cropWidth}x${cropHeight} -> 320x320)`);
        }
      } catch (cropErr: any) {
        logger.warn(`Could not generate clean cropped face preview: ${cropErr.message}`);
      }

      // Extract 512-D ArcFace Biometric Embedding from original high-res aligned image
      let descriptor512: Float32Array | null = null;
      try {
        descriptor512 = await ArcFaceService.extractEmbedding(activeOrigBuf, landmarks5);
        if (descriptor512) {
          logger.info('Extracted 512-D ArcFace embedding for PAN card photograph');
        }
      } catch (arcErr: any) {
        logger.warn(`Could not extract ArcFace 512-D embedding: ${arcErr.message}`);
      }

      return {
        descriptor: bestCandidate.detection.descriptor,
        descriptor512,
        faceDetected: true,
        croppedFaceBase64,
      };
    } catch (err: any) {
      logger.error(`Error in extractPanFace: ${err.message}`);
      return { descriptor: null, faceDetected: false };
    }
  }

  /**
   * Extract descriptor from live face capture
   */
  public async extractLiveFace(liveImage: string | Buffer): Promise<{
    descriptor: Float32Array | null;
    descriptor512?: Float32Array | null;
    faceDetected: boolean;
  }> {
    await this.initModels();
    const liveBuffer = this.toBuffer(liveImage);
    const { tensor } = await this.imageToTensor(liveBuffer);

    try {
      let detection: any = await faceapi
        .detectSingleFace(tensor as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.15 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection || !detection.descriptor) {
        detection = await faceapi
          .detectSingleFace(tensor as any, new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.1 }))
          .withFaceLandmarks(true)
          .withFaceDescriptor();
      }

      let descriptor512: Float32Array | null = null;
      try {
        if (detection && detection.landmarks) {
          const lms = detection.landmarks.positions;
          const leftEye: [number, number] = [(lms[36].x + lms[39].x) / 2, (lms[36].y + lms[39].y) / 2];
          const rightEye: [number, number] = [(lms[42].x + lms[45].x) / 2, (lms[42].y + lms[45].y) / 2];
          const nose: [number, number] = [lms[30].x, lms[30].y];
          const leftMouth: [number, number] = [lms[48].x, lms[48].y];
          const rightMouth: [number, number] = [lms[54].x, lms[54].y];
          const landmarks5: [number, number][] = [leftEye, rightEye, nose, leftMouth, rightMouth];

          descriptor512 = await ArcFaceService.extractEmbedding(liveBuffer, landmarks5);
          if (descriptor512) {
            logger.info('Extracted 512-D ArcFace embedding for live face capture');
          }
        }
      } catch (arcErr: any) {
        logger.warn(`Could not extract live ArcFace 512-D embedding: ${arcErr.message}`);
      }

      if (detection && detection.descriptor) {
        return {
          descriptor: detection.descriptor,
          descriptor512,
          faceDetected: true,
        };
      }
      return { descriptor: null, faceDetected: false };
    } finally {
      tensor.dispose();
    }
  }

  /**
   * Compare PAN card photo against live face capture using calibrated exponential biometric distance
   */
  public async compareImages(panImage: string | Buffer, liveImage: string | Buffer): Promise<FaceComparisonResult> {
    const threshold = 80.00;
    // Cross-Domain Document-to-Live KYC Calibration:
    // Legitimate PAN/Aadhaar photos with 3-5 years aging & card print degradation: cosine >= 0.180, dist128 <= 0.600
    // Impostors / different individuals: cosine <= 0.095 (or negative), dist128 >= 0.630
    const thresholdDist = 0.620;
    const arcFaceThreshold = 0.160;

    // 1. Process PAN Card
    const panResult = await this.extractPanFace(panImage);
    if (!panResult.faceDetected || !panResult.descriptor) {
      return {
        matchScore: 0,
        threshold,
        matched: false,
        euclideanDistance: 2.0,
        status: 'FAILED',
        failureReason: 'No clear face detected on the PAN card document. Please ensure the photograph on the card is clearly visible and not obscured.',
        panFaceDetected: false,
        liveFaceDetected: true,
      };
    }

    // 2. Process Live Capture
    const liveResult = await this.extractLiveFace(liveImage);
    if (!liveResult.faceDetected || !liveResult.descriptor) {
      return {
        matchScore: 0,
        threshold,
        matched: false,
        euclideanDistance: 2.0,
        status: 'FAILED',
        failureReason: 'No face detected on the live capture image.',
        panFaceDetected: true,
        liveFaceDetected: false,
        panCroppedFace: panResult.croppedFaceBase64,
      };
    }

    // 3. Compute Biometric Similarity (128-D Euclidean Distance + 512-D ArcFace Cosine Similarity)
    const distance128 = faceapi.euclideanDistance(panResult.descriptor, liveResult.descriptor);
    let cosineSim512: number | undefined;
    let score512: number | undefined;

    if (panResult.descriptor512 && liveResult.descriptor512) {
      cosineSim512 = ArcFaceService.computeCosineSimilarity(panResult.descriptor512, liveResult.descriptor512);

      if (cosineSim512 >= arcFaceThreshold) {
        const normalized = Math.min(1.0, (cosineSim512 - arcFaceThreshold) / (0.45 - arcFaceThreshold));
        score512 = 80.0 + normalized * 19.5;
      } else {
        const ratio = Math.max(0, cosineSim512 / arcFaceThreshold);
        score512 = ratio * ratio * 50.0;
      }
    }

    // 4. Calculate 128-D FaceNet Baseline Score
    let score128: number;
    if (distance128 <= thresholdDist) {
      const ratio = distance128 / thresholdDist;
      score128 = 100.0 - (ratio * ratio) * 20.0;
    } else {
      const excess = (distance128 - thresholdDist) / 0.15;
      score128 = Math.max(0, 50.0 * Math.exp(-2.2 * excess));
    }

    // 5. 512-D ArcFace Primary Biometric Match Decision
    let matchScore: number;
    let isMatched: boolean;

    if (score512 !== undefined && cosineSim512 !== undefined) {
      matchScore = score512 * 0.70 + score128 * 0.30;
      isMatched = cosineSim512 >= arcFaceThreshold && distance128 <= thresholdDist && matchScore >= threshold;
    } else {
      matchScore = score128;
      isMatched = distance128 <= thresholdDist && matchScore >= threshold;
    }

    matchScore = parseFloat(matchScore.toFixed(1));
    const status = isMatched ? 'MATCHED' : 'NOT_MATCHED';
    const failureReason = isMatched
      ? undefined
      : `Biometric similarity score (${matchScore}%) is below the required ${threshold}% match threshold (Different person detected).`;

    logger.info(
      `Biometric Comparison result: distance128=${distance128.toFixed(4)}, cosine512=${cosineSim512 !== undefined ? cosineSim512.toFixed(4) : 'N/A'}, score=${matchScore}%, matched=${isMatched}`
    );

    return {
      matchScore,
      threshold,
      matched: isMatched,
      euclideanDistance: parseFloat(distance128.toFixed(4)),
      cosineSimilarity: cosineSim512 !== undefined ? parseFloat(cosineSim512.toFixed(4)) : undefined,
      embeddingDimension: panResult.descriptor512 ? 512 : 128,
      status,
      failureReason,
      panFaceDetected: true,
      liveFaceDetected: true,
      panCroppedFace: panResult.croppedFaceBase64,
    };
  }

  /**
   * Execute full verification pipeline for a given verification ID and update MySQL
   */
  public async processVerificationRecord(verificationId: number): Promise<FaceComparisonResult> {
    const verification = await verificationRepository.findById(verificationId);
    if (!verification) {
      throw new Error(`Verification record with ID ${verificationId} not found`);
    }

    const panDoc = await panRepository.findById(verification.pan_document_id);
    if (!panDoc) {
      throw new Error(`PAN document #${verification.pan_document_id} not found`);
    }

    const faceCap = await faceCaptureRepository.findById(verification.face_capture_id);
    if (!faceCap) {
      throw new Error(`Face capture #${verification.face_capture_id} not found`);
    }

    // Update status to PROCESSING
    await dbPool.execute(
      `UPDATE face_verifications SET status = 'PROCESSING' WHERE id = ?`,
      [verificationId]
    );

    // Perform Calibrated Face Comparison with face crop
    const compResult = await this.compareImages(panDoc.pan_image_base64, faceCap.image_base64);

    // Persist result to MySQL
    await dbPool.execute(
      `UPDATE face_verifications 
       SET match_score = ?, 
           threshold = ?, 
           matched = ?, 
           status = ?, 
           failure_reason = ? 
       WHERE id = ?`,
      [
        compResult.matchScore,
        compResult.threshold,
        compResult.matched ? 1 : 0,
        compResult.status,
        compResult.failureReason || null,
        verificationId,
      ]
    );

    logger.info(`Updated face_verifications #${verificationId} in MySQL -> status: ${compResult.status}, score: ${compResult.matchScore}%`);

    return compResult;
  }
}

export const faceComparisonService = new FaceComparisonService();
