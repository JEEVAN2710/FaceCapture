export type LivenessChallengeType =
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'LOOK_UP'
  | 'LOOK_DOWN'
  | 'BLINK'
  | 'RETURN_CENTER';

export type LivenessSessionStatus =
  | 'CREATED'
  | 'IN_PROGRESS'
  | 'PASSED'
  | 'FAILED'
  | 'EXPIRED';

export interface LivenessSession {
  sessionId: string;
  createdAt: number;
  expiresAt: number;
  challenges: LivenessChallengeType[];
  currentChallengeIndex: number;
  status: LivenessSessionStatus;
  verificationToken?: string;
  livenessScore?: number;
  completedAt?: number;
  rejectionReason?: string;
  clientIp?: string;
}

export interface BackendTemporalSummary {
  sampleCount: number;
  durationMs: number;
  averageFps: number;
  yawRange: [number, number];
  pitchRange: [number, number];
  smoothnessScore: number;
  discontinuitiesCount: number;
  luminanceVariance: number;
  sizeVariance: number;
}

export interface BackendFrameSample {
  timestamp: number;
  box: { x: number; y: number; width: number; height: number };
  pose: { yaw: number; pitch: number; roll: number };
  ear: number;
  lum: number;
  sharp: number;
}

export interface BackendScreenArtifactMetrics {
  score: number;
  moireDetected: boolean;
  specularAnomaly: boolean;
  pixelGridScore: number;
}

export interface BackendLivenessPayload {
  sessionId: string;
  completedChallenges: LivenessChallengeType[];
  temporalSummary: BackendTemporalSummary;
  frameSamples: BackendFrameSample[];
  screenArtifactMetrics: BackendScreenArtifactMetrics;
  capturedImageBase64?: string;
}

export interface BackendLivenessDecision {
  success: boolean;
  livenessPassed: boolean;
  score: number;
  sessionId: string;
  verificationToken?: string;
  rejectionReason?: string;
  signals: string[];
  timestamp: string;
}
