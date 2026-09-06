import { useState, useEffect, useRef, useCallback } from 'react';
import { CapturedSingleFaceItem, ErrorCode, GuideState, PoseInfo } from '../types/ui';
import { useCamera } from './useCamera';
import { useFaceDetection } from './useFaceDetection';
import { HoldSteadyTracker } from '../capture-engine/holdSteadyTracker';
import { captureVideoFrame } from '../utils/canvasUtils';
import { captureService } from '../services/captureService';
import { apiClient } from '../services/apiClient';
import { audioFeedback } from '../services/audioFeedbackService';
import { voiceGuidance } from '../services/voiceGuidanceService';
import { EyeStateDetector } from '../face-engine/eyeStateDetector';
import { AntiSpoofDetector } from '../face-engine/antiSpoofDetector';
import { PhoneDetector } from '../face-engine/phoneDetector';
import { livenessEngine, ChallengeStep, LivenessChallengeType } from '../liveness-engine';
import { useLiveGeolocation } from './useLiveGeolocation';

export const SINGLE_POSE: PoseInfo = {
  step: 'CENTER',
  title: 'Biometric Frontal Portrait',
  instruction: 'Look straight at the camera and follow the motion prompts',
  direction: 'center',
  targetYaw: 0,
  targetPitch: 0,
};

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
  FACE_OCCLUDED: {
    title: 'Uncover your face',
    subtitle: 'Remove hand, fist, or object covering mouth & chin',
    severity: 'error',
  },
  GLASSES_DETECTED: {
    title: 'Please remove glasses',
    subtitle: 'Remove spectacles / eyeglasses for biometric scan',
    severity: 'warning',
  },
  BLINK_REQUIRED: {
    title: 'Blink your eyes',
    subtitle: 'Blink once to verify live presence',
    severity: 'warning',
  },
  CHALLENGE_REQUIRED: {
    title: 'Interactive Challenge',
    subtitle: 'Follow the on-screen live challenge',
    severity: 'warning',
  },
  SCREEN_REPLAY_DETECTED: {
    title: 'Screen Replay Detected',
    subtitle: 'Digital screen or video playback detected. Look directly at camera',
    severity: 'error',
  },
  SWAP_ATTACK_DETECTED: {
    title: 'Face Swap Detected ❌',
    subtitle: 'Face changed! Complete live check with the same person',
    severity: 'error',
  },
  PHONE_DETECTED: {
    title: 'Smartphone / Screen Detected ❌',
    subtitle: 'Mobile phone or screen detected. Remove device from camera view',
    severity: 'error',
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

const generateSessionId = () => `session_single_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

import { handoffClient } from '../services/handoffClient';

interface UseSingleBiometricCaptureSessionProps {
  user?: { userId: number; fullName: string; email: string } | null;
  pan?: { panDocumentId: number; panNumber: string; panName: string } | null;
  handoffToken?: string | null;
}

export const useSingleBiometricCaptureSession = (props?: UseSingleBiometricCaptureSessionProps) => {
  const user = props?.user;
  const pan = props?.pan;
  const handoffToken = props?.handoffToken;

  const [activeScreen, setActiveScreen] = useState<'CAPTURE' | 'COMPLETION'>('CAPTURE');
  const [manualGuideState, setManualGuideState] = useState<GuideState | null>(null);
  const [manualError, setManualError] = useState<ErrorCode | null>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [useLiveCamera, setUseLiveCamera] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [requireBlinkLiveness, setRequireBlinkLiveness] = useState<boolean>(true);
  const [requireRemoveGlasses, setRequireRemoveGlasses] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedSingleFaceItem | null>(null);
  const [sessionId, setSessionId] = useState<string>(generateSessionId());

  // Dedicated Liveness Session State
  const [livenessSessionId, setLivenessSessionId] = useState<string>('');
  const [livenessVerificationToken, setLivenessVerificationToken] = useState<string>('');

  // MySQL persistence state
  const [faceCaptureId, setFaceCaptureId] = useState<number | null>(null);
  const [verification, setVerification] = useState<import('../services/apiClient').VerificationResponse | null>(null);

  // 1. Live Camera Stream (Only active when on CAPTURE screen - turns off hardware on result screen)
  const isCameraEnabled = activeScreen === 'CAPTURE' && useLiveCamera;
  const { videoRef, isStreaming, isLoading: isCameraLoading, error: cameraError, restartStream } = useCamera({
    facingMode: 'user',
    enabled: isCameraEnabled,
  });

  // 2. Real-time MediaPipe AI Face Detection with Active Liveness, Occlusion & Glasses Detection
  const { qualityResult, isAiLoading, aiError } = useFaceDetection(
    videoRef,
    isStreaming,
    'CENTER',
    isCameraEnabled && !isSimulating,
    requireBlinkLiveness,
    requireRemoveGlasses
  );

  // 3. Live Geolocation capture hook
  const { requestCoordinates } = useLiveGeolocation();

  const holdTrackerRef = useRef<HoldSteadyTracker>(new HoldSteadyTracker(400));
  const isExecutingCaptureRef = useRef<boolean>(false);
  const hasPlayedLockChimeRef = useRef<boolean>(false);
  const hasPlayedBlinkChimeRef = useRef<boolean>(false);
  const simTimerRef = useRef<NodeJS.Timeout | null>(null);
  const holdIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Sound sync
  useEffect(() => {
    audioFeedback.setEnabled(soundEnabled);
    voiceGuidance.setEnabled(voiceEnabled && soundEnabled);
  }, [soundEnabled, voiceEnabled]);

  const lastSpokenChallengeRef = useRef<string>('');
  const lastGlassesPromptTimeRef = useRef<number>(0);

  // Initialize Backend Liveness Session
  const initLivenessSession = useCallback(async () => {
    try {
      const serverRes = await apiClient.startLivenessSession();
      if (serverRes?.success && serverRes.data) {
        setLivenessSessionId(serverRes.data.sessionId);
        const steps: ChallengeStep[] = serverRes.data.challenges.map((type, idx) => ({
          id: `step_${idx + 1}_${type}`,
          type: type as LivenessChallengeType,
          title: `Step ${idx + 1}: ${type}`,
          instruction: type === 'TURN_LEFT' ? 'Slightly turn head left' : type === 'TURN_RIGHT' ? 'Slightly turn head right' : type === 'LOOK_UP' ? 'Slightly look up' : type === 'LOOK_DOWN' ? 'Slightly look down' : type === 'BLINK' ? 'Blink your eyes' : 'Look straight ahead',
          status: 'PENDING',
          progress: 0,
        }));
        livenessEngine.startSession(steps, serverRes.data.sessionId);
        return;
      }
    } catch (err) {
      console.warn('Backend liveness session start notice, using local engine:', err);
    }
    // Fallback to client engine
    livenessEngine.startSession();
    setLivenessSessionId(livenessEngine.getSessionId());
  }, []);

  // Start session on capture screen mount
  useEffect(() => {
    if (activeScreen === 'CAPTURE' && !capturedPhoto) {
      EyeStateDetector.resetLiveness();
      AntiSpoofDetector.resetChallenge();
      lastSpokenChallengeRef.current = '';
      lastGlassesPromptTimeRef.current = 0;
      initLivenessSession();
      voiceGuidance.speak('Position your face in the oval and follow the prompts');
    }
  }, [activeScreen, capturedPhoto, initLivenessSession]);

  const hasSpokenGlassesThisSessionRef = useRef<boolean>(false);
  const lastSpokenStageRef = useRef<string>('');
  const missingFaceStreakRef = useRef<number>(0);

  // Dynamic voice guidance as active challenge stage changes & glasses prompt
  useEffect(() => {
    if (activeScreen !== 'CAPTURE') return;

    // 1. Spoken voice prompt for spectacles/glasses removal (speaks once when detected)
    if (requireRemoveGlasses && qualityResult?.glasses?.isWearingGlasses) {
      if (!hasSpokenGlassesThisSessionRef.current) {
        hasSpokenGlassesThisSessionRef.current = true;
        audioFeedback.playErrorBeep();
        voiceGuidance.speak('Please remove your glasses for biometric scan', true);
      }
      return;
    } else {
      hasSpokenGlassesThisSessionRef.current = false;
    }

    if (!requireBlinkLiveness || !qualityResult?.antiSpoof) return;

    const antiSpoof = qualityResult.antiSpoof;
    const stageKey = `${antiSpoof.currentStage}_${antiSpoof.activeChallenge}`;

    if (stageKey !== lastSpokenStageRef.current) {
      lastSpokenStageRef.current = stageKey;

      if (antiSpoof.currentStage === 'STAGE_1_BLINK') {
        audioFeedback.playTick();
        voiceGuidance.speak('Look straight and blink your eyes once', true);
      } else if (antiSpoof.currentStage === 'STAGE_2_CHALLENGE') {
        audioFeedback.playSuccessChime();
        if (antiSpoof.activeChallenge === 'TURN_LEFT') {
          voiceGuidance.speak('Now slightly turn your head to the left', true);
        } else if (antiSpoof.activeChallenge === 'TURN_RIGHT') {
          voiceGuidance.speak('Now slightly turn your head to the right', true);
        }
      } else if (antiSpoof.currentStage === 'STAGE_3_ALIGN_FRONTAL') {
        audioFeedback.playSuccessChime();
        voiceGuidance.speak('Now look straight at the camera and hold still', true);
      } else if (antiSpoof.currentStage === 'STAGE_COMPLETE' && !hasPlayedBlinkChimeRef.current) {
        hasPlayedBlinkChimeRef.current = true;
        audioFeedback.playLockOn();
        voiceGuidance.speak('Live presence verified! Hold still for capture', true);
      }
    }
  }, [activeScreen, qualityResult, requireBlinkLiveness, requireRemoveGlasses]);

  // Clean timers
  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearTimeout(simTimerRef.current);
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  /**
   * Final Shutter Execution: Capture live frame, check liveness, reverse-geocode & store in DB
   */
  const capturePhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !isStreaming) return;

    if (isExecutingCaptureRef.current) return;

    const phoneResult = PhoneDetector.getLatestResult();
    const isScreenOrPhoneSpoof =
      qualityResult?.antiSpoof?.isScreenOrVideoDetected ||
      phoneResult.isPhoneDetected ||
      qualityResult?.antiSpoof?.swapDetected;

    if (isScreenOrPhoneSpoof) {
      console.warn('❌ Capture firmly rejected: Screen / Smartphone replay detected at capture gate.');
      setHoldProgress(0);
      holdTrackerRef.current.reset();
      return;
    }

    isExecutingCaptureRef.current = true;
    audioFeedback.playShutter();
    setManualGuideState('CAPTURING');
    setIsUploading(true);

    let thumbUrl = '';

    try {
      // 1. Capture REAL high-res frame cropped to exact 4:5 portrait preview
      const frame = await captureVideoFrame(video, true, 4 / 5);
      thumbUrl = frame.dataUrl;

      // 2. Authoritative Backend Liveness Analysis
      let authToken = livenessVerificationToken;
      if (requireBlinkLiveness && livenessSessionId) {
        try {
          const livenessPayload = livenessEngine.getBackendVerificationPayload(frame.dataUrl);
          const backendLivenessRes = await apiClient.analyzeBackendLiveness(livenessPayload);
          if (backendLivenessRes?.data?.verificationToken) {
            authToken = backendLivenessRes.data.verificationToken;
            setLivenessVerificationToken(authToken);
          }
        } catch (livenessErr) {
          console.warn('Backend liveness analysis notice:', livenessErr);
        }
      }

      // 3. Upload to Node.js filesystem service
      try {
        const serverRes = await captureService.uploadCapture(
          frame.blob,
          `face_${sessionId}_center.jpg`,
          qualityResult || {
            isFaceDetected: true,
            faceCount: 1,
            overallQualityScore: 98,
            isReadyForCapture: true,
            primaryGuidance: { id: 'ok', title: 'Captured', severity: 'holding' },
            position: { distanceStatus: 'optimal', centeringStatus: 'centered', distanceScore: 98, centeringScore: 98, faceToOvalRatio: 0.5, offsetX: 0, offsetY: 0 },
            lighting: { meanLuminance: 125, isUnderexposed: false, isOverexposed: false, leftRightDiff: 4, isHarshShadow: false, score: 96 },
            sharpness: { sharpnessScore: 96, isSharp: true, laplacianVariance: 190 },
            occlusion: { isOccluded: false, isMouthCovered: false, isNoseCovered: false, isChinCovered: false, occlusionScore: 100 },
            glasses: { isWearingGlasses: false, confidence: 0, edgeDensity: 0 },
            eyes: { leftEyeOpenRatio: 0.3, rightEyeOpenRatio: 0.3, areEyesOpen: true, isBlinking: false, blinkCount: 1, livenessVerified: true, score: 98 },
            pose: { yaw: 0, pitch: 0, roll: 0, isWithinThreshold: true, yawScore: 98, pitchScore: 98, rollScore: 98, overallPoseScore: 98 },
          },
          qualityResult?.pose || { yaw: 0, pitch: 0, roll: 0, isWithinThreshold: true, yawScore: 98, pitchScore: 98, rollScore: 98, overallPoseScore: 98 },
          qualityResult?.boundingBox,
          'front',
          sessionId
        );

        if (serverRes?.portraitCroppedUrl) {
          const apiBase = apiClient.getBaseUrl();
          thumbUrl = `${apiBase}${serverRes.portraitCroppedUrl}`;
        }
      } catch (fsErr) {
        console.warn('Filesystem upload notice:', fsErr);
      }

      // 4. Request hardware GPS coordinates & Persist to MySQL
      let resolvedLoc: any = null;
      let latestVerification = null;
      if (user?.userId) {
        try {
          let liveCoords = await requestCoordinates();
          if (!liveCoords && typeof navigator !== 'undefined' && navigator.geolocation) {
            try {
              liveCoords = await new Promise<any>((resolve) => {
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    resolve({
                      latitude: pos.coords.latitude,
                      longitude: pos.coords.longitude,
                      accuracy: Math.round(pos.coords.accuracy),
                    });
                  },
                  () => resolve(null),
                  { enableHighAccuracy: false, timeout: 3500, maximumAge: 60000 }
                );
              });
            } catch {}
          }

          const dbFaceRes = await apiClient.storeFaceCapture({
            userId: user.userId,
            imageBase64: frame.dataUrl,
            qualityScore: qualityResult?.overallQualityScore || 96,
            brightnessScore: qualityResult?.lighting.score || 95,
            sharpnessScore: qualityResult?.sharpness.sharpnessScore || 95,
            latitude: liveCoords?.latitude,
            longitude: liveCoords?.longitude,
            accuracy: liveCoords?.accuracy,
            livenessSessionId,
            livenessVerificationToken: authToken,
          });

          if (dbFaceRes.success && dbFaceRes.faceCaptureId) {
            setFaceCaptureId(dbFaceRes.faceCaptureId);
            if (dbFaceRes.location) {
              resolvedLoc = dbFaceRes.location;
            }

            // 5. Create Verification Record & Trigger Deep Learning Comparison
            if (pan?.panDocumentId) {
              const verifRes = await apiClient.createVerification({
                userId: user.userId,
                panDocumentId: pan.panDocumentId,
                faceCaptureId: dbFaceRes.faceCaptureId,
                autoVerify: true,
              });
              if (verifRes.success) {
                setVerification(verifRes);
                latestVerification = verifRes;
              }
            }

            // 6. If operating as a mobile handoff session, notify backend immediately
            if (handoffToken) {
              handoffClient.completeHandoff(handoffToken, {
                faceCaptureId: dbFaceRes.faceCaptureId,
                verification: latestVerification,
                capturedPhoto: {
                  thumbnailDataUrl: thumbUrl,
                  capturedAt: new Date().toISOString(),
                  qualityScore: qualityResult?.overallQualityScore || 96,
                  livenessVerified: qualityResult?.eyes?.livenessVerified ?? true,
                  isWearingGlasses: qualityResult?.glasses?.isWearingGlasses ?? false,
                  location: resolvedLoc,
                  metrics: {
                    lighting: qualityResult?.lighting.score || 95,
                    centering: qualityResult?.position.centeringScore || 96,
                    sharpness: qualityResult?.sharpness.sharpnessScore || 95,
                    poseAccuracy: qualityResult?.pose.overallPoseScore || 98,
                    eyeOpenness: qualityResult?.eyes.score || 98,
                    livenessScore: qualityResult?.eyes.livenessVerified ? 100 : 90,
                    occlusionScore: qualityResult?.occlusion?.occlusionScore || 100,
                  },
                },
                location: resolvedLoc,
              }).catch((hndErr) => console.warn('Handoff completion report notice:', hndErr));
            }
          }
        } catch (mySqlErr) {
          console.error('MySQL Persistence Error:', mySqlErr);
        }
      }

      const item: CapturedSingleFaceItem = {
        thumbnailDataUrl: thumbUrl,
        capturedAt: new Date().toISOString(),
        qualityScore: qualityResult?.overallQualityScore || 96,
        livenessVerified: qualityResult?.eyes?.livenessVerified ?? true,
        isWearingGlasses: qualityResult?.glasses?.isWearingGlasses ?? false,
        location: resolvedLoc,
        metrics: {
          lighting: qualityResult?.lighting.score || 95,
          centering: qualityResult?.position.centeringScore || 96,
          sharpness: qualityResult?.sharpness.sharpnessScore || 95,
          poseAccuracy: qualityResult?.pose.overallPoseScore || 98,
          eyeOpenness: qualityResult?.eyes.score || 98,
          livenessScore: qualityResult?.eyes.livenessVerified ? 100 : 90,
          occlusionScore: qualityResult?.occlusion?.occlusionScore || 100,
        },
      };

      setCapturedPhoto(item);
      setManualGuideState('CAPTURED');
      audioFeedback.playSuccessChime();

      setHoldProgress(0);
      holdTrackerRef.current.reset();
      voiceGuidance.speak('Face verified and captured successfully!', true);
      setActiveScreen('COMPLETION');
      setManualGuideState(null);
    } catch (uploadErr) {
      console.warn('Backend image upload notice:', uploadErr);
    } finally {
      setIsUploading(false);
      isExecutingCaptureRef.current = false;
    }
  }, [handoffToken, pan?.panDocumentId, qualityResult, requestCoordinates, sessionId, user?.userId, videoRef]);

  // Real-time automatic hold tracker loop with live MediaPipe validation
  useEffect(() => {
    if (activeScreen !== 'CAPTURE' || isSimulating || manualGuideState === 'CAPTURING' || manualGuideState === 'CAPTURED') {
      return;
    }

    if (cameraError) {
      return;
    }

    if (!qualityResult || !qualityResult.isFaceDetected) {
      missingFaceStreakRef.current++;
      if (missingFaceStreakRef.current > 20) {
        EyeStateDetector.resetLiveness();
        AntiSpoofDetector.resetChallenge();
        hasPlayedLockChimeRef.current = false;
        hasPlayedBlinkChimeRef.current = false;
      }
      holdTrackerRef.current.reset();
      setHoldProgress(0);
      return;
    }

    missingFaceStreakRef.current = 0;

    const phoneResult = PhoneDetector.getLatestResult();
    const isSpoofed =
      qualityResult?.antiSpoof?.isScreenOrVideoDetected ||
      phoneResult.isPhoneDetected ||
      qualityResult?.antiSpoof?.swapDetected;

    if (isSpoofed) {
      holdTrackerRef.current.reset();
      setHoldProgress(0);
      hasPlayedLockChimeRef.current = false;
      return;
    }

    const isReady = qualityResult.isReadyForCapture && !isSpoofed;

    if (isReady) {
      if (!hasPlayedLockChimeRef.current) {
        audioFeedback.playLockOn();
        hasPlayedLockChimeRef.current = true;
      }
    } else {
      hasPlayedLockChimeRef.current = false;
    }

    // Update continuous hold tracker (800ms)
    const { progress, isComplete } = holdTrackerRef.current.update(isReady);
    setHoldProgress(progress);

    if (isComplete && !isExecutingCaptureRef.current) {
      capturePhoto();
    }
  }, [activeScreen, cameraError, capturePhoto, isSimulating, manualGuideState, qualityResult]);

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
    const antiSpoof = qualityResult.antiSpoof;
    const phoneResult = PhoneDetector.getLatestResult();

    if (phoneResult.isPhoneDetected) {
      computedGuideState = 'PHONE_DETECTED';
    } else if (!qualityResult.isFaceDetected || qualityResult.faceCount === 0) {
      computedGuideState = 'SEARCHING';
    } else if (qualityResult.faceCount > 1) {
      computedGuideState = 'ERROR';
    } else if (antiSpoof?.swapDetected) {
      computedGuideState = 'SWAP_ATTACK_DETECTED';
    } else if (antiSpoof?.isScreenOrVideoDetected) {
      computedGuideState = 'SCREEN_SPOOF_DETECTED';
    } else if (qualityResult.occlusion.isOccluded) {
      computedGuideState = 'FACE_OCCLUDED';
    } else if (requireRemoveGlasses && qualityResult.glasses.isWearingGlasses) {
      computedGuideState = 'GLASSES_DETECTED';
    } else if (qualityResult.isReadyForCapture) {
      computedGuideState = holdProgress > 0 ? 'CAPTURING' : 'READY';
    } else if (requireBlinkLiveness && antiSpoof && !antiSpoof.isChallengeComplete) {
      if (antiSpoof.currentStage === 'STAGE_1_BLINK') {
        computedGuideState = 'BLINK_PROMPT';
      } else if (antiSpoof.currentStage === 'STAGE_2_CHALLENGE') {
        if (antiSpoof.activeChallenge === 'TURN_LEFT') {
          computedGuideState = 'CHALLENGE_TURN_LEFT';
        } else if (antiSpoof.activeChallenge === 'TURN_RIGHT') {
          computedGuideState = 'CHALLENGE_TURN_RIGHT';
        } else if (antiSpoof.activeChallenge === 'SMILE') {
          computedGuideState = 'CHALLENGE_SMILE';
        } else {
          computedGuideState = 'BLINK_PROMPT';
        }
      } else {
        computedGuideState = 'READY';
      }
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
      const antiSpoof = qualityResult.antiSpoof;
      const phoneResult = PhoneDetector.getLatestResult();

      if (phoneResult.isPhoneDetected) {
        computedError = 'PHONE_DETECTED';
      } else if (qualityResult.faceCount > 1) {
        computedError = 'MULTIPLE_FACES';
      } else if (!qualityResult.isFaceDetected || qualityResult.faceCount === 0) {
        computedError = 'NO_FACE';
      } else if (antiSpoof?.swapDetected) {
        computedError = 'SWAP_ATTACK_DETECTED';
      } else if (antiSpoof?.isScreenOrVideoDetected) {
        computedError = 'SCREEN_REPLAY_DETECTED';
      } else if (qualityResult.occlusion.isOccluded) {
        computedError = 'FACE_OCCLUDED';
      } else if (requireRemoveGlasses && qualityResult.glasses.isWearingGlasses) {
        computedError = 'GLASSES_DETECTED';
      } else if (qualityResult.position.distanceStatus === 'too_far') {
        computedError = 'MOVE_CLOSER';
      } else if (qualityResult.position.distanceStatus === 'too_close') {
        computedError = 'MOVE_FARTHER';
      } else if (qualityResult.position.centeringStatus !== 'centered' && antiSpoof?.currentStage !== 'STAGE_2_CHALLENGE') {
        computedError = 'NOT_CENTERED';
      } else if (qualityResult.lighting.isUnderexposed) {
        computedError = 'LOW_LIGHT';
      } else if (qualityResult.lighting.isOverexposed) {
        computedError = 'TOO_BRIGHT';
      } else if (!qualityResult.sharpness.isSharp) {
        computedError = 'BLURRY';
      } else if (requireBlinkLiveness && antiSpoof && !antiSpoof.isChallengeComplete) {
        computedError = antiSpoof.currentStage === 'STAGE_1_BLINK' ? 'BLINK_REQUIRED' : 'CHALLENGE_REQUIRED';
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
    setCapturedPhoto(null);
    setHoldProgress(0);
    setManualGuideState('SEARCHING');

    voiceGuidance.speak(SINGLE_POSE.instruction, true);

    simTimerRef.current = setTimeout(() => {
      // Step 1: Simulate Face Detected + Blink Prompt
      setManualGuideState('BLINK_PROMPT');
      voiceGuidance.speak('Blink your eyes to verify', true);

      simTimerRef.current = setTimeout(() => {
        // Step 2: Simulate Blink Completed
        EyeStateDetector.setLivenessVerified(true);
        audioFeedback.playSuccessChime();
        setManualGuideState('READY');
        audioFeedback.playLockOn();

        // Step 3: Hold progress
        let progress = 0;
        holdIntervalRef.current = setInterval(() => {
          progress += 0.12;
          setHoldProgress(Math.min(1, progress));

          if (progress >= 1.0) {
            if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
            capturePhoto();
            setIsSimulating(false);
          }
        }, 100);
      }, 1200);
    }, 1000);
  }, [capturePhoto]);

  const stopAutoSimulation = useCallback(() => {
    if (simTimerRef.current) clearTimeout(simTimerRef.current);
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    setIsSimulating(false);
    setHoldProgress(0);
    setManualGuideState(null);
  }, []);

  const simulateBlink = useCallback(() => {
    EyeStateDetector.setLivenessVerified(true);
    audioFeedback.playSuccessChime();
    voiceGuidance.speak('Liveness verified!', true);
  }, []);

  const triggerError = useCallback((code: ErrorCode) => {
    stopAutoSimulation();
    setManualError(code);
    const errInfo = ERROR_MESSAGES[code];
    if (code === 'LOW_LIGHT' || code === 'TOO_BRIGHT') {
      setManualGuideState('LOW_LIGHT');
    } else if (code === 'NOT_CENTERED' || code === 'MOVE_CLOSER' || code === 'MOVE_FARTHER') {
      setManualGuideState('FACE_NOT_CENTERED');
    } else if (code === 'FACE_OCCLUDED') {
      setManualGuideState('FACE_OCCLUDED');
    } else if (code === 'GLASSES_DETECTED') {
      setManualGuideState('GLASSES_DETECTED');
    } else if (code === 'BLINK_REQUIRED') {
      setManualGuideState('BLINK_PROMPT');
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

  const resetAll = useCallback(() => {
    isExecutingCaptureRef.current = false;
    hasPlayedLockChimeRef.current = false;
    hasPlayedBlinkChimeRef.current = false;
    stopAutoSimulation();
    EyeStateDetector.resetLiveness();
    AntiSpoofDetector.resetChallenge();
    livenessEngine.reset();
    lastSpokenChallengeRef.current = '';
    setActiveScreen('CAPTURE');
    setCapturedPhoto(null);
    setFaceCaptureId(null);
    setVerification(null);
    setManualError(null);
    setManualGuideState(null);
    setHoldProgress(0);
    setSessionId(generateSessionId());
    holdTrackerRef.current.reset();
    initLivenessSession();
    restartStream();
    voiceGuidance.speak(SINGLE_POSE.instruction, true);
  }, [initLivenessSession, restartStream, stopAutoSimulation]);

  const setCompletedState = useCallback((data: {
    capturedPhoto: CapturedSingleFaceItem;
    faceCaptureId: number;
    verification?: any;
  }) => {
    setCapturedPhoto(data.capturedPhoto);
    setFaceCaptureId(data.faceCaptureId);
    if (data.verification) {
      setVerification(data.verification);
    }
    setActiveScreen('COMPLETION');
  }, []);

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
    currentPose: SINGLE_POSE,
    guideState: computedGuideState,
    setGuideState: setManualGuideState,
    activeError: computedError,
    errorMessage: computedError ? ERROR_MESSAGES[computedError] : null,
    triggerError,
    clearError,
    holdProgress,
    capturedPhoto,
    faceCaptureId,
    verification,
    isSimulating,
    isUploading,
    requireBlinkLiveness,
    setRequireBlinkLiveness,
    requireRemoveGlasses,
    setRequireRemoveGlasses,
    simulateBlink,
    startAutoSimulation,
    stopAutoSimulation,
    capturePhoto,
    resetAll,
    useLiveCamera,
    setUseLiveCamera,
    soundEnabled,
    setSoundEnabled,
    voiceEnabled,
    setVoiceEnabled,
    restartStream,
    setCompletedState,
  };
};
