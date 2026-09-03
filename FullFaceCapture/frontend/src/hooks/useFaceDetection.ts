import { useState, useEffect, useRef, useCallback } from 'react';
import { FaceQualityResult } from '../types/face';
import { PoseStep } from '../types/ui';
import { faceLandmarkerService } from '../face-engine/faceLandmarkerService';
import { QualityEvaluator } from '../face-engine/qualityEvaluator';

export const useFaceDetection = (
  videoRef: React.RefObject<HTMLVideoElement | null>,
  isStreaming: boolean,
  targetStep: PoseStep = 'CENTER',
  isEnabled = true
) => {
  const [qualityResult, setQualityResult] = useState<FaceQualityResult | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(true);
  const [aiError, setAiError] = useState<string | null>(null);

  const animationFrameRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const targetStepRef = useRef<PoseStep>(targetStep);

  useEffect(() => {
    targetStepRef.current = targetStep;
  }, [targetStep]);

  // Initialize MediaPipe AI Model
  useEffect(() => {
    let isMounted = true;

    const initLandmarker = async () => {
      setIsAiLoading(true);
      setAiError(null);

      try {
        await faceLandmarkerService.initialize();
        if (isMounted) {
          setIsAiLoading(false);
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
  }, []);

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

      try {
        const detection = faceLandmarkerService.detectForVideo(video, timestamp);
        const quality = QualityEvaluator.evaluate(detection, video, targetStepRef.current);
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
