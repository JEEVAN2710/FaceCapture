import { Request, Response, NextFunction } from 'express';
import { handoffService } from '../services/handoffService';
import { getLocalNetworkIp } from '../utils/networkUtils';

export class HandoffController {
  /**
   * POST /api/handoff/create
   * Create a new cross-device handoff session
   */
  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, pan, clientOrigin } = req.body;

      if (!user || !user.userId) {
        res.status(400).json({ success: false, error: 'User information is required' });
        return;
      }

      if (!pan || !pan.panDocumentId) {
        res.status(400).json({ success: false, error: 'PAN document information is required' });
        return;
      }

      const session = handoffService.createSession({
        user,
        pan,
        clientOrigin: clientOrigin || req.headers.origin || req.headers.referer,
      });

      res.status(201).json({
        success: true,
        data: session,
        networkIp: getLocalNetworkIp(),
      });
    } catch (err: any) {
      next(err);
    }
  }

  /**
   * GET /api/handoff/:token
   * Mobile device scans QR code and retrieves the session to start capture
   */
  public async getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      const session = handoffService.getSession(token);

      if (!session) {
        res.status(404).json({ success: false, error: 'Handoff session not found or invalid' });
        return;
      }

      if (session.status === 'EXPIRED') {
        res.status(410).json({ success: false, error: 'Handoff session has expired. Please create a new QR code on PC.' });
        return;
      }

      res.status(200).json({
        success: true,
        data: session,
      });
    } catch (err: any) {
      next(err);
    }
  }

  /**
   * GET /api/handoff/:token/status
   * PC polls this endpoint to detect when phone connects and completes capture
   */
  public async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      const statusData = handoffService.getSessionStatus(token);

      if (!statusData) {
        res.status(404).json({ success: false, error: 'Session not found' });
        return;
      }

      res.status(200).json({
        success: true,
        data: statusData,
      });
    } catch (err: any) {
      next(err);
    }
  }

  /**
   * POST /api/handoff/:token/complete
   * Mobile posts the completed capture and verification result
   */
  public async complete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      const { faceCaptureId, verification, capturedPhoto, location, message } = req.body;

      if (!faceCaptureId) {
        res.status(400).json({ success: false, error: 'Face capture ID is required' });
        return;
      }

      const success = handoffService.completeSession(token, {
        faceCaptureId,
        verification,
        capturedPhoto,
        location,
        message,
      });

      if (!success) {
        res.status(404).json({ success: false, error: 'Handoff session not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Handoff session marked as completed',
      });
    } catch (err: any) {
      next(err);
    }
  }
}

export const handoffController = new HandoffController();
