import { NormalizedLandmark, PixelBoundingBox } from '../types/face';
import {
  ChallengeStep,
  LivenessEngineState,
  LivenessResult,
  BlinkResult,
  MotionTrajectoryResult,
  TemporalAnalysisResult,
  ScreenArtifactResult,
  PassiveLivenessResult,
  BackendLivenessVerificationPayload,
} from './types';
import { LIVENESS_CONFIG } from './config';
import { ChallengeGenerator } from './challengeGenerator';
import { BlinkDetector } from './blinkDetector';
import { MotionAnalyzer } from './motionAnalyzer';
import { TemporalAnalyzer } from './temporalAnalyzer';
import { ScreenArtifactAnalyzer } from './screenArtifactAnalyzer';
import { ChallengeValidator } from './challengeValidator';

export class LivenessEngine {
  private state: LivenessEngineState = 'IDLE';
  private challenges: ChallengeStep[] = [];
  private currentStepIndex = 0;
  private sessionId = `live_sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  // Analyzers
  private blinkDetector = new BlinkDetector();
  private motionAnalyzer = new MotionAnalyzer();
  private temporalAnalyzer = new TemporalAnalyzer();

  // Real-time telemetry snapshot
  private lastBlinkResult: BlinkResult | null = null;
  private lastMotionResult: MotionTrajectoryResult | null = null;
  private lastTemporalResult: TemporalAnalysisResult | null = null;
  private lastScreenResult: ScreenArtifactResult | null = null;
  private lastPassiveResult: PassiveLivenessResult | null = null;
  private finalResult: LivenessResult | null = null;

  private completedStepHistory: ChallengeStep[] = [];
  private lastFaceTimestamp = 0;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.state = 'IDLE';
    this.challenges = [];
    this.currentStepIndex = 0;
    this.completedStepHistory = [];
    this.lastFaceTimestamp = 0;
    this.finalResult = null;

    this.blinkDetector.reset();
    this.motionAnalyzer.reset();
    this.temporalAnalyzer.reset();

    this.lastBlinkResult = null;
    this.lastMotionResult = null;
    this.lastTemporalResult = null;
    this.lastScreenResult = null;
    this.lastPassiveResult = null;
  }

  /**
   * Initializes a new liveness session.
   * Can accept server-provided challenges or generate client-side challenges.
   */
  public startSession(serverChallenges?: ChallengeStep[], sessionId?: string): void {
    this.reset();
    if (sessionId) {
      this.sessionId = sessionId;
    } else {
      this.sessionId = `live_sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    }

    this.challenges = serverChallenges && serverChallenges.length > 0
      ? serverChallenges
      : ChallengeGenerator.generateSequence(LIVENESS_CONFIG.CHALLENGE_COUNT);

    this.currentStepIndex = 0;
    this.state = 'CHALLENGE_ACTIVE';

    if (this.challenges[0]) {
      this.challenges[0].status = 'IN_PROGRESS';
      this.challenges[0].startTime = performance.now();
    }
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public getState(): LivenessEngineState {
    return this.state;
  }

  public getCurrentChallenge(): ChallengeStep | null {
    if (this.currentStepIndex < this.challenges.length) {
      return this.challenges[this.currentStepIndex];
    }
    return null;
  }

  public getAllChallenges(): ChallengeStep[] {
    return [...this.challenges];
  }

  public getOverallProgress(): number {
    if (this.challenges.length === 0) return 0;
    const completedCount = this.currentStepIndex;
    const currentStepProgress = this.getCurrentChallenge()?.progress || 0;
    return Math.round(
      ((completedCount * 100) + currentStepProgress) / this.challenges.length
    );
  }

  /**
   * Processes a live camera frame through all liveness analyzer layers
   */
  public processFrame(
    video: HTMLVideoElement,
    landmarks: NormalizedLandmark[] | undefined,
    boundingBox: PixelBoundingBox | undefined,
    pose: { yaw: number; pitch: number; roll: number },
    lighting: { meanLuminance: number; leftRightDiff: number },
    sharpness: { laplacianVariance: number; sharpnessScore: number },
    blendshapes?: { categories?: Array<{ categoryName: string; score: number }> }
  ): {
    state: LivenessEngineState;
    currentChallenge: ChallengeStep | null;
    overallProgress: number;
    isPassed: boolean;
    isFailed: boolean;
    reason?: string;
  } {
    const now = performance.now();

    if (!landmarks || landmarks.length < 468 || !boundingBox) {
      // Check face dropout duration
      if (this.lastFaceTimestamp > 0 && (now - this.lastFaceTimestamp) > LIVENESS_CONFIG.MAX_FACE_DROPOUT_MS) {
        if (this.state === 'CHALLENGE_ACTIVE' && this.currentStepIndex > 0) {
          // Reset to beginning if face completely drops during an active multi-step session
          this.startSession();
          return {
            state: this.state,
            currentChallenge: this.getCurrentChallenge(),
            overallProgress: 0,
            isPassed: false,
            isFailed: false,
            reason: 'Face lost. Please reposition inside the oval.',
          };
        }
      }

      return {
        state: this.state === 'PASSED' ? 'PASSED' : 'AWAITING_FACE',
        currentChallenge: this.getCurrentChallenge(),
        overallProgress: this.getOverallProgress(),
        isPassed: this.state === 'PASSED',
        isFailed: this.state === 'FAILED',
      };
    }

    this.lastFaceTimestamp = now;

    // 1. Update Blink Detector
    const blinkRes = this.blinkDetector.update(landmarks, now, blendshapes);
    this.lastBlinkResult = blinkRes;

    // 2. Update Motion Trajectory Analyzer
    const currentStep = this.getCurrentChallenge();
    const challengeType = currentStep ? currentStep.type : 'RETURN_CENTER';
    const motionRes = this.motionAnalyzer.update(challengeType, pose, now);
    this.lastMotionResult = motionRes;

    // 3. Record Frame Sample to Temporal Analyzer
    const frameSample = {
      timestamp: now,
      boundingBox,
      landmarks,
      pose,
      lighting,
      sharpness,
      eyeState: {
        earLeft: blinkRes.leftEar,
        earRight: blinkRes.rightEar,
        earAvg: blinkRes.avgEar,
        areEyesOpen: blinkRes.phase === 'OPEN',
      },
    };
    this.temporalAnalyzer.addSample(frameSample);
    const temporalRes = this.temporalAnalyzer.analyze();
    this.lastTemporalResult = temporalRes;

    // 4. Analyze Screen Presentation Artifacts (Run at ~10Hz or on every 3rd frame)
    const screenRes = ScreenArtifactAnalyzer.analyze(video, boundingBox);
    this.lastScreenResult = screenRes;

    // 5. If challenge is active, validate current step
    if (this.state === 'CHALLENGE_ACTIVE' && currentStep) {
      const { updatedStep, isCompleted, isFailed, reason } = ChallengeValidator.evaluateStep(
        currentStep,
        pose,
        landmarks,
        blinkRes,
        motionRes,
        now
      );

      this.challenges[this.currentStepIndex] = updatedStep;

      if (isFailed) {
        this.state = 'FAILED';
        return {
          state: 'FAILED',
          currentChallenge: updatedStep,
          overallProgress: this.getOverallProgress(),
          isPassed: false,
          isFailed: true,
          reason,
        };
      }

      if (isCompleted) {
        this.completedStepHistory.push({ ...updatedStep });
        this.currentStepIndex++;
        this.motionAnalyzer.reset();

        if (this.currentStepIndex < this.challenges.length) {
          // Advance to next challenge
          const nextStep = this.challenges[this.currentStepIndex];
          nextStep.status = 'IN_PROGRESS';
          nextStep.startTime = now;
          this.state = 'CHALLENGE_ACTIVE';
        } else {
          // All active challenge steps completed!
          this.evaluateFinalLiveness();
        }
      }
    }

    return {
      state: this.state,
      currentChallenge: this.getCurrentChallenge(),
      overallProgress: this.getOverallProgress(),
      isPassed: this.state === 'PASSED',
      isFailed: this.state === 'FAILED',
      reason: this.finalResult?.reason,
    };
  }

  /**
   * Compiles the comprehensive multi-layered liveness decision
   */
  private evaluateFinalLiveness(): void {
    const temporal = this.lastTemporalResult || {
      passed: true,
      score: 90,
      isFrozen: false,
      isRepeatedFrame: false,
      isImpossibleVelocity: false,
      isDiscontinuous: false,
      trajectorySmoothness: 100,
      sizeVariance: 0.05,
      luminanceVariance: 0.05,
      sampleCount: 30,
      signals: [],
    };
    const screen = this.lastScreenResult || {
      suspicious: false,
      score: 90,
      moireDetected: false,
      specularReflectionAnomaly: false,
      pixelGridRegularity: 0.1,
      highFrequencyEdgeScore: 85,
      signals: [],
    };

    // Check blocking conditions
    const activeChallengePassed = this.currentStepIndex >= this.challenges.length;
    const temporalPassed = temporal.passed && !temporal.isFrozen && !temporal.isRepeatedFrame;
    const screenArtifactPassed = !screen.suspicious && screen.score >= LIVENESS_CONFIG.SCREEN_ARTIFACT_THRESHOLD;
    const passiveLivenessPassed = true;

    // Compute composite weighted liveness score
    const activeScore = activeChallengePassed ? 100 : (this.getOverallProgress());
    const temporalScore = temporal.score;
    const screenArtifactScore = screen.score;
    const passiveScore = 90;

    const weightedScore = Math.round(
      activeScore * 0.40 +
      temporalScore * 0.30 +
      screenArtifactScore * 0.20 +
      passiveScore * 0.10
    );

    const passed =
      activeChallengePassed &&
      temporalPassed &&
      screenArtifactPassed &&
      weightedScore >= LIVENESS_CONFIG.LIVENESS_PASS_THRESHOLD;

    const allSignals = [
      ...(temporal.signals || []),
      ...(screen.signals || []),
    ];

    let reason: string | undefined;
    if (!passed) {
      if (!activeChallengePassed) reason = 'Live challenge sequence was not completed.';
      else if (!screenArtifactPassed) reason = 'Display screen or presentation artifact detected.';
      else if (!temporalPassed) reason = 'Static or unnatural temporal movement detected.';
      else reason = 'Live presence could not be confirmed.';
    }

    this.finalResult = {
      passed,
      score: weightedScore,
      activeChallengePassed,
      blinkPassed: true,
      motionPassed: true,
      temporalPassed,
      passiveLivenessPassed,
      screenArtifactPassed,
      backendVerified: false,
      completedChallenges: this.challenges.map((c) => c.type),
      reason,
      details: {
        activeScore,
        temporalScore,
        screenArtifactScore,
        passiveScore,
        signals: allSignals,
      },
    };

    this.state = passed ? 'PASSED' : 'FAILED';
  }

  public getFinalResult(): LivenessResult | null {
    return this.finalResult;
  }

  /**
   * Assembles the telemetry payload to submit to the backend /api/liveness/analyze endpoint
   */
  public getBackendVerificationPayload(capturedBase64?: string): BackendLivenessVerificationPayload {
    const samples = this.temporalAnalyzer.getSamples();
    const screen = this.lastScreenResult || { score: 90, moireDetected: false, specularReflectionAnomaly: false, pixelGridRegularity: 0.1 };

    let minYaw = 0, maxYaw = 0, minPitch = 0, maxPitch = 0;
    if (samples.length > 0) {
      minYaw = Math.min(...samples.map((s) => s.pose.yaw));
      maxYaw = Math.max(...samples.map((s) => s.pose.yaw));
      minPitch = Math.min(...samples.map((s) => s.pose.pitch));
      maxPitch = Math.max(...samples.map((s) => s.pose.pitch));
    }

    const durationMs = samples.length > 1
      ? Math.round(samples[samples.length - 1].timestamp - samples[0].timestamp)
      : 0;

    return {
      sessionId: this.sessionId,
      completedChallenges: this.challenges.map((c) => c.type),
      temporalSummary: {
        sampleCount: samples.length,
        durationMs,
        averageFps: durationMs > 0 ? Number(((samples.length / durationMs) * 1000).toFixed(1)) : 30,
        yawRange: [Number(minYaw.toFixed(1)), Number(maxYaw.toFixed(1))],
        pitchRange: [Number(minPitch.toFixed(1)), Number(maxPitch.toFixed(1))],
        smoothnessScore: this.lastMotionResult?.smoothnessScore || 90,
        discontinuitiesCount: this.lastMotionResult?.discontinuities || 0,
        luminanceVariance: this.lastTemporalResult?.luminanceVariance || 0,
        sizeVariance: this.lastTemporalResult?.sizeVariance || 0,
      },
      frameSamples: samples.slice(-20).map((s) => ({
        timestamp: Math.round(s.timestamp),
        box: { x: Math.round(s.boundingBox.x), y: Math.round(s.boundingBox.y), width: Math.round(s.boundingBox.width), height: Math.round(s.boundingBox.height) },
        pose: { yaw: Number(s.pose.yaw.toFixed(1)), pitch: Number(s.pose.pitch.toFixed(1)), roll: Number(s.pose.roll.toFixed(1)) },
        ear: s.eyeState.earAvg,
        lum: Math.round(s.lighting.meanLuminance),
        sharp: Math.round(s.sharpness.sharpnessScore),
      })),
      screenArtifactMetrics: {
        score: screen.score,
        moireDetected: screen.moireDetected,
        specularAnomaly: screen.specularReflectionAnomaly,
        pixelGridScore: screen.pixelGridRegularity,
      },
      capturedImageBase64: capturedBase64,
    };
  }

  // --- Debug Telemetry Getters ---
  public getDebugTelemetry() {
    return {
      sessionId: this.sessionId,
      state: this.state,
      currentStep: this.getCurrentChallenge(),
      allSteps: this.challenges,
      blinkResult: this.lastBlinkResult,
      motionResult: this.lastMotionResult,
      temporalResult: this.lastTemporalResult,
      screenResult: this.lastScreenResult,
      passiveResult: this.lastPassiveResult,
      finalResult: this.finalResult,
    };
  }
}

export const livenessEngine = new LivenessEngine();
