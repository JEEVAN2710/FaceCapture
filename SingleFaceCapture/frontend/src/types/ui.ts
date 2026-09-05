export type GuideState =
  | 'IDLE'
  | 'SEARCHING'
  | 'FACE_DETECTED'
  | 'FACE_NOT_CENTERED'
  | 'LOW_LIGHT'
  | 'FACE_OCCLUDED'
  | 'GLASSES_DETECTED'
  | 'BLINK_PROMPT'
  | 'CHALLENGE_TURN_LEFT'
  | 'CHALLENGE_TURN_RIGHT'
  | 'CHALLENGE_SMILE'
  | 'SCREEN_SPOOF_DETECTED'
  | 'SWAP_ATTACK_DETECTED'
  | 'PHONE_DETECTED'
  | 'READY'
  | 'CAPTURING'
  | 'CAPTURED'
  | 'ERROR';

export type PoseStep = 'CENTER';

export type ErrorCode =
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'MOVE_CLOSER'
  | 'MOVE_FARTHER'
  | 'NOT_CENTERED'
  | 'LOW_LIGHT'
  | 'TOO_BRIGHT'
  | 'BLURRY'
  | 'HOLD_STILL'
  | 'FACE_OCCLUDED'
  | 'GLASSES_DETECTED'
  | 'BLINK_REQUIRED'
  | 'CHALLENGE_REQUIRED'
  | 'SCREEN_REPLAY_DETECTED'
  | 'SWAP_ATTACK_DETECTED'
  | 'PHONE_DETECTED'
  | 'PERMISSION_REQUIRED'
  | 'CAMERA_UNAVAILABLE';

export interface PoseInfo {
  step: PoseStep;
  title: string;
  instruction: string;
  direction?: 'center';
  targetYaw: number;
  targetPitch: number;
}

export interface CapturedLocationData {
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

export interface CapturedSingleFaceItem {
  thumbnailDataUrl: string;
  capturedAt: string;
  qualityScore: number;
  livenessVerified: boolean;
  isWearingGlasses?: boolean;
  location?: CapturedLocationData;
  metrics: {
    lighting: number;
    centering: number;
    sharpness: number;
    poseAccuracy: number;
    eyeOpenness: number;
    livenessScore: number;
    occlusionScore?: number;
  };
}

export interface CapturedPoseItem {
  step: PoseStep;
  label: string;
  angleDescription: string;
  thumbnailDataUrl: string;
  capturedAt: string;
  qualityScore: number;
  livenessVerified?: boolean;
  metrics: {
    lighting: number;
    centering: number;
    sharpness: number;
    poseAccuracy: number;
  };
}

export interface BiometricChecklistItem {
  id: string;
  label: string;
  description: string;
  status: 'passed' | 'warning' | 'pending';
}
