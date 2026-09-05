import { faceCaptureRepository } from '../repositories/faceCaptureRepository';
import { userRepository } from '../repositories/userRepository';
import { CreateFaceCaptureResponse } from '../types/database';
import { logger } from '../utils/logger';

export interface ProcessFaceCaptureParams {
  userId: number | string;
  fileBuffer?: Buffer;
  mimeType?: string;
  fileSize?: number;
  base64Image?: string;
  qualityScore?: number | string;
  brightnessScore?: number | string;
  sharpnessScore?: number | string;
  locationMetadata?: {
    ipAddress: string;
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
  };
}

export class FaceCaptureService {
  private static ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  private static MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15MB

  /**
   * Store a single live face capture
   */
  public async storeFaceCapture(params: ProcessFaceCaptureParams): Promise<CreateFaceCaptureResponse> {
    const userIdNum = parseInt(params.userId.toString(), 10);
    if (isNaN(userIdNum) || userIdNum <= 0) {
      throw new Error('Valid userId is required');
    }

    // 1. Verify User Exists
    const user = await userRepository.findById(userIdNum);
    if (!user) {
      throw new Error(`User with ID ${userIdNum} does not exist`);
    }

    // 2. Resolve Image Base64, MIME Type & File Size
    let imageBase64 = '';
    let mimeType = params.mimeType || 'image/jpeg';
    let fileSize = params.fileSize || 0;

    if (params.fileBuffer) {
      if (params.fileBuffer.length > FaceCaptureService.MAX_FILE_SIZE_BYTES) {
        throw new Error('Face image exceeds maximum allowed size of 15MB');
      }
      if (params.mimeType && !FaceCaptureService.ALLOWED_MIME_TYPES.includes(params.mimeType.toLowerCase())) {
        throw new Error('Unsupported image format. Allowed formats: JPEG, PNG, WEBP');
      }
      imageBase64 = params.fileBuffer.toString('base64');
      fileSize = params.fileBuffer.length;
    } else if (params.base64Image) {
      let rawBase64 = params.base64Image;
      if (rawBase64.startsWith('data:')) {
        const matches = rawBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          mimeType = matches[1];
          rawBase64 = matches[2];
        }
      }
      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length > FaceCaptureService.MAX_FILE_SIZE_BYTES) {
        throw new Error('Face image exceeds maximum allowed size of 15MB');
      }
      imageBase64 = rawBase64;
      fileSize = buffer.length;
    } else {
      throw new Error('Face capture image is required');
    }

    // Parse scores
    const qualityScore = params.qualityScore !== undefined ? parseFloat(params.qualityScore.toString()) : undefined;
    const brightnessScore = params.brightnessScore !== undefined ? parseFloat(params.brightnessScore.toString()) : undefined;
    const sharpnessScore = params.sharpnessScore !== undefined ? parseFloat(params.sharpnessScore.toString()) : undefined;

    const loc = params.locationMetadata;

    // 3. Store in Repository with IP and Geo Location
    const faceCaptureId = await faceCaptureRepository.createFaceCapture({
      userId: userIdNum,
      imageBase64,
      mimeType,
      fileSize,
      qualityScore,
      brightnessScore,
      sharpnessScore,
      ipAddress: loc?.ipAddress,
      latitude: loc?.latitude ?? undefined,
      longitude: loc?.longitude ?? undefined,
      accuracyMeters: loc?.accuracyMeters ?? undefined,
      formattedAddress: loc?.formattedAddress ?? undefined,
      city: loc?.city ?? undefined,
      state: loc?.state ?? undefined,
      postalCode: loc?.postalCode ?? undefined,
      country: loc?.country ?? undefined,
      ispName: loc?.ispName ?? undefined,
      isVpnOrProxy: loc?.isVpnOrProxy ?? false,
    });

    logger.info(`Face capture stored successfully with ID: ${faceCaptureId} for user ID: ${userIdNum} (Geo: ${loc?.city || 'N/A'}, IP: ${loc?.ipAddress || 'N/A'})`);

    return {
      success: true,
      faceCaptureId,
      location: loc
        ? {
            ipAddress: loc.ipAddress,
            latitude: loc.latitude,
            longitude: loc.longitude,
            accuracyMeters: loc.accuracyMeters,
            formattedAddress: loc.formattedAddress,
            city: loc.city,
            state: loc.state,
            postalCode: loc.postalCode,
            country: loc.country,
            ispName: loc.ispName,
            isVpnOrProxy: loc.isVpnOrProxy,
          }
        : undefined,
      message: 'Face capture stored successfully',
    };
  }

  /**
   * Get face capture by ID
   */
  public async getFaceCaptureById(id: number) {
    const capture = await faceCaptureRepository.findById(id);
    if (!capture) {
      throw new Error(`Face capture with ID ${id} not found`);
    }
    return capture;
  }
}

export const faceCaptureService = new FaceCaptureService();
