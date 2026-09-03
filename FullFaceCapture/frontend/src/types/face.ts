export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface PixelBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HeadPose {
  yaw: number;     // Left/Right rotation (- degrees = left, + degrees = right)
  pitch: number;   // Up/Down tilt (- degrees = up, + degrees = down)
  roll: number;    // Lateral head tilt
  isWithinThreshold: boolean;
  yawScore: number;
  pitchScore: number;
  rollScore: number;
  overallPoseScore: number;
}

export interface LightingMetrics {
  meanLuminance: number;       // 0 to 255
  isUnderexposed: boolean;     // < 60
  isOverexposed: boolean;      // > 210
  leftRightDiff: number;       // Shadow discrepancy between left & right face halves
  isHarshShadow: boolean;
  score: number;               // 0 to 100
}

export interface BlurMetrics {
  sharpnessScore: number;      // 0 to 100
  isSharp: boolean;
  laplacianVariance: number;
}

export interface EyeMetrics {
  leftEyeOpenRatio: number;
  rightEyeOpenRatio: number;
  areEyesOpen: boolean;
  score: number;
}

export type DistanceStatus = 'too_far' | 'too_close' | 'optimal';
export type CenteringStatus = 'centered' | 'too_left' | 'too_right' | 'too_high' | 'too_low';

export interface FacePositionMetrics {
  distanceStatus: DistanceStatus;
  faceToOvalRatio: number;     // e.g. 0.45 - 0.75 is ideal
  distanceScore: number;       // 0 to 100

  centeringStatus: CenteringStatus;
  offsetX: number;             // -1 (far left) to +1 (far right)
  offsetY: number;             // -1 (far top) to +1 (far bottom)
  centeringScore: number;      // 0 to 100
}

export interface FaceQualityResult {
  isFaceDetected: boolean;
  faceCount: number;
  landmarks?: NormalizedLandmark[];
  boundingBox?: PixelBoundingBox;
  normalizedBox?: NormalizedBoundingBox;
  
  pose: HeadPose;
  lighting: LightingMetrics;
  sharpness: BlurMetrics;
  eyes: EyeMetrics;
  position: FacePositionMetrics;

  overallQualityScore: number; // 0 to 100
  isReadyForCapture: boolean;
  primaryGuidance: GuidanceMessage;
}

export interface GuidanceMessage {
  id: string;
  title: string;
  subtitle?: string;
  severity: 'idle' | 'adjust' | 'holding' | 'success' | 'error';
  suggestedAction?: 'center_face' | 'move_closer' | 'move_further' | 'turn_left' | 'turn_right' | 'tilt_up' | 'tilt_down' | 'hold_still' | 'open_eyes' | 'more_light';
}
