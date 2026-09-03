import React, { useRef, useState, useEffect } from 'react';
import { FaceQualityResult } from '../../types/face';
import { FaceGuideOverlay } from '../face-guide/FaceGuideOverlay';
import { FaceMeshCanvas } from '../face-guide/FaceMeshCanvas';
import { CameraOff, Loader2 } from 'lucide-react';
import { Button } from '../common/Button';

interface CameraViewportProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isStreaming: boolean;
  isLoading: boolean;
  error: string | null;
  qualityResult: FaceQualityResult | null;
  holdProgress: number;
  isReady: boolean;
  showMeshOverlay: boolean;
  mirrorCamera: boolean;
  onRetry: () => void;
}

export const CameraViewport: React.FC<CameraViewportProps> = ({
  videoRef,
  isStreaming,
  isLoading,
  error,
  qualityResult,
  holdProgress,
  isReady,
  showMeshOverlay,
  mirrorCamera,
  onRetry,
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

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[480px] bg-black flex items-center justify-center overflow-hidden select-none"
    >
      {/* Video Element */}
      <video
        ref={videoRef as React.RefObject<HTMLVideoElement>}
        playsInline
        muted
        autoPlay
        className={`w-full h-full object-cover ${mirrorCamera ? '-scale-x-100' : ''}`}
      />

      {/* Loading Indicator */}
      {isLoading && (
        <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-apple-accent animate-spin" />
          <span className="text-sm font-medium text-zinc-300">Initializing camera feed...</span>
        </div>
      )}

      {/* Error View */}
      {error && !isLoading && (
        <div className="absolute inset-0 z-30 bg-zinc-950 p-6 flex flex-col items-center justify-center text-center gap-4">
          <div className="p-4 rounded-full bg-red-500/15 text-apple-red border border-red-500/30">
            <CameraOff className="w-8 h-8" />
          </div>
          <div className="max-w-sm">
            <h3 className="text-base font-semibold text-white mb-1">Camera Access Required</h3>
            <p className="text-xs text-zinc-400">{error}</p>
          </div>
          <Button onClick={onRetry} variant="glass" size="sm">
            Try Again
          </Button>
        </div>
      )}

      {/* Face Mesh Landmark Wireframe (Optional) */}
      {isStreaming && !isLoading && !error && showMeshOverlay && (
        <FaceMeshCanvas
          landmarks={qualityResult?.landmarks}
          width={dimensions.width}
          height={dimensions.height}
          mirror={mirrorCamera}
          isVisible={showMeshOverlay}
        />
      )}

      {/* iPhone FaceID Scanning Oval Overlay */}
      {isStreaming && !isLoading && !error && (
        <FaceGuideOverlay
          containerWidth={dimensions.width}
          containerHeight={dimensions.height}
          qualityResult={qualityResult}
          holdProgress={holdProgress}
          isReady={isReady}
        />
      )}
    </div>
  );
};
