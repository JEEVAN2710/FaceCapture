import React, { useRef, useState, useEffect } from 'react';
import { BiometricFaceGuide } from '../face-guide/BiometricFaceGuide';
import { GuideState, PoseStep } from '../../types/ui';
import { CameraOff, Video, AlertCircle, RefreshCw, Loader2, Zap } from 'lucide-react';
import { Button } from '../common/Button';

interface CinematicCameraViewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isStreaming: boolean;
  isLoading: boolean;
  error: string | null;
  restartStream: () => void;
  guideState: GuideState;
  currentPose: PoseStep;
  holdProgress: number;
  useLiveCamera: boolean;
  onToggleCamera: () => void;
  screenFlash?: boolean;
  onToggleFlash?: () => void;
}

export const CinematicCameraView: React.FC<CinematicCameraViewProps> = ({
  videoRef,
  isStreaming,
  isLoading,
  error,
  restartStream,
  guideState,
  currentPose,
  holdProgress,
  useLiveCamera,
  onToggleCamera,
  screenFlash = false,
  onToggleFlash,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 640, height: 480 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: Math.round(entry.contentRect.width),
          height: Math.round(entry.contentRect.height),
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const showLiveFeed = useLiveCamera && isStreaming && !error;
  const isFlashEngaged = screenFlash || guideState === 'LOW_LIGHT';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[500px] bg-black flex items-center justify-center overflow-hidden select-none"
    >
      {/* 1. Live Video Element (ALWAYS mounted in DOM so ref is never null!) */}
      <video
        ref={videoRef as unknown as React.RefObject<HTMLVideoElement>}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 w-full h-full object-cover -scale-x-100 brightness-[0.98] contrast-[1.03] transition-opacity duration-500 ${
          showLiveFeed ? 'opacity-100 z-0' : 'opacity-0 -z-10 pointer-events-none'
        }`}
      />

      {/* 2. Dark Cinematic Simulated Cyber Backdrop (when not using live feed or when loading) */}
      {!showLiveFeed && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0b10] via-[#040406] to-black flex items-center justify-center z-0">
          {/* Subtle Ambient Radial Glow */}
          <div
            className={`absolute w-[460px] h-[580px] rounded-full blur-[90px] opacity-25 transition-colors duration-700 ${
              guideState === 'READY' || guideState === 'CAPTURED'
                ? 'bg-emerald-500'
                : guideState === 'FACE_NOT_CENTERED' || guideState === 'LOW_LIGHT'
                ? 'bg-amber-500'
                : guideState === 'ERROR'
                ? 'bg-red-500'
                : 'bg-blue-600'
            }`}
          />

          {/* Futuristic Perspective Grid Lines */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:40px_40px] opacity-40" />

          {/* Minimalist 3D Silhouette Aura inside guide */}
          <div className="relative z-10 opacity-30 flex flex-col items-center">
            <div className="w-36 h-48 rounded-full border border-white/20 bg-zinc-900/40" />
            <div className="w-52 h-20 rounded-t-[50px] border-t border-white/20 bg-zinc-900/30 -mt-6" />
          </div>

          {/* Loading or Error Overlay Banner */}
          {useLiveCamera && isLoading && (
            <div className="absolute top-1/3 flex flex-col items-center gap-2 z-20">
              <Loader2 className="w-7 h-7 text-apple-accent animate-spin" />
              <span className="text-xs text-zinc-400 font-medium tracking-wide">
                Starting webcam stream...
              </span>
            </div>
          )}

          {useLiveCamera && error && (
            <div className="absolute top-1/3 flex flex-col items-center gap-3 p-4 rounded-2xl bg-zinc-900/90 border border-red-500/30 max-w-xs text-center z-20 shadow-2xl">
              <AlertCircle className="w-6 h-6 text-apple-red" />
              <span className="text-xs text-zinc-300 leading-snug">{error}</span>
              <Button
                variant="glass"
                size="sm"
                onClick={restartStream}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry Camera
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 3. Biometric Guide Oval Overlay (With Luminous White Retina Flash Ring) */}
      <BiometricFaceGuide
        guideState={guideState}
        currentPose={currentPose}
        holdProgress={holdProgress}
        containerWidth={dimensions.width}
        containerHeight={dimensions.height}
        screenFlash={isFlashEngaged}
      />

      {/* 4. Camera & Flash Controls (Bottom Left) */}
      <div className="absolute bottom-6 left-4 sm:left-6 z-30 pointer-events-auto flex items-center gap-2">
        <button
          onClick={onToggleCamera}
          className="glass-button px-3 py-1.5 rounded-full text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-2 border border-white/10"
          title="Toggle between live camera and simulated biometric backdrop"
        >
          {showLiveFeed ? (
            <>
              <Video className="w-3.5 h-3.5 text-apple-accent" />
              <span className="hidden sm:inline">Webcam Active</span>
            </>
          ) : (
            <>
              <CameraOff className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Simulated Feed</span>
            </>
          )}
        </button>

        {onToggleFlash && (
          <button
            onClick={onToggleFlash}
            className={`glass-button px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 border transition-all duration-200 ${
              isFlashEngaged
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-glow-amber'
                : 'text-zinc-300 hover:text-white border-white/10'
            }`}
            title="Toggle Screen Torch (White Flash Ring) for low lighting"
          >
            <Zap className={`w-3.5 h-3.5 ${isFlashEngaged ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{isFlashEngaged ? 'Screen Flash ON' : 'Screen Flash'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
