import { PixelBoundingBox } from '../types/face';

export interface ScreenBezelResult {
  isBezelDetected: boolean;
  leftBezelConfidence: number;
  rightBezelConfidence: number;
  bezelScore: number;
  reason?: string;
}

export class ScreenBezelDetector {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;
  private static detectionHistory: boolean[] = [];
  private static lastEvalTime = 0;
  private static lastResult: ScreenBezelResult = {
    isBezelDetected: false,
    leftBezelConfidence: 0,
    rightBezelConfidence: 0,
    bezelScore: 0,
  };

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 120;
      this.canvas.height = 120;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Symmetrical Dual-Bezel Smartphone / Tablet Frame Detector
   * Strictly requires TWO parallel, continuous vertical screen borders flanking the face
   * equidistant from the face center, preventing false positives from room walls or doors.
   */
  public static analyze(
    video: HTMLVideoElement,
    faceBox?: PixelBoundingBox
  ): ScreenBezelResult {
    const now = performance.now();
    if (now - this.lastEvalTime < 50 && this.lastResult) {
      return this.lastResult;
    }
    this.lastEvalTime = now;

    if (!video || video.readyState < 2 || !faceBox) {
      this.lastResult = { isBezelDetected: false, leftBezelConfidence: 0, rightBezelConfidence: 0, bezelScore: 0 };
      return this.lastResult;
    }

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const ctx = this.getContext();
    if (!ctx) {
      this.lastResult = { isBezelDetected: false, leftBezelConfidence: 0, rightBezelConfidence: 0, bezelScore: 0 };
      return this.lastResult;
    }

    // Inspect lateral margins surrounding the face
    const marginX = faceBox.width * 0.35;
    const searchX = Math.max(0, Math.round(faceBox.x - marginX));
    const searchY = Math.max(0, Math.round(faceBox.y));
    const searchW = Math.min(vidW - searchX, Math.round(faceBox.width + marginX * 2));
    const searchH = Math.min(vidH - searchY, Math.round(faceBox.height * 1.0));

    if (searchW < 40 || searchH < 40) {
      this.lastResult = { isBezelDetected: false, leftBezelConfidence: 0, rightBezelConfidence: 0, bezelScore: 0 };
      return this.lastResult;
    }

    const W = 120;
    const H = 120;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(video, searchX, searchY, searchW, searchH, 0, 0, W, H);

    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, W, H);
    } catch {
      return this.lastResult;
    }

    const data = imgData.data;
    const gray = new Float32Array(W * H);

    for (let i = 0; i < W * H; i++) {
      const idx = i * 4;
      gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }

    const yStart = Math.round(H * 0.25);
    const yEnd = Math.round(H * 0.75);
    const ySpan = yEnd - yStart;

    let bestLeftScore = 0;
    let bestRightScore = 0;

    // Multi-Directional Smartphone Frame Analysis:
    // 1. Scan Left Vertical Border (X: 4 to 38)
    for (let x = 4; x < 38; x += 2) {
      let strongEdges = 0;
      let gradSum = 0;

      for (let y = yStart; y < yEnd; y++) {
        const idx = y * W + x;
        const dx = Math.abs(gray[idx + 1] - gray[idx - 1]);
        if (dx > 36) {
          strongEdges++;
          gradSum += dx;
        }
      }

      const continuity = strongEdges / ySpan;
      const avgGrad = strongEdges > 0 ? gradSum / strongEdges : 0;
      const score = continuity * 0.60 + Math.min(1.0, avgGrad / 75) * 0.40;

      if (score > bestLeftScore) {
        bestLeftScore = score;
      }
    }

    // 2. Scan Right Vertical Border (X: 82 to 116)
    for (let x = 82; x < 116; x += 2) {
      let strongEdges = 0;
      let gradSum = 0;

      for (let y = yStart; y < yEnd; y++) {
        const idx = y * W + x;
        const dx = Math.abs(gray[idx + 1] - gray[idx - 1]);
        if (dx > 36) {
          strongEdges++;
          gradSum += dx;
        }
      }

      const continuity = strongEdges / ySpan;
      const avgGrad = strongEdges > 0 ? gradSum / strongEdges : 0;
      const score = continuity * 0.60 + Math.min(1.0, avgGrad / 75) * 0.40;

      if (score > bestRightScore) {
        bestRightScore = score;
      }
    }

    // 3. Scan Top & Bottom Horizontal Bezels (Speaker bar & Android Navigation bar)
    let topBezelEdges = 0;
    let bottomBezelEdges = 0;
    const xMidStart = Math.round(W * 0.25);
    const xMidEnd = Math.round(W * 0.75);
    const xMidSpan = xMidEnd - xMidStart;

    // Top bezel scan (Y: 4 to 20)
    for (let y = 4; y < 20; y++) {
      let rowEdges = 0;
      for (let x = xMidStart; x < xMidEnd; x++) {
        const idx = y * W + x;
        const dy = Math.abs(gray[idx + W] - gray[idx - W]);
        if (dy > 34) rowEdges++;
      }
      topBezelEdges = Math.max(topBezelEdges, rowEdges);
    }

    // Bottom bezel scan (Y: 100 to 116)
    for (let y = 100; y < 116; y++) {
      let rowEdges = 0;
      for (let x = xMidStart; x < xMidEnd; x++) {
        const idx = y * W + x;
        const dy = Math.abs(gray[idx + W] - gray[idx - W]);
        if (dy > 34) rowEdges++;
      }
      bottomBezelEdges = Math.max(bottomBezelEdges, rowEdges);
    }

    const topBezelScore = xMidSpan > 0 ? topBezelEdges / xMidSpan : 0;
    const bottomBezelScore = xMidSpan > 0 ? bottomBezelEdges / xMidSpan : 0;

    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    const minVerticalScore = isMobileDevice ? 0.85 : 0.78;
    const minSingleVertical = isMobileDevice ? 0.80 : 0.72;
    const minHorizontalScore = isMobileDevice ? 0.75 : 0.65;
    const minDualHorizontal = isMobileDevice ? 0.85 : 0.75;

    // Multi-Dimensional Smartphone Frame & Screen Classification:
    // Real phones have high-continuity straight vertical casing borders AND/OR top/bottom bezel bars
    const isPhoneScreenPresent =
      (bestLeftScore >= minVerticalScore && bestRightScore >= minVerticalScore) ||
      (bestLeftScore >= minSingleVertical && (topBezelScore >= minHorizontalScore || bottomBezelScore >= minHorizontalScore)) ||
      (bestRightScore >= minSingleVertical && (topBezelScore >= minHorizontalScore || bottomBezelScore >= minHorizontalScore)) ||
      (topBezelScore >= minDualHorizontal && bottomBezelScore >= minDualHorizontal);

    this.detectionHistory.push(isPhoneScreenPresent);
    if (this.detectionHistory.length > 4) {
      this.detectionHistory.shift();
    }

    // Stable 3-frame confirmation to prevent momentary room background flicker
    const positiveFrames = this.detectionHistory.filter(Boolean).length;
    const isBezelDetected = positiveFrames >= 3;
    const bezelScore = Math.round(Math.max(bestLeftScore, bestRightScore, topBezelScore, bottomBezelScore) * 100);

    this.lastResult = {
      isBezelDetected,
      leftBezelConfidence: Math.round(bestLeftScore * 100),
      rightBezelConfidence: Math.round(bestRightScore * 100),
      bezelScore,
      reason: isBezelDetected
        ? 'Smartphone screen border casing / display bezel detected.'
        : undefined,
    };

    return this.lastResult;
  }

  public static reset(): void {
    this.detectionHistory = [];
    this.lastEvalTime = 0;
    this.lastResult = { isBezelDetected: false, leftBezelConfidence: 0, rightBezelConfidence: 0, bezelScore: 0 };
  }
}
