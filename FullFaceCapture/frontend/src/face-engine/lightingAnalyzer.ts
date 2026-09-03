import { LightingMetrics, PixelBoundingBox } from '../types/face';

export class LightingAnalyzer {
  private static offscreenCanvas: HTMLCanvasElement | null = null;
  private static offscreenCtx: CanvasRenderingContext2D | null = null;

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.offscreenCanvas) {
      this.offscreenCanvas = document.createElement('canvas');
      this.offscreenCanvas.width = 120;
      this.offscreenCanvas.height = 120;
      this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true });
    }
    return this.offscreenCtx;
  }

  /**
   * Samples pixel luminance across the facial region to gauge lighting quality
   */
  public static analyzeLighting(
    video: HTMLVideoElement,
    box?: PixelBoundingBox
  ): LightingMetrics {
    const defaultMetrics: LightingMetrics = {
      meanLuminance: 128,
      isUnderexposed: false,
      isOverexposed: false,
      leftRightDiff: 0,
      isHarshShadow: false,
      score: 100,
    };

    if (!video || video.readyState < 2) {
      return defaultMetrics;
    }

    const ctx = this.getContext();
    if (!ctx) return defaultMetrics;

    const sampleW = 60;
    const sampleH = 60;

    let srcX = 0;
    let srcY = 0;
    let srcW = video.videoWidth;
    let srcH = video.videoHeight;

    if (box && box.width > 20 && box.height > 20) {
      // Focus sampling on inner 70% of face box to avoid background lighting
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
      return defaultMetrics;
    }

    const data = imageData.data;
    const totalPixels = sampleW * sampleH;
    const halfW = Math.floor(sampleW / 2);

    let totalLuminance = 0;
    let leftLuminance = 0;
    let rightLuminance = 0;
    let leftPixels = 0;
    let rightPixels = 0;

    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        const idx = (y * sampleW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Perceived luminance formula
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

    const meanLuminance = Math.round(totalLuminance / totalPixels);
    const meanLeft = leftLuminance / (leftPixels || 1);
    const meanRight = rightLuminance / (rightPixels || 1);
    const leftRightDiff = Math.round(Math.abs(meanLeft - meanRight));

    const isUnderexposed = meanLuminance < 65;
    const isOverexposed = meanLuminance > 215;
    const isHarshShadow = leftRightDiff > 55;

    // Calculate score (100 is balanced, e.g. meanLuminance around 100-180 and leftRightDiff < 30)
    let score = 100;

    if (meanLuminance < 100) {
      score -= ((100 - meanLuminance) / 100) * 55;
    } else if (meanLuminance > 185) {
      score -= ((meanLuminance - 185) / 70) * 55;
    }

    if (leftRightDiff > 25) {
      score -= ((leftRightDiff - 25) / 60) * 35;
    }

    score = Math.max(0, Math.min(100, Math.round(score)));

    return {
      meanLuminance,
      isUnderexposed,
      isOverexposed,
      leftRightDiff,
      isHarshShadow,
      score,
    };
  }
}
