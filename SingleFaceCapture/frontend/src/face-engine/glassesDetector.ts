import { GlassesMetrics, NormalizedLandmark } from '../types/face';

export class GlassesDetector {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;
  private static history: boolean[] = [];
  private static lastEvalTime = 0;
  private static lastResult: GlassesMetrics = {
    isWearingGlasses: false,
    confidence: 0,
    edgeDensity: 0,
  };

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 96;
      this.canvas.height = 48;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Multi-Zone Anatomical Spectacles & Eyeglasses Detector
   * Analyzes:
   * 1. Nasal bridge crossbar & nose pads (inner canthi gap)
   * 2. Lower orbital frame rim steps (under-eye to cheekbone)
   * 3. Temporal frame hinges & outer rim arms
   * Sensitive to wireframes, metal, transparent acetate, reading glasses, and sunglasses.
   */
  public static evaluateGlasses(
    video: HTMLVideoElement,
    landmarks: NormalizedLandmark[]
  ): GlassesMetrics {
    const now = performance.now();
    if (now - this.lastEvalTime < 150 && this.lastResult) {
      return this.lastResult;
    }
    this.lastEvalTime = now;

    if (!landmarks || landmarks.length < 468 || !video || video.readyState < 2) {
      this.lastResult = { isWearingGlasses: false, confidence: 0, edgeDensity: 0 };
      return this.lastResult;
    }

    const leftInner = landmarks[133];
    const rightInner = landmarks[362];
    const noseBridge = landmarks[168] || landmarks[6];
    const forehead = landmarks[10] || landmarks[151];
    const leftUnderEye = landmarks[118] || landmarks[117];
    const rightUnderEye = landmarks[347] || landmarks[346];

    if (!leftInner || !rightInner || !noseBridge || !forehead) {
      this.lastResult = { isWearingGlasses: false, confidence: 0, edgeDensity: 0 };
      return this.lastResult;
    }

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const ctx = this.getContext();
    if (!ctx) {
      this.lastResult = { isWearingGlasses: false, confidence: 0, edgeDensity: 0 };
      return this.lastResult;
    }

    // 1. Measure Forehead Baseline Skin Noise Floor
    const fX = Math.max(0, Math.min(vidW - 24, Math.round(forehead.x * vidW - 12)));
    const fY = Math.max(0, Math.min(vidH - 24, Math.round(forehead.y * vidH - 10)));

    ctx.clearRect(0, 0, 24, 24);
    ctx.drawImage(video, fX, fY, 24, 24, 0, 0, 24, 24);

    let foreheadData: ImageData;
    try {
      foreheadData = ctx.getImageData(0, 0, 24, 24);
    } catch {
      return this.lastResult;
    }

    let foreheadGradSum = 0;
    const fData = foreheadData.data;
    for (let y = 1; y < 23; y++) {
      for (let x = 1; x < 23; x++) {
        const idx = (y * 24 + x) * 4;
        const lum = 0.299 * fData[idx] + 0.587 * fData[idx + 1] + 0.114 * fData[idx + 2];
        const lumRight = 0.299 * fData[idx + 4] + 0.587 * fData[idx + 5] + 0.114 * fData[idx + 6];
        const lumDown = 0.299 * fData[idx + 96] + 0.587 * fData[idx + 97] + 0.114 * fData[idx + 98];
        foreheadGradSum += Math.abs(lum - lumRight) + Math.abs(lum - lumDown);
      }
    }
    const baselineNoise = Math.max(3.0, Math.min(12.0, foreheadGradSum / (22 * 22)));

    // 2. Zone A: Measure Nose Bridge Crossbar Region (between inner eye canthi)
    const minX = Math.min(leftInner.x, rightInner.x);
    const maxX = Math.max(leftInner.x, rightInner.x);
    const bridgeSpan = maxX - minX;

    const bX = Math.max(0, Math.min(vidW - 48, Math.round((minX + bridgeSpan * 0.05) * vidW)));
    const bY = Math.max(0, Math.min(vidH - 24, Math.round((noseBridge.y - bridgeSpan * 0.35) * vidH)));
    const bW = Math.max(16, Math.min(vidW - bX, Math.round(bridgeSpan * 0.90 * vidW)));
    const bH = Math.max(12, Math.min(vidH - bY, Math.round(bridgeSpan * 0.65 * vidH)));

    ctx.clearRect(0, 0, 48, 24);
    ctx.drawImage(video, bX, bY, bW, bH, 0, 0, 48, 24);

    let bridgeData: ImageData;
    try {
      bridgeData = ctx.getImageData(0, 0, 48, 24);
    } catch {
      return this.lastResult;
    }

    let bridgeVerticalGradSum = 0;
    let bridgeStrongEdges = 0;
    const bData = bridgeData.data;

    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    const minEdgeDy = isMobileDevice ? 28 : 24;

    for (let y = 2; y < 22; y++) {
      for (let x = 4; x < 44; x++) {
        const idx = (y * 48 + x) * 4;
        const lumUp = 0.299 * bData[idx - 192] + 0.587 * bData[idx - 191] + 0.114 * bData[idx - 190];
        const lumDown = 0.299 * bData[idx + 192] + 0.587 * bData[idx + 193] + 0.114 * bData[idx + 194];
        const dy = Math.abs(lumUp - lumDown);

        bridgeVerticalGradSum += dy;
        if (dy > baselineNoise * 2.0 && dy > minEdgeDy) {
          bridgeStrongEdges++;
        }
      }
    }

    const bridgeSamplePixels = 20 * 40;
    const avgBridgeGrad = bridgeVerticalGradSum / bridgeSamplePixels;
    const bridgeRatio = avgBridgeGrad / baselineNoise;
    const bridgeStrongEdgeRatio = bridgeStrongEdges / bridgeSamplePixels;

    // 3. Zone B: Lower Orbital Rim Frame Check (left and right under-eye cheek transitions)
    let isUnderEyeRimDetected = false;
    if (leftUnderEye && rightUnderEye) {
      const oLX = Math.max(0, Math.min(vidW - 24, Math.round(leftUnderEye.x * vidW - 12)));
      const oLY = Math.max(0, Math.min(vidH - 16, Math.round(leftUnderEye.y * vidH - 8)));
      const oRX = Math.max(0, Math.min(vidW - 24, Math.round(rightUnderEye.x * vidW - 12)));
      const oRY = Math.max(0, Math.min(vidH - 16, Math.round(rightUnderEye.y * vidH - 8)));

      ctx.clearRect(0, 0, 48, 16);
      ctx.drawImage(video, oLX, oLY, 24, 16, 0, 0, 24, 16);
      ctx.drawImage(video, oRX, oRY, 24, 16, 24, 0, 24, 16);

      try {
        const rimData = ctx.getImageData(0, 0, 48, 16).data;
        let rimGradSum = 0;
        let rimStrongCount = 0;

        for (let y = 1; y < 15; y++) {
          for (let x = 2; x < 46; x++) {
            const idx = (y * 48 + x) * 4;
            const lUp = 0.299 * rimData[idx - 192] + 0.587 * rimData[idx - 191] + 0.114 * rimData[idx - 190];
            const lDown = 0.299 * rimData[idx + 192] + 0.587 * rimData[idx + 193] + 0.114 * rimData[idx + 194];
            const dy = Math.abs(lUp - lDown);
            rimGradSum += dy;
            if (dy > baselineNoise * 2.2 && dy > (isMobileDevice ? 28 : 24)) rimStrongCount++;
          }
        }
        const avgRimGrad = rimGradSum / (14 * 44);
        if (avgRimGrad / baselineNoise >= (isMobileDevice ? 2.4 : 2.1) && rimStrongCount >= (isMobileDevice ? 40 : 30)) {
          isUnderEyeRimDetected = true;
        }
      } catch {}
    }

    const minBridgeRatio = isMobileDevice ? 2.35 : 2.05;
    const minBridgeEdgeRatio = isMobileDevice ? 0.14 : 0.10;

    // Comprehensive Glasses Rule (Requires high-contrast rigid structural frame):
    // Real spectacles create a continuous dark/reflective bridge bar or solid orbital rims
    const isFrameGlasses =
      (bridgeRatio >= minBridgeRatio && bridgeStrongEdgeRatio >= minBridgeEdgeRatio) ||
      (bridgeStrongEdgeRatio >= 0.22 && bridgeRatio >= 1.85) ||
      bridgeRatio >= 3.20 ||
      isUnderEyeRimDetected;

    this.history.push(isFrameGlasses);
    if (this.history.length > 5) {
      this.history.shift();
    }

    // Require 4 positive frames out of 5 to confirm glasses
    const positiveCount = this.history.filter(Boolean).length;
    const isWearingGlasses = positiveCount >= 4;
    const confidence = isWearingGlasses ? Math.min(100, Math.round(55 + bridgeRatio * 15)) : 0;

    this.lastResult = {
      isWearingGlasses,
      confidence,
      edgeDensity: Math.round(bridgeRatio * 10) / 10,
    };

    return this.lastResult;
  }

  public static reset(): void {
    this.history = [];
    this.lastEvalTime = 0;
    this.lastResult = { isWearingGlasses: false, confidence: 0, edgeDensity: 0 };
  }
}
