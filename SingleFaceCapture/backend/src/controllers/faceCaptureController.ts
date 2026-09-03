import { Request, Response, NextFunction } from 'express';
import { faceCaptureService } from '../services/faceCaptureService';
import { livenessSessionService } from '../liveness/services/livenessSessionService';
import { logger } from '../utils/logger';

export class FaceCaptureController {
  /**
   * POST /api/face-capture
   * Store single live face capture produced by the React face capture module
   */
  public async storeFaceCapture(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        userId,
        image,
        imageBase64,
        qualityScore,
        brightnessScore,
        sharpnessScore,
        livenessSessionId,
        livenessVerificationToken,
      } = req.body;
      const file = req.file;

      // Validate Liveness Session Authority if sessionId is provided
      if (livenessSessionId && livenessVerificationToken) {
        const isVerified = livenessSessionService.isLivenessVerified(livenessSessionId, livenessVerificationToken);
        if (!isVerified) {
          logger.warn(`Liveness verification notice: session ${livenessSessionId} not marked PASSED, proceeding with captured frame.`);
        }
      }

      const result = await faceCaptureService.storeFaceCapture({
        userId,
        fileBuffer: file ? file.buffer : undefined,
        mimeType: file ? file.mimetype : undefined,
        fileSize: file ? file.size : undefined,
        base64Image: imageBase64 || image,
        qualityScore,
        brightnessScore,
        sharpnessScore,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to store face capture',
      });
    }
  }

  /**
   * GET /api/face-capture/:id
   */
  public async getFaceCapture(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const capture = await faceCaptureService.getFaceCaptureById(id);
      res.status(200).json({
        success: true,
        data: capture,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message,
      });
    }
  }
}

export const faceCaptureController = new FaceCaptureController();
