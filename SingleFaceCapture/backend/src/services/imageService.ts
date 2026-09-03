import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import {
  FaceBoundingBox,
  FacePoseMetrics,
  FaceQualityScores,
  ImageAnalysisStats,
  ProcessedCaptureOutput,
} from '../types';
import { getUploadDirectory } from '../utils/fileUtils';
import { logger } from '../utils/logger';

export class ImageService {
  private uploadDir: string;

  constructor() {
    this.uploadDir = getUploadDirectory();
  }

  /**
   * Detects presence of spectacles/glasses on the nose bridge & eye orbit region
   */
  public async detectGlasses(filePath: string): Promise<{ isWearingGlasses: boolean; edgeDensity: number }> {
    try {
      const metadata = await sharp(filePath).metadata();
      const width = metadata.width || 600;
      const height = metadata.height || 750;

      // Extract nose bridge and eye socket region (approx center 50% width, 26% to 44% height)
      const left = Math.round(width * 0.25);
      const top = Math.round(height * 0.26);
      const extractWidth = Math.round(width * 0.50);
      const extractHeight = Math.round(height * 0.18);

      const bridgeBuffer = await sharp(filePath)
        .extract({ left, top, width: extractWidth, height: extractHeight })
        .grayscale()
        .raw()
        .toBuffer();

      // Compute horizontal & vertical edge gradient energy on bridge region
      let edgeCount = 0;
      const w = extractWidth;
      const h = extractHeight;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const dy = Math.abs(bridgeBuffer[idx - w] - bridgeBuffer[idx + w]);
          const dx = Math.abs(bridgeBuffer[idx - 1] - bridgeBuffer[idx + 1]);
          if (dx + dy > 52) {
            edgeCount++;
          }
        }
      }

      const totalPixels = (w - 2) * (h - 2);
      const edgeRatio = totalPixels > 0 ? edgeCount / totalPixels : 0;
      const isWearingGlasses = edgeRatio > 0.085;

      return {
        isWearingGlasses,
        edgeDensity: Math.round(edgeRatio * 1000) / 10,
      };
    } catch (err) {
      logger.warn(`Glasses detection error: ${err}`);
      return { isWearingGlasses: false, edgeDensity: 0 };
    }
  }

  /**
   * Analyze image statistics (dimensions, channels, luminance, sharpness, glasses)
   */
  public async analyzeImage(filePath: string): Promise<ImageAnalysisStats> {
    const metadata = await sharp(filePath).metadata();
    const stats = await sharp(filePath).stats();
    const fileStats = fs.statSync(filePath);
    const glassesResult = await this.detectGlasses(filePath);

    const width = metadata.width || 0;
    const height = metadata.height || 0;
    const channels = metadata.channels || 3;
    const format = metadata.format || 'unknown';

    // Calculate mean luminance across color channels
    let meanLuminance = 0;
    if (stats.channels.length >= 3) {
      // Standard perceptual luminance formula: 0.299*R + 0.587*G + 0.114*B
      meanLuminance = Math.round(
        stats.channels[0].mean * 0.299 +
        stats.channels[1].mean * 0.587 +
        stats.channels[2].mean * 0.114
      );
    } else if (stats.channels.length > 0) {
      meanLuminance = Math.round(stats.channels[0].mean);
    }

    // Estimate sharpness from entropy & standard deviation of grayscale channel
    const grayscaleStats = await sharp(filePath).grayscale().stats();
    const stdev = grayscaleStats.channels[0]?.stdev || 0;
    const entropy = stats.entropy || 0;
    // Normalized sharpness heuristic score (0-100)
    const sharpnessIndex = Math.min(100, Math.round((stdev / 64) * 50 + entropy * 6.25));

    return {
      width,
      height,
      channels,
      format,
      sizeBytes: fileStats.size,
      meanLuminance,
      sharpnessIndex,
      isLandscape: width > height,
      aspectRatio: height > 0 ? parseFloat((width / height).toFixed(2)) : 1,
      isWearingGlasses: glassesResult.isWearingGlasses,
      glassesEdgeDensity: glassesResult.edgeDensity,
    };
  }

  /**
   * Process raw capture file into multiple optimized variants
   */
  public async processCapture(
    rawFilePath: string,
    originalFileName: string,
    clientQualityScores?: FaceQualityScores,
    clientPoseMetrics?: FacePoseMetrics,
    clientBox?: FaceBoundingBox,
    angle?: 'front' | 'right' | 'left',
    sessionId?: string
  ): Promise<ProcessedCaptureOutput> {
    const captureId = uuidv4();
    const timestamp = new Date().toISOString();
    const stats = await this.analyzeImage(rawFilePath);

    const jpegQuality = parseInt(process.env.JPEG_QUALITY || '92', 10);
    const webpQuality = parseInt(process.env.WEBP_QUALITY || '90', 10);

    const optJpegFilename = `opt_${captureId}.jpg`;
    const optWebpFilename = `opt_${captureId}.webp`;
    const portraitFilename = `portrait_${captureId}.webp`;
    const thumbFilename = `thumb_${captureId}.webp`;

    const optJpegPath = path.join(this.uploadDir, optJpegFilename);
    const optWebpPath = path.join(this.uploadDir, optWebpFilename);
    const portraitPath = path.join(this.uploadDir, portraitFilename);
    const thumbPath = path.join(this.uploadDir, thumbFilename);

    // 1. Generate optimized full-res JPEG (with auto-orient based on EXIF)
    await sharp(rawFilePath)
      .rotate()
      .jpeg({ quality: jpegQuality, progressive: true, mozjpeg: true })
      .toFile(optJpegPath);

    // 2. Generate optimized WebP
    await sharp(rawFilePath)
      .rotate()
      .webp({ quality: webpQuality, effort: 4 })
      .toFile(optWebpPath);

    // 3. Generate High-Fidelity 4:5 Portrait Variant (Direct 1:1 match with camera preview)
    await sharp(rawFilePath)
      .rotate()
      .resize({ width: 600, height: 750, fit: 'cover', position: 'center' })
      .webp({ quality: 92 })
      .toFile(portraitPath);

    // 4. Generate Thumbnail (240x240 square webp)
    await sharp(rawFilePath)
      .rotate()
      .resize({ width: 240, height: 240, fit: 'cover', position: 'entropy' })
      .webp({ quality: 80 })
      .toFile(thumbPath);

    const isWearingGlasses = clientQualityScores?.isWearingGlasses ?? stats.isWearingGlasses ?? false;
    const isOccluded = (clientQualityScores?.occlusionScore ?? 100) < 70;

    logger.info(`Processed capture ${captureId} successfully (raw size: ${stats.sizeBytes} bytes, glasses: ${isWearingGlasses}, occluded: ${isOccluded})`);

    const rawBasename = path.basename(rawFilePath);

    return {
      id: captureId,
      sessionId,
      angle,
      createdAt: timestamp,
      originalFileName,
      originalUrl: `/uploads/${rawBasename}`,
      optimizedJpegUrl: `/uploads/${optJpegFilename}`,
      optimizedWebpUrl: `/uploads/${optWebpFilename}`,
      portraitCroppedUrl: `/uploads/${portraitFilename}`,
      thumbnailUrl: `/uploads/${thumbFilename}`,
      stats,
      clientQualityScores,
      clientPoseMetrics,
      clientBox,
      isWearingGlasses,
      isOccluded,
      passedValidation: (clientQualityScores?.overallScore ?? stats.sharpnessIndex) >= 70 && !isOccluded,
    };
  }
}

export const imageService = new ImageService();
