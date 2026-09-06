import { useState, useEffect, useRef, useCallback } from 'react';
import { FaceQualityResult } from '../types/face';
import { PoseStep } from '../types/ui';
import { faceLandmarkerService } from '../face-engine/faceLandmarkerService';
import { QualityEvaluator } from '../face-engine/qualityEvaluator';
import { PhoneDetector } from '../face-engine/phoneDetector';
import { livenessEngine } from '../liveness-engine';
import { AdaptivePerformanceEngine } from '../face-engine/adaptivePerformanceEngine';

export const useFaceDetection = (
  videoRef: React.RefObject<HTMLVideoElement | null>,
  isStreaming: boolean,
  targetStep: PoseStep = 'CENTER',
  isEnabled = true,
  requireLivenessBlink = true,
  requireRemoveGlasses = true
) => {
  const [qualityResult, setQualityResult] = useState<FaceQualityResult | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(true);
  const [aiError, setAiError] = useState<string | null>(null);

  const animationFrameRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const targetStepRef = useRef<PoseStep>(targetStep);
  const requireLivenessRef = useRef<boolean>(requireLivenessBlink);
  const requireRemoveGlassesRef = useRef<boolean>(requireRemoveGlasses);

  useEffect(() => {
    targetStepRef.current = targetStep;
  }, [targetStep]);

  useEffect(() => {
    requireLivenessRef.current = requireLivenessBlink;
  }, [requireLivenessBlink]);

  useEffect(() => {
    requireRemoveGlassesRef.current = requireRemoveGlasses;
  }, [requireRemoveGlasses]);

  // Check if current client is a mobile device to optimize neural model overhead
  const isMobileDevice =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

  // Initialize MediaPipe AI Model & COCO-SSD Phone/Screen Detector
  useEffect(() => {
    let isMounted = true;

    const initLandmarker = async () => {
      setIsAiLoading(true);
      setAiError(null);

      try {
        // 1. Initialize FaceLandmarker on the critical path
        await faceLandmarkerService.initialize();
        if (isMounted) {
          setIsAiLoading(false);
        }

        // 2. Load PhoneDetector ONLY on desktop devices in background (non-blocking)
        if (!isMobileDevice) {
          PhoneDetector.init().catch((err) => {
            console.warn('Non-critical: PhoneDetector background load notice:', err);
          });
        }
      } catch (err: unknown) {
        console.error('Face landmarker initialization failed:', err);
        if (isMounted) {
          setAiError(
            err instanceof Error
              ? err.message
              : 'Failed to load face detection neural network.'
          );
          setIsAiLoading(false);
        }
      }
    };

    initLandmarker();

    return () => {
      isMounted = false;
    };
  }, [isMobileDevice]);

  const lastPhoneDetectTimeRef = useRef<number>(0);

  // Frame detection loop
  const processFrame = useCallback(() => {
    const video = videoRef.current;

    if (
      !video ||
      !isStreaming ||
      !isEnabled ||
      video.paused ||
      video.ended ||
      video.readyState < 2
    ) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
      return;
    }

    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      const timestamp = performance.now();
      AdaptivePerformanceEngine.recordFrame(timestamp);

      try {
        // Trigger background smartphone & screen detection (350ms on desktop, 500ms on mobile)
        const checkInterval = isMobileDevice ? 500 : 350;
        if (timestamp - lastPhoneDetectTimeRef.current > checkInterval) {
          lastPhoneDetectTimeRef.current = timestamp;
          PhoneDetector.detectDevices(video).catch(() => {});
        }

        const detection = faceLandmarkerService.detectForVideo(video, timestamp);
        const quality = QualityEvaluator.evaluate(
          detection,
          video,
          targetStepRef.current,
          requireLivenessRef.current,
          requireRemoveGlassesRef.current
        );

        // Feed to dedicated Liveness Engine
        if (requireLivenessRef.current && quality.isFaceDetected) {
          livenessEngine.processFrame(
            video,
            quality.landmarks,
            quality.boundingBox,
            quality.pose,
            quality.lighting,
            quality.sharpness,
            detection?.faceBlendshapes?.[0]
          );
        }

        setQualityResult(quality);
      } catch (detErr) {
        console.warn('Frame detection notice:', detErr);
      }
    }

    animationFrameRef.current = requestAnimationFrame(processFrame);
  }, [isEnabled, isStreaming, videoRef]);

  useEffect(() => {
    if (isStreaming && !isAiLoading && isEnabled) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isStreaming, isAiLoading, isEnabled, processFrame]);

  return {
    qualityResult,
    isAiLoading,
    aiError,
  };
};
