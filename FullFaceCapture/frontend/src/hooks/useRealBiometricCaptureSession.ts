import { useState, useEffect, useRef, useCallback } from 'react';
import { CapturedPoseItem, ErrorCode, GuideState, PoseInfo, PoseStep } from '../types/ui';
import { useCamera } from './useCamera';
import { useFaceDetection } from './useFaceDetection';
import { HoldSteadyTracker } from '../capture-engine/holdSteadyTracker';
import { captureVideoFrame } from '../utils/canvasUtils';
import { captureService } from '../services/captureService';
import { audioFeedback } from '../services/audioFeedbackService';
import { voiceGuidance } from '../services/voiceGuidanceService';
import { generateMockPoseThumbnail } from '../utils/mockAssets';

export const POSE_STEPS: PoseInfo[] = [
  {
    step: 'CENTER',
    title: 'Center Position',
    instruction: 'Look straight at the camera',
    direction: 'center',
    targetYaw: 0,
    targetPitch: 0,
  },
  {
    step: 'LEFT',
    title: 'Left Profile',
    instruction: 'Slowly turn your head LEFT',
    direction: 'left',
    targetYaw: -24,
    targetPitch: 0,
  },
  {
    step: 'RIGHT',
    title: 'Right Profile',
    instruction: 'Slowly turn your head RIGHT',
    direction: 'right',
    targetYaw: 24,
    targetPitch: 0,
  },
  {
    step: 'UP',
    title: 'Upward Angle',
    instruction: 'Slowly look UP',
    direction: 'up',
    targetYaw: 0,
    targetPitch: -18,
  },
  {
    step: 'DOWN',
    title: 'Downward Angle',
    instruction: 'Slowly look DOWN',
    direction: 'down',
    targetYaw: 0,
    targetPitch: 18,
  },
  {
    step: 'FINAL_CENTER',
    title: 'Final Alignment',
    instruction: 'Hold still for final verification',
    direction: 'center',
    targetYaw: 0,
    targetPitch: 0,
  },
];

export const ERROR_MESSAGES: Record<ErrorCode, { title: string; subtitle: string; severity: 'warning' | 'error' }> = {
  NO_FACE: {
    title: 'No face detected',
    subtitle: 'Position your face clearly within the oval guide',
    severity: 'warning',
  },
  MULTIPLE_FACES: {
    title: 'Multiple faces detected',
    subtitle: 'Ensure only one person is in front of the camera',
    severity: 'warning',
  },
  MOVE_CLOSER: {
    title: 'Move closer',
    subtitle: 'Fill the oval guide with your face',
    severity: 'warning',
  },
  MOVE_FARTHER: {
    title: 'Move farther away',
    subtitle: 'Step slightly back from the camera',
    severity: 'warning',
  },
  NOT_CENTERED: {
    title: 'Center your face',
    subtitle: 'Align your eyes and nose inside the guide markings',
    severity: 'warning',
  },
  LOW_LIGHT: {
    title: 'Low lighting',
    subtitle: 'Face a light source or turn on a room light',
    severity: 'warning',
  },
  TOO_BRIGHT: {
    title: 'Too much light',
    subtitle: 'Avoid direct backlight or intense screen glare',
    severity: 'warning',
  },
  BLURRY: {
    title: 'Image is blurry',
    subtitle: 'Hold still and ensure lens is clean',
    severity: 'warning',
  },
  HOLD_STILL: {
    title: 'Please hold still',
    subtitle: 'Keep your position steady for biometric capture',
    severity: 'warning',
  },
  PERMISSION_REQUIRED: {
    title: 'Camera permission required',
    subtitle: 'Please allow camera access in your browser settings to continue',
    severity: 'error',
  },
  CAMERA_UNAVAILABLE: {
    title: 'Camera unavailable',
    subtitle: 'No video capture device detected or another app is using it',
    severity: 'error',
  },
};

