import { BlurMetrics, PixelBoundingBox } from '../types/face';

export class BlurDetector {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;
  private static lastEvalTime = 0;
  private static lastMetrics: BlurMetrics = {
    sharpnessScore: 85,
    isSharp: true,
    laplacianVariance: 250,
  };

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 64;
      this.canvas.height = 64;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Computes Laplacian variance on the facial crop to detect motion blur or defocus
   * Throttled to 250ms to preserve smooth 60 FPS mobile camera performance.
   */
  public static evaluateSharpness(
    video: HTMLVideoElement,
    box?: PixelBoundingBox
  ): BlurMetrics {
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

    const sampleSize = 48;
    let srcX = 0;
    let srcY = 0;
    let srcW = video.videoWidth;
    let srcH = video.videoHeight;

    if (box && box.width > 30 && box.height > 30) {
      srcX = Math.max(0, box.x);
      srcY = Math.max(0, box.y);
      srcW = Math.min(video.videoWidth - srcX, box.width);
      srcH = Math.min(video.videoHeight - srcY, box.height);
    }

    ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, sampleSize, sampleSize);

    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, sampleSize, sampleSize);
    } catch {
      return this.lastMetrics;
    }

    const pixels = imgData.data;
    const gray: number[] = new Array(sampleSize * sampleSize);

    for (let i = 0; i < sampleSize * sampleSize; i++) {
      const p = i * 4;
      gray[i] = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
    }

    let sum = 0;
    let lapCount = 0;
    const laplacian: number[] = [];

    for (let y = 1; y < sampleSize - 1; y += 2) {
      for (let x = 1; x < sampleSize - 1; x += 2) {
        const center = y * sampleSize + x;
        const top = (y - 1) * sampleSize + x;
        const bottom = (y + 1) * sampleSize + x;
        const left = y * sampleSize + (x - 1);
        const right = y * sampleSize + (x + 1);

        const val =
          gray[top] +
          gray[bottom] +
          gray[left] +
          gray[right] -
          4 * gray[center];

        laplacian.push(val);
        sum += val;
        lapCount++;
      }
    }

    if (lapCount === 0) return this.lastMetrics;

    const mean = sum / lapCount;
    let varianceSum = 0;
    for (let i = 0; i < lapCount; i++) {
      varianceSum += (laplacian[i] - mean) ** 2;
    }
    const variance = varianceSum / lapCount;

    const sharpnessScore = Math.min(100, Math.max(0, Math.round((variance / 150) * 100)));
    const isSharp = sharpnessScore >= 28;

    this.lastMetrics = {
      sharpnessScore,
      isSharp,
      laplacianVariance: Math.round(variance),
    };

    return this.lastMetrics;
  }
}
