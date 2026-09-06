import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

export interface PhoneDetectionResult {
  isPhoneDetected: boolean;
  confidence: number;
  label?: string;
  bbox?: [number, number, number, number]; // [x, y, width, height]
}

export class PhoneDetector {
  private static model: cocoSsd.ObjectDetection | null = null;
  private static isLoading = false;
  private static isDetecting = false;
  private static detectionHistory: boolean[] = [];
  private static lastResult: PhoneDetectionResult = {
    isPhoneDetected: false,
    confidence: 0,
  };
  private static lastCheckTime = 0;
  private static readonly CHECK_INTERVAL_MS = 250;

  /**
   * Initializes the lightweight MobileNet COCO-SSD model for real-time device / phone detection
   */
  public static async init(): Promise<void> {
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    if (isMobileDevice || this.model || this.isLoading) return;
    this.isLoading = true;

    try {
      await tf.ready();
      // Load fast lite mobilenet model for optimal real-time performance
      this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      console.log('📱 Phone / Screen Device Object Detection Model loaded successfully');
    } catch (err) {
      console.warn('Could not load COCO-SSD Phone Detector:', err);
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Analyzes video frame for handheld mobile phones, screens, and tablet devices in the camera frame
   */
  public static async detectDevices(video: HTMLVideoElement): Promise<PhoneDetectionResult> {
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    if (isMobileDevice) {
      this.lastResult = { isPhoneDetected: false, confidence: 0 };
      return this.lastResult;
    }

    if (!this.model) {
      if (!this.isLoading) {
        this.init();
      }
      return this.lastResult;
    }

    const now = performance.now();
    if (now - this.lastCheckTime < this.CHECK_INTERVAL_MS || this.isDetecting) {
      return this.lastResult;
    }

    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return this.lastResult;
    }

    this.isDetecting = true;
    this.lastCheckTime = now;

    try {
      const predictions = await this.model.detect(video, 10, 0.18);
      const vidW = video.videoWidth;
      const vidH = video.videoHeight;

      // Target device classes for phone / screen spoofing
      const TARGET_DEVICE_CLASSES = ['cell phone', 'remote', 'laptop', 'tv', 'tablet', 'electronic device', 'book'];

      const phoneDetection = predictions.find((p) => {
        const className = p.class.toLowerCase();
        if (!TARGET_DEVICE_CLASSES.includes(className)) return false;
        if (p.score < 0.20) return false;

        const [x, y, w, h] = p.bbox;
        const centerX = x + w / 2;
        const centerY = y + h / 2;

        // Device must be visible in central camera area (not extreme borders)
        const isInFieldOfView =
          centerX > vidW * 0.05 &&
          centerX < vidW * 0.95 &&
          centerY > vidH * 0.05 &&
          centerY < vidH * 0.95;

        return isInFieldOfView;
      });

      const isFramePositive = !!phoneDetection;
      this.detectionHistory.push(isFramePositive);
      if (this.detectionHistory.length > 4) {
        this.detectionHistory.shift();
      }

      // Fast 1-positive frame trigger (instantly blocks phone screens)
      const positiveCount = this.detectionHistory.filter(Boolean).length;
      const isConfirmed = positiveCount >= 1;

      if (isConfirmed && phoneDetection) {
        this.lastResult = {
          isPhoneDetected: true,
          confidence: Math.round(phoneDetection.score * 100),
          label: phoneDetection.class === 'cell phone' ? 'Smartphone' : 'Digital Screen / Device',
          bbox: phoneDetection.bbox as [number, number, number, number],
        };
      } else if (!isConfirmed) {
        this.lastResult = {
          isPhoneDetected: false,
          confidence: 0,
        };
      }
    } catch (err) {
      console.warn('Device detection error:', err);
    } finally {
      this.isDetecting = false;
    }

    return this.lastResult;
  }

  public static getLatestResult(): PhoneDetectionResult {
    return this.lastResult;
  }

  public static reset(): void {
    this.detectionHistory = [];
    this.lastResult = {
      isPhoneDetected: false,
      confidence: 0,
    };
    this.lastCheckTime = 0;
  }
}
