import sharp from 'sharp';
import { panRepository } from '../repositories/panRepository';
import { userRepository } from '../repositories/userRepository';
import { UploadPanResponse } from '../types/database';
import { logger } from '../utils/logger';
import { PanValidationService } from './panValidationService';
import { ImageEnhancerService } from './imageEnhancerService';

export interface ProcessPanUploadParams {
  userId: number | string;
  panNumber: string;
  panName: string;
  fileBuffer?: Buffer;
  mimeType?: string;
  fileSize?: number;
  base64Image?: string;
}

export class PanService {
  private static PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  private static ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  private static MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

  /**
   * Process and store PAN information & document
   */
  public async uploadPanDocument(params: ProcessPanUploadParams): Promise<UploadPanResponse> {
    const userIdNum = parseInt(params.userId.toString(), 10);
    if (isNaN(userIdNum) || userIdNum <= 0) {
      throw new Error('Valid userId is required');
    }

    // 1. Verify User Exists
    const user = await userRepository.findById(userIdNum);
    if (!user) {
      throw new Error(`User with ID ${userIdNum} does not exist`);
    }

    // 2. Validate PAN Number
    if (!params.panNumber || typeof params.panNumber !== 'string') {
      throw new Error('PAN number is required');
    }
    const cleanPan = params.panNumber.trim().toUpperCase();
    if (!PanService.PAN_REGEX.test(cleanPan)) {
      throw new Error('Invalid PAN number format. Must be 10 characters (e.g. ABCDE1234F)');
    }

    // 3. Validate PAN Name
    if (!params.panName || params.panName.trim().length === 0) {
      throw new Error('Name on PAN card is required');
    }
    const cleanName = params.panName.trim();

    // 4. Resolve Image Base64, MIME Type & File Size
    let imageBase64 = '';
    let mimeType = params.mimeType || 'image/jpeg';
    let fileSize = params.fileSize || 0;

    if (params.fileBuffer) {
      if (params.fileBuffer.length > PanService.MAX_FILE_SIZE_BYTES) {
        throw new Error('PAN image exceeds maximum allowed size of 10MB');
      }
      if (params.mimeType && !PanService.ALLOWED_MIME_TYPES.includes(params.mimeType.toLowerCase())) {
        throw new Error('Unsupported image format. Allowed formats: JPEG, PNG, WEBP');
      }
      imageBase64 = params.fileBuffer.toString('base64');
      fileSize = params.fileBuffer.length;
    } else if (params.base64Image) {
      let rawBase64 = params.base64Image;
      if (rawBase64.startsWith('data:')) {
        const matches = rawBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          mimeType = matches[1];
          rawBase64 = matches[2];
        }
      }
      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length > PanService.MAX_FILE_SIZE_BYTES) {
        throw new Error('PAN image exceeds maximum allowed size of 10MB');
      }
      imageBase64 = rawBase64;
      fileSize = buffer.length;
    } else {
      throw new Error('PAN image file is required');
    }

    // 5. Validate that the uploaded image is actually an Indian PAN Card via OCR & Layout Analysis
    const imageBuf = params.fileBuffer || Buffer.from(imageBase64, 'base64');
    const validation = await PanValidationService.validatePanDocument(imageBuf);
    if (!validation.isValidPan) {
      throw new Error(
        validation.rejectionReason ||
          'Invalid Document: The uploaded image is not recognized as an official Government of India PAN Card. Please upload an official PAN card.'
      );
    }

    // Only rotate if rotation angle is explicitly needed (90, 180, 270 degrees) at 100% quality
    if (validation.correctOrientationAngle && validation.correctOrientationAngle !== 0) {
      try {
        const rotatedBuf = await sharp(imageBuf)
          .rotate(validation.correctOrientationAngle)
          .jpeg({ quality: 100 })
          .toBuffer();
        imageBase64 = rotatedBuf.toString('base64');
        fileSize = rotatedBuf.length;
      } catch (rotErr: any) {
        logger.warn(`Rotation preserve notice: ${rotErr.message}`);
      }
    }

    // 6. Pre-Validate Face Photograph Presence & Clarity Immediately on Document Upload
    const finalImageBuf = Buffer.from(imageBase64, 'base64');
    const { faceComparisonService } = await import('./faceComparisonService');
    const faceResult = await faceComparisonService.extractPanFace(finalImageBuf);
    if (!faceResult.faceDetected || !faceResult.descriptor || !faceResult.descriptor512) {
      throw new Error(
        'The photograph on your PAN card is not clear or could not be detected. Please upload a clear, well-lit, close-up photo of your physical PAN card ensuring the photograph is sharp, glare-free, and not blurred.'
      );
    }

    // Check image sharpness to prevent blurry uploads from causing failed verifications
    const clarity = await ImageEnhancerService.computeClarityScore(finalImageBuf);
    if (!clarity.isClear) {
      throw new Error(
        'The uploaded PAN card image is too blurry for accurate biometric verification. Please upload a clear, sharp, well-lit photo of your physical PAN card.'
      );
    }

    // 7. Store in Repository
    const panDocumentId = await panRepository.createPanDocument({
      userId: userIdNum,
      panNumber: cleanPan,
      panName: cleanName,
      panImageBase64: imageBase64,
      mimeType,
      fileSize,
    });

    logger.info(`PAN document uploaded successfully with ID: ${panDocumentId} for user ID: ${userIdNum}`);

    return {
      success: true,
      panDocumentId,
      panImageBase64: imageBase64,
      panCroppedFace: faceResult.croppedFaceBase64,
      message: 'PAN document uploaded successfully',
    };
  }

  /**
   * Get PAN document by ID
   */
  public async getPanDocumentById(id: number) {
    const doc = await panRepository.findById(id);
    if (!doc) {
      throw new Error(`PAN document with ID ${id} not found`);
    }
    return doc;
  }
}

export const panService = new PanService();
