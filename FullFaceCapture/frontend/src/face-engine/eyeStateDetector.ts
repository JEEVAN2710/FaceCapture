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
   * Evaluates whether eyes are open and alert
   */
  public static evaluateEyes(landmarks: NormalizedLandmark[]): EyeMetrics {
    if (!landmarks || landmarks.length < 468) {
      return {
        leftEyeOpenRatio: 0.28,
        rightEyeOpenRatio: 0.28,
        areEyesOpen: true,
        score: 100,
      };
    }

    const leftEAR = this.calculateEAR(landmarks, LEFT_EYE_INDICES);
    const rightEAR = this.calculateEAR(landmarks, RIGHT_EYE_INDICES);

    // Normal open eye EAR is ~0.24 - 0.35. Closed is < 0.17.
    const openThreshold = 0.18;
    const areEyesOpen = leftEAR >= openThreshold && rightEAR >= openThreshold;

    const avgEAR = (leftEAR + rightEAR) / 2;
    const score = Math.min(100, Math.max(0, Math.round(((avgEAR - 0.15) / 0.15) * 100)));

    return {
      leftEyeOpenRatio: Math.round(leftEAR * 100) / 100,
      rightEyeOpenRatio: Math.round(rightEAR * 100) / 100,
      areEyesOpen,
      score,
    };
  }
}
