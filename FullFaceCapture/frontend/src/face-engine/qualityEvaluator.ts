import {
  FacePositionMetrics,
  FaceQualityResult,
  GuidanceMessage,
  NormalizedBoundingBox,
  NormalizedLandmark,
  PixelBoundingBox,
  HeadPose,
  LightingMetrics,
  BlurMetrics,
  EyeMetrics,
} from '../types/face';
import { PoseStep } from '../types/ui';
import { PoseEstimator } from './poseEstimator';
import { LightingAnalyzer } from './lightingAnalyzer';
import { BlurDetector } from './blurDetector';
import { EyeStateDetector } from './eyeStateDetector';
import { FaceLandmarkerResult } from '@mediapipe/tasks-vision';

export class QualityEvaluator {
  /**
   * Evaluates complete face quality with strict biometric oval bounding and pose guards
   */
  public static evaluate(
    detectionResult: FaceLandmarkerResult | null,
    video: HTMLVideoElement,
    targetStep: PoseStep = 'CENTER'
  ): FaceQualityResult {
    // 1. Check if any face is detected
    if (!detectionResult || !detectionResult.faceLandmarks || detectionResult.faceLandmarks.length === 0) {
      return this.createEmptyResult(
        {
          id: 'no_face',
          title: 'No face detected',
          subtitle: 'Position your face completely inside the oval guide',
          severity: 'idle',
          suggestedAction: 'center_face',
        },
        0
      );
    }

    // 2. Strict Multiple Faces Guard (Rejects background people immediately)
    const detectedCount = detectionResult.faceLandmarks.length;
    if (detectedCount > 1) {
      return this.createEmptyResult(
        {
          id: 'multiple_faces',
          title: 'Multiple faces detected',
          subtitle: 'Ensure only one person is in front of the camera',
          severity: 'error',
        },
        detectedCount
      );
    }

    const landmarks: NormalizedLandmark[] = detectionResult.faceLandmarks[0];
    const transMatrix = detectionResult.facialTransformationMatrixes?.[0]?.data as number[] | undefined;

    // Calculate Exact Facial Bounding Box from all landmarks
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    for (const p of landmarks) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const normBox: NormalizedBoundingBox = {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;

    const pixelBox: PixelBoundingBox = {
      x: Math.round(minX * vidW),
      y: Math.round(minY * vidH),
      width: Math.round(normBox.width * vidW),
      height: Math.round(normBox.height * vidH),
    };

    // 3. Strict Oval Framing & Edge Truncation Guard
    // If the face touches or is cut off by the camera boundary, it is NOT in the oval
    const isTruncatedByEdge = minX <= 0.06 || maxX >= 0.94 || minY <= 0.04 || maxY >= 0.96;

    // Center of the face in normalized coordinates (0.0 to 1.0)
    const faceCenterX = minX + normBox.width / 2;
    const faceCenterY = minY + normBox.height / 2;

    // Oval Guide Center is at (0.50, 0.50)
    const deltaX = faceCenterX - 0.50;
    const deltaY = faceCenterY - 0.50;

    // Strict Centering Tolerance: Max allowed deviation is 7% horizontally and 8% vertically
    const isOffsetXCentered = Math.abs(deltaX) <= 0.07;
    const isOffsetYCentered = Math.abs(deltaY) <= 0.08;
    const isCentered = isOffsetXCentered && isOffsetYCentered && !isTruncatedByEdge;

    let centeringStatus: FacePositionMetrics['centeringStatus'] = 'centered';
    if (isTruncatedByEdge || !isOffsetXCentered) {
      centeringStatus = deltaX > 0 ? 'too_right' : 'too_left';
    } else if (!isOffsetYCentered) {
      centeringStatus = deltaY > 0 ? 'too_low' : 'too_high';
    }

    // Distance / Face Size Ratio relative to oval
    const faceHeightRatio = normBox.height;
    let distanceStatus: FacePositionMetrics['distanceStatus'] = 'optimal';
    let distanceScore = 100;

    if (faceHeightRatio < 0.32) {
      distanceStatus = 'too_far';
      distanceScore = Math.max(0, Math.round((faceHeightRatio / 0.32) * 80));
    } else if (faceHeightRatio > 0.78) {
      distanceStatus = 'too_close';
      distanceScore = Math.max(0, Math.round((1 - (faceHeightRatio - 0.78) / 0.22) * 80));
    }

    const centeringDistance = Math.hypot(deltaX * 2, deltaY * 2);
    const centeringScore = isTruncatedByEdge ? 20 : Math.max(0, Math.min(100, Math.round(100 - centeringDistance * 120)));

    const position: FacePositionMetrics = {
      distanceStatus,
      faceToOvalRatio: Math.round(faceHeightRatio * 100) / 100,
      distanceScore,
      centeringStatus,
      offsetX: Math.round(deltaX * 200) / 100,
      offsetY: Math.round(deltaY * 200) / 100,
      centeringScore,
    };

    // 4. Robust 3D Pose Evaluation
    const pose = PoseEstimator.estimatePose(landmarks, transMatrix);

    // 5. Strict Step-Specific 3D Angle Verification
    let isPoseAlignedForStep = false;
    let stepPoseScore = 0;

    if (targetStep === 'CENTER' || targetStep === 'FINAL_CENTER') {
      // Must look STRAIGHT at camera: Yaw <= 7°, Pitch <= 7°, Roll <= 6°
      isPoseAlignedForStep =
        Math.abs(pose.yaw) <= 7 &&
        Math.abs(pose.pitch) <= 7 &&
        Math.abs(pose.roll) <= 6;
      stepPoseScore = pose.overallPoseScore;
    } else if (targetStep === 'RIGHT') {
      // Must turn head to user's RIGHT (Yaw +15° to +35°) with level pitch (Pitch <= 10°)
      isPoseAlignedForStep =
        pose.yaw >= 15 &&
        pose.yaw <= 35 &&
        Math.abs(pose.pitch) <= 10;
      const targetDiff = Math.abs(pose.yaw - 24);
      stepPoseScore = Math.max(0, Math.round(100 - targetDiff * 4));
    } else if (targetStep === 'LEFT') {
      // Must turn head to user's LEFT (Yaw -35° to -15°) with level pitch (Pitch <= 10°)
      isPoseAlignedForStep =
        pose.yaw <= -15 &&
        pose.yaw >= -35 &&
        Math.abs(pose.pitch) <= 10;
      const targetDiff = Math.abs(pose.yaw - -24);
      stepPoseScore = Math.max(0, Math.round(100 - targetDiff * 4));
    } else if (targetStep === 'UP') {
      // Must tilt chin UP (Pitch -28° to -10°) AND face straight ahead (Yaw <= 8°)
      isPoseAlignedForStep =
        pose.pitch <= -10 &&
        pose.pitch >= -28 &&
        Math.abs(pose.yaw) <= 8;
      const targetDiff = Math.abs(pose.pitch - -18);
      stepPoseScore = Math.max(0, Math.round(100 - targetDiff * 4));
    } else if (targetStep === 'DOWN') {
      // Must tilt chin DOWN (Pitch +10° to +28°) AND face straight ahead (Yaw <= 8°)
      isPoseAlignedForStep =
        pose.pitch >= 10 &&
        pose.pitch <= 28 &&
        Math.abs(pose.yaw) <= 8;
      const targetDiff = Math.abs(pose.pitch - 18);
      stepPoseScore = Math.max(0, Math.round(100 - targetDiff * 4));
    } else {
      isPoseAlignedForStep = true;
      stepPoseScore = 100;
    }

    // 6. Lighting Evaluation
    const lighting = LightingAnalyzer.analyzeLighting(video, pixelBox);

    // 7. Blur & Sharpness Evaluation
    const sharpness = BlurDetector.evaluateSharpness(video, pixelBox);

    // 8. Eye Openness Evaluation
    const eyes = EyeStateDetector.evaluateEyes(landmarks);

    // 9. Consolidated Quality Score
    const overallQualityScore = Math.round(
      position.centeringScore * 0.25 +
      position.distanceScore * 0.20 +
      stepPoseScore * 0.25 +
      lighting.score * 0.15 +
      sharpness.sharpnessScore * 0.10 +
      eyes.score * 0.05
    );

    // 10. Determine Guidance Message
    const primaryGuidance = this.determineGuidance(
      position,
      pose,
      lighting,
      sharpness,
      eyes,
      targetStep,
      isCentered,
      isPoseAlignedForStep,
      isTruncatedByEdge
    );

    // STRICT CAPTURE GATE: Every single biometric condition must pass with 100% certainty
    const isReadyForCapture =
      isCentered &&
      !isTruncatedByEdge &&
      position.distanceStatus === 'optimal' &&
      isPoseAlignedForStep &&
      !lighting.isUnderexposed &&
      !lighting.isOverexposed &&
      sharpness.isSharp &&
      ((targetStep !== 'CENTER' && targetStep !== 'FINAL_CENTER') || eyes.areEyesOpen) &&
      overallQualityScore >= 68;

    return {
      isFaceDetected: true,
      faceCount: 1,
      landmarks,
      boundingBox: pixelBox,
      normalizedBox: normBox,
      pose: {
        ...pose,
        isWithinThreshold: isPoseAlignedForStep,
        overallPoseScore: stepPoseScore,
      },
      lighting,
      sharpness,
      eyes,
      position,
      overallQualityScore,
      isReadyForCapture,
      primaryGuidance,
    };
  }

  private static determineGuidance(
    position: FacePositionMetrics,
    pose: HeadPose,
    lighting: LightingMetrics,
    sharpness: BlurMetrics,
    _eyes: EyeMetrics,
    targetStep: PoseStep,
    isCentered: boolean,
    isPoseAligned: boolean,
    isTruncated: boolean
  ): GuidanceMessage {
    // 1. Truncation / Edge Check
    if (isTruncated) {
      return {
        id: 'center_face_fully',
        title: 'Face outside oval',
        subtitle: 'Bring your entire face inside the oval guide',
        severity: 'adjust',
        suggestedAction: 'center_face',
      };
    }

    // 2. Distance check
    if (position.distanceStatus === 'too_far') {
      return {
        id: 'move_closer',
        title: 'Move closer',
        subtitle: 'Fill the oval guide with your face',
        severity: 'adjust',
        suggestedAction: 'move_closer',
      };
    }

    if (position.distanceStatus === 'too_close') {
      return {
        id: 'move_further',
        title: 'Move farther away',
        subtitle: 'Step slightly back from camera',
        severity: 'adjust',
        suggestedAction: 'move_further',
      };
    }

    // 3. Centering check
    if (!isCentered) {
      if (position.centeringStatus === 'too_left') {
        return {
          id: 'shift_right',
          title: 'Center your face',
          subtitle: 'Move head slightly right to center of oval',
          severity: 'adjust',
          suggestedAction: 'center_face',
        };
      }
      if (position.centeringStatus === 'too_right') {
        return {
          id: 'shift_left',
          title: 'Center your face',
          subtitle: 'Move head slightly left to center of oval',
          severity: 'adjust',
          suggestedAction: 'center_face',
        };
      }
      if (position.centeringStatus === 'too_high') {
        return {
          id: 'shift_down',
          title: 'Center your face',
          subtitle: 'Lower head or device slightly',
          severity: 'adjust',
          suggestedAction: 'center_face',
        };
      }
      if (position.centeringStatus === 'too_low') {
        return {
          id: 'shift_up',
          title: 'Center your face',
          subtitle: 'Raise head or device slightly',
          severity: 'adjust',
          suggestedAction: 'center_face',
        };
      }
    }

    // 4. Multi-step Angle Guidance
    if (targetStep === 'RIGHT') {
      if (pose.yaw < 15) {
        return {
          id: 'turn_head_right',
          title: 'Turn head RIGHT',
          subtitle: 'Aim pointer into the right target box',
          severity: 'adjust',
          suggestedAction: 'turn_right',
        };
      }
      if (pose.yaw > 35) {
        return {
          id: 'turn_back_left',
          title: 'Turn slightly back left',
          subtitle: 'Keep pointer inside the box',
          severity: 'adjust',
          suggestedAction: 'turn_left',
        };
      }
    } else if (targetStep === 'LEFT') {
      if (pose.yaw > -15) {
        return {
          id: 'turn_head_left',
          title: 'Turn head LEFT',
          subtitle: 'Aim pointer into the left target box',
          severity: 'adjust',
          suggestedAction: 'turn_left',
        };
      }
      if (pose.yaw < -35) {
        return {
          id: 'turn_back_right',
          title: 'Turn slightly back right',
          subtitle: 'Keep pointer inside the box',
          severity: 'adjust',
          suggestedAction: 'turn_right',
        };
      }
    } else if (targetStep === 'UP') {
      if (Math.abs(pose.yaw) > 8) {
        return {
          id: 'face_front_first',
          title: 'Face straight ahead',
          subtitle: 'Then tilt head UP',
          severity: 'adjust',
          suggestedAction: 'tilt_up',
        };
      }
      if (pose.pitch > -10) {
        return {
          id: 'tilt_up',
          title: 'Tilt head UP',
          subtitle: 'Aim pointer into the top target box',
          severity: 'adjust',
          suggestedAction: 'tilt_up',
        };
      }
      if (pose.pitch < -28) {
        return {
          id: 'tilt_down_slightly',
          title: 'Tilt slightly back down',
          subtitle: 'Keep pointer inside the box',
          severity: 'adjust',
          suggestedAction: 'tilt_down',
        };
      }
    } else if (targetStep === 'DOWN') {
      if (Math.abs(pose.yaw) > 8) {
        return {
          id: 'face_front_first',
          title: 'Face straight ahead',
          subtitle: 'Then tilt head DOWN',
          severity: 'adjust',
          suggestedAction: 'tilt_down',
        };
      }
      if (pose.pitch < 10) {
        return {
          id: 'tilt_down',
          title: 'Tilt head DOWN',
          subtitle: 'Aim pointer into the bottom target box',
          severity: 'adjust',
          suggestedAction: 'tilt_down',
        };
      }
      if (pose.pitch > 28) {
        return {
          id: 'tilt_up_slightly',
          title: 'Tilt slightly back up',
          subtitle: 'Keep pointer inside the box',
          severity: 'adjust',
          suggestedAction: 'tilt_up',
        };
      }
    } else if (targetStep === 'CENTER' || targetStep === 'FINAL_CENTER') {
      if (pose.yaw > 7) {
        return {
          id: 'turn_left',
          title: 'Turn head slightly left',
          subtitle: 'Aim pointer into center box',
          severity: 'adjust',
          suggestedAction: 'turn_left',
        };
      }
      if (pose.yaw < -7) {
        return {
          id: 'turn_right',
          title: 'Turn head slightly right',
          subtitle: 'Aim pointer into center box',
          severity: 'adjust',
          suggestedAction: 'turn_right',
        };
      }
      if (pose.pitch > 7) {
        return {
          id: 'raise_chin',
          title: 'Raise chin slightly',
          subtitle: 'Level head with camera',
          severity: 'adjust',
          suggestedAction: 'tilt_up',
        };
      }
      if (pose.pitch < -7) {
        return {
          id: 'lower_chin',
          title: 'Lower chin slightly',
          subtitle: 'Level head with camera',
          severity: 'adjust',
          suggestedAction: 'tilt_down',
        };
      }
    }

    // 5. Lighting check
    if (lighting.isUnderexposed) {
      return {
        id: 'low_light',
        title: 'Low lighting',
        subtitle: 'Face a light source or turn on screen flash',
        severity: 'adjust',
        suggestedAction: 'more_light',
      };
    }
    if (lighting.isOverexposed) {
      return {
        id: 'too_bright',
        title: 'Too much light',
        subtitle: 'Avoid direct glare on camera',
        severity: 'adjust',
      };
    }

    // 6. Blur / motion check
    if (!sharpness.isSharp) {
      return {
        id: 'hold_still',
        title: 'Hold still',
        subtitle: 'Stabilize camera for capture',
        severity: 'adjust',
        suggestedAction: 'hold_still',
      };
    }

    // All clear for this step!
    if (isPoseAligned) {
      return {
        id: 'perfect_hold',
        title: 'Target Locked ✓',
        subtitle: 'Hold still...',
        severity: 'holding',
        suggestedAction: 'hold_still',
      };
    }

    return {
      id: 'aligning',
      title: 'Looking good',
      subtitle: 'Hold inside target box...',
      severity: 'holding',
      suggestedAction: 'hold_still',
    };
  }

  private static createEmptyResult(guidance: GuidanceMessage, faceCount = 0): FaceQualityResult {
    return {
      isFaceDetected: faceCount === 1,
      faceCount,
      pose: {
        yaw: 0,
        pitch: 0,
        roll: 0,
        isWithinThreshold: false,
        yawScore: 0,
        pitchScore: 0,
        rollScore: 0,
        overallPoseScore: 0,
      },
      lighting: {
        meanLuminance: 0,
        isUnderexposed: false,
        isOverexposed: false,
        leftRightDiff: 0,
        isHarshShadow: false,
        score: 0,
      },
      sharpness: {
        sharpnessScore: 0,
        isSharp: false,
        laplacianVariance: 0,
      },
      eyes: {
        leftEyeOpenRatio: 0,
        rightEyeOpenRatio: 0,
        areEyesOpen: false,
        score: 0,
      },
      position: {
        distanceStatus: 'too_far',
        faceToOvalRatio: 0,
        distanceScore: 0,
        centeringStatus: 'centered',
        offsetX: 0,
        offsetY: 0,
        centeringScore: 0,
      },
      overallQualityScore: 0,
      isReadyForCapture: false,
      primaryGuidance: guidance,
    };
  }
}
