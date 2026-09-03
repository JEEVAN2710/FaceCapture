import { NormalizedLandmark, HeadPose, PixelBoundingBox } from '../types/face';
import { ScreenArtifactAnalyzer } from '../liveness-engine/screenArtifactAnalyzer';
import { CloseScreenDetector } from './closeScreenDetector';
import { ScreenBezelDetector } from './screenBezelDetector';
import { Parallax3DAnalyzer } from './parallax3DAnalyzer';

export type LivenessChallengeType = 'TURN_LEFT' | 'TURN_RIGHT';

export type LivenessStage =
  | 'STAGE_1_BLINK'
  | 'STAGE_2_CHALLENGE'
  | 'STAGE_3_ALIGN_FRONTAL'
  | 'STAGE_COMPLETE';

export interface AntiSpoofMetrics {
  isLiveHuman: boolean;
  isScreenOrVideoDetected: boolean;
  isIdentityConsistent: boolean;
  swapDetected: boolean;
  isFlashVerified: boolean;
  identityDistanceScore: number;
  depth3DScore: number; // 0 to 100
  activeChallenge: LivenessChallengeType;
  currentStage: LivenessStage;
  challengeProgress: number; // 0 to 100
  challengeTitle: string;
  challengeInstruction: string;
  isChallengeComplete: boolean;
  rejectionReason?: string;
}

export class AntiSpoofDetector {
  private static activeChallenge: LivenessChallengeType = 'TURN_LEFT';
  private static currentStage: LivenessStage = 'STAGE_1_BLINK';
  private static challengeProgress: number = 0;
  private static stage2HoldFrames: number = 0;
  private static stage3HoldFrames: number = 0;
  private static hasPickedChallengeThisSession: boolean = false;

  // Identity Continuity / Anti-Swap Guard
  private static baselineIdentitySignature: number[] | null = null;
  private static lastValidBoundingBox: PixelBoundingBox | null = null;
  private static framesSinceLastFace: number = 0;
  private static swapMismatchStreak: number = 0;
  private static swapDetected: boolean = false;
  private static swapWarningCooldown: number = 0;
  private static screenSpoofDetected: boolean = false;

  /**
   * Reset and pick a new randomized challenge for a new capture session
   */
  public static resetChallenge(): void {
    const challenges: LivenessChallengeType[] = ['TURN_LEFT', 'TURN_RIGHT'];
    const randomIndex = Math.floor(Math.random() * challenges.length);
    this.activeChallenge = challenges[randomIndex];
    this.currentStage = 'STAGE_1_BLINK';
    this.challengeProgress = 0;
    this.stage2HoldFrames = 0;
    this.stage3HoldFrames = 0;
    this.baselineIdentitySignature = null;
    this.lastValidBoundingBox = null;
    this.framesSinceLastFace = 0;
    this.swapMismatchStreak = 0;
    this.swapDetected = false;
    this.swapWarningCooldown = 0;
    this.screenSpoofDetected = false;
    ScreenArtifactAnalyzer.reset();
    CloseScreenDetector.reset();
    ScreenBezelDetector.reset();
    this.hasPickedChallengeThisSession = true;
  }

  public static getActiveChallenge(): LivenessChallengeType {
    if (!this.hasPickedChallengeThisSession) {
      this.resetChallenge();
    }
    return this.activeChallenge;
  }

  public static getCurrentStage(): LivenessStage {
    return this.currentStage;
  }

  public static getChallengeProgress(): number {
    return this.challengeProgress;
  }

  public static isSwapDetected(): boolean {
    return this.swapDetected;
  }

