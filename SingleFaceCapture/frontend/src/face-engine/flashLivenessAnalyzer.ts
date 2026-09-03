import { NormalizedLandmark } from '../types/face';

export interface FlashLivenessResult {
  isFlashVerified: boolean;
  reflectionScore: number;
  deltaLuminance: number;
  isScreenPlaybackDetected: boolean;
}

export class FlashLivenessAnalyzer {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;

  private static baselineLuminance: number | null = null;
  private static flashPeakLuminance: number | null = null;
  private static flashStateHistory: boolean = false;
  private static flashVerified = false;
  private static screenPlaybackDetected = false;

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
   * Samples mean skin luminance from key reflection points (forehead and cheeks)
   */
  private static sampleSkinLuminance(
    video: HTMLVideoElement,
    landmarks: NormalizedLandmark[]
  ): number {
    if (!video || video.readyState < 2 || !landmarks || landmarks.length < 468) {
      return 100;
    }

    const ctx = this.getContext();
    if (!ctx) return 100;

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;

    // Sample Forehead (landmark 10) and Cheeks (landmarks 234, 454)
    const points = [landmarks[10], landmarks[234], landmarks[454], landmarks[4]];
    let totalLuminance = 0;
    let sampleCount = 0;

    for (const pt of points) {
      if (!pt) continue;
      const px = Math.max(0, Math.min(vidW - 8, Math.round(pt.x * vidW)));
      const py = Math.max(0, Math.min(vidH - 8, Math.round(pt.y * vidH)));

      ctx.clearRect(0, 0, 8, 8);
      ctx.drawImage(video, px, py, 8, 8, 0, 0, 8, 8);

      try {
        const imgData = ctx.getImageData(0, 0, 8, 8);
        const data = imgData.data;
        for (let i = 0; i < 64; i++) {
          const idx = i * 4;
          const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          totalLuminance += lum;
          sampleCount++;
        }
      } catch {
        // ignore
      }
    }

    return sampleCount > 0 ? totalLuminance / sampleCount : 100;
  }

  /**
   * Analyzes photometric skin reflection during screen flash illumination
   */
  public static evaluateFlashReflection(
    video: HTMLVideoElement,
    landmarks: NormalizedLandmark[],
    isFlashActive: boolean
  ): FlashLivenessResult {
    const currentLum = this.sampleSkinLuminance(video, landmarks);

    // 1. Flash Just Activated (Rising Edge) -> Store baseline ambient luminance
    if (isFlashActive && !this.flashStateHistory) {
      this.baselineLuminance = currentLum;
      this.flashPeakLuminance = null;
    }

    // 2. During Active Flash -> Measure peak reflection
    if (isFlashActive && this.baselineLuminance !== null) {
      if (this.flashPeakLuminance === null || currentLum > this.flashPeakLuminance) {
        this.flashPeakLuminance = currentLum;
      }
    }

    // 3. Flash Just Deactivated (Falling Edge) -> Compute dynamic reflection ratio
    if (!isFlashActive && this.flashStateHistory && this.baselineLuminance !== null && this.flashPeakLuminance !== null) {
      const delta = (this.flashPeakLuminance - this.baselineLuminance) / (this.baselineLuminance + 1);

      // Real 3D human skin reflects screen flash with delta >= +0.08 (+8% to +35%)
      // A video on a phone screen emits its own fixed pixels, delta < +0.04
      if (delta >= 0.065) {
        this.flashVerified = true;
        this.screenPlaybackDetected = false;
      } else {
        this.flashVerified = false;
        this.screenPlaybackDetected = true;
      }

      this.baselineLuminance = null;
      this.flashPeakLuminance = null;
    }

    this.flashStateHistory = isFlashActive;

    return {
      isFlashVerified: this.flashVerified,
      reflectionScore: this.flashVerified ? 95 : 40,
      deltaLuminance: this.flashPeakLuminance && this.baselineLuminance ? (this.flashPeakLuminance - this.baselineLuminance) : 0,
      isScreenPlaybackDetected: this.screenPlaybackDetected,
    };
  }

  public static reset(): void {
    this.baselineLuminance = null;
    this.flashPeakLuminance = null;
    this.flashStateHistory = false;
    this.flashVerified = false;
    this.screenPlaybackDetected = false;
  }
}
