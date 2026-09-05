export const getApiBaseUrl = (): string => {
  // If explicitly configured with a custom remote production domain, use it
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl;
  }

  // Use relative path "" so all API calls seamlessly route through the same origin
  // (e.g. https://192.168.x.x:5173/api/...) which Vite's built-in proxy forwards
  // to http://localhost:5000 without any SSL protocol mismatch or mixed-content blocking.
  return '';
};

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  timestamp?: string;
}

export interface VerificationResponse {
  success: boolean;
  verificationId: number;
  status: 'PENDING' | 'PROCESSING' | 'MATCHED' | 'NOT_MATCHED' | 'FAILED' | 'BYPASSED' | 'DISABLED';
  isFaceMatchingEnabled?: boolean;
  matchScore?: number;
  threshold?: number;
  matched?: boolean;
  failureReason?: string;
  panFaceDetected?: boolean;
  liveFaceDetected?: boolean;
  panCroppedFace?: string;
  message?: string;
}

export interface CaptureLocationInfo {
  ipAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  formattedAddress: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  ispName: string | null;
  isVpnOrProxy: boolean;
}

export interface StoreFaceCaptureResponse {
  success: boolean;
  faceCaptureId: number;
  location?: CaptureLocationInfo;
  message?: string;
}

export class ApiClient {
  public getBaseUrl(): string {
    return getApiBaseUrl();
  }

  public async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  public async postJson<T>(endpoint: string, data: unknown): Promise<ApiResponse<T>> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(data),
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      throw new Error(body.error || `Request failed with status: ${response.status}`);
    }

    return body;
  }

  public async postFormData<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      headers: {
        Accept: 'application/json',
      },
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      throw new Error(body.error || `Upload failed with status: ${response.status}`);
    }

    return body;
  }

  public async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  // --- Specialized Verification Flow API Methods ---

  public async createUser(fullName: string, email?: string): Promise<{ success: boolean; userId: number; message?: string }> {
    return this.postJson('/api/users', { fullName, email }) as Promise<{ success: boolean; userId: number; message?: string }>;
  }

  public async uploadPan(formData: FormData): Promise<{ success: boolean; panDocumentId: number; message?: string }> {
    return this.postFormData('/api/pan/upload', formData) as Promise<{ success: boolean; panDocumentId: number; message?: string }>;
  }

  public async uploadPanJson(data: {
    userId: number;
    panNumber: string;
    panName: string;
    panImageBase64: string;
  }): Promise<{ success: boolean; panDocumentId: number; message?: string }> {
    return this.postJson('/api/pan/upload', data) as Promise<{ success: boolean; panDocumentId: number; message?: string }>;
  }

  public async storeFaceCapture(data: {
    userId: number;
    imageBase64: string;
    qualityScore?: number;
    brightnessScore?: number;
    sharpnessScore?: number;
    latitude?: number;
    longitude?: number;
    accuracy?: number;
    livenessSessionId?: string;
    livenessVerificationToken?: string;
  }): Promise<StoreFaceCaptureResponse> {
    return this.postJson('/api/face-capture', data) as Promise<StoreFaceCaptureResponse>;
  }

  public async createVerification(data: {
    userId: number;
    panDocumentId: number;
    faceCaptureId: number;
    autoVerify?: boolean;
    isMatch?: boolean;
  }): Promise<VerificationResponse> {
    return this.postJson('/api/face-verification', { ...data, autoVerify: true }) as Promise<VerificationResponse>;
  }

  public async compareVerification(verificationId: number): Promise<VerificationResponse> {
    return this.postJson(`/api/face-verification/${verificationId}/compare`, {}) as Promise<VerificationResponse>;
  }

  // --- Dedicated Liveness Verification API Methods ---

  public async startLivenessSession(): Promise<{
    success: boolean;
    data: {
      sessionId: string;
      firstChallenge: string;
      challenges: string[];
      expiresAt: number;
    };
  }> {
    return this.postJson('/api/liveness/session', {}) as Promise<{
      success: boolean;
      data: {
        sessionId: string;
        firstChallenge: string;
        challenges: string[];
        expiresAt: number;
      };
    }>;
  }

  public async submitLivenessChallenge(sessionId: string, challengeType: string): Promise<{
    success: boolean;
    data: {
      success: boolean;
      nextChallenge?: string;
      isAllChallengesCompleted: boolean;
      error?: string;
    };
  }> {
    return this.postJson('/api/liveness/challenge', { sessionId, challengeType }) as Promise<{
      success: boolean;
      data: {
        success: boolean;
        nextChallenge?: string;
        isAllChallengesCompleted: boolean;
        error?: string;
      };
    }>;
  }

  public async analyzeBackendLiveness(payload: any): Promise<{
    success: boolean;
    data: {
      success: boolean;
      livenessPassed: boolean;
      score: number;
      sessionId: string;
      verificationToken?: string;
      rejectionReason?: string;
      signals?: string[];
      timestamp: string;
    };
  }> {
    return this.postJson('/api/liveness/analyze', payload) as Promise<{
      success: boolean;
      data: {
        success: boolean;
        livenessPassed: boolean;
        score: number;
        sessionId: string;
        verificationToken?: string;
        rejectionReason?: string;
        signals?: string[];
        timestamp: string;
      };
    }>;
  }

  public async checkHealth(): Promise<{ success: boolean; data: any }> {
    return this.get('/api/health') as Promise<{ success: boolean; data: any }>;
  }
}

export const apiClient = new ApiClient();

