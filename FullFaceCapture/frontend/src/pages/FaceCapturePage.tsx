import React, { useState } from 'react';
import { useRealBiometricCaptureSession } from '../hooks/useRealBiometricCaptureSession';
import { CinematicCameraView } from '../components/camera/CinematicCameraView';
import { CentralStatusBanner } from '../components/status/CentralStatusBanner';
import { PoseStepProgress } from '../components/progress/PoseStepProgress';
import { PoseTargetBox } from '../components/face-guide/PoseTargetBox';
import { MockStateController } from '../components/dev/MockStateController';
import { HelpModal } from '../components/common/HelpModal';
import { CompletionScreen } from './CompletionScreen';
import { Button } from '../components/common/Button';
import {
  ShieldCheck,
  HelpCircle,
  Volume2,
  VolumeX,
  Sparkles,
  Images,
} from 'lucide-react';

interface FaceCapturePageProps {
  onOpenGallery?: () => void;
}

export const FaceCapturePage: React.FC<FaceCapturePageProps> = ({ onOpenGallery }) => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);

  // Unified Real Biometric Capture Session Hook
  const {
    videoRef,
    isStreaming,
    isCameraLoading,
    cameraError,
    isAiLoading,
    qualityResult,
    activeScreen,
    currentPose,
    currentPoseIndex,
    allPoses,
    guideState,
    setGuideState,
    activeError,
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
    restartStream,
  } = useRealBiometricCaptureSession();

  // If session is complete, render Completion Screen with real photos
  if (activeScreen === 'COMPLETION') {
    return (
      <CompletionScreen
        capturedPoses={capturedPoses}
        onContinue={() => {
          if (onOpenGallery) {
            onOpenGallery();
          } else {
            resetAll();
          }
        }}
        onRetake={resetAll}
      />
    );
  }

  const isReady = guideState === 'READY' || guideState === 'CAPTURING';

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden flex flex-col items-center justify-between select-none">
      {/* 1. Clean Structured Header & Status Stack */}
      <div className="absolute top-0 inset-x-0 z-30 flex flex-col items-center gap-1.5 p-3 sm:p-4 pointer-events-auto">
        {/* Top Row: Brand & Secondary Actions */}
        <div className="flex items-center justify-between w-full max-w-5xl">
          {/* Brand Badge */}
          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1.5 rounded-2xl bg-zinc-900/80 border border-white/10 backdrop-blur-md flex items-center gap-2 shadow-lg">
              <ShieldCheck className="w-4 h-4 text-apple-accent" />
              <span className="text-xs font-bold text-white tracking-wide">FaceCapture</span>
            </div>

            {isAiLoading && (
              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 border border-white/5 animate-pulse font-medium">
                AI Loading
              </span>
            )}

            {isUploading && (
              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 animate-pulse font-medium">
                Saving...
              </span>
            )}
          </div>

          {/* Desktop 6-Pose Tracker */}
          <div className="hidden sm:block">
            <PoseStepProgress
              currentPoseIndex={currentPoseIndex}
              capturedPoses={capturedPoses}
              onSelectStep={selectPose}
            />
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5">
            {onOpenGallery && (
              <Button
                variant="glass"
                size="sm"
                onClick={onOpenGallery}
                leftIcon={<Images className="w-3.5 h-3.5" />}
                className="text-xs py-1"
              >
                Gallery
              </Button>
            )}

            <Button
              variant="glass"
              size="icon"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
            </Button>

            <Button
              variant="glass"
              size="icon"
              onClick={() => setIsHelpOpen(true)}
              title="Face Capture Help Guide"
            >
              <HelpCircle className="w-4 h-4 text-zinc-300" />
            </Button>
          </div>
        </div>

        {/* Mobile 6-Pose Segmented Tracker */}
        <div className="flex justify-center sm:hidden w-full pt-0.5">
          <PoseStepProgress
            currentPoseIndex={currentPoseIndex}
            capturedPoses={capturedPoses}
            onSelectStep={selectPose}
          />
        </div>

        {/* Central Instruction Banner */}
        <div className="w-full flex justify-center mt-1 pointer-events-none">
          <CentralStatusBanner
            guideState={guideState}
            currentPose={currentPose.step}
            activeError={activeError}
            holdProgress={holdProgress}
          />
        </div>
      </div>

      {/* 2. 3D Pose Aiming Target Box (Clean positioning away from oval and header) */}
      {qualityResult?.isFaceDetected && (
        <div className="absolute top-28 right-3 sm:top-24 sm:right-6 z-30 pointer-events-auto">
          <PoseTargetBox
            pose={qualityResult.pose}
            currentPose={currentPose.step}
            isReady={isReady}
            holdProgress={holdProgress}
          />
        </div>
      )}

      {/* 3. Primary Camera Area (Dominates screen) */}
      <main className="relative w-full h-full flex-1">
        <CinematicCameraView
          videoRef={videoRef}
          isStreaming={isStreaming}
          isLoading={isCameraLoading}
          error={cameraError}
          restartStream={restartStream}
          guideState={guideState}
          currentPose={currentPose.step}
          holdProgress={holdProgress}
          useLiveCamera={useLiveCamera}
          onToggleCamera={() => setUseLiveCamera(!useLiveCamera)}
          screenFlash={screenFlash}
          onToggleFlash={() => setScreenFlash(!screenFlash)}
        />
      </main>

      {/* 4. Minimalist Biometric Status Footer (Clean, zero clutter, no redundant button) */}
      <footer className="absolute bottom-0 inset-x-0 z-30 pb-5 pt-2 flex flex-col items-center gap-1.5 bg-gradient-to-t from-black/95 via-black/50 to-transparent pointer-events-auto">
        <div className="flex items-center justify-between w-full max-w-md px-6">
          {/* Left: Pose Index Pill */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium px-3 py-1.5 rounded-full bg-zinc-900/80 border border-white/10 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-apple-accent" />
            <span>Pose {currentPoseIndex + 1} of {allPoses.length}</span>
          </div>

          {/* Right: Quick Gallery Trigger */}
          {onOpenGallery && (
            <button
              onClick={onOpenGallery}
              className="px-3 py-1.5 rounded-full glass-button text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1.5"
              title="View Captured Biometric Proofs"
            >
              <Images className="w-3.5 h-3.5" />
              <span>Gallery</span>
            </button>
          )}
        </div>

        {/* Center Subdued Automatic Biometric Indicator */}
        <div className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-apple-accent" />
          <span>Auto-capturing when locked in target box</span>
        </div>
      </footer>

      {/* 5. Help Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* 6. Interactive Mock State Controller (Collapsed in Dev HUD) */}
      <div className="hidden sm:block">
        <MockStateController
          guideState={guideState}
          onSetGuideState={setGuideState}
          currentPoseIndex={currentPoseIndex}
          onSelectPose={selectPose}
          activeError={activeError}
          onTriggerError={triggerError}
          onClearError={clearError}
          isSimulating={isSimulating}
          onStartSimulation={startAutoSimulation}
          onStopSimulation={stopAutoSimulation}
          onCapturePose={captureCurrentPose}
          onResetAll={resetAll}
        />
      </div>
    </div>
  );
};
