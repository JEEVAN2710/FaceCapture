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
import { PhoneHandoffModal } from '../components/camera/PhoneHandoffModal';
import { DeviceLocationPrompt } from '../components/common/DeviceLocationPrompt';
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
  Smartphone,
  QrCode,
  RefreshCw,
} from 'lucide-react';

interface SingleFaceCapturePageProps {
  onOpenGallery?: () => void;
  user?: { userId: number; fullName: string; email: string } | null;
  pan?: { panDocumentId: number; panNumber: string; panName: string; panImageBase64?: string } | null;
  handoffToken?: string | null;
  onNewSession?: () => void;
}

export const SingleFaceCapturePage: React.FC<SingleFaceCapturePageProps> = ({
  onOpenGallery,
  user,
  pan,
  handoffToken,
  onNewSession,
}) => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isHandoffModalOpen, setIsHandoffModalOpen] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);

  const isHandoffMode = Boolean(handoffToken);
  const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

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
    setCompletedState,
  } = useSingleBiometricCaptureSession({ user, pan, handoffToken });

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
            {user && pan && !isHandoffMode && !isMobileDevice && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsHandoffModalOpen(true)}
                leftIcon={<Smartphone className="w-3.5 h-3.5" />}
                className="text-xs py-1 px-2.5 bg-blue-600 hover:bg-blue-500 border border-blue-400/40 text-white font-semibold shadow-glow-blue flex items-center gap-1.5"
                title="Switch to Phone Camera via QR Code"
              >
                <span>Capture on Phone</span>
              </Button>
            )}

            {(isHandoffMode || isMobileDevice) && (
              <div className="hidden xs:flex sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-300 font-medium">
                <Smartphone className="w-3 h-3 text-blue-400" />
                <span>Mobile Camera Active</span>
              </div>
            )}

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
        <div className="flex justify-center flex-wrap sm:hidden w-full gap-1.5 pt-0.5">
          {/* Mobile GPS Pill */}
          <button
            type="button"
            onClick={() => requestCoordinates()}
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-md flex items-center gap-1 transition-all ${
              isGpsActive
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : gpsPermissionState === 'denied'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300 animate-pulse'
            }`}
          >
            <MapPin className="w-2.5 h-2.5" />
            <span>{isGpsActive ? `GPS ±${gpsAccuracy}m ✓` : 'Acquiring GPS...'}</span>
          </button>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-md flex items-center gap-1 ${
              isLivenessPassed
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
            }`}
          >
            <Fingerprint className="w-2.5 h-2.5" />
            <span>{isLivenessPassed ? 'Liveness ✓' : 'Blink Req'}</span>
          </span>

          {requireRemoveGlasses && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-md flex items-center gap-1 ${
                isWearingGlasses
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              }`}
            >
              <Glasses className="w-2.5 h-2.5" />
              <span>{isWearingGlasses ? 'Remove Glasses' : 'No Glasses ✓'}</span>
            </span>
          )}

          {isOccluded && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium border bg-red-500/20 border-red-500/40 text-red-300 flex items-center gap-1 animate-pulse">
              <Hand className="w-2.5 h-2.5" />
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

        {/* Fallback Switch to Phone Card if Camera has Error */}
        {cameraError && user && pan && (
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 max-w-sm mx-auto p-5 rounded-3xl bg-zinc-950/95 border border-white/20 backdrop-blur-xl flex flex-col items-center text-center gap-3.5 z-40 shadow-2xl">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                isHandoffMode || isMobileDevice
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                  : 'bg-blue-500/20 border border-blue-500/40 text-blue-400'
              }`}
            >
              {isHandoffMode || isMobileDevice ? <Eye className="w-6 h-6" /> : <Smartphone className="w-6 h-6" />}
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isHandoffMode || isMobileDevice ? 'Camera Permission Required' : 'PC Camera Unavailable'}
              </h4>
              <p className="text-xs text-zinc-400 mt-1">
                {isHandoffMode || isMobileDevice
                  ? 'Please tap below to enable your mobile front camera for biometric face verification.'
                  : "You can smoothly continue this verification on your smartphone using your phone's front camera."}
              </p>
            </div>
            {isHandoffMode || isMobileDevice ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => restartStream()}
                leftIcon={<RefreshCw className="w-4 h-4" />}
                className="w-full justify-center text-xs py-2 bg-emerald-600 hover:bg-emerald-500 shadow-glow-green font-semibold"
              >
                Tap to Allow Camera Access
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={() => setIsHandoffModalOpen(true)}
                leftIcon={<QrCode className="w-4 h-4" />}
                className="w-full justify-center text-xs py-2 bg-blue-600 hover:bg-blue-500 shadow-glow-blue font-semibold"
              >
                Capture with Phone (QR Code)
              </Button>
            )}
          </div>
        )}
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

      {/* 4. Phone Handoff QR Code Modal */}
      {user && pan && (
        <PhoneHandoffModal
          isOpen={isHandoffModalOpen}
          onClose={() => setIsHandoffModalOpen(false)}
          user={user}
          pan={pan}
          onHandoffComplete={(result) => {
            if (result?.capturedPhoto && result?.faceCaptureId) {
              setCompletedState(result);
            }
          }}
        />
      )}

      {/* 5. Help Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* 6. Active Device Location Permission Prompt */}
      <DeviceLocationPrompt />

      {/* 7. Developer Liveness Debug Overlay */}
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
