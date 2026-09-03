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
  OcclusionMetrics,
  GlassesMetrics,
} from '../types/face';
import { PoseStep } from '../types/ui';
import { PoseEstimator } from './poseEstimator';
import { LightingAnalyzer } from './lightingAnalyzer';
import { BlurDetector } from './blurDetector';
import { EyeStateDetector } from './eyeStateDetector';
import { OcclusionDetector } from './occlusionDetector';
import { GlassesDetector } from './glassesDetector';
import { AntiSpoofDetector } from './antiSpoofDetector';
import { PhoneDetector } from './phoneDetector';
import { FaceLandmarkerResult } from '@mediapipe/tasks-vision';

export class QualityEvaluator {
  /**
   * Evaluates complete face quality with strict biometric oval bounding, pose guards,
   * facial occlusion detection, spectacles removal checks, and blink liveness.
   */
  public static evaluate(
    detectionResult: FaceLandmarkerResult | null,
    video: HTMLVideoElement,
    _targetStep: PoseStep = 'CENTER',
    requireLivenessBlink = true,
    requireRemoveGlasses = true
  ): FaceQualityResult {
    // 1. Calculate the Visible 4:5 Region of Interest (ROI) within the raw video stream
    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const targetAspect = 4 / 5;
    const videoAspect = vidW / vidH;

    let roiMinX = 0;
    let roiMaxX = 1;
    let roiMinY = 0;
    let roiMaxY = 1;

    if (videoAspect > targetAspect) {
      // Widescreen video (e.g. 16:9, 4:3): visible 4:5 box is centered horizontally
      const visibleW = vidH * targetAspect;
      const cropX = (vidW - visibleW) / 2;
      roiMinX = cropX / vidW;
      roiMaxX = (cropX + visibleW) / vidW;
    } else if (videoAspect < targetAspect) {
      // Tall video: visible 4:5 box is centered vertically
      const visibleH = vidW / targetAspect;
      const cropY = (vidH - visibleH) / 2;
      roiMinY = cropY / vidH;
      roiMaxY = (cropY + visibleH) / vidH;
    }

    const roiWidthNorm = roiMaxX - roiMinX;
    const roiHeightNorm = roiMaxY - roiMinY;

    // 2. Check if any face is detected by MediaPipe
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

    // 3. Filter faces strictly to the visible 4:5 viewport (Ignores all background faces outside the visible box!)
    const visibleFaceLandmarks: NormalizedLandmark[][] = [];
    const visibleFaceMatrices: (number[] | undefined)[] = [];

    for (let i = 0; i < detectionResult.faceLandmarks.length; i++) {
      const faceLms = detectionResult.faceLandmarks[i];
      const noseTip = faceLms[4] || faceLms[1] || faceLms[0];
      // Face center check against visible ROI bounds
      if (
        noseTip.x >= roiMinX - 0.05 &&
        noseTip.x <= roiMaxX + 0.05 &&
        noseTip.y >= roiMinY - 0.05 &&
        noseTip.y <= roiMaxY + 0.05
      ) {
        visibleFaceLandmarks.push(faceLms);
        visibleFaceMatrices.push(
          detectionResult.facialTransformationMatrixes?.[i]?.data as number[] | undefined
        );
      }
    }

    if (visibleFaceLandmarks.length === 0) {
      return this.createEmptyResult(
        {
          id: 'no_face',
          title: 'No face in frame',
          subtitle: 'Bring your face inside the visible camera area',
          severity: 'idle',
          suggestedAction: 'center_face',
        },
        0
      );
    }

    // 4. Strict Multiple Faces Guard ONLY within the visible 4:5 camera viewport
    if (visibleFaceLandmarks.length > 1) {
      return this.createEmptyResult(
        {
          id: 'multiple_faces',
          title: 'Multiple faces detected',
          subtitle: 'Ensure only one person is in front of the camera',
          severity: 'error',
        },
        visibleFaceLandmarks.length
      );
    }

    // Single primary face inside visible 4:5 box
    const rawLandmarks: NormalizedLandmark[] = visibleFaceLandmarks[0];
    const transMatrix = visibleFaceMatrices[0];

    // 5. Re-normalize landmarks into the visible 4:5 viewport space [0.0, 1.0]
    const landmarks: NormalizedLandmark[] = rawLandmarks.map((p) => ({
      x: Math.max(0, Math.min(1, (p.x - roiMinX) / roiWidthNorm)),
      y: Math.max(0, Math.min(1, (p.y - roiMinY) / roiHeightNorm)),
      z: p.z / roiWidthNorm,
    }));

    // Calculate Exact Facial Bounding Box from 4:5 normalized landmarks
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

    // Calculate Pixel Bounding Box on raw video for pixel-level sampling
    let rawMinX = 1, rawMinY = 1, rawMaxX = 0, rawMaxY = 0;
    for (const p of rawLandmarks) {
      if (p.x < rawMinX) rawMinX = p.x;
      if (p.x > rawMaxX) rawMaxX = p.x;
      if (p.y < rawMinY) rawMinY = p.y;
      if (p.y > rawMaxY) rawMaxY = p.y;
    }

    const pixelBox: PixelBoundingBox = {
      x: Math.round(rawMinX * vidW),
      y: Math.round(rawMinY * vidH),
      width: Math.round((rawMaxX - rawMinX) * vidW),
      height: Math.round((rawMaxY - rawMinY) * vidH),
    };

    // 6. Strict Oval Framing & Edge Truncation Guard within 4:5 visible frame
    const isTruncatedByEdge = minX <= 0.05 || maxX >= 0.95 || minY <= 0.04 || maxY >= 0.96;

    // Center of the face in 4:5 visible coordinates (0.50, 0.50 is the EXACT oval center)
    const faceCenterX = minX + normBox.width / 2;
    const faceCenterY = minY + normBox.height / 2;

    const deltaX = faceCenterX - 0.50;
    const deltaY = faceCenterY - 0.50;

    // Handheld Mobile Centering Tolerance: Allows natural minor hand tremor while comfortably inside oval
    const isOffsetXCentered = Math.abs(deltaX) <= 0.12;
    const isOffsetYCentered = Math.abs(deltaY) <= 0.13;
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

    if (faceHeightRatio < 0.30) {
      distanceStatus = 'too_far';
      distanceScore = Math.max(0, Math.round((faceHeightRatio / 0.30) * 80));
    } else if (faceHeightRatio > 0.82) {
      distanceStatus = 'too_close';
      distanceScore = Math.max(0, Math.round((1 - (faceHeightRatio - 0.82) / 0.18) * 80));
    }

    const centeringDistance = Math.hypot(deltaX * 2, deltaY * 2);
    const centeringScore = isTruncatedByEdge ? 20 : Math.max(0, Math.min(100, Math.round(100 - centeringDistance * 100)));

    const position: FacePositionMetrics = {
      distanceStatus,
      faceToOvalRatio: Math.round(faceHeightRatio * 100) / 100,
      distanceScore,
      centeringStatus,
      offsetX: Math.round(deltaX * 200) / 100,
      offsetY: Math.round(deltaY * 200) / 100,
      centeringScore,
    };

    // 4. Robust 3D Pose Evaluation (Single Straight Frontal Center Pose)
    const pose = PoseEstimator.estimatePose(landmarks, transMatrix);

    // Frontal pose requirement calibrated for handheld mobile: Yaw <= 10°, Pitch <= 10°, Roll <= 8°
    const isPoseAligned =
      Math.abs(pose.yaw) <= 10 &&
      Math.abs(pose.pitch) <= 10 &&
      Math.abs(pose.roll) <= 8;
    const stepPoseScore = pose.overallPoseScore;

    // 5. Lighting Evaluation
    const lighting = LightingAnalyzer.analyzeLighting(video, pixelBox);

    // 6. Blur & Sharpness Evaluation
    const sharpness = BlurDetector.evaluateSharpness(video, pixelBox);

    // 7. Facial Occlusion Evaluation (Hand, mask, mouth/chin coverage)
    const occlusion = OcclusionDetector.evaluateOcclusion(video, rawLandmarks);

    // 8. Spectacles / Eyeglasses Evaluation (Using raw video landmarks for exact pixel-level sampling)
    const glasses = GlassesDetector.evaluateGlasses(video, rawLandmarks);

    // 9. Eye Openness & High-Accuracy Blink Liveness Evaluation
    const blendshapes = detectionResult.faceBlendshapes?.[0];
    const eyes = EyeStateDetector.evaluateEyes(
      rawLandmarks,
      blendshapes,
      pose.pitch,
      occlusion.isOccluded,
      requireLivenessBlink
    );

    // 10. Anti-Spoofing, Anti-Swap & Dynamic Randomized Challenge Evaluation
    const antiSpoof = AntiSpoofDetector.evaluateAntiSpoof(
      rawLandmarks,
      pose,
      eyes.livenessVerified,
      pixelBox,
      occlusion.isOccluded,
      video
    );

    // 10b. Real-time physical smartphone & handheld screen classification
    const phoneResult = PhoneDetector.getLatestResult();
    if (phoneResult.isPhoneDetected) {
      antiSpoof.isScreenOrVideoDetected = true;
      antiSpoof.isLiveHuman = false;
    }

    // 11. Consolidated Quality Score (Penalized heavily if occluded, swapped or spoofed)
    let rawQualityScore = Math.round(
      position.centeringScore * 0.20 +
      position.distanceScore * 0.16 +
      stepPoseScore * 0.16 +
      lighting.score * 0.14 +
      sharpness.sharpnessScore * 0.10 +
      occlusion.occlusionScore * 0.10 +
      eyes.score * 0.04 +
      antiSpoof.depth3DScore * 0.05 +
      (antiSpoof.isChallengeComplete ? 5 : 0)
    );

    if (occlusion.isOccluded) {
      rawQualityScore = Math.min(rawQualityScore, 35);
    }
    if (antiSpoof.isScreenOrVideoDetected || antiSpoof.swapDetected || phoneResult.isPhoneDetected) {
      rawQualityScore = Math.min(rawQualityScore, 20);
    }
    if (requireRemoveGlasses && glasses.isWearingGlasses) {
      rawQualityScore = Math.min(rawQualityScore, 65);
    }

    const overallQualityScore = rawQualityScore;

    // 12. Determine Guidance Message
    const primaryGuidance = this.determineGuidance(
      position,
      pose,
      lighting,
      sharpness,
      occlusion,
      glasses,
      eyes,
      antiSpoof,
      phoneResult,
      isCentered,
      isPoseAligned,
      isTruncatedByEdge,
      requireLivenessBlink,
      requireRemoveGlasses
    );

    // STRICT CAPTURE GATE: Every condition must pass + unoccluded + glasses removed + anti-spoof & anti-swap verified + NO phone detected
    const isReadyForCapture =
      isCentered &&
      !isTruncatedByEdge &&
      position.distanceStatus === 'optimal' &&
      isPoseAligned &&
      !lighting.isUnderexposed &&
      !lighting.isOverexposed &&
      sharpness.isSharp &&
      !occlusion.isOccluded &&
      (!requireRemoveGlasses || !glasses.isWearingGlasses) &&
      eyes.areEyesOpen &&
      antiSpoof.isLiveHuman &&
      antiSpoof.isIdentityConsistent &&
      !antiSpoof.swapDetected &&
      !antiSpoof.isScreenOrVideoDetected &&
      !phoneResult.isPhoneDetected &&
      overallQualityScore >= 70;

    return {
      isFaceDetected: true,
      faceCount: 1,
      landmarks,
      boundingBox: pixelBox,
      normalizedBox: normBox,
      pose: {
        ...pose,
        isWithinThreshold: isPoseAligned,
        overallPoseScore: stepPoseScore,
      },
      lighting,
      sharpness,
      occlusion,
      glasses,
      eyes,
      position,
      antiSpoof,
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
    occlusion: OcclusionMetrics,
    glasses: GlassesMetrics,
    eyes: EyeMetrics,
    antiSpoof: import('./antiSpoofDetector').AntiSpoofMetrics,
    phoneResult: import('./phoneDetector').PhoneDetectionResult,
    isCentered: boolean,
    isPoseAligned: boolean,
    isTruncated: boolean,
    requireLivenessBlink: boolean,
    requireRemoveGlasses: boolean
  ): GuidanceMessage {
    // 0. Handheld Mobile Phone / Digital Display Device Check (Absolute priority blocker!)
    if (phoneResult?.isPhoneDetected) {
      return {
        id: 'phone_detected',
        title: 'Smartphone Detected ❌',
        subtitle: `Mobile phone / screen (${phoneResult.label || 'device'}) detected. Remove device`,
        severity: 'error',
        suggestedAction: 'center_face',
      };
    }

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

    // 2. Anti-Swap Detection: Face changed during live session
    if (antiSpoof.swapDetected) {
      return {
        id: 'face_swap_detected',
        title: 'Face Swap Detected ❌',
        subtitle: 'Face changed! Complete live check with the same person',
        severity: 'error',
        suggestedAction: 'center_face',
      };
    }

    // 3. Anti-Spoofing: Planar 2D Screen or Video Replay Detection
    if (antiSpoof.isScreenOrVideoDetected) {
      return {
        id: 'screen_spoof',
        title: 'Screen Replay Detected',
        subtitle: 'Digital screen or video playback detected. Look directly at camera',
        severity: 'error',
        suggestedAction: 'center_face',
      };
    }

    // 3. Facial Occlusion Check (Highest priority safety check!)
    if (occlusion.isOccluded) {
      if (occlusion.isMouthCovered) {
        return {
          id: 'uncover_mouth',
          title: 'Uncover your face',
          subtitle: 'Remove hand or object covering mouth & chin',
          severity: 'error',
          suggestedAction: 'uncover_face',
        };
      }
      if (occlusion.isChinCovered) {
        return {
          id: 'uncover_chin',
          title: 'Uncover your chin',
          subtitle: 'Keep lower face completely visible',
          severity: 'error',
          suggestedAction: 'uncover_face',
        };
      }
      if (occlusion.isNoseCovered) {
        return {
          id: 'uncover_nose',
          title: 'Uncover your nose',
          subtitle: 'Ensure nose is fully visible',
          severity: 'error',
          suggestedAction: 'uncover_face',
        };
      }
      return {
        id: 'uncover_face',
        title: 'Face partially covered',
        subtitle: 'Remove any hand or obstruction from face',
        severity: 'error',
        suggestedAction: 'uncover_face',
      };
    }

    // 4. Spectacles / Eyeglasses Check
    if (requireRemoveGlasses && glasses.isWearingGlasses) {
      return {
        id: 'remove_glasses',
        title: 'Please remove glasses',
        subtitle: 'Remove spectacles / eyeglasses for biometric scan',
        severity: 'adjust',
        suggestedAction: 'remove_glasses',
      };
    }

    // 5. Distance check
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

    // 6. Centering check (Only if not currently performing turning challenge)
    if (!isCentered && antiSpoof.currentStage !== 'STAGE_2_CHALLENGE') {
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

    // 7. Lighting check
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

    // 8. Blur / motion check
    if (!sharpness.isSharp) {
      return {
        id: 'hold_still',
        title: 'Hold still',
        subtitle: 'Stabilize camera for capture',
        severity: 'adjust',
        suggestedAction: 'hold_still',
      };
    }

    // 9. Multi-Stage Challenge Verification (Stops phone video replay attacks!)
    if (requireLivenessBlink && !antiSpoof.isChallengeComplete) {
      if (antiSpoof.currentStage === 'STAGE_1_BLINK') {
        return {
          id: 'blink_to_verify',
          title: 'Step 1: Blink Eyes',
          subtitle: 'Look straight and blink your eyes once',
          severity: 'holding',
          suggestedAction: 'blink',
        };
      }
      if (antiSpoof.currentStage === 'STAGE_2_CHALLENGE') {
        if (antiSpoof.activeChallenge === 'TURN_LEFT') {
          return {
            id: 'challenge_turn_left',
            title: 'Step 2: Turn Head Left ◀',
            subtitle: 'Slightly turn head to the LEFT',
            severity: 'adjust',
            suggestedAction: 'turn_left_challenge',
          };
        }
        if (antiSpoof.activeChallenge === 'TURN_RIGHT') {
          return {
            id: 'challenge_turn_right',
            title: 'Step 2: Turn Head Right ▶',
            subtitle: 'Slightly turn head to the RIGHT',
            severity: 'adjust',
            suggestedAction: 'turn_right_challenge',
          };
        }
        if (antiSpoof.activeChallenge === 'SMILE') {
          return {
            id: 'challenge_smile',
            title: 'Step 2: Smile Slightly 😊',
            subtitle: 'Give a slight smile to verify live presence',
            severity: 'holding',
            suggestedAction: 'smile_challenge',
          };
        }
      }
      if (antiSpoof.currentStage === 'STAGE_3_ALIGN_FRONTAL') {
        return {
          id: 'challenge_realign',
          title: 'Step 3: Look Straight',
          subtitle: 'Return head to center and look at camera',
          severity: 'holding',
          suggestedAction: 'center_face',
        };
      }
    }

    // 10. Head Pose alignment (Frontal alignment before capture)
    if (!isPoseAligned) {
      if (pose.yaw > 7) {
        return {
          id: 'turn_left',
          title: 'Turn head slightly left',
          subtitle: 'Look straight at camera lens',
          severity: 'adjust',
          suggestedAction: 'turn_left',
        };
      }
      if (pose.yaw < -7) {
        return {
          id: 'turn_right',
          title: 'Turn head slightly right',
          subtitle: 'Look straight at camera lens',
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

    // 11. Eyes open check
    if (!eyes.areEyesOpen) {
      return {
        id: 'open_eyes',
        title: 'Open your eyes',
        subtitle: 'Look directly into camera lens',
        severity: 'adjust',
        suggestedAction: 'open_eyes',
      };
    }

    // All clear & verified!
    return {
      id: 'perfect_hold',
      title: 'Target Locked ✓',
      subtitle: 'Hold still for capture...',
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
      occlusion: {
        isOccluded: false,
        isMouthCovered: false,
        isNoseCovered: false,
        isChinCovered: false,
        occlusionScore: 100,
      },
      glasses: {
        isWearingGlasses: false,
        confidence: 0,
        edgeDensity: 0,
      },
      eyes: {
        leftEyeOpenRatio: 0,
        rightEyeOpenRatio: 0,
        areEyesOpen: false,
        isBlinking: false,
        blinkCount: 0,
        livenessVerified: false,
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
