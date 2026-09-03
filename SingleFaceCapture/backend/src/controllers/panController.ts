import { Request, Response, NextFunction } from 'express';
import { panService } from '../services/panService';

export class PanController {
  /**
   * POST /api/pan/upload
   * Store PAN information and image (accepts multipart file or JSON with base64)
   */
  public async uploadPan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, panNumber, panName, panImageBase64, image } = req.body;
      const file = req.file;

      const result = await panService.uploadPanDocument({
        userId,
        panNumber,
        panName,
        fileBuffer: file ? file.buffer : undefined,
        mimeType: file ? file.mimetype : undefined,
        fileSize: file ? file.size : undefined,
        base64Image: panImageBase64 || image,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to upload PAN document',
      });
    }
  }

  /**
   * GET /api/pan/:id
   */
  public async getPanDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const doc = await panService.getPanDocumentById(id);
      res.status(200).json({
        success: true,
        data: doc,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message,
      });
    }
  }
}

export const panController = new PanController();
