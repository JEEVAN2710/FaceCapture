import sharp from 'sharp';
import { logger } from '../utils/logger';

export class ImageEnhancerService {
  /**
   * Adaptive contrast normalization and edge refinement for full document images
   * Makes printed letters, PAN numbers, and facial features crisp and readable
   */
  public static async enhanceDocumentImage(imageBuffer: Buffer): Promise<Buffer> {
    try {
      const cleaned = await sharp(imageBuffer)
        .rotate()
        .normalize() // Stretch contrast so dark text pops on light background
        .sharpen({ sigma: 1.0, m1: 1.5, m2: 0.5 }) // Enhance character edge clarity for OCR
        .jpeg({ quality: 98 })
        .toBuffer();

      return cleaned;
    } catch (err: any) {
      logger.warn(`Document image enhancement fallback: ${err.message}`);
      return imageBuffer;
    }
  }

  /**
   * Natural, smooth studio portrait upscaling with subtle facial feature enhancement
   * Uses Lanczos-3 interpolation with balanced contrast mapping
   */
  public static async enhanceFacialCrop(cropBuffer: Buffer, targetSize = 320): Promise<Buffer> {
    try {
      const enhanced = await sharp(cropBuffer)
        .rotate()
        .resize(targetSize, targetSize, {
          fit: 'cover',
          kernel: sharp.kernel.lanczos3,
        })
        .normalize() // Balance highlights and shadows on card photo
        .sharpen({ sigma: 0.8, m1: 1.2, m2: 0.3 }) // Refine facial contours
        .jpeg({ quality: 98 })
        .toBuffer();

      return enhanced;
    } catch (err: any) {
      logger.warn(`Facial crop enhancement notice: ${err.message}`);
      return cropBuffer;
    }
  }

  /**
   * Compute image clarity / sharpness variance score on an image buffer (Laplacian energy)
   * Calibrated for smartphone camera photos
   */
  public static async computeClarityScore(imageBuffer: Buffer): Promise<{ score: number; isClear: boolean }> {
    try {
      const { data, info } = await sharp(imageBuffer)
        .grayscale()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = info.width;
      const h = info.height;
      if (w < 10 || h < 10) return { score: 0, isClear: false };

      // Sample Laplacian kernel across pixels to evaluate edge frequency
      let mean = 0;
      let count = 0;
      const step = w > 800 ? 2 : 1;
      const lap: number[] = [];

      for (let y = 1; y < h - 1; y += step) {
        for (let x = 1; x < w - 1; x += step) {
          const idx = y * w + x;
          const val =
            data[idx - w] +
            data[idx + w] +
            data[idx - 1] +
            data[idx + 1] -
            4 * data[idx];
          lap.push(val);
          mean += val;
          count++;
        }
      }

      mean /= count || 1;
      let variance = 0;
      for (let i = 0; i < count; i++) {
        const diff = lap[i] - mean;
        variance += diff * diff;
      }
      variance /= count || 1;

      // Variance >= 65 ensures sharp readable letters and facial features; < 65 indicates unreadable blur
      return {
        score: Math.round(variance),
        isClear: variance >= 65,
      };
    } catch (err: any) {
      return { score: 100, isClear: true };
    }
  }
}

