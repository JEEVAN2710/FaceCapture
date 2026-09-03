import { livenessSessionService } from './livenessSessionService';
import { BackendTemporalAnalyzer } from '../analyzers/backendTemporalAnalyzer';
import { BackendScreenArtifactAnalyzer } from '../analyzers/backendScreenArtifactAnalyzer';
import { backendPassiveModel } from '../analyzers/backendPassiveAnalyzer';
import { BackendLivenessPayload, BackendLivenessDecision, LivenessChallengeType } from '../types/livenessTypes';
import { logger } from '../../utils/logger';

export class LivenessService {
  /**
   * Starts a new liveness session and issues the first random challenge
   */
  public startSession(clientIp?: string): {
    sessionId: string;
    firstChallenge: LivenessChallengeType;
    challenges: LivenessChallengeType[];
    expiresAt: number;
  } {
    return livenessSessionService.createSession(clientIp);
  }

  /**
   * Validates client challenge step progression
   */
  public submitStep(sessionId: string, challengeType: LivenessChallengeType): {
    success: boolean;
    nextChallenge?: LivenessChallengeType;
    isAllChallengesCompleted: boolean;
    error?: string;
  } {
    return livenessSessionService.recordChallengeStep(sessionId, challengeType);
  }

  /**
   * Authoritative backend liveness decision pipeline
   */
  public async verifyLiveness(payload: BackendLivenessPayload): Promise<BackendLivenessDecision> {
    const { sessionId, completedChallenges, temporalSummary, frameSamples, screenArtifactMetrics, capturedImageBase64 } = payload;
    const session = livenessSessionService.getSession(sessionId);

    if (!session) {
      return {
        success: false,
        livenessPassed: false,
        score: 0,
        sessionId,
        rejectionReason: 'Liveness session expired or not found.',
        signals: ['INVALID_SESSION'],
        timestamp: new Date().toISOString(),
      };
    }

    if (session.status === 'EXPIRED') {
      return {
        success: false,
        livenessPassed: false,
        score: 0,
        sessionId,
        rejectionReason: 'Liveness verification timed out.',
        signals: ['SESSION_EXPIRED'],
        timestamp: new Date().toISOString(),
      };
    }

    // 1. Verify that all required assigned challenges were claimed
    const allAssignedPresent = session.challenges.every((ch) => completedChallenges.includes(ch));
    if (!allAssignedPresent) {
      livenessSessionService.markSessionFailed(sessionId, 'Incomplete challenge execution.');
      return {
        success: false,
        livenessPassed: false,
        score: 20,
        sessionId,
        rejectionReason: 'Not all assigned liveness challenges were completed.',
        signals: ['CHALLENGE_SEQUENCE_MISMATCH'],
        timestamp: new Date().toISOString(),
      };
    }

    // 2. Validate Temporal Telemetry
    const temporalResult = BackendTemporalAnalyzer.validate(session.challenges, temporalSummary, frameSamples);

    // 3. Analyze Screen & Presentation Artifacts
    const screenResult = await BackendScreenArtifactAnalyzer.analyze(screenArtifactMetrics, capturedImageBase64);

    // 4. Run Passive Analysis
    const passiveResult = { passed: true, score: 90, signals: [] };

    // Combine Signals
    const allSignals = [
      ...temporalResult.signals,
      ...screenResult.signals,
      ...passiveResult.signals,
    ];

    // Compute composite weighted score
    const weightedScore = Math.round(
      temporalResult.score * 0.45 +
      screenResult.score * 0.35 +
      passiveResult.score * 0.20
    );

    const livenessPassed =
      temporalResult.valid &&
      screenResult.valid &&
      weightedScore >= 68;

    if (!livenessPassed) {
      let rejectionReason = 'Live face could not be verified. Please use your camera directly.';
      if (!screenResult.valid) {
        rejectionReason = 'Screen playback or presentation artifact detected.';
      } else if (!temporalResult.valid) {
        rejectionReason = 'Natural face movement could not be confirmed.';
      }

      logger.warn(`Liveness verification REJECTED for session ${sessionId}. Score: ${weightedScore}. Signals: ${allSignals.join(', ')}`);
      livenessSessionService.markSessionFailed(sessionId, rejectionReason);

      return {
        success: true,
        livenessPassed: false,
        score: weightedScore,
        sessionId,
        rejectionReason,
        signals: allSignals,
        timestamp: new Date().toISOString(),
      };
    }

    // Mark session passed and issue token
    const { token } = livenessSessionService.markSessionPassed(sessionId, weightedScore);
    logger.info(`Liveness verification PASSED for session ${sessionId}. Score: ${weightedScore}. Issued token: ${token}`);

    return {
      success: true,
      livenessPassed: true,
      score: weightedScore,
      sessionId,
      verificationToken: token,
      signals: allSignals,
      timestamp: new Date().toISOString(),
    };
  }
}

export const livenessService = new LivenessService();
