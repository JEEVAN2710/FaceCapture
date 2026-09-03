import { NormalizedLandmark, PixelBoundingBox } from '../types/face';

export type LivenessChallengeType =
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'LOOK_UP'
  | 'LOOK_DOWN'
  | 'BLINK'
  | 'RETURN_CENTER';

export type ChallengeStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'HOLDING'
  | 'COMPLETED'
  | 'FAILED'
  | 'EXPIRED';

export type LivenessEngineState =
  | 'IDLE'
  | 'STARTING'
  | 'AWAITING_FACE'
  | 'CHALLENGE_ACTIVE'
  | 'CHALLENGE_STEP_PASSED'
  | 'VERIFYING_BACKEND'
  | 'PASSED'
  | 'FAILED';

export interface ChallengeStep {
  id: string;
  type: LivenessChallengeType;
  title: string;
  instruction: string;
  status: ChallengeStatus;
  progress: number; // 0 to 100
  startTime?: number;
  completedAt?: number;
}

export interface FrameSample {
  timestamp: number;
  boundingBox: PixelBoundingBox;
  landmarks: NormalizedLandmark[];
  pose: {
    yaw: number;
    pitch: number;
    roll: number;
  };
  lighting: {
    meanLuminance: number;
    leftRightDiff: number;
  };
  sharpness: {
    laplacianVariance: number;
    sharpnessScore: number;
  };
  eyeState: {
    earLeft: number;
    earRight: number;
    earAvg: number;
    areEyesOpen: boolean;
    blinkConfidence?: number;
  };
}

export interface BlinkResult {
  detected: boolean;
  confidence: number;
  phase: 'OPEN' | 'CLOSING' | 'CLOSED' | 'OPENING' | 'COMPLETED';
  startTime?: number;
  endTime?: number;
  durationMs?: number;
  leftEar: number;
  rightEar: number;
  avgEar: number;
}

export interface MotionTrajectoryResult {
  isValidTrajectory: boolean;
  confidence: number;
  smoothnessScore: number;
  currentVelocity: number; // degrees per second
  maxVelocity: number;
  startPose: { yaw: number; pitch: number; roll: number };
  peakPose: { yaw: number; pitch: number; roll: number };
  currentPose: { yaw: number; pitch: number; roll: number };
  durationMs: number;
  discontinuities: number;
  isImpossibleVelocity: boolean;
}

export interface TemporalAnalysisResult {
  passed: boolean;
  score: number; // 0 to 100
  isFrozen: boolean;
  isRepeatedFrame: boolean;
  isImpossibleVelocity: boolean;
  isDiscontinuous: boolean;
  trajectorySmoothness: number; // 0 to 100
  sizeVariance: number;
  luminanceVariance: number;
  sampleCount: number;
  signals: string[];
}

export interface ScreenArtifactResult {
  suspicious: boolean;
  score: number; // 0 to 100 (100 = real skin, 0 = high screen presentation artifacts)
  moireDetected: boolean;
  specularReflectionAnomaly: boolean;
  pixelGridRegularity: number; // 0 to 1
  highFrequencyEdgeScore: number;
  signals: string[];
}

export interface PassiveLivenessResult {
  passed: boolean;
  score: number; // 0 to 100
  confidence: number;
  modelType: string;
  signals: string[];
  details?: Record<string, unknown>;
}

export interface LivenessResult {
  passed: boolean;
  score: number; // 0 to 100
  activeChallengePassed: boolean;
  blinkPassed: boolean;
  motionPassed: boolean;
  temporalPassed: boolean;
  passiveLivenessPassed: boolean;
  screenArtifactPassed: boolean;
  backendVerified: boolean;
  completedChallenges: LivenessChallengeType[];
  reason?: string;
  details: {
    activeScore: number;
    temporalScore: number;
    screenArtifactScore: number;
    passiveScore: number;
    backendScore?: number;
    signals: string[];
  };
}

export interface BackendLivenessVerificationPayload {
  sessionId: string;
  completedChallenges: LivenessChallengeType[];
  temporalSummary: {
    sampleCount: number;
    durationMs: number;
    averageFps: number;
    yawRange: [number, number];
    pitchRange: [number, number];
    smoothnessScore: number;
    discontinuitiesCount: number;
    luminanceVariance: number;
    sizeVariance: number;
  };
  frameSamples: Array<{
    timestamp: number;
    box: { x: number; y: number; width: number; height: number };
    pose: { yaw: number; pitch: number; roll: number };
    ear: number;
    lum: number;
    sharp: number;
  }>;
  screenArtifactMetrics: {
    score: number;
    moireDetected: boolean;
    specularAnomaly: boolean;
    pixelGridScore: number;
  };
  capturedImageBase64?: string;
}

export interface BackendLivenessResponse {
  success: boolean;
  livenessPassed: boolean;
  score: number;
  sessionId: string;
  verificationToken?: string;
  rejectionReason?: string;
  signals?: string[];
  timestamp: string;
}

export interface AntiSpoofModel {
  name: string;
  version: string;
  initialize(): Promise<void>;
  analyze(imageData: ImageData, landmarks?: NormalizedLandmark[]): Promise<PassiveLivenessResult>;
  dispose(): Promise<void>;
}