  /**
   * Calculates a 3D canonical facial geometric signature.
   * Uses 3D Euclidean distances to remain invariant to head orientation.
   */
  private static calculateGeometricSignature(landmarks: NormalizedLandmark[]): number[] | null {
    if (!landmarks || landmarks.length < 468) return null;

    const leftPupil = landmarks[468] || landmarks[33];
    const rightPupil = landmarks[473] || landmarks[263];
    const noseTip = landmarks[4] || landmarks[1];
    const noseBridge = landmarks[168] || landmarks[6];
    const chin = landmarks[152];
    const leftLip = landmarks[61];
    const rightLip = landmarks[291];
    const forehead = landmarks[10];
    const leftTemple = landmarks[234] || landmarks[127];
    const rightTemple = landmarks[454] || landmarks[356];
    const leftNose = landmarks[98];
    const rightNose = landmarks[327];

    const dist3D = (p1: NormalizedLandmark, p2: NormalizedLandmark) => {
      const z1 = p1.z || 0;
      const z2 = p2.z || 0;
      return Math.hypot(p1.x - p2.x, p1.y - p2.y, z1 - z2);
    };

    const interPupilDist = dist3D(leftPupil, rightPupil);
    if (interPupilDist < 0.02) return null;

    const noseToChin = Math.max(0.01, dist3D(noseTip, chin));
    const templeSpan = Math.max(0.01, dist3D(leftTemple, rightTemple));
    const lipWidth = dist3D(leftLip, rightLip);
    const noseBridgeLength = dist3D(forehead, noseBridge);
    const noseLength = dist3D(noseBridge, noseTip);
    const noseWidth = dist3D(leftNose, rightNose);

    return [
      interPupilDist / noseToChin, // R1: Eye span vs Lower face height
      lipWidth / interPupilDist,   // R2: Mouth width vs Eye span
      noseLength / noseToChin,     // R3: Nose length vs Chin height
      noseWidth / interPupilDist,  // R4: Nose breadth vs Eye span
      templeSpan / noseToChin,     // R5: Upper face width vs Lower face height
      noseBridgeLength / noseToChin, // R6: Forehead to bridge vs chin
      (dist3D(leftLip, chin) + dist3D(rightLip, chin)) / (2 * noseToChin), // R7: Chin proportion
    ];
  }

  /**
   * Compares two facial geometric signatures.
   * Returns Euclidean distance (0.0 = same person, > 0.45 = different person)
   */
  private static compareSignatures(sigA: number[], sigB: number[]): number {
    if (sigA.length !== sigB.length) return 1.0;
    let sumSq = 0;
    for (let i = 0; i < sigA.length; i++) {
      sumSq += Math.pow(sigA[i] - sigB[i], 2);
    }
    return Math.sqrt(sumSq);
  }

