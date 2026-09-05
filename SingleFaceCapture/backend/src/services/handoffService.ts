import crypto from 'crypto';
import { getLocalNetworkIp } from '../utils/networkUtils';
import { logger } from '../utils/logger';

export type HandoffStatus = 'WAITING' | 'CONNECTED' | 'CAPTURING' | 'COMPLETED' | 'EXPIRED';

export interface HandoffUserData {
  userId: number;
  fullName: string;
  email: string;
}

export interface HandoffPanData {
  panDocumentId: number;
  panNumber: string;
  panName: string;
  panImageBase64?: string;
}

export interface HandoffResultPayload {
  faceCaptureId: number;
  verification?: any;
  capturedPhoto?: any;
  location?: any;
  message?: string;
}

export interface HandoffSession {
  sessionToken: string;
  userId: number;
  panDocumentId: number;
  user: HandoffUserData;
  pan: HandoffPanData;
  status: HandoffStatus;
  result?: HandoffResultPayload;
  qrUrl: string;
  directUrl: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export class HandoffService {
  private sessions: Map<string, HandoffSession> = new Map();
  private readonly TTL_MS = 15 * 60 * 1000; // 15 minutes

  constructor() {
    // Run cleanup interval every 2 minutes to remove expired sessions
    setInterval(() => this.cleanupExpiredSessions(), 2 * 60 * 1000);
  }

  /**
   * Create a new cross-device handoff session
   */
  public createSession(data: {
    user: HandoffUserData;
    pan: HandoffPanData;
    clientOrigin?: string;
  }): HandoffSession {
    const sessionToken = `hndf_${crypto.randomBytes(12).toString('hex')}`;
    const now = Date.now();
    const expiresAt = now + this.TTL_MS;

    const networkIp = getLocalNetworkIp();
    
    // Determine the frontend base URL accessible by mobile devices
    // Default Vite dev server runs on port 5173 with HTTPS
    let baseUrl: string;
    if (data.clientOrigin && !data.clientOrigin.includes('localhost') && !data.clientOrigin.includes('127.0.0.1')) {
      baseUrl = data.clientOrigin;
    } else {
      baseUrl = `https://${networkIp}:5173`;
    }

    const directUrl = `${baseUrl}/?handoffToken=${sessionToken}`;
    const qrUrl = directUrl;

    const session: HandoffSession = {
      sessionToken,
      userId: data.user.userId,
      panDocumentId: data.pan.panDocumentId,
      user: data.user,
      pan: data.pan,
      status: 'WAITING',
      qrUrl,
      directUrl,
      createdAt: now,
      updatedAt: now,
      expiresAt,
    };

    this.sessions.set(sessionToken, session);
    logger.info(`📱 Mobile Handoff Session created [${sessionToken}] for User #${data.user.userId} (LAN URL: ${directUrl})`);

    return session;
  }

  /**
   * Retrieve session (called by mobile phone upon scanning QR code)
   */
  public getSession(sessionToken: string): HandoffSession | null {
    const session = this.sessions.get(sessionToken);
    if (!session) return null;

    if (Date.now() > session.expiresAt) {
      session.status = 'EXPIRED';
      return session;
    }

    // If mobile connects for the first time, mark as CONNECTED
    if (session.status === 'WAITING') {
      session.status = 'CONNECTED';
      session.updatedAt = Date.now();
      logger.info(`📱 Mobile device connected to Handoff Session [${sessionToken}]`);
    }

    return session;
  }

  /**
   * Check status of a session (polled by PC to detect mobile progress & completion)
   */
  public getSessionStatus(sessionToken: string): {
    status: HandoffStatus;
    result?: HandoffResultPayload;
    updatedAt: number;
  } | null {
    const session = this.sessions.get(sessionToken);
    if (!session) return null;

    if (Date.now() > session.expiresAt) {
      session.status = 'EXPIRED';
    }

    return {
      status: session.status,
      result: session.result,
      updatedAt: session.updatedAt,
    };
  }

  /**
   * Mark session as capturing
   */
  public updateStatus(sessionToken: string, status: HandoffStatus): boolean {
    const session = this.sessions.get(sessionToken);
    if (!session) return false;

    session.status = status;
    session.updatedAt = Date.now();
    return true;
  }

  /**
   * Finalize session when mobile finishes capture & verification
   */
  public completeSession(sessionToken: string, result: HandoffResultPayload): boolean {
    const session = this.sessions.get(sessionToken);
    if (!session) return false;

    session.status = 'COMPLETED';
    session.result = result;
    session.updatedAt = Date.now();

    logger.info(`✅ Mobile Handoff Session [${sessionToken}] COMPLETED successfully! FaceCaptureId: #${result.faceCaptureId}`);
    return true;
  }

  /**
   * Periodic garbage collection of old sessions
   */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions.entries()) {
      if (now > session.expiresAt) {
        this.sessions.delete(token);
      }
    }
  }
}

export const handoffService = new HandoffService();
