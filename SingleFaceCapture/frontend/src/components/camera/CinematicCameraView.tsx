import React, { useRef, useState, useEffect } from 'react';
import { BiometricFaceGuide } from '../face-guide/BiometricFaceGuide';
import { DynamicBiometricMeshOverlay } from '../face-guide/DynamicBiometricMeshOverlay';
import { GuideState, PoseStep } from '../../types/ui';
import { FaceQualityResult } from '../../types/face';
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
  qualityResult?: FaceQualityResult | null;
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
  qualityResult = null,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 380, height: 475 });

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: Math.round(entry.contentRect.width),
          height: Math.round(entry.contentRect.height),
        });
      }
    });

    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  const showLiveFeed = useLiveCamera && isStreaming && !error;
  const isFlashEngaged = screenFlash || guideState === 'LOW_LIGHT';

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none p-2 sm:p-4">
      {/* Background Ambient Glow */}
      <div
        className={`absolute w-[360px] h-[450px] rounded-full blur-[100px] opacity-20 pointer-events-none transition-colors duration-700 ${
          guideState === 'READY' || guideState === 'CAPTURED'
            ? 'bg-emerald-500'
            : guideState === 'BLINK_PROMPT' || guideState === 'FACE_NOT_CENTERED' || guideState === 'LOW_LIGHT'
            ? 'bg-amber-500'
            : guideState === 'ERROR' || guideState === 'FACE_OCCLUDED'
            ? 'bg-red-500'
            : 'bg-blue-600'
        }`}
      />

      {/* 4:5 Portrait Camera Card (Matching exact capture output aspect ratio & layout) */}
      <div
        ref={cardRef}
        className="relative aspect-[4/5] h-[60vh] sm:h-[65vh] max-h-[560px] min-h-[380px] w-auto max-w-[440px] rounded-3xl overflow-hidden bg-zinc-950 border border-white/20 shadow-2xl flex items-center justify-center transition-all duration-300"
        style={{
          boxShadow: isFlashEngaged
            ? '0 0 50px rgba(255, 255, 255, 0.4), 0 0 20px rgba(255, 255, 255, 0.2)'
            : guideState === 'READY' || guideState === 'CAPTURING'
            ? '0 0 35px rgba(48, 209, 88, 0.25), 0 15px 35px rgba(0,0,0,0.8)'
            : '0 15px 40px rgba(0, 0, 0, 0.8)',
        }}
      >
        {/* 1. Live Video Element (Clipped directly to 4:5 portrait frame) */}
        <video
          ref={videoRef as unknown as React.RefObject<HTMLVideoElement>}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-cover -scale-x-100 brightness-[0.98] contrast-[1.03] transition-opacity duration-500 ${
            showLiveFeed ? 'opacity-100 z-0' : 'opacity-0 -z-10 pointer-events-none'
          }`}
        />

        {/* 2. Simulated / Loading / Error Backdrop inside Card */}
        {!showLiveFeed && (
          <div className="absolute inset-0 bg-gradient-to-b from-[#0c0d14] via-[#050608] to-black flex items-center justify-center z-0">
            {/* Grid Pattern */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px] opacity-30" />

            {/* Silhouette */}
            <div className="relative z-10 opacity-30 flex flex-col items-center">
              <div className="w-28 h-36 rounded-full border border-white/20 bg-zinc-900/40" />
              <div className="w-40 h-16 rounded-t-[40px] border-t border-white/20 bg-zinc-900/30 -mt-4" />
            </div>

            {/* Loading Banner */}
            {useLiveCamera && isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 backdrop-blur-xs z-20">
                <Loader2 className="w-7 h-7 text-apple-accent animate-spin" />
                <span className="text-xs text-zinc-300 font-medium tracking-wide">
                  Starting camera...
                </span>
              </div>
            )}

            {/* Error Banner */}
            {useLiveCamera && error && (
              <div className="absolute inset-x-4 top-1/3 flex flex-col items-center gap-3 p-4 rounded-2xl bg-zinc-900/95 border border-red-500/30 text-center z-20 shadow-2xl">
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

        {/* 3. Real-Time Dynamic Biometric Geometric Graph & Constellation Mesh */}
        {showLiveFeed && qualityResult && (
          <DynamicBiometricMeshOverlay
            videoRef={videoRef}
            qualityResult={qualityResult}
            guideState={guideState}
            containerWidth={dimensions.width}
            containerHeight={dimensions.height}
          />
        )}

        {/* 4. Biometric Guide Oval & Radial Countdown Ring */}
        <BiometricFaceGuide
          guideState={guideState}
          currentPose={currentPose}
          holdProgress={holdProgress}
          containerWidth={dimensions.width}
          containerHeight={dimensions.height}
          screenFlash={isFlashEngaged}
        />

        {/* 5. Controls inside bottom of Camera Card */}
        <div className="absolute bottom-3 left-3 right-3 z-30 pointer-events-auto flex items-center justify-between">
          <button
            onClick={onToggleCamera}
            className="glass-button px-2.5 py-1 rounded-full text-[11px] font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 border border-white/10"
            title="Toggle between live webcam and simulated feed"
          >
            {showLiveFeed ? (
              <>
                <Video className="w-3 h-3 text-apple-accent" />
                <span className="hidden xs:inline sm:inline">Camera</span>
              </>
            ) : (
              <>
                <CameraOff className="w-3 h-3 text-zinc-400" />
                <span className="hidden xs:inline sm:inline">Simulated</span>
              </>
            )}
          </button>

          {onToggleFlash && (
            <button
              onClick={onToggleFlash}
              className={`glass-button px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 border transition-all duration-200 ${
                isFlashEngaged
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-glow-amber'
                  : 'text-zinc-300 hover:text-white border-white/10'
              }`}
              title="Toggle Screen Torch"
            >
              <Zap className={`w-3 h-3 ${isFlashEngaged ? 'fill-current' : ''}`} />
              <span>{isFlashEngaged ? 'Flash ON' : 'Flash'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
