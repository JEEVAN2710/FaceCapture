import { useState, useEffect, useRef, useCallback } from 'react';
import { CaptureConfig, CapturedFrame, CaptureState, CaptureStep, MultiAngleSession } from '../types/capture';
import { FaceQualityResult } from '../types/face';
import { HoldSteadyTracker } from '../capture-engine/holdSteadyTracker';
import { captureVideoFrame } from '../utils/canvasUtils';
import { audioFeedback } from '../services/audioFeedbackService';
import { voiceGuidance } from '../services/voiceGuidanceService';
import { captureService } from '../services/captureService';

const generateSessionId = () => `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

export const useCaptureProcess = (
  videoRef: React.RefObject<HTMLVideoElement | null>,
  qualityResult: FaceQualityResult | null,
  currentStep: CaptureStep,
  setCurrentStep: React.Dispatch<React.SetStateAction<CaptureStep>>,
  config: CaptureConfig,
  isCameraReady: boolean,
  isAiReady: boolean
) => {
  const [state, setState] = useState<CaptureState>('UNINITIALIZED');
  const [holdProgress, setHoldProgress] = useState(0);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [session, setSession] = useState<MultiAngleSession>(() => ({
    sessionId: generateSessionId(),
    startedAt: new Date().toISOString(),
    front: null,
    right: null,
    left: null,
    isComplete: false,
  }));

  const holdTrackerRef = useRef<HoldSteadyTracker>(new HoldSteadyTracker(config.holdDurationMs));
  const hasPlayedLockChimeRef = useRef(false);
  const isExecutingCaptureRef = useRef(false);
  const currentStepRef = useRef<CaptureStep>(currentStep);

  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);

  useEffect(() => {
    voiceGuidance.setEnabled(config.voiceEnabled && config.soundEnabled);
  }, [config.voiceEnabled, config.soundEnabled]);

  useEffect(() => {
    holdTrackerRef.current.setHoldDuration(config.holdDurationMs);
  }, [config.holdDurationMs]);

  // Initial prompt speech when AI and camera are ready
  useEffect(() => {
    if (isCameraReady && isAiReady && currentStep === 'FRONT' && !session.front) {
      voiceGuidance.speak('Please look straight at the camera');
    }
  }, [isCameraReady, isAiReady, currentStep, session.front]);

  // Sync initialization state
  useEffect(() => {
    if (!isCameraReady) {
      setState('INITIALIZING_CAMERA');
    } else if (!isAiReady) {
      setState('INITIALIZING_AI');
    } else if (currentStep === 'COMPLETED') {
      setState('REVIEW');
    } else if (state === 'UNINITIALIZED' || state === 'INITIALIZING_AI' || state === 'INITIALIZING_CAMERA') {
      setState('READY_SEARCHING');
    }
  }, [isCameraReady, isAiReady, currentStep, state]);

  // Step capture executor
  const executeCapture = useCallback(async () => {
    if (isExecutingCaptureRef.current) return;
    const video = videoRef.current;
    if (!video || !qualityResult) return;

    isExecutingCaptureRef.current = true;
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 400);

    audioFeedback.playShutter();
    setState('CAPTURING');

    const step = currentStepRef.current;
    const angle = step.toLowerCase() as 'front' | 'right' | 'left';

    try {
      const frame = await captureVideoFrame(video, config.mirrorCamera);
      const frameData: CapturedFrame = {
        id: `cap_${angle}_${Date.now()}`,
        sessionId: session.sessionId,
        angle,
        timestamp: new Date().toISOString(),
        dataUrl: frame.dataUrl,
        blob: frame.blob,
        width: frame.width,
        height: frame.height,
        qualitySnapshot: qualityResult,
        poseSnapshot: qualityResult.pose,
        boxSnapshot: qualityResult.boundingBox,
      };

      // 1. Immediately store / upload to backend
      setIsUploading(true);
      setState('SAVING_STEP');

      try {
        const serverResult = await captureService.uploadCapture(
          frameData.blob,
          `face_${session.sessionId}_${angle}.jpg`,
          frameData.qualitySnapshot,
          frameData.poseSnapshot,
          frameData.boxSnapshot,
          angle,
          session.sessionId
        );
        frameData.serverResponse = serverResult;
      } catch (uploadErr) {
        console.warn(`Background upload for ${angle} failed:`, uploadErr);
      } finally {
        setIsUploading(false);
      }

      // 2. Advance to next step in 3-angle sequence
      if (step === 'FRONT') {
        setSession((prev) => ({ ...prev, front: frameData }));
        audioFeedback.playSuccessChime();
        voiceGuidance.speak('Great! Now slowly turn your head to the right', true);
        setCurrentStep('RIGHT');
        setState('READY_SEARCHING');
      } else if (step === 'RIGHT') {
        setSession((prev) => ({ ...prev, right: frameData }));
        audioFeedback.playSuccessChime();
        voiceGuidance.speak('Perfect! Now turn your head to the left', true);
        setCurrentStep('LEFT');
        setState('READY_SEARCHING');
      } else if (step === 'LEFT') {
        setSession((prev) => ({ ...prev, left: frameData, isComplete: true }));
        audioFeedback.playSuccessChime();
        voiceGuidance.speak('All face angles captured successfully!', true);
        setCurrentStep('COMPLETED');
        setState('REVIEW');
      }
    } catch (err: unknown) {
      console.error('Capture execution error:', err);
      setState('ERROR');
      setUploadError('Failed to capture and process frame.');
    } finally {
      holdTrackerRef.current.reset();
      setHoldProgress(0);
      isExecutingCaptureRef.current = false;
    }
  }, [config.mirrorCamera, qualityResult, session.sessionId, setCurrentStep, videoRef]);

  // Real-time quality reaction & hold-steady loop
  useEffect(() => {
    if (state === 'REVIEW' || state === 'CAPTURING' || state === 'SAVING_STEP' || currentStep === 'COMPLETED') {
      return;
    }

    if (!qualityResult || !qualityResult.isFaceDetected) {
      holdTrackerRef.current.reset();
      setHoldProgress(0);
      hasPlayedLockChimeRef.current = false;
      setState('READY_SEARCHING');
      return;
    }

    const isReady = qualityResult.isReadyForCapture;

    if (isReady) {
      setState('HOLDING_STEADY');
      if (!hasPlayedLockChimeRef.current) {
        audioFeedback.playLockOn();
        hasPlayedLockChimeRef.current = true;
      }
    } else {
      setState('ALIGNING');
      hasPlayedLockChimeRef.current = false;
    }

    // Process hold progress if auto-capture is enabled
    if (config.autoCapture) {
      const { progress, isComplete } = holdTrackerRef.current.update(isReady);
      setHoldProgress(progress);

      if (isComplete && !isExecutingCaptureRef.current) {
        executeCapture();
      }
    } else {
      setHoldProgress(isReady ? 1.0 : 0);
    }
  }, [config.autoCapture, currentStep, executeCapture, qualityResult, state]);

  // Reset entire session
  const resetSession = useCallback(() => {
    const newSessionId = generateSessionId();
    setSession({
      sessionId: newSessionId,
      startedAt: new Date().toISOString(),
      front: null,
      right: null,
      left: null,
      isComplete: false,
    });
    setCurrentStep('FRONT');
    setState('READY_SEARCHING');
    setHoldProgress(0);
    setUploadError(null);
    holdTrackerRef.current.reset();
    voiceGuidance.speak('Please look straight at the camera', true);
  }, [setCurrentStep]);

  // Retake a specific step
  const retakeStep = useCallback((step: CaptureStep) => {
    if (step === 'COMPLETED') return;
    setCurrentStep(step);
    setState('READY_SEARCHING');
    setHoldProgress(0);
    holdTrackerRef.current.reset();

    if (step === 'FRONT') {
      voiceGuidance.speak('Please look straight at the camera', true);
    } else if (step === 'RIGHT') {
      voiceGuidance.speak('Turn your head to the right', true);
    } else if (step === 'LEFT') {
      voiceGuidance.speak('Turn your head to the left', true);
    }
  }, [setCurrentStep]);

  return {
    state,
    session,
    holdProgress,
    isFlashing,
    isUploading,
    uploadError,
    triggerManualCapture: executeCapture,
    resetSession,
    retakeStep,
  };
};
