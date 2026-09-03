import { LightingMetrics, PixelBoundingBox } from '../types/face';

export class LightingAnalyzer {
  private static offscreenCanvas: HTMLCanvasElement | null = null;
  private static offscreenCtx: CanvasRenderingContext2D | null = null;
  private static lastEvalTime = 0;
  private static lastMetrics: LightingMetrics = {
    meanLuminance: 128,
    isUnderexposed: false,
    isOverexposed: false,
    leftRightDiff: 0,
    isHarshShadow: false,
    score: 100,
  };

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.offscreenCanvas) {
      this.offscreenCanvas = document.createElement('canvas');
      this.offscreenCanvas.width = 48;
      this.offscreenCanvas.height = 48;
      this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true });
    }
    return this.offscreenCtx;
  }

  /**
   * Samples pixel luminance across the facial region to gauge lighting quality
   * Throttled to 250ms to keep mobile framerates at a smooth 60 FPS.
   */
  public static analyzeLighting(
    video: HTMLVideoElement,
    box?: PixelBoundingBox
  ): LightingMetrics {
    const now = performance.now();
    if (now - this.lastEvalTime < 250 && this.lastMetrics) {
      return this.lastMetrics;
    }
    this.lastEvalTime = now;

    if (!video || video.readyState < 2) {
      return this.lastMetrics;
    }

    const ctx = this.getContext();
    if (!ctx) return this.lastMetrics;

    const sampleW = 48;
    const sampleH = 48;

    let srcX = 0;
    let srcY = 0;
    let srcW = video.videoWidth;
    let srcH = video.videoHeight;

    if (box && box.width > 20 && box.height > 20) {
      const padX = box.width * 0.15;
      const padY = box.height * 0.15;
      srcX = Math.max(0, box.x + padX);
      srcY = Math.max(0, box.y + padY);
      srcW = Math.min(video.videoWidth - srcX, box.width - padX * 2);
      srcH = Math.min(video.videoHeight - srcY, box.height - padY * 2);
    }

    ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, sampleW, sampleH);

    let imageData: ImageData;
    try {
      imageData = ctx.getImageData(0, 0, sampleW, sampleH);
    } catch {
      return this.lastMetrics;
    }

    const data = imageData.data;
    const halfW = Math.floor(sampleW / 2);

    let totalLuminance = 0;
    let leftLuminance = 0;
    let rightLuminance = 0;
    let leftPixels = 0;
    let rightPixels = 0;

    for (let y = 0; y < sampleH; y += 2) {
      for (let x = 0; x < sampleW; x += 2) {
        const idx = (y * sampleW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        totalLuminance += lum;

        if (x < halfW) {
          leftLuminance += lum;
          leftPixels++;
        } else {
          rightLuminance += lum;
          rightPixels++;
        }
      }
    }

    const sampledCount = leftPixels + rightPixels || 1;
    const meanLuminance = Math.round(totalLuminance / sampledCount);
    const meanLeft = leftLuminance / (leftPixels || 1);
    const meanRight = rightLuminance / (rightPixels || 1);
    const leftRightDiff = Math.round(Math.abs(meanLeft - meanRight));

    const isUnderexposed = meanLuminance < 40;
    const isOverexposed = meanLuminance > 245;
    const isHarshShadow = leftRightDiff > 70;

    let score = 100;
    if (meanLuminance < 80) {
      score -= ((80 - meanLuminance) / 80) * 35;
    } else if (meanLuminance > 215) {
      score -= ((meanLuminance - 215) / 40) * 30;
    }

    if (leftRightDiff > 30) {
      score -= ((leftRightDiff - 30) / 60) * 30;
    }

    score = Math.max(0, Math.min(100, Math.round(score)));

    this.lastMetrics = {
      meanLuminance,
      isUnderexposed,
      isOverexposed,
      leftRightDiff,
      isHarshShadow,
      score,
    };

    return this.lastMetrics;
  }
}
