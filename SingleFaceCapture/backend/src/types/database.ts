import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export interface UserRow extends RowDataPacket {
  id: number;
  full_name: string;
  email: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface PanDocumentRow extends RowDataPacket {
  id: number;
  user_id: number;
  pan_number: string;
  pan_name: string | null;
  pan_image_base64: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: Date;
}

export interface FaceCaptureRow extends RowDataPacket {
  id: number;
  user_id: number;
  image_base64: string;
  mime_type: string | null;
  file_size: number | null;
  quality_score: number | null;
  brightness_score: number | null;
  sharpness_score: number | null;
  created_at: Date;
}

export type VerificationStatus = 'PENDING' | 'PROCESSING' | 'MATCHED' | 'NOT_MATCHED' | 'FAILED';

export interface FaceVerificationRow extends RowDataPacket {
  id: number;
  user_id: number;
  pan_document_id: number;
  face_capture_id: number;
  match_score: number | null;
  threshold: number | null;
  matched: number; // MySQL tinyint (0 or 1)
  status: VerificationStatus;
  failure_reason: string | null;
  created_at: Date;
}

// Request & Response DTOs
export interface CreateUserDto {
  fullName: string;
  email?: string;
}

export interface CreateUserResponse {
  success: boolean;
  userId: number;
  message?: string;
}

export interface UploadPanDto {
  userId: number;
  panNumber: string;
  panName: string;
  panImageBase64: string;
  mimeType?: string;
  fileSize?: number;
}

export interface UploadPanResponse {
  success: boolean;
  panDocumentId: number;
  panImageBase64?: string;
  panCroppedFace?: string;
  message?: string;
}

export interface CreateFaceCaptureDto {
  userId: number;
  imageBase64: string;
  mimeType?: string;
  fileSize?: number;
  qualityScore?: number;
  brightnessScore?: number;
  sharpnessScore?: number;
}

export interface CreateFaceCaptureResponse {
  success: boolean;
  faceCaptureId: number;
  message?: string;
}

export interface CreateVerificationDto {
  userId: number;
  panDocumentId: number;
  faceCaptureId: number;
}

export interface CreateVerificationResponse {
  success: boolean;
  verificationId: number;
  status: VerificationStatus;
  message?: string;
}
