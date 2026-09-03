export type GuideState =
  | 'IDLE'
  | 'SEARCHING'
  | 'FACE_DETECTED'
  | 'FACE_NOT_CENTERED'
  | 'LOW_LIGHT'
  | 'READY'
  | 'CAPTURING'
  | 'CAPTURED'
  | 'ERROR';

export type PoseStep =
  | 'CENTER'
  | 'LEFT'
  | 'RIGHT'
  | 'UP'
  | 'DOWN'
  | 'FINAL_CENTER';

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
  | 'PERMISSION_REQUIRED'
  | 'CAMERA_UNAVAILABLE';

export interface PoseInfo {
  step: PoseStep;
  title: string;
  instruction: string;
  direction?: 'center' | 'left' | 'right' | 'up' | 'down';
  targetYaw: number;
  targetPitch: number;
}

export interface CapturedPoseItem {
  step: PoseStep;
  label: string;
  angleDescription: string;
  thumbnailDataUrl: string;
  capturedAt: string;
  qualityScore: number;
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
