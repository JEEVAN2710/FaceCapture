import { verificationRepository } from '../repositories/verificationRepository';
import { userRepository } from '../repositories/userRepository';
import { panRepository } from '../repositories/panRepository';
import { faceCaptureRepository } from '../repositories/faceCaptureRepository';
import { CreateVerificationDto, CreateVerificationResponse } from '../types/database';
import { logger } from '../utils/logger';

export class VerificationService {
  /**
   * Create a verification record with PENDING status
   * (Face matching will be performed in the next phase)
   */
  public async createVerification(dto: CreateVerificationDto): Promise<CreateVerificationResponse> {
    const userIdNum = parseInt(dto.userId.toString(), 10);
    const panDocIdNum = parseInt(dto.panDocumentId.toString(), 10);
    const faceCapIdNum = parseInt(dto.faceCaptureId.toString(), 10);

    if (isNaN(userIdNum) || userIdNum <= 0) {
      throw new Error('Valid userId is required');
    }
    if (isNaN(panDocIdNum) || panDocIdNum <= 0) {
      throw new Error('Valid panDocumentId is required');
    }
    if (isNaN(faceCapIdNum) || faceCapIdNum <= 0) {
      throw new Error('Valid faceCaptureId is required');
    }

    // 1. Verify User Exists
    const user = await userRepository.findById(userIdNum);
    if (!user) {
      throw new Error(`User with ID ${userIdNum} not found`);
    }

    // 2. Verify PAN Document Exists & Belongs to User
    const panDoc = await panRepository.findById(panDocIdNum);
    if (!panDoc) {
      throw new Error(`PAN document with ID ${panDocIdNum} not found`);
    }
    if (panDoc.user_id !== userIdNum) {
      throw new Error(`PAN document does not belong to user ID ${userIdNum}`);
    }

    // 3. Verify Face Capture Exists & Belongs to User
    const faceCap = await faceCaptureRepository.findById(faceCapIdNum);
    if (!faceCap) {
      throw new Error(`Face capture with ID ${faceCapIdNum} not found`);
    }
    if (faceCap.user_id !== userIdNum) {
      throw new Error(`Face capture does not belong to user ID ${userIdNum}`);
    }

    // 4. Create Verification Record (Status = PENDING)
    const verificationId = await verificationRepository.createVerification({
      userId: userIdNum,
      panDocumentId: panDocIdNum,
      faceCaptureId: faceCapIdNum,
    });

    logger.info(`Verification record created with ID: ${verificationId} (status: PENDING) for user: ${userIdNum}`);

    return {
      success: true,
      verificationId,
      status: 'PENDING',
      message: 'Verification record created successfully (Status: PENDING)',
    };
  }

  /**
   * Get verification record by ID
   */
  public async getVerificationById(id: number) {
    const record = await verificationRepository.findById(id);
    if (!record) {
      throw new Error(`Verification record with ID ${id} not found`);
    }

    const { faceComparisonService } = await import('./faceComparisonService');
    const panDoc = await panRepository.findById(record.pan_document_id);
    let panCroppedFace: string | undefined;

    if (panDoc?.pan_image_base64) {
      try {
        const cropRes = await faceComparisonService.extractPanFace(panDoc.pan_image_base64);
        panCroppedFace = cropRes.croppedFaceBase64;
      } catch (err) {
        logger.warn(`Could not crop face on getVerificationById: ${err}`);
      }
    }

    return {
      ...record,
      panCroppedFace,
    };
  }
}

export const verificationService = new VerificationService();
