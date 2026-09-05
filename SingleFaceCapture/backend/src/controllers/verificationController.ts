import { Request, Response, NextFunction } from 'express';
import { verificationService } from '../services/verificationService';
import { faceComparisonService } from '../services/faceComparisonService';
import { verificationRepository } from '../repositories/verificationRepository';
import { panRepository } from '../repositories/panRepository';
import { isFaceMatchingEnabled } from '../config/appConfig';
import { logger } from '../utils/logger';

export class VerificationController {
  /**
   * POST /api/face-verification
   * Create a verification record and optionally trigger instant comparison
   */
  public async createVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, panDocumentId, faceCaptureId, autoVerify = true, isMatch } = req.body;

      // Determine if face matching is active (request body override or backend .env setting)
      const matchingActive = isMatch !== undefined ? Boolean(isMatch) : isFaceMatchingEnabled();

      const result = await verificationService.createVerification({
        userId,
        panDocumentId,
        faceCaptureId,
        isMatch: matchingActive,
      });

      // If Face Matching is DISABLED (IsMatch=false)
      if (!matchingActive && result.verificationId) {
        logger.info(`⚡ Face matching is DISABLED by configuration (IsMatch=false). Bypassing comparison for verification #${result.verificationId}`);
        
        let panCroppedFace: string | undefined;
        try {
          const panDoc = await panRepository.findById(panDocumentId);
          if (panDoc?.pan_image_base64) {
            const cropRes = await faceComparisonService.extractPanFace(panDoc.pan_image_base64);
            panCroppedFace = cropRes.croppedFaceBase64;
          }
        } catch (e) {
          logger.warn(`Could not extract PAN face for display: ${e}`);
        }

        await verificationRepository.updateVerificationResult(result.verificationId, {
          status: 'BYPASSED',
          matched: true,
          matchScore: 100,
          failureReason: 'Face matching disabled by configuration (IsMatch=false)',
        });

        res.status(201).json({
          success: true,
          verificationId: result.verificationId,
          status: 'BYPASSED',
          isFaceMatchingEnabled: false,
          matchScore: 100,
          threshold: 80,
          matched: true,
          failureReason: 'Face matching disabled by configuration (IsMatch=false)',
          panFaceDetected: true,
          liveFaceDetected: true,
          panCroppedFace,
          message: 'Face matching is disabled by configuration (IsMatch=false). Biometric capture completed successfully.',
        });
        return;
      }

      if (autoVerify && result.verificationId) {
        try {
          const compResult = await faceComparisonService.processVerificationRecord(result.verificationId);
          res.status(201).json({
            success: true,
            verificationId: result.verificationId,
            status: compResult.status,
            isFaceMatchingEnabled: true,
            matchScore: compResult.matchScore,
            threshold: compResult.threshold,
            matched: compResult.matched,
            failureReason: compResult.failureReason,
            panFaceDetected: compResult.panFaceDetected,
            liveFaceDetected: compResult.liveFaceDetected,
            panCroppedFace: compResult.panCroppedFace,
            message: `Verification completed: ${compResult.status} (Match Score: ${compResult.matchScore}%)`,
          });
          return;
        } catch (compErr: any) {
          // If auto comparison failed, still return the created verification record with PENDING
          res.status(201).json({
            ...result,
            isFaceMatchingEnabled: true,
            warning: `Verification record created, but auto comparison encountered an issue: ${compErr.message}`,
          });
          return;
        }
      }

      res.status(201).json({ ...result, isFaceMatchingEnabled: matchingActive });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create verification record',
      });
    }
  }

  /**
   * POST /api/face-verification/:id/compare
   * Triggers biometric face comparison on an existing verification record
   */
  public async compareVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, error: 'Invalid verification ID' });
        return;
      }

      const compResult = await faceComparisonService.processVerificationRecord(id);
      res.status(200).json({
        success: true,
        verificationId: id,
        ...compResult,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Face comparison failed',
      });
    }
  }

  /**
   * POST /api/face-verification/compare-direct
   * Directly compares two Base64 images without requiring pre-existing DB rows
   */
  public async compareDirect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { panImage, liveImage } = req.body;
      if (!panImage || !liveImage) {
        res.status(400).json({ success: false, error: 'Both panImage and liveImage are required' });
        return;
      }

      const compResult = await faceComparisonService.compareImages(panImage, liveImage);
      res.status(200).json({
        success: true,
        ...compResult,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Direct comparison failed',
      });
    }
  }

  /**
   * GET /api/face-verification/:id
   */
  public async getVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const record = await verificationService.getVerificationById(id);
      res.status(200).json({
        success: true,
        data: record,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message,
      });
    }
  }
}

export const verificationController = new VerificationController();
