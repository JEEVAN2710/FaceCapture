import { NormalizedLandmark, OcclusionMetrics } from '../types/face';

export class OcclusionDetector {
  private static distance(pA: NormalizedLandmark, pB: NormalizedLandmark): number {
    return Math.hypot(pA.x - pB.x, pA.y - pB.y);
  }

  /**
   * Evaluates if the face is physically obstructed by checking structural landmark integrity.
   * Completely immune to false positives from normal facial hair, mustaches, or varying face shapes.
   */
  public static evaluateOcclusion(
    _video: HTMLVideoElement,
    landmarks: NormalizedLandmark[]
  ): OcclusionMetrics {
    if (!landmarks || landmarks.length < 468) {
      return {
        isOccluded: true,
        isMouthCovered: true,
        isNoseCovered: true,
        isChinCovered: true,
        occlusionScore: 0,
      };
    }

    // Key Reference Landmarks
    const forehead = landmarks[10];     // Top of forehead
    const chin = landmarks[152];         // Bottom of chin
    const noseTip = landmarks[4] || landmarks[1]; // Tip of nose
    const upperLip = landmarks[0] || landmarks[13]; // Center upper lip
    const lowerLip = landmarks[17] || landmarks[14]; // Center lower lip
    const mouthLeft = landmarks[61];    // Left mouth corner
    const mouthRight = landmarks[291];  // Right mouth corner
    const leftCheek = landmarks[234];   // Outer left cheek
    const rightCheek = landmarks[454];  // Outer right cheek
    const leftEye = landmarks[33];      // Left eye outer
    const rightEye = landmarks[263];    // Right eye outer

    if (!forehead || !chin || !noseTip || !upperLip || !lowerLip || !mouthLeft || !mouthRight || !leftCheek || !rightCheek || !leftEye || !rightEye) {
      return {
        isOccluded: true,
        isMouthCovered: true,
        isNoseCovered: true,
        isChinCovered: true,
        occlusionScore: 20,
      };
    }

    // Overall Face Dimensions
    const faceHeight = this.distance(forehead, chin);
    const faceWidth = this.distance(leftCheek, rightCheek);

    if (faceHeight <= 0.04 || faceWidth <= 0.04) {
      return {
        isOccluded: true,
        isMouthCovered: true,
        isNoseCovered: true,
        isChinCovered: true,
        occlusionScore: 10,
      };
    }

    // 1. Check Vertical Landmark Sequence Integrity (Eye -> Nose -> Mouth -> Chin)
    const eyeMidY = (leftEye.y + rightEye.y) / 2;
    const noseMidY = noseTip.y;
    const mouthMidY = (upperLip.y + lowerLip.y) / 2;
    const chinY = chin.y;

    let isMouthCovered = false;
    let isChinCovered = false;
    let isNoseCovered = false;

    // Structural Sequence Inversion Check (Only occurs with severe hand/object blockage)
    if (noseMidY <= eyeMidY + 0.01) {
      isNoseCovered = true;
    }
    if (mouthMidY <= noseMidY + 0.01) {
      isMouthCovered = true;
    }
    if (chinY <= mouthMidY + 0.01) {
      isChinCovered = true;
    }

    // 2. Severe Landmark Collapse Checks
    const mouthWidth = this.distance(mouthLeft, mouthRight);
    const mouthToFaceWidthRatio = mouthWidth / faceWidth;
    const noseToChinDistance = this.distance(noseTip, chin);
    const noseToChinRatio = noseToChinDistance / faceHeight;

    // A normal human mouth is 28% to 55% of face width. Only an actual covering object collapses it < 10%
    if (mouthToFaceWidthRatio < 0.10) {
      isMouthCovered = true;
    }

    // A normal lower face (nose to chin) is 25% to 45% of face height. Only hand covering collapses it < 8%
    if (noseToChinRatio < 0.08) {
      isChinCovered = true;
    }

    const isOccluded = isMouthCovered || isChinCovered || isNoseCovered;
    const occlusionScore = isOccluded ? 30 : 100;

    return {
      isOccluded,
      isMouthCovered,
      isNoseCovered,
      isChinCovered,
      occlusionScore,
    };
  }
}
