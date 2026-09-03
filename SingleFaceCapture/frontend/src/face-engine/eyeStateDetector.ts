import { EyeMetrics, NormalizedLandmark } from '../types/face';

const LEFT_EYE_INDICES = {
  p1: 33,  // outer
  p2: 160, // top outer
  p3: 158, // top inner
  p4: 133, // inner
  p5: 153, // bottom inner
  p6: 144, // bottom outer
};

const RIGHT_EYE_INDICES = {
  p1: 362, // inner
  p2: 385, // top inner
  p3: 387, // top outer
  p4: 263, // outer
  p5: 373, // bottom outer
  p6: 380, // bottom inner
};

export class EyeStateDetector {
  private static eyeClosedStartTime: number | null = null;
  private static wasEyesClosed: boolean = false;
  private static blinkCount: number = 0;
  private static livenessVerified: boolean = false;
  private static baselineEAR: number = 0.28;
  private static baselineSampleCount: number = 0;
  private static pitchAtClose: number | null = null;

  private static distance(pA: NormalizedLandmark, pB: NormalizedLandmark): number {
    return Math.hypot(pA.x - pB.x, pA.y - pB.y);
  }

  private static calculateEAR(
    landmarks: NormalizedLandmark[],
    indices: typeof LEFT_EYE_INDICES
  ): number {
    const p1 = landmarks[indices.p1];
    const p2 = landmarks[indices.p2];
    const p3 = landmarks[indices.p3];
    const p4 = landmarks[indices.p4];
    const p5 = landmarks[indices.p5];
    const p6 = landmarks[indices.p6];

    if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.25;

    const vert1 = this.distance(p2, p6);
    const vert2 = this.distance(p3, p5);
    const horiz = this.distance(p1, p4);

    if (horiz === 0) return 0.25;

    return (vert1 + vert2) / (2.0 * horiz);
  }

  /**
   * Reset blink and liveness detection state
   */
  public static resetLiveness(): void {
    this.eyeClosedStartTime = null;
    this.wasEyesClosed = false;
    this.blinkCount = 0;
    this.livenessVerified = false;
    this.baselineEAR = 0.28;
    this.baselineSampleCount = 0;
    this.pitchAtClose = null;
  }

  /**
   * Manually trigger liveness pass (useful for simulation or bypass)
   */
  public static setLivenessVerified(verified: boolean): void {
    this.livenessVerified = verified;
    if (verified && this.blinkCount === 0) {
      this.blinkCount = 1;
    }
  }

  public static isLivenessVerified(): boolean {
    return this.livenessVerified;
  }

  public static getBlinkCount(): number {
    return this.blinkCount;
  }

