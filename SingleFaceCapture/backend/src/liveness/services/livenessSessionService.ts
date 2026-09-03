import { v4 as uuidv4 } from 'uuid';
import { LivenessSession, LivenessChallengeType } from '../types/livenessTypes';

export class LivenessSessionService {
  private sessions = new Map<string, LivenessSession>();
  private readonly SESSION_TTL_MS = 60000; // 60 seconds TTL for completing liveness challenge
  private readonly TOKEN_VALIDITY_MS = 300000; // 5 minutes validity for completed verification token

  constructor() {
    // Periodic garbage cleanup of expired sessions (every 30 seconds)
    setInterval(() => this.cleanupExpiredSessions(), 30000);
  }

  /**
   * Starts a new liveness session with a server-randomized challenge sequence
   */
  public createSession(clientIp?: string): {
    sessionId: string;
    firstChallenge: LivenessChallengeType;
    challenges: LivenessChallengeType[];
    expiresAt: number;
  } {
    const sessionId = `live_${uuidv4()}`;
    const now = Date.now();
    const expiresAt = now + this.SESSION_TTL_MS;

    // Server-side randomized challenge pool
    const pool: LivenessChallengeType[] = ['TURN_LEFT', 'TURN_RIGHT', 'LOOK_UP', 'LOOK_DOWN', 'BLINK'];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);

    // Pick 2 random distinct challenges + RETURN_CENTER
    const chosenChallenges: LivenessChallengeType[] = [shuffled[0], shuffled[1], 'RETURN_CENTER'];

    const session: LivenessSession = {
      sessionId,
      createdAt: now,
      expiresAt,
      challenges: chosenChallenges,
      currentChallengeIndex: 0,
      status: 'CREATED',
      clientIp,
    };

    this.sessions.set(sessionId, session);

    return {
      sessionId,
      firstChallenge: chosenChallenges[0],
      challenges: chosenChallenges,
      expiresAt,
    };
  }

  public getSession(sessionId: string): LivenessSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    if (Date.now() > session.expiresAt && session.status !== 'PASSED') {
      session.status = 'EXPIRED';
    }

    return session;
  }

  /**
   * Validates single challenge step progress and advances pointer
   */
  public recordChallengeStep(sessionId: string, challengeType: LivenessChallengeType): {
    success: boolean;
    nextChallenge?: LivenessChallengeType;
    isAllChallengesCompleted: boolean;
    error?: string;
  } {
    const session = this.getSession(sessionId);
    if (!session) {
      return { success: false, isAllChallengesCompleted: false, error: 'Session not found.' };
    }

    if (session.status === 'EXPIRED') {
      return { success: false, isAllChallengesCompleted: false, error: 'Session has expired.' };
    }

    if (session.status === 'FAILED') {
      return { success: false, isAllChallengesCompleted: false, error: 'Session has failed.' };
    }

    const expected = session.challenges[session.currentChallengeIndex];
    if (expected !== challengeType) {
      return {
        success: false,
        isAllChallengesCompleted: false,
        error: `Unexpected challenge step. Expected ${expected}, got ${challengeType}.`,
      };
    }

    session.currentChallengeIndex++;
    session.status = 'IN_PROGRESS';

    const isAllCompleted = session.currentChallengeIndex >= session.challenges.length;
    const nextChallenge = !isAllCompleted ? session.challenges[session.currentChallengeIndex] : undefined;

    return {
      success: true,
      nextChallenge,
      isAllChallengesCompleted: isAllCompleted,
    };
  }

  /**
   * Finalizes session approval and issues an authoritative verification token
   */
  public markSessionPassed(sessionId: string, score: number): { token: string; session: LivenessSession } {
    const session = this.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    const token = `token_live_${uuidv4()}`;
    session.status = 'PASSED';
    session.livenessScore = score;
    session.verificationToken = token;
    session.completedAt = Date.now();

    return { token, session };
  }

  public markSessionFailed(sessionId: string, reason: string): void {
    const session = this.getSession(sessionId);
    if (session) {
      session.status = 'FAILED';
      session.rejectionReason = reason;
    }
  }

  /**
   * Authoritative check: Validates if a liveness session passed and is within valid time
   */
  public isLivenessVerified(sessionId?: string, token?: string): boolean {
    if (!sessionId) return false;
    const session = this.sessions.get(sessionId);
    if (!session || session.status !== 'PASSED') return false;

    // If token provided, match it
    if (token && session.verificationToken !== token) return false;

    // Check completion freshness (< 5 minutes)
    if (session.completedAt && (Date.now() - session.completedAt) > this.TOKEN_VALIDITY_MS) {
      return false;
    }

    return true;
  }

  private cleanupExpiredSessions(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (session.status === 'PASSED') {
        if (session.completedAt && (now - session.completedAt) > this.TOKEN_VALIDITY_MS) {
          this.sessions.delete(id);
        }
      } else if (now > session.expiresAt + 60000) {
        this.sessions.delete(id);
      }
    }
  }
}

export const livenessSessionService = new LivenessSessionService();
