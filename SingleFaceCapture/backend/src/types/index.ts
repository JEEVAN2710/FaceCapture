export type CaptureAngle = 'front' | 'right' | 'left';

export interface FaceBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FacePoseMetrics {
  yaw: number;
  pitch: number;
  roll: number;
}

export interface FaceQualityScores {
  centeringScore: number;
  distanceScore: number;
  poseScore: number;
  lightingScore: number;
  sharpnessScore: number;
  overallScore: number;
  occlusionScore?: number;
  isWearingGlasses?: boolean;
}

export interface ImageAnalysisStats {
  width: number;
  height: number;
  channels: number;
  format: string;
  sizeBytes: number;
  meanLuminance: number;
  sharpnessIndex: number;
  isLandscape: boolean;
  aspectRatio: number;
  isWearingGlasses?: boolean;
  glassesEdgeDensity?: number;
}

export interface ProcessedCaptureOutput {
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
  stats: ImageAnalysisStats;
  clientQualityScores?: FaceQualityScores;
  clientPoseMetrics?: FacePoseMetrics;
  clientBox?: FaceBoundingBox;
  isWearingGlasses?: boolean;
  isOccluded?: boolean;
  passedValidation: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface UploadPayloadMetadata {
  sessionId?: string;
  angle?: CaptureAngle;
  qualityScores?: string; // JSON string from multipart form
  poseMetrics?: string;
  boundingBox?: string;
}
