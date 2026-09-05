import { useState, useEffect, useRef, useCallback } from 'react';
import { CameraDeviceInfo } from '../types/capture';

interface UseCameraProps {
  preferredDeviceId?: string;
  facingMode?: 'user' | 'environment';
  enabled?: boolean;
}

export const useCamera = ({
  preferredDeviceId,
  facingMode = 'user',
  enabled = true,
}: UseCameraProps = {}) => {
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | undefined>(preferredDeviceId);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeRequestRef = useRef<number>(0);

  // Enumerate connected cameras
  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = allDevices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setDevices(videoInputs);
    } catch (err) {
      console.warn('Failed to enumerate media devices:', err);
    }
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  }, []);

  const startStream = useCallback(
    async (deviceId?: string) => {
      const requestId = ++activeRequestRef.current;
      setIsLoading(true);
      setError(null);
      stopStream();

      let stream: MediaStream | null = null;

      try {
        // Multi-tier progressive constraints fallback for maximum mobile and desktop compatibility
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              deviceId: deviceId ? { exact: deviceId } : undefined,
              facingMode: deviceId ? undefined : { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          });
        } catch (err1) {
          try {
            console.warn('Tier 1 camera constraints failed, trying facingMode fallback...', err1);
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode },
            });
          } catch (err2) {
            console.warn('Tier 2 camera constraints failed, trying basic video: true...', err2);
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: true,
            });
          }
        }

        // If another request started while getUserMedia was resolving, discard this stream
        if (requestId !== activeRequestRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          const video = videoRef.current;
          video.srcObject = stream;

          const playVideo = async () => {
            if (requestId !== activeRequestRef.current) return;
            try {
              await video.play();
              setIsStreaming(true);
              setIsLoading(false);
            } catch (playErr: unknown) {
              if (playErr instanceof Error && playErr.name === 'AbortError') {
                return;
              }
              console.warn('Video play notice:', playErr);
            }
          };

          if (video.readyState >= 2) {
            playVideo();
          } else {
            video.onloadedmetadata = playVideo;
          }
        }

        if (requestId === activeRequestRef.current) {
          setIsStreaming(true);
          setActiveDeviceId(deviceId);
          setIsLoading(false);
          await refreshDevices();
        }
      } catch (err: unknown) {
        if (requestId !== activeRequestRef.current) return;

        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }

        console.error('Camera access error:', err);
        const errMsg =
          err instanceof Error
            ? err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
              ? 'Camera permission was denied. Please allow camera access in your browser.'
              : err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError'
              ? 'No camera device found on this system.'
              : err.name === 'NotReadableError' || err.name === 'TrackStartError'
              ? 'Camera is in use by another application.'
              : err.message
            : 'Failed to access camera.';
        setError(errMsg);
        setIsStreaming(false);
        setIsLoading(false);
      }
    },
    [facingMode, refreshDevices, stopStream]
  );

  const switchCamera = useCallback(
    (newDeviceId: string) => {
      startStream(newDeviceId);
    },
    [startStream]
  );

  const restartStream = useCallback(() => {
    return startStream(activeDeviceId);
  }, [activeDeviceId, startStream]);

  // Ensure stream starts on mount when enabled, or stops when disabled
  useEffect(() => {
    if (enabled) {
      startStream(activeDeviceId);
    } else {
      activeRequestRef.current++;
      stopStream();
    }
    return () => {
      activeRequestRef.current++;
      stopStream();
    };
  }, [activeDeviceId, enabled, startStream, stopStream]);

  // Ensure video element always receives the active stream whenever it mounts or remounts
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream && stream.active) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
        video.play().catch((playErr: unknown) => {
          if (playErr instanceof Error && playErr.name === 'AbortError') return;
          console.warn('Video attach play notice:', playErr);
        });
      }
    }
  });

  return {
    videoRef,
    isStreaming,
    isLoading,
    error,
    devices,
    activeDeviceId,
    switchCamera,
    restartStream,
  };
};
