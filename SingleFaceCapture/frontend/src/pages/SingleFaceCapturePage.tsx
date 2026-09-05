import React, { useState } from 'react';
import { useSingleBiometricCaptureSession } from '../hooks/useSingleBiometricCaptureSession';
import { useLiveGeolocation } from '../hooks/useLiveGeolocation';
import { CinematicCameraView } from '../components/camera/CinematicCameraView';
import { CentralStatusBanner } from '../components/status/CentralStatusBanner';
import { PoseTargetBox } from '../components/face-guide/PoseTargetBox';
import { MockStateController } from '../components/dev/MockStateController';
import { HelpModal } from '../components/common/HelpModal';
import { SingleCompletionScreen } from './SingleCompletionScreen';
import { Button } from '../components/common/Button';
import { LivenessDebugOverlay } from '../components/dev/LivenessDebugOverlay';
import {
  ShieldCheck,
  HelpCircle,
  Volume2,
  VolumeX,
  Sparkles,
  Images,
  Fingerprint,
  Eye,
  Glasses,
  Hand,
  User as UserIcon,
  CreditCard,
  MapPin,
} from 'lucide-react';

interface SingleFaceCapturePageProps {
  onOpenGallery?: () => void;
  user?: { userId: number; fullName: string; email: string } | null;
  pan?: { panDocumentId: number; panNumber: string; panName: string; panImageBase64?: string } | null;
  onNewSession?: () => void;
}

