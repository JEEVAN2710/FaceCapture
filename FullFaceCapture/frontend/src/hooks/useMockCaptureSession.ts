import { useState, useEffect, useRef, useCallback } from 'react';
import { CapturedPoseItem, ErrorCode, GuideState, PoseInfo, PoseStep } from '../types/ui';
import { generateMockPoseThumbnail } from '../utils/mockAssets';
import { audioFeedback } from '../services/audioFeedbackService';
import { voiceGuidance } from '../services/voiceGuidanceService';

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
    subtitle: 'Position your face clearly within the oval aperture',
    severity: 'warning',
  },
  MULTIPLE_FACES: {
    title: 'Multiple faces detected',
    subtitle: 'Ensure only one person is in front of the lens',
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
    subtitle: 'Align your eyes and nose within the guide markings',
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
    subtitle: 'Please enable camera access in your browser settings to continue',
    severity: 'error',
  },
  CAMERA_UNAVAILABLE: {
    title: 'Camera unavailable',
    subtitle: 'No video capture device detected or another app is using it',
    severity: 'error',
  },
};

export const useMockCaptureSession = () => {
  const [activeScreen, setActiveScreen] = useState<'CAPTURE' | 'COMPLETION'>('CAPTURE');
  const [currentPoseIndex, setCurrentPoseIndex] = useState<number>(0);
  const [guideState, setGuideState] = useState<GuideState>('READY');
  const [activeError, setActiveError] = useState<ErrorCode | null>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [useLiveCamera, setUseLiveCamera] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [capturedPoses, setCapturedPoses] = useState<Map<PoseStep, CapturedPoseItem>>(new Map());

  const simTimerRef = useRef<NodeJS.Timeout | null>(null);
  const holdIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const currentPose = POSE_STEPS[currentPoseIndex];

  // Sound sync
  useEffect(() => {
    audioFeedback.setEnabled(soundEnabled);
    voiceGuidance.setEnabled(voiceEnabled && soundEnabled);
  }, [soundEnabled, voiceEnabled]);

  // Clean timers on unmount
  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearTimeout(simTimerRef.current);
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  /**
   * Captures the current pose and transitions to next pose or completion
   */
  const captureCurrentPose = useCallback(() => {
    const pose = POSE_STEPS[currentPoseIndex];
    if (!pose) return;

    setGuideState('CAPTURING');
    audioFeedback.playShutter();

    setTimeout(() => {
      const capturedItem: CapturedPoseItem = {
        step: pose.step,
        label: pose.title,
        angleDescription: pose.instruction,
        thumbnailDataUrl: generateMockPoseThumbnail(pose.step),
        capturedAt: new Date().toISOString(),
        qualityScore: Math.floor(Math.random() * 8) + 92, // 92 - 99%
        metrics: {
          lighting: Math.floor(Math.random() * 6) + 94,
          centering: Math.floor(Math.random() * 6) + 93,
          sharpness: Math.floor(Math.random() * 8) + 92,
          poseAccuracy: Math.floor(Math.random() * 6) + 94,
        },
      };

      setCapturedPoses((prev) => {
        const next = new Map(prev);
        next.set(pose.step, capturedItem);
        return next;
      });

      setGuideState('CAPTURED');
      audioFeedback.playSuccessChime();

      setTimeout(() => {
        setHoldProgress(0);
        if (currentPoseIndex < POSE_STEPS.length - 1) {
          const nextIndex = currentPoseIndex + 1;
          setCurrentPoseIndex(nextIndex);
          setGuideState('SEARCHING');

          const nextPose = POSE_STEPS[nextIndex];
          voiceGuidance.speak(nextPose.instruction, true);

          setTimeout(() => {
            setGuideState('READY');
            audioFeedback.playLockOn();
          }, 900);
        } else {
          // Flow Complete!
          voiceGuidance.speak('Face capture complete', true);
          setActiveScreen('COMPLETION');
          setIsSimulating(false);
        }
      }, 1000);
    }, 450);
  }, [currentPoseIndex]);

  /**
   * Automatic Real-Time Simulation Engine
   */
  const startAutoSimulation = useCallback(() => {
    setIsSimulating(true);
    setActiveError(null);
    setActiveScreen('CAPTURE');
    setCurrentPoseIndex(0);
    setCapturedPoses(new Map());
    setHoldProgress(0);
    setGuideState('SEARCHING');

    voiceGuidance.speak(POSE_STEPS[0].instruction, true);

    const runStep = (index: number) => {
      if (index >= POSE_STEPS.length) {
        setActiveScreen('COMPLETION');
        setIsSimulating(false);
        return;
      }

      setCurrentPoseIndex(index);
      setGuideState('SEARCHING');

      // 1. Searching for face / aligning
      simTimerRef.current = setTimeout(() => {
        setGuideState('READY');
        audioFeedback.playLockOn();

        // 2. Hold steady progress increment
        let progress = 0;
        holdIntervalRef.current = setInterval(() => {
          progress += 0.1;
          setHoldProgress(Math.min(1, progress));

          if (progress >= 1.0) {
            if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
            captureCurrentPose();

            // Schedule next pose after capture transition
            simTimerRef.current = setTimeout(() => {
              runStep(index + 1);
            }, 2300);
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
    setGuideState('READY');
  }, []);

  /**
   * Manual state and error setters for testing
   */
  const triggerError = useCallback((code: ErrorCode) => {
    stopAutoSimulation();
    setActiveError(code);
    const errInfo = ERROR_MESSAGES[code];
    if (code === 'LOW_LIGHT' || code === 'TOO_BRIGHT') {
      setGuideState('LOW_LIGHT');
    } else if (code === 'NOT_CENTERED' || code === 'MOVE_CLOSER' || code === 'MOVE_FARTHER') {
      setGuideState('FACE_NOT_CENTERED');
    } else if (code === 'NO_FACE' || code === 'MULTIPLE_FACES') {
      setGuideState('SEARCHING');
    } else {
      setGuideState('ERROR');
    }
    audioFeedback.playErrorBeep();
    if (errInfo) {
      voiceGuidance.speak(errInfo.title, true);
    }
  }, [stopAutoSimulation]);

  const clearError = useCallback(() => {
    setActiveError(null);
    setGuideState('READY');
    audioFeedback.playLockOn();
  }, []);

  const selectPose = useCallback((index: number) => {
    stopAutoSimulation();
    setActiveError(null);
    setCurrentPoseIndex(index);
    setGuideState('READY');
    setHoldProgress(0);
    voiceGuidance.speak(POSE_STEPS[index].instruction, true);
  }, [stopAutoSimulation]);

  const resetAll = useCallback(() => {
    stopAutoSimulation();
    setActiveScreen('CAPTURE');
    setCurrentPoseIndex(0);
    setCapturedPoses(new Map());
    setActiveError(null);
    setHoldProgress(0);
    setGuideState('READY');
    voiceGuidance.speak(POSE_STEPS[0].instruction, true);
  }, [stopAutoSimulation]);

  return {
    activeScreen,
    setActiveScreen,
    currentPose,
    currentPoseIndex,
    allPoses: POSE_STEPS,
    guideState,
    setGuideState,
    activeError,
    errorMessage: activeError ? ERROR_MESSAGES[activeError] : null,
    triggerError,
    clearError,
    holdProgress,
    capturedPoses,
    isSimulating,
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
  };
};