  /**
   * High-accuracy eye openness & real-time blink detection combining
   * MediaPipe Neural Blendshapes with Adaptive Differential EAR and Occlusion Guard.
   */
  public static evaluateEyes(
    landmarks: NormalizedLandmark[],
    blendshapeData?: { categories?: Array<{ categoryName: string; score: number }> } | null,
    headPitch: number = 0,
    isOccluded: boolean = false,
    requireLivenessBlink = true
  ): EyeMetrics {
    if (!landmarks || landmarks.length < 468) {
      return {
        leftEyeOpenRatio: 0.28,
        rightEyeOpenRatio: 0.28,
        areEyesOpen: true,
        isBlinking: false,
        blinkCount: this.blinkCount,
        livenessVerified: !requireLivenessBlink || this.livenessVerified,
        score: 100,
      };
    }

    // If face is covered by hand or occluded, immediately abort blink state tracking
    if (isOccluded) {
      this.wasEyesClosed = false;
      this.eyeClosedStartTime = null;
      this.pitchAtClose = null;
    }

    // 1. Calculate Geometric EAR for both eyes
    const leftEAR = this.calculateEAR(landmarks, LEFT_EYE_INDICES);
    const rightEAR = this.calculateEAR(landmarks, RIGHT_EYE_INDICES);
    const currentEAR = (leftEAR + rightEAR) / 2;

    // 2. Extract MediaPipe Neural Blendshapes if available
    let leftBlendBlink = 0;
    let rightBlendBlink = 0;
    let hasBlendshapes = false;

    if (blendshapeData?.categories && blendshapeData.categories.length > 0) {
      for (const cat of blendshapeData.categories) {
        if (cat.categoryName === 'eyeBlinkLeft') {
          leftBlendBlink = cat.score;
          hasBlendshapes = true;
        } else if (cat.categoryName === 'eyeBlinkRight') {
          rightBlendBlink = cat.score;
          hasBlendshapes = true;
        }
      }
    }

    const avgBlendBlink = (leftBlendBlink + rightBlendBlink) / 2;
    const maxBlendBlink = Math.max(leftBlendBlink, rightBlendBlink);

    // 3. Adaptive Baseline Calibration
    // Update baseline open EAR only when unoccluded, eyes clearly open and not blinking
    if (!isOccluded && (!hasBlendshapes || avgBlendBlink < 0.2) && currentEAR > 0.18 && currentEAR < 0.45) {
      if (this.baselineSampleCount < 10) {
        this.baselineEAR = (this.baselineEAR * this.baselineSampleCount + currentEAR) / (this.baselineSampleCount + 1);
        this.baselineSampleCount++;
      } else {
        // Smooth exponential moving average
        this.baselineEAR = this.baselineEAR * 0.92 + currentEAR * 0.08;
      }
    }

    // 4. Multi-modal Eye Closure Detection (Ultra-responsive & calibrated for all camera types)
    // A) Blendshape blink score > 0.28 indicates eyes are closing/closed
    // B) Differential EAR: EAR drops by 18% or more compared to user's open baseline
    // C) Absolute EAR threshold fallback (< 0.17)
    const isClosedByBlendshape = hasBlendshapes && (avgBlendBlink > 0.28 || maxBlendBlink > 0.32);
    const isClosedByDifferentialEAR = currentEAR < this.baselineEAR * 0.80;
    const isClosedByAbsoluteEAR = currentEAR < 0.17;

    const areEyesCurrentlyClosed = isClosedByBlendshape || isClosedByDifferentialEAR || isClosedByAbsoluteEAR;

    // 5. Openness Detection
    const isOpenByBlendshape = hasBlendshapes && avgBlendBlink < 0.22;
    const isOpenByEAR = currentEAR >= Math.max(0.16, this.baselineEAR * 0.82);
    const areEyesCurrentlyOpen = hasBlendshapes ? (isOpenByBlendshape && isOpenByEAR) : isOpenByEAR;

    const now = performance.now();

    // 6. Blink State Machine (Open -> Closed -> Open)
    if (!isOccluded) {
      if (areEyesCurrentlyClosed) {
        if (!this.wasEyesClosed) {
          this.wasEyesClosed = true;
          this.eyeClosedStartTime = now;
          this.pitchAtClose = headPitch;
        }
      } else if (areEyesCurrentlyOpen && this.wasEyesClosed) {
        // Eyes just reopened! Validate natural human blink duration (25ms - 950ms)
        if (this.eyeClosedStartTime) {
          const closedDuration = now - this.eyeClosedStartTime;
          const pitchDelta = this.pitchAtClose !== null ? Math.abs(headPitch - this.pitchAtClose) : 0;

          if (closedDuration >= 25 && closedDuration <= 950 && pitchDelta <= 15) {
            this.blinkCount += 1;
            this.livenessVerified = true;
          }
        }
        this.wasEyesClosed = false;
        this.eyeClosedStartTime = null;
        this.pitchAtClose = null;
      }
    }

    // Score calculation
    const score = Math.min(100, Math.max(0, Math.round(((currentEAR - 0.14) / 0.16) * 100)));

    return {
      leftEyeOpenRatio: Math.round(leftEAR * 100) / 100,
      rightEyeOpenRatio: Math.round(rightEAR * 100) / 100,
      areEyesOpen: areEyesCurrentlyOpen,
      isBlinking: areEyesCurrentlyClosed,
      blinkCount: this.blinkCount,
      livenessVerified: !requireLivenessBlink || this.livenessVerified,
      score,
    };
  }
}
