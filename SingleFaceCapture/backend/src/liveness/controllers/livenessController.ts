import { Request, Response } from 'express';
import { livenessService } from '../services/livenessService';
import { sendSuccess, sendError } from '../../utils/responseHelper';
import { logger } from '../../utils/logger';

export class LivenessController {
  /**
   * POST /api/liveness/session
   * Starts a new liveness verification session
   */
  public async startSession(req: Request, res: Response): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const sessionData = livenessService.startSession(clientIp);

      sendSuccess(res, sessionData, 'Liveness session created successfully');
    } catch (err: unknown) {
      logger.error('Error in startSession:', err);
      sendError(res, err instanceof Error ? err.message : 'Failed to create liveness session', 500);
    }
  }

  /**
   * POST /api/liveness/challenge
   * Validates step progression
   */
  public async submitChallenge(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId, challengeType } = req.body;
      if (!sessionId || !challengeType) {
        sendError(res, 'sessionId and challengeType are required', 400);
        return;
      }

      const result = livenessService.submitStep(sessionId, challengeType);
      if (!result.success) {
        sendError(res, result.error || 'Failed challenge step validation', 400);
        return;
      }

      sendSuccess(res, result, 'Challenge step recorded');
    } catch (err: unknown) {
      logger.error('Error in submitChallenge:', err);
      sendError(res, err instanceof Error ? err.message : 'Challenge validation failed', 500);
    }
  }

  /**
   * POST /api/liveness/analyze
   * Evaluates submitted temporal & artifact telemetry to make authoritative liveness decision
   */
  public async analyze(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId, completedChallenges, temporalSummary, frameSamples, screenArtifactMetrics, capturedImageBase64 } = req.body;

      if (!sessionId || !completedChallenges || !temporalSummary) {
        sendError(res, 'Invalid payload. Missing session telemetry data.', 400);
        return;
      }

      const decision = await livenessService.verifyLiveness({
        sessionId,
        completedChallenges,
        temporalSummary,
        frameSamples: frameSamples || [],
        screenArtifactMetrics: screenArtifactMetrics || { score: 90, moireDetected: false, specularAnomaly: false, pixelGridScore: 0.1 },
        capturedImageBase64,
      });

      sendSuccess(res, decision, decision.livenessPassed ? 'Liveness verified successfully' : 'Liveness verification failed');
    } catch (err: unknown) {
      logger.error('Error in analyze liveness:', err);
      sendError(res, err instanceof Error ? err.message : 'Liveness analysis encountered an error', 500);
    }
  }
}

export const livenessController = new LivenessController();
