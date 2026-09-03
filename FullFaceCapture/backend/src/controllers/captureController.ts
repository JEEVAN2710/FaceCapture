import { Request, Response, NextFunction } from 'express';
import { imageService } from '../services/imageService';
import { sendError, sendSuccess } from '../utils/responseHelper';
import {
  FaceBoundingBox,
  FacePoseMetrics,
  FaceQualityScores,
  ProcessedCaptureOutput,
} from '../types';
import { logger } from '../utils/logger';

// In-memory capture repository for standalone demonstration
const captureHistory: ProcessedCaptureOutput[] = [];

export class CaptureController {
  /**
   * Handles image upload, Sharp processing, and metadata extraction
   */
  public async uploadCapture(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.file) {
        sendError(res, 'No image file uploaded.', 400);
        return;
      }

      let parsedQualityScores: FaceQualityScores | undefined;
      let parsedPoseMetrics: FacePoseMetrics | undefined;
      let parsedBox: FaceBoundingBox | undefined;

      try {
        if (req.body.qualityScores) {
          parsedQualityScores = JSON.parse(req.body.qualityScores);
        }
        if (req.body.poseMetrics) {
          parsedPoseMetrics = JSON.parse(req.body.poseMetrics);
        }
        if (req.body.boundingBox) {
          parsedBox = JSON.parse(req.body.boundingBox);
        }
      } catch (parseErr) {
        logger.warn('Failed to parse optional JSON metadata in form data', parseErr);
      }

      const angle = (req.body.angle as 'front' | 'right' | 'left') || 'front';
      const sessionId = req.body.sessionId ? String(req.body.sessionId) : undefined;

      const result = await imageService.processCapture(
        req.file.path,
        req.file.originalname,
        parsedQualityScores,
        parsedPoseMetrics,
        parsedBox,
        angle,
        sessionId
      );

      // Prepend to history
      captureHistory.unshift(result);
      if (captureHistory.length > 100) {
        captureHistory.pop();
      }

      sendSuccess(res, result, 'Face capture processed successfully.', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves list of recently captured & processed faces
   */
  public getHistory(req: Request, res: Response): void {
    const limit = parseInt(req.query.limit as string, 10) || 30;
    const items = captureHistory.slice(0, limit);
    sendSuccess(res, { items, total: captureHistory.length }, 'Capture history retrieved');
  }

  /**
   * Retrieves specific capture item by ID
   */
  public getById(req: Request, res: Response): void {
    const { id } = req.params;
    const item = captureHistory.find((c) => c.id === id);

    if (!item) {
      sendError(res, `Capture with ID ${id} not found`, 404);
      return;
    }

    sendSuccess(res, item, 'Capture retrieved');
  }

  /**
   * Deletes a capture from history
   */
  public deleteById(req: Request, res: Response): void {
    const { id } = req.params;
    const index = captureHistory.findIndex((c) => c.id === id);

    if (index === -1) {
      sendError(res, `Capture with ID ${id} not found`, 404);
      return;
    }

    const removed = captureHistory.splice(index, 1)[0];
    sendSuccess(res, { id: removed.id }, 'Capture deleted');
  }
}

export const captureController = new CaptureController();