  /**
   * Evaluates dynamic challenge-response interactive liveness with strict continuous hold,
   * Screen Artifact Presentation Attack Detection, and Face Identity Consistency.
   */
  public static evaluateAntiSpoof(
    landmarks: NormalizedLandmark[],
    headPose: HeadPose,
    isBlinkVerified: boolean,
    boundingBox?: PixelBoundingBox,
    isOccluded: boolean = false,
    video?: HTMLVideoElement
  ): AntiSpoofMetrics {
    if (!this.hasPickedChallengeThisSession) {
      this.resetChallenge();
    }

    if (this.swapWarningCooldown > 0) {
      this.swapWarningCooldown--;
      if (this.swapWarningCooldown === 0) {
        this.swapDetected = false;
      }
    }

    // 1. Missing Face Handover Guard: Allow comfortable head turning on mobile (25 frames ~ 800ms)
    if (!landmarks || landmarks.length < 468 || !boundingBox) {
      this.framesSinceLastFace++;
      if (this.framesSinceLastFace > 25) {
        this.resetChallenge();
      }
      return {
        isLiveHuman: false,
        isScreenOrVideoDetected: this.screenSpoofDetected,
        isIdentityConsistent: true,
        swapDetected: this.swapDetected,
        isFlashVerified: false,
        identityDistanceScore: 0,
        depth3DScore: 0,
        activeChallenge: this.activeChallenge,
        currentStage: this.currentStage,
        challengeProgress: this.challengeProgress,
        challengeTitle: 'Position face in frame',
        challengeInstruction: 'Align inside the oval guide',
        isChallengeComplete: false,
      };
    }

    // Face is actively tracked
    this.framesSinceLastFace = 0;

    // 2. Real-Time Physical Screen & Presentation Attack Detection
    // Evaluates on desktop/laptop webcams to block physical handheld screen replay attacks
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    if (video && !isMobileDevice) {
      const bezelResult = ScreenBezelDetector.analyze(video, boundingBox);
      const closeScreenResult = CloseScreenDetector.analyze(video, landmarks, boundingBox);

      this.screenSpoofDetected = bezelResult.isBezelDetected || closeScreenResult.isCloseScreenDetected;
    } else {
      this.screenSpoofDetected = false;
    }

    // 3. Normalized Spatial Teleportation Guard (relative to face scale, not fixed pixels)
    if (this.lastValidBoundingBox && boundingBox) {
      const deltaCenterX = Math.abs(
        boundingBox.x + boundingBox.width / 2 - (this.lastValidBoundingBox.x + this.lastValidBoundingBox.width / 2)
      );
      const deltaCenterY = Math.abs(
        boundingBox.y + boundingBox.height / 2 - (this.lastValidBoundingBox.y + this.lastValidBoundingBox.height / 2)
      );

      const maxAllowedJump = Math.max(180, boundingBox.width * 1.6);

      if ((deltaCenterX > maxAllowedJump || deltaCenterY > maxAllowedJump) && this.currentStage !== 'STAGE_1_BLINK') {
        this.resetChallenge();
        this.swapDetected = true;
        this.swapWarningCooldown = 30;
      }
    }
    this.lastValidBoundingBox = { ...boundingBox };

    // 4. Continuous Biometric Identity Consistency
    const isNearFrontal = Math.abs(headPose.yaw) <= 15 && Math.abs(headPose.pitch) <= 15;
    const currentSignature = this.calculateGeometricSignature(landmarks);
    let identityDistance = 0;
    let isIdentityConsistent = true;

    if (currentSignature && isNearFrontal) {
      if (!this.baselineIdentitySignature && (isBlinkVerified || this.currentStage !== 'STAGE_1_BLINK')) {
        this.baselineIdentitySignature = [...currentSignature];
      } else if (this.baselineIdentitySignature && (this.currentStage === 'STAGE_3_ALIGN_FRONTAL' || this.currentStage === 'STAGE_COMPLETE')) {
        identityDistance = this.compareSignatures(this.baselineIdentitySignature, currentSignature);

        // Robust calibrated threshold for different person / face swap (0.45)
        if (identityDistance > 0.45) {
          this.swapMismatchStreak++;
          if (this.swapMismatchStreak >= 8) {
            isIdentityConsistent = false;
            this.resetChallenge();
            this.swapDetected = true;
            this.swapWarningCooldown = 35;
          }
        } else {
          this.swapMismatchStreak = Math.max(0, this.swapMismatchStreak - 1);
        }
      }
    }

    // 5. Interactive Challenge Progression
    if (isOccluded || this.swapDetected || this.screenSpoofDetected) {
      // Firmly reset and lock challenge progression if screen replay or device is detected
      if (this.screenSpoofDetected) {
        this.currentStage = 'STAGE_1_BLINK';
        this.challengeProgress = 0;
        this.stage2HoldFrames = 0;
        this.stage3HoldFrames = 0;
      }
    } else {
      switch (this.currentStage) {
        case 'STAGE_1_BLINK': {
          // Stage 1: Frontal blink verification OR immediate interactive head turn
          const isTurningInAssignedDirection =
            (this.activeChallenge === 'TURN_LEFT' && headPose.yaw < -6.5) ||
            (this.activeChallenge === 'TURN_RIGHT' && headPose.yaw > 6.5);

          if (isBlinkVerified || isTurningInAssignedDirection) {
            if (!this.baselineIdentitySignature && currentSignature) {
              this.baselineIdentitySignature = [...currentSignature];
            }
            this.currentStage = 'STAGE_2_CHALLENGE';
            this.challengeProgress = 30;
            this.stage2HoldFrames = isTurningInAssignedDirection ? 1 : 0;
            this.swapDetected = false;
          }
          break;
        }

        case 'STAGE_2_CHALLENGE': {
          // Stage 2: Perform the assigned head turn (Smooth 3-frame validation)
          let isActionActive = false;

          if (this.activeChallenge === 'TURN_LEFT') {
            isActionActive = headPose.yaw < -5.5;
          } else if (this.activeChallenge === 'TURN_RIGHT') {
            isActionActive = headPose.yaw > 5.5;
          }

          if (isActionActive) {
            this.stage2HoldFrames++;
            const holdRatio = Math.min(1.0, this.stage2HoldFrames / 3);
            this.challengeProgress = Math.round(30 + holdRatio * 45);

            if (this.stage2HoldFrames >= 3) {
              this.currentStage = 'STAGE_3_ALIGN_FRONTAL';
              this.challengeProgress = 75;
              this.stage3HoldFrames = 0;
            }
          } else {
            this.stage2HoldFrames = Math.max(0, this.stage2HoldFrames - 1);
            const holdRatio = Math.min(1.0, this.stage2HoldFrames / 3);
            this.challengeProgress = Math.round(30 + holdRatio * 45);
          }
          break;
        }

        case 'STAGE_3_ALIGN_FRONTAL': {
          // Stage 3: Return to center and hold steady (Smooth 3-frame validation)
          const isCenteredFrontal =
            Math.abs(headPose.yaw) <= 8 &&
            Math.abs(headPose.pitch) <= 8 &&
            Math.abs(headPose.roll) <= 8;

          if (isCenteredFrontal) {
            this.stage3HoldFrames++;
            const alignRatio = Math.min(1.0, this.stage3HoldFrames / 3);
            this.challengeProgress = Math.round(75 + alignRatio * 25);

            if (this.stage3HoldFrames >= 3) {
              this.challengeProgress = 100;
              this.currentStage = 'STAGE_COMPLETE';
            }
          } else {
            this.stage3HoldFrames = Math.max(0, this.stage3HoldFrames - 1);
            const alignRatio = Math.min(1.0, this.stage3HoldFrames / 3);
            this.challengeProgress = Math.round(75 + alignRatio * 25);
          }
          break;
        }

        case 'STAGE_COMPLETE':
          this.challengeProgress = 100;
          break;
      }
    }

    // Guidance text
    let challengeTitle = 'Live Presence Check';
    let challengeInstruction = 'Blink your eyes to start';

    if (this.screenSpoofDetected) {
      challengeTitle = 'Screen Replay Detected ❌';
      challengeInstruction = 'Smartphone screen / video playback detected. Use camera directly';
    } else if (this.swapDetected || this.swapWarningCooldown > 0) {
      challengeTitle = 'Face Swap Detected ❌';
      challengeInstruction = 'Face changed! Complete live check with the same person';
    } else if (this.currentStage === 'STAGE_1_BLINK') {
      challengeTitle = 'Step 1: Blink Eyes';
      challengeInstruction = 'Look straight and blink your eyes once';
    } else if (this.currentStage === 'STAGE_2_CHALLENGE') {
      if (this.activeChallenge === 'TURN_LEFT') {
        challengeTitle = 'Step 2: Turn Head Left ◀';
        challengeInstruction = 'Slightly turn head to your left';
      } else if (this.activeChallenge === 'TURN_RIGHT') {
        challengeTitle = 'Step 2: Turn Head Right ▶';
        challengeInstruction = 'Slightly turn head to your right';
      }
    } else if (this.currentStage === 'STAGE_3_ALIGN_FRONTAL') {
      challengeTitle = 'Step 3: Look Straight';
      challengeInstruction = 'Return head to center and look at camera';
    } else if (this.currentStage === 'STAGE_COMPLETE') {
      challengeTitle = 'Identity Locked ✓';
      challengeInstruction = 'Hold steady for portrait capture...';
    }

    const isLiveHuman =
      this.currentStage === 'STAGE_COMPLETE' &&
      isIdentityConsistent &&
      !this.swapDetected &&
      !this.screenSpoofDetected &&
      !isOccluded;

    return {
      isLiveHuman,
      isScreenOrVideoDetected: this.screenSpoofDetected,
      isIdentityConsistent,
      swapDetected: this.swapDetected || this.swapWarningCooldown > 0,
      isFlashVerified: true,
      identityDistanceScore: Math.round((1.0 - Math.min(1.0, identityDistance)) * 100),
      depth3DScore: Math.round(Parallax3DAnalyzer.evaluateTurnParallax(landmarks, headPose, this.activeChallenge).asymmetryScore),
      activeChallenge: this.activeChallenge,
      currentStage: this.currentStage,
      challengeProgress: this.challengeProgress,
      challengeTitle,
      challengeInstruction,
      isChallengeComplete: this.currentStage === 'STAGE_COMPLETE',
      rejectionReason: this.screenSpoofDetected
        ? 'Screen playback or smartphone bezel detected.'
        : this.swapDetected
        ? 'Face change / photo swap detected.'
        : undefined,
    };
  }
}
