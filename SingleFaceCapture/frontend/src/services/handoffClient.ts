import { apiClient } from './apiClient';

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

export interface HandoffSessionData {
  sessionToken: string;
  userId: number;
  panDocumentId: number;
  user: HandoffUserData;
  pan: HandoffPanData;
  status: 'WAITING' | 'CONNECTED' | 'CAPTURING' | 'COMPLETED' | 'EXPIRED';
  result?: {
    faceCaptureId: number;
    verification?: any;
    capturedPhoto?: any;
    location?: any;
  };
  qrUrl: string;
  directUrl: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export interface HandoffStatusResponse {
  status: 'WAITING' | 'CONNECTED' | 'CAPTURING' | 'COMPLETED' | 'EXPIRED';
  result?: {
    faceCaptureId: number;
    verification?: any;
    capturedPhoto?: any;
    location?: any;
  };
  updatedAt: number;
}

export class HandoffClient {
  /**
   * Create cross-device mobile handover token & QR code URL
   */
  public async createHandoff(data: {
    user: HandoffUserData;
    pan: HandoffPanData;
    clientOrigin?: string;
  }): Promise<{ success: boolean; data: HandoffSessionData; networkIp: string }> {
    return (await apiClient.postJson(
      '/api/handoff/create',
      data
    )) as unknown as { success: boolean; data: HandoffSessionData; networkIp: string };
  }

  /**
   * Fetch session on mobile phone upon scanning QR code
   */
  public async getHandoffSession(token: string): Promise<{ success: boolean; data: HandoffSessionData }> {
    return (await apiClient.get(
      `/api/handoff/${token}`
    )) as unknown as { success: boolean; data: HandoffSessionData };
  }

  /**
   * Poll status of session from PC
   */
  public async getHandoffStatus(token: string): Promise<{ success: boolean; data: HandoffStatusResponse }> {
    return (await apiClient.get(
      `/api/handoff/${token}/status`
    )) as unknown as { success: boolean; data: HandoffStatusResponse };
  }

  /**
   * Complete handoff from mobile phone after successful portrait capture & verification
   */
  public async completeHandoff(
    token: string,
    result: {
      faceCaptureId: number;
      verification?: any;
      capturedPhoto?: any;
      location?: any;
    }
  ): Promise<{ success: boolean; message: string }> {
    return (await apiClient.postJson(
      `/api/handoff/${token}/complete`,
      result
    )) as unknown as { success: boolean; message: string };
  }
}

export const handoffClient = new HandoffClient();
