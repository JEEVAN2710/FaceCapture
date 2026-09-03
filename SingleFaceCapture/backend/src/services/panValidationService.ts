import { createWorker } from 'tesseract.js';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { ImageEnhancerService } from './imageEnhancerService';

export interface PanValidationResult {
  isValidPan: boolean;
  detectedPanNumber?: string;
  detectedKeywords: string[];
  rawText: string;
  rejectionReason?: string;
  correctOrientationAngle?: number; // 0, 90, 180, 270
  uprightImageBuffer?: Buffer;
}

export class PanValidationService {
  private static worker: any = null;
  private static isInitializing = false;

  private static async getWorker() {
    if (!this.worker && !this.isInitializing) {
      this.isInitializing = true;
      try {
        const worker = await createWorker('eng');
        this.worker = worker;
        logger.info('Tesseract OCR worker initialized for PAN card document verification');
      } catch (err: any) {
        logger.error(`Error initializing OCR worker: ${err.message}`);
      } finally {
        this.isInitializing = false;
      }
    }
    return this.worker;
  }

  private static evaluateOcrText(rawText: string): {
    isValid: boolean;
    isFullA4Page: boolean;
    detectedKeywords: string[];
    detectedPanNumber?: string;
  } {
    const upperText = rawText.toUpperCase().replace(/[^A-Z0-9\s/.-]/g, ' ');

    const panKeywords = [
      'INCOME TAX',
      'INCOMETAX',
      'INCOME',
      'TAX DEPARTMENT',
      'GOVT OF INDIA',
      'GOVT. OF INDIA',
      'GOVERNMENT OF INDIA',
      'PERMANENT ACCOUNT NUMBER',
      'PERMANENT ACCOUNT',
      'ACCOUNT NUMBER',
      'PAN CARD',
      'FATHER',
      'NAME',
      'DATE OF BIRTH',
      'DOB',
      'SIGNATURE',
    ];

    const detectedKeywords: string[] = [];
    for (const kw of panKeywords) {
      if (upperText.includes(kw)) {
        detectedKeywords.push(kw);
      }
    }

    const panRegex = /[A-Z]{5}[0-9]{4}[A-Z]{1}/;
    const panMatch = upperText.match(panRegex);
    const detectedPanNumber = panMatch ? panMatch[0] : undefined;

    const hasCorePanHeader =
      upperText.includes('INCOME') ||
      upperText.includes('TAX') ||
      upperText.includes('GOVT') ||
      upperText.includes('INDIA') ||
      upperText.includes('PERMANENT') ||
      upperText.includes('ACCOUNT');

    const isValid = (!!detectedPanNumber && hasCorePanHeader) || detectedKeywords.length >= 2;

    // Check for Full A4 Page / Letter document indicators
    const fullPageKeywords = [
      'ACKNOWLEDGEMENT',
      'INSTRUCTIONS',
      'DEAR TAXPAYER',
      'APPLICATION FOR',
      'FORM 49A',
      'CUT ALONG',
      'FOLD HERE',
      'PRINT THIS PAGE',
      'TERMS AND CONDITIONS',
      'TAX INVOICE',
      'NSDL E-GOVERNANCE',
      'PROTEAN E-GOV',
    ];

    let hasFullPageKeywords = false;
    for (const fpk of fullPageKeywords) {
      if (upperText.includes(fpk)) {
        hasFullPageKeywords = true;
        break;
      }
    }

    const wordCount = upperText.split(/\s+/).filter(Boolean).length;
    const isFullA4Page = hasFullPageKeywords || wordCount > 110;

    return {
      isValid,
      isFullA4Page,
      detectedKeywords,
      detectedPanNumber,
    };
  }

  /**
   * Validates whether an uploaded document image is an official Government of India PAN Card.
   * Features Multi-Angle Auto-Orientation Search (0°, 90°, 180°, 270°) to support rotated uploads!
   */
  public static async validatePanDocument(imageBuffer: Buffer): Promise<PanValidationResult> {
    try {
      const worker = await this.getWorker();
      if (!worker) {
        return {
          isValidPan: true,
          detectedKeywords: ['OCR_BYPASS'],
          rawText: '',
          uprightImageBuffer: imageBuffer,
        };
      }

      // Preprocess image with EXIF auto-rotation
      const baseBuffer = await sharp(imageBuffer).rotate().toBuffer();
      const enhancedBuffer = await ImageEnhancerService.enhanceDocumentImage(baseBuffer);

      // 1. Try default upright angle (0°) first
      const ocr0 = await worker.recognize(enhancedBuffer);
      const res0 = this.evaluateOcrText(ocr0.data.text || '');

      if (res0.isFullA4Page) {
        logger.warn('Full A4 page document detected. Rejecting and requesting card size photo.');
        return {
          isValidPan: false,
          detectedKeywords: res0.detectedKeywords,
          rawText: ocr0.data.text || '',
          rejectionReason:
            'Please upload a card size PAN (close-up photo of your physical PAN card), not a full A4 page document.',
        };
      }

      if (res0.isValid) {
        logger.info(`PAN card verified at standard 0° orientation (Found: ${res0.detectedKeywords.join(', ')})`);
        return {
          isValidPan: true,
          detectedPanNumber: res0.detectedPanNumber,
          detectedKeywords: res0.detectedKeywords,
          rawText: ocr0.data.text || '',
          correctOrientationAngle: 0,
          uprightImageBuffer: baseBuffer,
        };
      }

      // 2. If 0° didn't match, test alternative rotation angles [90°, 270°, 180°]
      const rotationAngles = [90, 270, 180];
      for (const angle of rotationAngles) {
        try {
          const rotatedEnhanced = await sharp(enhancedBuffer).rotate(angle).toBuffer();
          const rotatedBase = await sharp(baseBuffer).rotate(angle).toBuffer();

          const ocrRot = await worker.recognize(rotatedEnhanced);
          const resRot = this.evaluateOcrText(ocrRot.data.text || '');

          if (resRot.isFullA4Page) {
            logger.warn('Full A4 page document detected on rotation. Rejecting and requesting card size photo.');
            return {
              isValidPan: false,
              detectedKeywords: resRot.detectedKeywords,
              rawText: ocrRot.data.text || '',
              rejectionReason:
                'Please upload a card size PAN (close-up photo of your physical PAN card), not a full A4 page document.',
            };
          }

          if (resRot.isValid) {
            logger.info(
              `PAN card detected with ${angle}° rotation! Auto-orienting to upright position (Found: ${resRot.detectedKeywords.join(', ')})`
            );
            return {
              isValidPan: true,
              detectedPanNumber: resRot.detectedPanNumber,
              detectedKeywords: resRot.detectedKeywords,
              rawText: ocrRot.data.text || '',
              correctOrientationAngle: angle,
              uprightImageBuffer: rotatedBase,
            };
          }
        } catch (rotErr: any) {
          logger.warn(`Rotation check at ${angle}° failed: ${rotErr.message}`);
        }
      }

      // If no orientation matched valid PAN card keywords/regex
      return {
        isValidPan: false,
        detectedKeywords: res0.detectedKeywords,
        rawText: ocr0.data.text || '',
        rejectionReason:
          'Invalid Document: The uploaded image is not recognized as an official Government of India PAN Card. Please upload a clear photo or scan of your PAN card.',
      };
    } catch (err: any) {
      logger.warn(`PAN OCR validation error: ${err.message}. Permitting fallback.`);
      return {
        isValidPan: true,
        detectedKeywords: ['OCR_ERROR_FALLBACK'],
        rawText: '',
        uprightImageBuffer: imageBuffer,
      };
    }
  }
}
