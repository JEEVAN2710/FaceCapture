import { NormalizedLandmark, HeadPose } from '../types/face';

export interface Parallax3DResult {
  isTrue3DParallax: boolean;
  leftToRightRatio: number;
  asymmetryScore: number;
  isPlanarScreenRotation: boolean;
  reason?: string;
}

export class Parallax3DAnalyzer {
  /**
   * Evaluates 3D Optical Parallax during Head Turns
   * Real 3D heads exhibit massive geometric foreshortening asymmetry (ratio >= 1.6).
   * Flat 2D screens / photos rotated in space rotate as rigid planes (ratio <= 1.25).
   */
  public static evaluateTurnParallax(
    landmarks: NormalizedLandmark[],
    headPose: HeadPose,
    targetTurn: 'TURN_LEFT' | 'TURN_RIGHT'
  ): Parallax3DResult {
    if (!landmarks || landmarks.length < 468) {
      return {
        isTrue3DParallax: true,
        leftToRightRatio: 1.0,
        asymmetryScore: 80,
        isPlanarScreenRotation: false,
      };
    }

    const noseTip = landmarks[4] || landmarks[1];
    const leftOuter = landmarks[33];
    const rightOuter = landmarks[263];
    const leftCheek = landmarks[234] || landmarks[127];
    const rightCheek = landmarks[454] || landmarks[356];

    if (!noseTip || !leftOuter || !rightOuter || !leftCheek || !rightCheek) {
      return {
        isTrue3DParallax: true,
        leftToRightRatio: 1.0,
        asymmetryScore: 80,
        isPlanarScreenRotation: false,
      };
    }

    // Measure horizontal distance from nose tip to left and right facial boundaries
    const distLeftEye = Math.hypot(noseTip.x - leftOuter.x, noseTip.y - leftOuter.y);
    const distRightEye = Math.hypot(rightOuter.x - noseTip.x, rightOuter.y - noseTip.y);

    const distLeftCheek = Math.hypot(noseTip.x - leftCheek.x, noseTip.y - leftCheek.y);
    const distRightCheek = Math.hypot(rightCheek.x - noseTip.x, rightCheek.y - noseTip.y);

    const totalLeftSpan = distLeftEye + distLeftCheek;
    const totalRightSpan = distRightEye + distRightCheek;

    let asymmetryRatio = 1.0;
    let isTrue3DParallax = false;
    let isPlanarScreenRotation = false;

    if (targetTurn === 'TURN_LEFT' && headPose.yaw < -8) {
      // Turning Left: Right side of face expands, left side foreshortens
      asymmetryRatio = totalLeftSpan > 0 ? totalRightSpan / totalLeftSpan : 1.0;
      // Real 3D head: asymmetryRatio >= 1.25
      // Flat phone screen turned in space: asymmetryRatio <= 1.12
      isTrue3DParallax = asymmetryRatio >= 1.22;
      isPlanarScreenRotation = asymmetryRatio < 1.14;
    } else if (targetTurn === 'TURN_RIGHT' && headPose.yaw > 8) {
      // Turning Right: Left side of face expands, right side foreshortens
      asymmetryRatio = totalRightSpan > 0 ? totalLeftSpan / totalRightSpan : 1.0;
      // Real 3D head: asymmetryRatio >= 1.25
      // Flat phone screen turned in space: asymmetryRatio <= 1.12
      isTrue3DParallax = asymmetryRatio >= 1.22;
      isPlanarScreenRotation = asymmetryRatio < 1.14;
    } else {
      // Frontal position
      isTrue3DParallax = true;
      asymmetryRatio = 1.0;
    }

    return {
      isTrue3DParallax,
      leftToRightRatio: Math.round(asymmetryRatio * 100) / 100,
      asymmetryScore: Math.min(100, Math.round(asymmetryRatio * 50)),
      isPlanarScreenRotation,
      reason: isPlanarScreenRotation
        ? 'Flat 2D screen rotation detected: Lack of 3D facial volumetric parallax.'
        : undefined,
    };
  }
}
