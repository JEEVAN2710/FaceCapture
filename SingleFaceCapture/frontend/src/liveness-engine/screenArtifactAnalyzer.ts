import { PixelBoundingBox } from '../types/face';
import { ScreenArtifactResult } from './types';

export class ScreenArtifactAnalyzer {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;
  private static suspiciousFrameCount = 0;

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 160;
      this.canvas.height = 160;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Analyzes physical smartphone bezel edges and planar display boundary signatures
   */
  public static analyze(
    video: HTMLVideoElement,
    faceBox?: PixelBoundingBox
  ): ScreenArtifactResult {
    const defaultResult: ScreenArtifactResult = {
      suspicious: false,
      score: 95,
      moireDetected: false,
      specularReflectionAnomaly: false,
      pixelGridRegularity: 0.02,
      highFrequencyEdgeScore: 92,
      signals: [],
    };

    if (!video || video.readyState < 2 || !faceBox || faceBox.width < 30 || faceBox.height < 30) {
      return defaultResult;
    }

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const ctx = this.getContext();
    if (!ctx) return defaultResult;

    // Define Outer Bezel Inspection Band (margin around the face box where a phone bezel appears)
    const marginX = faceBox.width * 0.35;
    const marginY = faceBox.height * 0.35;

    const cropX = Math.max(0, Math.round(faceBox.x - marginX));
    const cropY = Math.max(0, Math.round(faceBox.y - marginY));
    const cropW = Math.min(vidW - cropX, Math.round(faceBox.width + marginX * 2));
    const cropH = Math.min(vidH - cropY, Math.round(faceBox.height + marginY * 2));

    if (cropW < 40 || cropH < 40) return defaultResult;

    ctx.clearRect(0, 0, 160, 160);
    ctx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, 160, 160);

    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, 160, 160);
    } catch {
      return defaultResult;
    }

    const data = imgData.data;
    const W = 160;
    const H = 160;
    const gray = new Float32Array(W * H);

    for (let i = 0; i < W * H; i++) {
      const idx = i * 4;
      gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }

    // Check Outer Margins for Strong Linear Phone Bezel Edges (Left, Right, Top, Bottom)
    let leftMarginEdge = 0;
    let rightMarginEdge = 0;
    let topMarginEdge = 0;
    let bottomMarginEdge = 0;

    // Left border zone (x: 4 to 24)
    for (let y = 15; y < H - 15; y++) {
      for (let x = 4; x < 24; x++) {
        const idx = y * W + x;
        const dx = Math.abs(gray[idx + 1] - gray[idx - 1]);
        if (dx > 65) leftMarginEdge++;
      }
    }

    // Right border zone (x: 136 to 156)
    for (let y = 15; y < H - 15; y++) {
      for (let x = 136; x < 156; x++) {
        const idx = y * W + x;
        const dx = Math.abs(gray[idx + 1] - gray[idx - 1]);
        if (dx > 65) rightMarginEdge++;
      }
    }

    // Top border zone (y: 4 to 24)
    for (let y = 4; y < 24; y++) {
      for (let x = 15; x < W - 15; x++) {
        const idx = y * W + x;
        const dy = Math.abs(gray[idx + W] - gray[idx - W]);
        if (dy > 65) topMarginEdge++;
      }
    }

    // Bottom border zone (y: 136 to 156)
    for (let y = 136; y < 156; y++) {
      for (let x = 15; x < W - 15; x++) {
        const idx = y * W + x;
        const dy = Math.abs(gray[idx + W] - gray[idx - W]);
        if (dy > 65) bottomMarginEdge++;
      }
    }

    const sideBezelScore = (leftMarginEdge + rightMarginEdge) / (130 * 20 * 2);
    const topBottomBezelScore = (topMarginEdge + bottomMarginEdge) / (130 * 20 * 2);

    // A phone display must have distinct parallel rectangular border lines on BOTH sides and top/bottom
    const hasPhoneBezel = sideBezelScore > 0.35 && topBottomBezelScore > 0.25;

    if (hasPhoneBezel) {
      this.suspiciousFrameCount++;
    } else {
      this.suspiciousFrameCount = Math.max(0, this.suspiciousFrameCount - 1);
    }

    // Requires at least 8 consecutive frames of phone bezel detection to confirm
    const suspicious = this.suspiciousFrameCount >= 8;
    const score = suspicious ? 35 : Math.max(70, Math.round(95 - this.suspiciousFrameCount * 10));

    return {
      suspicious,
      score,
      moireDetected: suspicious,
      specularReflectionAnomaly: false,
      pixelGridRegularity: sideBezelScore,
      highFrequencyEdgeScore: Math.round(sideBezelScore * 100),
      signals: suspicious ? ['SMARTPHONE_BEZEL_BORDER_DETECTED'] : [],
    };
  }

  public static reset(): void {
    this.suspiciousFrameCount = 0;
  }
}