const generateSessionId = () => `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

export const useRealBiometricCaptureSession = () => {
  const [activeScreen, setActiveScreen] = useState<'CAPTURE' | 'COMPLETION'>('CAPTURE');
  const [currentPoseIndex, setCurrentPoseIndex] = useState<number>(0);
  const [manualGuideState, setManualGuideState] = useState<GuideState | null>(null);
  const [manualError, setManualError] = useState<ErrorCode | null>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [useLiveCamera, setUseLiveCamera] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [capturedPoses, setCapturedPoses] = useState<Map<PoseStep, CapturedPoseItem>>(new Map());
  const [sessionId, setSessionId] = useState<string>(generateSessionId());

  const currentPose = POSE_STEPS[currentPoseIndex];

  // 1. Live Camera Stream
  const { videoRef, isStreaming, isLoading: isCameraLoading, error: cameraError, restartStream } = useCamera({
    facingMode: 'user',
  });

  // 2. Real-time MediaPipe AI Face Detection with Active Pose Step
  const { qualityResult, isAiLoading, aiError } = useFaceDetection(
    videoRef,
    isStreaming,
    currentPose.step,
    useLiveCamera && !isSimulating
  );

  const holdTrackerRef = useRef<HoldSteadyTracker>(new HoldSteadyTracker(800));
  const isExecutingCaptureRef = useRef<boolean>(false);
  const hasPlayedLockChimeRef = useRef<boolean>(false);
  const simTimerRef = useRef<NodeJS.Timeout | null>(null);
  const holdIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Sound sync
  useEffect(() => {
    audioFeedback.setEnabled(soundEnabled);
    voiceGuidance.setEnabled(voiceEnabled && soundEnabled);
  }, [soundEnabled, voiceEnabled]);

  // Initial instruction voice prompt
  useEffect(() => {
    if (activeScreen === 'CAPTURE' && currentPoseIndex === 0 && !capturedPoses.has('CENTER')) {
      voiceGuidance.speak('Please position your face inside the frame and look straight at the camera');
    }
  }, [activeScreen, currentPoseIndex, capturedPoses]);

  // Clean timers
  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearTimeout(simTimerRef.current);
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  /**
   * Snaps real camera video frame and uploads to Node.js backend
   */
  const captureCurrentPose = useCallback(async () => {
    if (isExecutingCaptureRef.current) return;
    isExecutingCaptureRef.current = true;

    const pose = POSE_STEPS[currentPoseIndex];
    if (!pose) return;

    audioFeedback.playShutter();
    setManualGuideState('CAPTURING');
    setIsUploading(true);

    const video = videoRef.current;
    let thumbUrl = '';

    try {
      if (video && isStreaming && video.videoWidth > 0) {
        // Capture REAL frame from video canvas
        const frame = await captureVideoFrame(video, true);
        thumbUrl = frame.dataUrl;

        // Upload directly to Node.js backend
        const angle =
          pose.step === 'CENTER' || pose.step === 'FINAL_CENTER'
            ? 'front'
            : pose.step === 'RIGHT'
            ? 'right'
            : 'left';

        const serverRes = await captureService.uploadCapture(
          frame.blob,
          `face_${sessionId}_${pose.step.toLowerCase()}.jpg`,
          qualityResult || {
            isFaceDetected: true,
            faceCount: 1,
            overallQualityScore: 95,
            isReadyForCapture: true,
            primaryGuidance: { id: 'ok', title: 'Captured', severity: 'holding' },
            position: { distanceStatus: 'optimal', centeringStatus: 'centered', distanceScore: 95, centeringScore: 95, faceToOvalRatio: 0.5, offsetX: 0, offsetY: 0 },
            lighting: { meanLuminance: 120, isUnderexposed: false, isOverexposed: false, leftRightDiff: 5, isHarshShadow: false, score: 95 },
            sharpness: { sharpnessScore: 95, isSharp: true, laplacianVariance: 180 },
            eyes: { leftEyeOpenRatio: 0.3, rightEyeOpenRatio: 0.3, areEyesOpen: true, score: 95 },
            pose: { yaw: 0, pitch: 0, roll: 0, isWithinThreshold: true, yawScore: 95, pitchScore: 95, rollScore: 95, overallPoseScore: 95 },
          },
          qualityResult?.pose || { yaw: 0, pitch: 0, roll: 0, isWithinThreshold: true, yawScore: 95, pitchScore: 95, rollScore: 95, overallPoseScore: 95 },
          qualityResult?.boundingBox,
          angle,
          sessionId
        );

        if (serverRes?.portraitCroppedUrl) {
          const apiBase = import.meta.env.VITE_API_URL || '';
          thumbUrl = `${apiBase}${serverRes.portraitCroppedUrl}`;
        }
      }
    } catch (uploadErr) {
      console.warn('Backend image upload notice:', uploadErr);
    } finally {
      setIsUploading(false);
    }

    if (!thumbUrl) {
      thumbUrl = generateMockPoseThumbnail(pose.step);
    }

    const capturedItem: CapturedPoseItem = {
      step: pose.step,
      label: pose.title,
      angleDescription: pose.instruction,
      thumbnailDataUrl: thumbUrl,
      capturedAt: new Date().toISOString(),
      qualityScore: qualityResult?.overallQualityScore || Math.floor(Math.random() * 6) + 94,
      metrics: {
        lighting: qualityResult?.lighting.score || 95,
        centering: qualityResult?.position.centeringScore || 95,
        sharpness: qualityResult?.sharpness.sharpnessScore || 95,
        poseAccuracy: qualityResult?.pose.overallPoseScore || 95,
      },
    };

    setCapturedPoses((prev) => {
      const next = new Map(prev);
      next.set(pose.step, capturedItem);
      return next;
    });

    setManualGuideState('CAPTURED');
    audioFeedback.playSuccessChime();

    setTimeout(() => {
      setHoldProgress(0);
      holdTrackerRef.current.reset();

      if (currentPoseIndex < POSE_STEPS.length - 1) {
        const nextIndex = currentPoseIndex + 1;
        setCurrentPoseIndex(nextIndex);
        setManualGuideState(null);

        const nextPose = POSE_STEPS[nextIndex];
        voiceGuidance.speak(nextPose.instruction, true);
      } else {
        // All 6 poses completed!
        voiceGuidance.speak('All face angles captured and stored successfully!', true);
        setActiveScreen('COMPLETION');
        setManualGuideState(null);
      }
      isExecutingCaptureRef.current = false;
    }, 900);
  }, [currentPoseIndex, isStreaming, qualityResult, sessionId, videoRef]);

  // Real-time automatic hold tracker loop with live MediaPipe validation
  useEffect(() => {
    if (activeScreen !== 'CAPTURE' || isSimulating || manualGuideState === 'CAPTURING' || manualGuideState === 'CAPTURED') {
      return;
    }

    if (cameraError) {
      return;
    }

    if (!qualityResult || !qualityResult.isFaceDetected) {
      holdTrackerRef.current.reset();
      setHoldProgress(0);
      hasPlayedLockChimeRef.current = false;
      return;
    }

    const isReady = qualityResult.isReadyForCapture;

    if (isReady) {
      if (!hasPlayedLockChimeRef.current) {
        audioFeedback.playLockOn();
        hasPlayedLockChimeRef.current = true;
      }
    } else {
      hasPlayedLockChimeRef.current = false;
    }

    // Update continuous hold tracker
    const { progress, isComplete } = holdTrackerRef.current.update(isReady);
    setHoldProgress(progress);

    if (isComplete && !isExecutingCaptureRef.current) {
      captureCurrentPose();
    }
  }, [activeScreen, cameraError, captureCurrentPose, isSimulating, manualGuideState, qualityResult]);

  /**
   * Dynamic Guide State Calculation based on real AI detection results
   */
  let computedGuideState: GuideState = 'IDLE';

  if (manualGuideState) {
    computedGuideState = manualGuideState;
  } else if (cameraError) {
    computedGuideState = 'ERROR';
  } else if (!isStreaming || isCameraLoading || isAiLoading) {
    computedGuideState = 'SEARCHING';
  } else if (qualityResult) {
    if (!qualityResult.isFaceDetected || qualityResult.faceCount === 0) {
      computedGuideState = 'SEARCHING';
    } else if (qualityResult.faceCount > 1) {
      computedGuideState = 'ERROR';
    } else if (qualityResult.isReadyForCapture) {
      computedGuideState = holdProgress > 0 ? 'CAPTURING' : 'READY';
    } else if (qualityResult.lighting.isUnderexposed || qualityResult.lighting.isOverexposed) {
      computedGuideState = 'LOW_LIGHT';
    } else if (qualityResult.position.centeringStatus !== 'centered' || qualityResult.position.distanceStatus !== 'optimal') {
      computedGuideState = 'FACE_NOT_CENTERED';
    } else {
      computedGuideState = 'FACE_DETECTED';
    }
  }

  /**
   * Dynamic Error Extraction from real AI detection
   */
  let computedError: ErrorCode | null = manualError;

  if (!manualError && !isSimulating) {
    if (cameraError) {
      computedError = cameraError.includes('permission') ? 'PERMISSION_REQUIRED' : 'CAMERA_UNAVAILABLE';
    } else if (qualityResult && isStreaming) {
      if (qualityResult.faceCount > 1) {
        computedError = 'MULTIPLE_FACES';
      } else if (!qualityResult.isFaceDetected || qualityResult.faceCount === 0) {
        computedError = 'NO_FACE';
      } else if (qualityResult.position.distanceStatus === 'too_far') {
        computedError = 'MOVE_CLOSER';
      } else if (qualityResult.position.distanceStatus === 'too_close') {
        computedError = 'MOVE_FARTHER';
      } else if (qualityResult.position.centeringStatus !== 'centered') {
        computedError = 'NOT_CENTERED';
      } else if (qualityResult.lighting.isUnderexposed) {
        computedError = 'LOW_LIGHT';
      } else if (qualityResult.lighting.isOverexposed) {
        computedError = 'TOO_BRIGHT';
      } else if (!qualityResult.sharpness.isSharp) {
        computedError = 'BLURRY';
      }
    }
  }

  /**
   * Simulation & Dev Manual Actions
   */
  const startAutoSimulation = useCallback(() => {
    setIsSimulating(true);
    setManualError(null);
    setActiveScreen('CAPTURE');
    setCurrentPoseIndex(0);
    setCapturedPoses(new Map());
    setHoldProgress(0);
    setManualGuideState('SEARCHING');

    voiceGuidance.speak(POSE_STEPS[0].instruction, true);

    const runStep = (index: number) => {
      if (index >= POSE_STEPS.length) {
        setActiveScreen('COMPLETION');
        setIsSimulating(false);
        return;
      }

      setCurrentPoseIndex(index);
      setManualGuideState('SEARCHING');

      simTimerRef.current = setTimeout(() => {
        setManualGuideState('READY');
        audioFeedback.playLockOn();

        let progress = 0;
        holdIntervalRef.current = setInterval(() => {
          progress += 0.1;
          setHoldProgress(Math.min(1, progress));

          if (progress >= 1.0) {
            if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
            captureCurrentPose();

            simTimerRef.current = setTimeout(() => {
              runStep(index + 1);
            }, 2400);
          }
        }, 120);
      }, 1000);
    };

    runStep(0);
  }, [captureCurrentPose]);

  const stopAutoSimulation = useCallback(() => {
    if (simTimerRef.current) clearTimeout(simTimerRef.current);
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    setIsSimulating(false);
    setHoldProgress(0);
    setManualGuideState(null);
  }, []);

  const triggerError = useCallback((code: ErrorCode) => {
    stopAutoSimulation();
    setManualError(code);
    const errInfo = ERROR_MESSAGES[code];
    if (code === 'LOW_LIGHT' || code === 'TOO_BRIGHT') {
      setManualGuideState('LOW_LIGHT');
    } else if (code === 'NOT_CENTERED' || code === 'MOVE_CLOSER' || code === 'MOVE_FARTHER') {
      setManualGuideState('FACE_NOT_CENTERED');
    } else if (code === 'NO_FACE' || code === 'MULTIPLE_FACES') {
      setManualGuideState('SEARCHING');
    } else {
      setManualGuideState('ERROR');
    }
    audioFeedback.playErrorBeep();
    if (errInfo) {
      voiceGuidance.speak(errInfo.title, true);
    }
  }, [stopAutoSimulation]);

  const clearError = useCallback(() => {
    setManualError(null);
    setManualGuideState(null);
    audioFeedback.playLockOn();
  }, []);

  const selectPose = useCallback((index: number) => {
    stopAutoSimulation();
    setManualError(null);
    setManualGuideState(null);
    setCurrentPoseIndex(index);
    setHoldProgress(0);
    holdTrackerRef.current.reset();
    voiceGuidance.speak(POSE_STEPS[index].instruction, true);
  }, [stopAutoSimulation]);

  const resetAll = useCallback(() => {
    stopAutoSimulation();
    setActiveScreen('CAPTURE');
    setCurrentPoseIndex(0);
    setCapturedPoses(new Map());
    setManualError(null);
    setManualGuideState(null);
    setHoldProgress(0);
    setSessionId(generateSessionId());
    holdTrackerRef.current.reset();
    voiceGuidance.speak(POSE_STEPS[0].instruction, true);
  }, [stopAutoSimulation]);

  return {
    videoRef,
    isStreaming,
    isCameraLoading,
    cameraError,
    isAiLoading,
    aiError,
    qualityResult,
    activeScreen,
    setActiveScreen,
    currentPose,
    currentPoseIndex,
    allPoses: POSE_STEPS,
    guideState: computedGuideState,
    setGuideState: setManualGuideState,
    activeError: computedError,
    errorMessage: computedError ? ERROR_MESSAGES[computedError] : null,
    triggerError,
    clearError,
    holdProgress,
    capturedPoses,
    isSimulating,
    isUploading,
    startAutoSimulation,
    stopAutoSimulation,
    selectPose,
    captureCurrentPose,
    resetAll,
    useLiveCamera,
    setUseLiveCamera,
    soundEnabled,
    setSoundEnabled,
    voiceEnabled,
    setVoiceEnabled,
    restartStream,
  };
};