export const SingleFaceCapturePage: React.FC<SingleFaceCapturePageProps> = ({
  onOpenGallery,
  user,
  pan,
  onNewSession,
}) => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);

  // Unified Single Biometric Capture Session Hook with MySQL persistence
  const {
    videoRef,
    isStreaming,
    isCameraLoading,
    cameraError,
    isAiLoading,
    qualityResult,
    activeScreen,
    currentPose,
    guideState,
    setGuideState,
    activeError,
    triggerError,
    clearError,
    holdProgress,
    capturedPhoto,
    faceCaptureId,
    verification,
    isSimulating,
    requireRemoveGlasses,
    simulateBlink,
    startAutoSimulation,
    stopAutoSimulation,
    capturePhoto,
    resetAll,
    useLiveCamera,
    setUseLiveCamera,
    soundEnabled,
    setSoundEnabled,
    restartStream,
  } = useSingleBiometricCaptureSession({ user, pan });

  const { isGpsActive, accuracy: gpsAccuracy, requestCoordinates, permissionState: gpsPermissionState } = useLiveGeolocation();

  // If capture is complete, render Single Photo Completion Screen with MySQL summary
  if (activeScreen === 'COMPLETION') {
    return (
      <SingleCompletionScreen
        capturedPhoto={capturedPhoto}
        user={user}
        pan={pan}
        verification={verification}
        faceCaptureId={faceCaptureId}
        onContinue={() => {
          if (onOpenGallery) {
            onOpenGallery();
          } else {
            resetAll();
          }
        }}
        onRetake={resetAll}
        onNewSession={onNewSession}
      />
    );
  }

  const isReady = guideState === 'READY' || guideState === 'CAPTURING';
  const isLivenessPassed = qualityResult?.eyes?.livenessVerified;
  const isWearingGlasses = qualityResult?.glasses?.isWearingGlasses;
  const isOccluded = qualityResult?.occlusion?.isOccluded;

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden flex flex-col items-center justify-between select-none">
      {/* 1. Header & Status Stack */}
      <header className="w-full max-w-4xl flex flex-col items-center gap-2 p-3 sm:p-4 z-30 pointer-events-auto">
        {/* Top Row: Brand & Actions */}
        <div className="flex items-center justify-between w-full">
          {/* Brand Badge */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel text-white font-semibold text-xs tracking-wider">
              <ShieldCheck className="w-4 h-4 text-apple-accent" />
              <span>FaceCapture Pro</span>
            </div>

            {user && (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/80 border border-white/10 text-[11px] text-zinc-300">
                <UserIcon className="w-3 h-3 text-blue-400" />
                <span className="font-semibold text-white truncate max-w-[100px]">{user.fullName}</span>
              </div>
            )}

            {pan && (
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/80 border border-white/10 text-[11px] text-zinc-300">
                <CreditCard className="w-3 h-3 text-emerald-400" />
                <span className="font-mono uppercase font-semibold text-white">{pan.panNumber}</span>
              </div>
            )}

            {isAiLoading && (
              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 border border-white/5 animate-pulse font-medium">
                AI Readying
              </span>
            )}
          </div>

          {/* Biometric Mandatory Security Indicators & GPS Lock */}
          <div className="hidden sm:flex items-center gap-2">
            {/* Real-time Hardware GPS Indicator */}
            <button
              type="button"
              onClick={() => requestCoordinates()}
              className={`px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition-all flex items-center gap-1.5 ${
                isGpsActive
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-glow-green'
                  : gpsPermissionState === 'denied'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300 animate-pulse cursor-pointer'
              }`}
              title="Click to refresh device GPS coordinates"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {isGpsActive ? `GPS ±${gpsAccuracy}m ✓` : gpsPermissionState === 'denied' ? 'GPS Denied' : 'Acquiring GPS...'}
              </span>
            </button>

            {/* Mandatory Liveness Indicator */}
            <div
              className={`px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition-all flex items-center gap-1.5 ${
                isLivenessPassed
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-glow-green'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300 animate-pulse'
              }`}
              title="Liveness Verification is Mandatory"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {isLivenessPassed ? 'Liveness Verified ✓' : 'Liveness: Mandatory'}
              </span>
            </div>

            {/* Mandatory Glasses Removal Indicator */}
            <div
              className={`px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition-all flex items-center gap-1.5 ${
                isWearingGlasses
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 animate-pulse shadow-glow-amber'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              }`}
              title="Glasses Removal is Mandatory for Biometric Capture"
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>
                {isWearingGlasses ? 'Remove Glasses 👓' : 'No Glasses ✓'}
              </span>
            </div>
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

        {/* Mobile Badges */}
        <div className="flex justify-center sm:hidden w-full gap-2 pt-0.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-md flex items-center gap-1 ${
              isLivenessPassed
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
            }`}
          >
            <Fingerprint className="w-3 h-3" />
            <span>{isLivenessPassed ? 'Liveness ✓' : 'Blink Req'}</span>
          </span>

          {requireRemoveGlasses && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-md flex items-center gap-1 ${
                isWearingGlasses
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              }`}
            >
              <Glasses className="w-3 h-3" />
              <span>{isWearingGlasses ? 'Remove Glasses' : 'No Glasses ✓'}</span>
            </span>
          )}

          {isOccluded && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium border bg-red-500/20 border-red-500/40 text-red-300 flex items-center gap-1 animate-pulse">
              <Hand className="w-3 h-3" />
              <span>Uncover Face</span>
            </span>
          )}
        </div>

        {/* Central Instruction Banner */}
        <div className="w-full flex justify-center pointer-events-none mt-0.5">
          <CentralStatusBanner
            guideState={guideState}
            currentPose={currentPose.step}
            activeError={activeError}
            holdProgress={holdProgress}
          />
        </div>
      </header>

      {/* 2. Main Camera Area (Portrait Framed Layout) */}
      <main className="relative w-full flex-1 flex items-center justify-center min-h-0 px-4">
        {/* 3D Aim Target Box (Positioned on the right) */}
        {qualityResult?.isFaceDetected && (
          <div className="absolute top-2 right-4 sm:right-8 z-30 pointer-events-auto">
            <PoseTargetBox
              pose={qualityResult.pose}
              currentPose={currentPose.step}
              isReady={isReady}
              holdProgress={holdProgress}
            />
          </div>
        )}

        {/* Camera View Card with Dynamic Biometric Constellation Mesh */}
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
          qualityResult={qualityResult}
        />
      </main>

      {/* 3. Footer */}
      <footer className="w-full max-w-4xl pb-4 pt-2 px-4 flex flex-col items-center gap-2 z-30 pointer-events-auto">
        <div className="flex items-center justify-center w-full max-w-md px-2">
          {/* Mode Badge */}
          <div className="flex items-center gap-2 text-xs text-zinc-300 font-medium px-4 py-1.5 rounded-full bg-zinc-900/80 border border-white/10 backdrop-blur-md shadow-lg">
            <span className="w-2 h-2 rounded-full bg-apple-accent animate-pulse" />
            <span>Biometric Liveness Verification & Auto-Capture</span>
          </div>
        </div>

        {/* Subdued Auto-capture description */}
        <div className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-apple-accent" />
          <span>Follow on-screen motion prompts to automatically verify & capture</span>
        </div>
      </footer>

      {/* 4. Help Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* 5. Developer Liveness Debug Overlay */}
      <LivenessDebugOverlay />

      {/* 6. Interactive Mock State Controller (Dev testing) */}
      <div className="hidden sm:block">
        <MockStateController
          guideState={guideState}
          onSetGuideState={setGuideState}
          currentPoseIndex={0}
          onSelectPose={() => {}}
          activeError={activeError}
          onTriggerError={triggerError}
          onClearError={clearError}
          isSimulating={isSimulating}
          onStartSimulation={startAutoSimulation}
          onStopSimulation={stopAutoSimulation}
          onCapturePose={capturePhoto}
          onResetAll={resetAll}
          onSimulateBlink={simulateBlink}
        />
      </div>
    </div>
  );
};
