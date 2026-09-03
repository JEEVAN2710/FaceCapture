import { Request, Response, NextFunction } from 'express';
import { verificationService } from '../services/verificationService';
import { faceComparisonService } from '../services/faceComparisonService';

export class VerificationController {
  /**
   * POST /api/face-verification
   * Create a verification record and optionally trigger instant comparison
   */
  public async createVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, panDocumentId, faceCaptureId, autoVerify = true } = req.body;

      const result = await verificationService.createVerification({
        userId,
        panDocumentId,
        faceCaptureId,
      });

      if (autoVerify && result.verificationId) {
        try {
          const compResult = await faceComparisonService.processVerificationRecord(result.verificationId);
          res.status(201).json({
            success: true,
            verificationId: result.verificationId,
            status: compResult.status,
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
            warning: `Verification record created, but auto comparison encountered an issue: ${compErr.message}`,
          });
          return;
        }
      }

      res.status(201).json(result);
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
