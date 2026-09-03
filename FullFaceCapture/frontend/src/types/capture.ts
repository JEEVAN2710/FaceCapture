import { FaceQualityResult, PixelBoundingBox, HeadPose } from './face';

export type CaptureStep = 'FRONT' | 'RIGHT' | 'LEFT' | 'COMPLETED';
export type CaptureAngle = 'front' | 'right' | 'left';

export type CaptureState =
  | 'UNINITIALIZED'
  | 'INITIALIZING_CAMERA'
  | 'INITIALIZING_AI'
  | 'READY_SEARCHING'
  | 'ALIGNING'
  | 'HOLDING_STEADY'
  | 'CAPTURING'
  | 'SAVING_STEP'
  | 'REVIEW'
  | 'UPLOADING'
  | 'UPLOAD_SUCCESS'
  | 'ERROR';

export interface CaptureConfig {
  autoCapture: boolean;
  holdDurationMs: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  showMeshOverlay: boolean;
  showDebugHud: boolean;
  mirrorCamera: boolean;
  preferredCameraId?: string;
  targetQualityThreshold: number;
}

export interface ServerProcessedResponse {
  id: string;
  sessionId?: string;
  angle?: CaptureAngle;
  createdAt: string;
  originalFileName: string;
  originalUrl: string;
  optimizedJpegUrl: string;
  optimizedWebpUrl: string;
  portraitCroppedUrl: string;
  thumbnailUrl: string;
  stats: {
    width: number;
    height: number;
    channels: number;
    format: string;
    sizeBytes: number;
    meanLuminance: number;
    sharpnessIndex: number;
    aspectRatio: number;
  };
  passedValidation: boolean;
}

export interface CapturedFrame {
  id: string;
  sessionId?: string;
  angle?: CaptureAngle;
  timestamp: string;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  qualitySnapshot: FaceQualityResult;
  poseSnapshot: HeadPose;
  boxSnapshot?: PixelBoundingBox;
  serverResponse?: ServerProcessedResponse;
}

export interface MultiAngleSession {
  sessionId: string;
  startedAt: string;
  front: CapturedFrame | null;
  right: CapturedFrame | null;
  left: CapturedFrame | null;
  isComplete: boolean;
}

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  facingMode?: string;
}
