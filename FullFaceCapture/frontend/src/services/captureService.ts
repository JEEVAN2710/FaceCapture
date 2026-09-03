import { apiClient } from './apiClient';
import {
  FaceQualityResult,
  HeadPose,
  PixelBoundingBox,
} from '../types/face';
import { CaptureAngle, ServerProcessedResponse } from '../types/capture';

export interface HistoryResponse {
  items: ServerProcessedResponse[];
  total: number;
}

export class CaptureService {
  /**
   * Upload captured image blob with quality telemetry, angle, and session
   */
  public async uploadCapture(
    imageBlob: Blob,
    filename: string,
    quality: FaceQualityResult,
    pose: HeadPose,
    box?: PixelBoundingBox,
    angle?: CaptureAngle,
    sessionId?: string
  ): Promise<ServerProcessedResponse> {
    const formData = new FormData();
    formData.append('image', imageBlob, filename);

    if (angle) {
      formData.append('angle', angle);
    }
    if (sessionId) {
      formData.append('sessionId', sessionId);
    }

    // Attach quality scores
    formData.append(
      'qualityScores',
      JSON.stringify({
        centeringScore: quality.position.centeringScore,
        distanceScore: quality.position.distanceScore,
        poseScore: pose.overallPoseScore,
        lightingScore: quality.lighting.score,
        sharpnessScore: quality.sharpness.sharpnessScore,
        overallScore: quality.overallQualityScore,
      })
    );

    // Attach pose metrics
    formData.append(
      'poseMetrics',
      JSON.stringify({
        yaw: pose.yaw,
        pitch: pose.pitch,
        roll: pose.roll,
      })
    );

    // Attach face bounding box
    if (box) {
      formData.append('boundingBox', JSON.stringify(box));
    }

    const response = await apiClient.postFormData<ServerProcessedResponse>(
      '/api/capture/upload',
      formData
    );

    if (!response.data) {
      throw new Error(response.error || 'Server did not return processed capture data.');
    }

    return response.data;
  }

  /**
   * Fetch recent capture records
   */
  public async getHistory(limit = 30): Promise<HistoryResponse> {
    const response = await apiClient.get<HistoryResponse>(`/api/capture/history?limit=${limit}`);
    return response.data || { items: [], total: 0 };
  }

  /**
   * Delete capture record by ID
   */
  public async deleteCapture(id: string): Promise<void> {
    await apiClient.delete(`/api/capture/${id}`);
  }

  /**
   * Health check for backend service
   */
  public async checkHealth(): Promise<boolean> {
    try {
      const res = await apiClient.get<{ status: string }>('/api/health');
      return res.data?.status === 'healthy';
    } catch {
      return false;
    }
  }
}

export const captureService = new CaptureService();
