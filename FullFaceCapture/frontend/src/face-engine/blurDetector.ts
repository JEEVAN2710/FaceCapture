import { BlurMetrics, PixelBoundingBox } from '../types/face';

export class BlurDetector {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 100;
      this.canvas.height = 100;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Computes Laplacian variance on the facial crop to detect motion blur or defocus
   */
  public static evaluateSharpness(
    video: HTMLVideoElement,
    box?: PixelBoundingBox
  ): BlurMetrics {
    const defaultMetrics: BlurMetrics = {
      sharpnessScore: 85,
      isSharp: true,
      laplacianVariance: 250,
    };

    if (!video || video.readyState < 2) {
      return defaultMetrics;
    }

    const ctx = this.getContext();
    if (!ctx) return defaultMetrics;

    const sampleSize = 64;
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
      return defaultMetrics;
    }

    const pixels = imgData.data;
    const gray: number[] = new Array(sampleSize * sampleSize);

    // Convert to grayscale
    for (let i = 0; i < sampleSize * sampleSize; i++) {
      const p = i * 4;
      gray[i] = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
    }

    // Apply 3x3 Laplacian convolution
    const laplacian: number[] = [];
    let sum = 0;

    for (let y = 1; y < sampleSize - 1; y++) {
      for (let x = 1; x < sampleSize - 1; x++) {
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
      }
    }

    const n = laplacian.length;
    if (n === 0) return defaultMetrics;

    const mean = sum / n;
    let varianceSum = 0;
    for (let i = 0; i < n; i++) {
      varianceSum += (laplacian[i] - mean) ** 2;
    }
    const variance = varianceSum / n;

    // Variance mapping:
    // < 40 = Very blurry
    // 40 - 100 = Sub-optimal / slight blur
    // 100 - 300 = Clear / Sharp
    // > 300 = High definition crisp
    const sharpnessScore = Math.min(100, Math.max(0, Math.round((variance / 180) * 100)));
    const isSharp = sharpnessScore >= 32;

    return {
      sharpnessScore,
      isSharp,
      laplacianVariance: Math.round(variance),
    };
  }
}
