import * as ort from 'onnxruntime-node';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { logger } from '../utils/logger';

// Canonical 5-point reference facial landmarks for 112x112 ArcFace / InsightFace alignment
const ARCFACE_REF_POINTS: [number, number][] = [
  [38.2946, 51.6963], // Left Eye Center
  [73.5318, 51.5014], // Right Eye Center
  [56.0252, 71.7366], // Nose Tip
  [41.5493, 92.3655], // Left Mouth Corner
  [70.7299, 92.2041], // Right Mouth Corner
];

export interface ArcFaceEmbeddingResult {
  embedding: Float32Array; // 512-dimensional vector
  dimension: number;
}

export class ArcFaceService {
  private static session: ort.InferenceSession | null = null;
  private static isInitializing = false;
  private static modelPath = path.resolve(__dirname, '../../models/w600k_mbf.onnx');

  /**
   * Initializes the 512-Dimensional ArcFace ONNX inference session
   */
  public static async init(): Promise<void> {
    if (this.session) return;
    if (this.isInitializing) return;
    this.isInitializing = true;

    try {
      if (!fs.existsSync(this.modelPath)) {
        logger.warn(`ArcFace ONNX model not found at ${this.modelPath}`);
        this.isInitializing = false;
        return;
      }

      const modelBuffer = fs.readFileSync(this.modelPath);
      this.session = await ort.InferenceSession.create(modelBuffer);
      logger.info('🧠 ArcFace 512-D Biometric Embedding Model loaded successfully (ONNX Runtime)');
    } catch (err: any) {
      logger.error(`Failed to load ArcFace 512-D model: ${err.message}`);
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Computes optimal 2D affine similarity transform matrix (scale, rotation, translation)
   */
  private static getSimilarityTransform(
    srcPoints: [number, number][],
    dstPoints: [number, number][]
  ): { a: number; b: number; tx: number; ty: number } {
    let srcMeanX = 0, srcMeanY = 0, dstMeanX = 0, dstMeanY = 0;
    for (let i = 0; i < 5; i++) {
      srcMeanX += srcPoints[i][0];
      srcMeanY += srcPoints[i][1];
      dstMeanX += dstPoints[i][0];
      dstMeanY += dstPoints[i][1];
    }
    srcMeanX /= 5; srcMeanY /= 5; dstMeanX /= 5; dstMeanY /= 5;

    let num = 0, den = 0, cross = 0;
    for (let i = 0; i < 5; i++) {
      const sX = srcPoints[i][0] - srcMeanX;
      const sY = srcPoints[i][1] - srcMeanY;
      const dX = dstPoints[i][0] - dstMeanX;
      const dY = dstPoints[i][1] - dstMeanY;

      num += sX * dX + sY * dY;
      cross += sX * dY - sY * dX;
      den += sX * sX + sY * sY;
    }

    const a = num / (den || 1);
    const b = cross / (den || 1);
    const tx = dstMeanX - (a * srcMeanX - b * srcMeanY);
    const ty = dstMeanY - (b * srcMeanX + a * srcMeanY);

    return { a, b, tx, ty };
  }

  /**
   * Warps raw image buffer to 112x112 using similarity transform with bilinear interpolation
   */
  private static warpAffine112(
    srcRaw: Uint8Array,
    srcWidth: number,
    srcHeight: number,
    transform: { a: number; b: number; tx: number; ty: number }
  ): Uint8Array {
    const det = transform.a * transform.a + transform.b * transform.b || 1;
    const invA = transform.a / det;
    const invB = -transform.b / det;

    const outData = new Uint8Array(112 * 112 * 3);

    for (let dy = 0; dy < 112; dy++) {
      for (let dx = 0; dx < 112; dx++) {
        const offsetX = dx - transform.tx;
        const offsetY = dy - transform.ty;
        const sx = invA * offsetX - invB * offsetY;
        const sy = invB * offsetX + invA * offsetY;

        const outIdx = (dy * 112 + dx) * 3;

        if (sx >= 0 && sx < srcWidth - 1 && sy >= 0 && sy < srcHeight - 1) {
          const x0 = Math.floor(sx);
          const y0 = Math.floor(sy);
          const x1 = x0 + 1;
          const y1 = y0 + 1;

          const wx1 = sx - x0;
          const wx0 = 1 - wx1;
          const wy1 = sy - y0;
          const wy0 = 1 - wy1;

          for (let c = 0; c < 3; c++) {
            const v00 = srcRaw[(y0 * srcWidth + x0) * 3 + c];
            const v01 = srcRaw[(y0 * srcWidth + x1) * 3 + c];
            const v10 = srcRaw[(y1 * srcWidth + x0) * 3 + c];
            const v11 = srcRaw[(y1 * srcWidth + x1) * 3 + c];

            outData[outIdx + c] = Math.round(
              wy0 * (wx0 * v00 + wx1 * v01) +
              wy1 * (wx0 * v10 + wx1 * v11)
            );
          }
        } else {
          outData[outIdx] = 127;
          outData[outIdx + 1] = 127;
          outData[outIdx + 2] = 127;
        }
      }
    }

    return outData;
  }

  /**
   * Extracts a 512-dimensional facial embedding vector using ArcFace
   */
  public static async extractEmbedding(
    imageBuffer: Buffer,
    landmarks5?: [number, number][]
  ): Promise<Float32Array | null> {
    if (!this.session) {
      await this.init();
      if (!this.session) return null;
    }

    try {
      const { data: rawData, info } = await sharp(imageBuffer)
        .rotate()
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      let alignedRaw: Uint8Array;

      if (landmarks5 && landmarks5.length === 5) {
        // Warp using 5-point affine similarity transform
        const transform = this.getSimilarityTransform(landmarks5, ARCFACE_REF_POINTS);
        alignedRaw = this.warpAffine112(rawData, info.width, info.height, transform);
      } else {
        // Direct center crop & resize to 112x112
        alignedRaw = await sharp(imageBuffer)
          .rotate()
          .resize(112, 112, { fit: 'cover' })
          .removeAlpha()
          .raw()
          .toBuffer();
      }

      // Convert to CHW Float32 normalized [-1.0, 1.0]
      const floatArr = new Float32Array(1 * 3 * 112 * 112);
      const planeSize = 112 * 112;

      for (let i = 0; i < planeSize; i++) {
        floatArr[i] = (alignedRaw[i * 3] - 127.5) / 127.5;                   // R
        floatArr[planeSize + i] = (alignedRaw[i * 3 + 1] - 127.5) / 127.5;     // G
        floatArr[planeSize * 2 + i] = (alignedRaw[i * 3 + 2] - 127.5) / 127.5; // B
      }

      const inputTensor = new ort.Tensor('float32', floatArr, [1, 3, 112, 112]);
      const feeds: Record<string, ort.Tensor> = {};
      feeds[this.session.inputNames[0]] = inputTensor;

      const results = await this.session.run(feeds);
      const rawVector = results[this.session.outputNames[0]].data as Float32Array;

      // L2 Normalization
      let sumSquares = 0;
      for (let i = 0; i < rawVector.length; i++) {
        sumSquares += rawVector[i] * rawVector[i];
      }
      const norm = Math.sqrt(sumSquares) || 1.0;

      const normalizedEmbedding = new Float32Array(rawVector.length);
      for (let i = 0; i < rawVector.length; i++) {
        normalizedEmbedding[i] = rawVector[i] / norm;
      }

      return normalizedEmbedding;
    } catch (err: any) {
      logger.error(`Error in ArcFace 512-D embedding extraction: ${err.message}`);
      return null;
    }
  }

  /**
   * Computes Cosine Similarity between two 512-dimensional feature vectors
   */
  public static computeCosineSimilarity(vecA: Float32Array | null | undefined, vecB: Float32Array | null | undefined): number {
    if (!vecA || !vecB || vecA.length !== 512 || vecB.length !== 512) return 0;
    let dotProduct = 0;
    for (let i = 0; i < 512; i++) {
      dotProduct += vecA[i] * vecB[i];
    }
    return dotProduct;
  }
}
