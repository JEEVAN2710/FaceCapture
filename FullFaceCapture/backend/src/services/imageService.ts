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
   * Analyze image statistics (dimensions, channels, luminance, sharpness)
   */
  public async analyzeImage(filePath: string): Promise<ImageAnalysisStats> {
    const metadata = await sharp(filePath).metadata();
    const stats = await sharp(filePath).stats();
    const fileStats = fs.statSync(filePath);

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

    // 3. Generate Face/Portrait Crop
    if (clientBox && clientBox.width > 0 && clientBox.height > 0 && stats.width > 0 && stats.height > 0) {
      // Calculate face crop area with 40% margin for portrait aesthetics
      const marginX = clientBox.width * 0.4;
      const marginY = clientBox.height * 0.5;

      let left = Math.max(0, Math.round(clientBox.x - marginX));
      let top = Math.max(0, Math.round(clientBox.y - marginY * 0.8));
      let width = Math.min(stats.width - left, Math.round(clientBox.width + marginX * 2));
      let height = Math.min(stats.height - top, Math.round(clientBox.height + marginY * 2));

      // Make portrait aspect ratio (approx 4:5 or 3:4)
      const targetRatio = 0.8; // width / height
      if (width / height > targetRatio) {
        // Too wide, increase height if possible
        const idealHeight = Math.round(width / targetRatio);
        if (top + idealHeight <= stats.height) {
          height = idealHeight;
        }
      } else {
        // Too tall, increase width if possible
        const idealWidth = Math.round(height * targetRatio);
        if (left + idealWidth <= stats.width) {
          width = idealWidth;
        }
      }

      await sharp(rawFilePath)
        .rotate()
        .extract({ left, top, width, height })
        .resize({ width: 600, height: 750, fit: 'cover', position: 'center' })
        .webp({ quality: 92 })
        .toFile(portraitPath);
    } else {
      // Fallback center-weighted portrait crop
      await sharp(rawFilePath)
        .rotate()
        .resize({ width: 600, height: 750, fit: 'cover', position: 'attention' })
        .webp({ quality: 92 })
        .toFile(portraitPath);
    }

    // 4. Generate Thumbnail (240x240 square webp)
    await sharp(rawFilePath)
      .rotate()
      .resize({ width: 240, height: 240, fit: 'cover', position: 'entropy' })
      .webp({ quality: 80 })
      .toFile(thumbPath);

    logger.info(`Processed capture ${captureId} successfully (raw size: ${stats.sizeBytes} bytes)`);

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
      passedValidation: (clientQualityScores?.overallScore ?? stats.sharpnessIndex) >= 70,
    };
  }
}

export const imageService = new ImageService();
