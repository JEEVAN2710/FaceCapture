import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GuideState, PoseStep, ErrorCode } from '../../types/ui';
import { ERROR_MESSAGES } from '../../hooks/useSingleBiometricCaptureSession';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Sparkles,
  Camera,
  Maximize2,
  Minimize2,
  Move,
  Sun,
  Eye,
  Glasses,
  Hand,
} from 'lucide-react';

interface CentralStatusBannerProps {
  guideState: GuideState;
  currentPose: PoseStep;
  activeError: ErrorCode | null;
  holdProgress: number;
}

export const CentralStatusBanner: React.FC<CentralStatusBannerProps> = ({
  guideState,
  activeError,
  holdProgress,
}) => {
  // Determine content
  let title = '';
  let subtitle: string | undefined = undefined;
  let severity: 'normal' | 'ready' | 'success' | 'warning' | 'error' = 'normal';
  let icon: React.ReactNode = <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-zinc-400" />;

  if (activeError && ERROR_MESSAGES[activeError]) {
    const err = ERROR_MESSAGES[activeError];
    title = err.title;
    subtitle = err.subtitle;
    severity = err.severity === 'error' ? 'error' : 'warning';

    if (activeError === 'PERMISSION_REQUIRED' || activeError === 'CAMERA_UNAVAILABLE') {
      icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red" />;
    } else if (activeError === 'FACE_OCCLUDED') {
      icon = <Hand className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
    } else if (activeError === 'GLASSES_DETECTED') {
      icon = <Glasses className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 animate-bounce" />;
    } else if (activeError === 'LOW_LIGHT' || activeError === 'TOO_BRIGHT') {
      icon = <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />;
    } else if (activeError === 'MOVE_CLOSER') {
      icon = <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 animate-bounce" />;
    } else if (activeError === 'MOVE_FARTHER') {
      icon = <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 animate-bounce" />;
    } else if (activeError === 'NOT_CENTERED') {
      icon = <Move className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />;
    } else if (activeError === 'BLINK_REQUIRED') {
      icon = <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 animate-pulse" />;
    } else if (activeError === 'SCREEN_REPLAY_DETECTED' || activeError === 'PHONE_DETECTED') {
      icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
    } else if (activeError === 'SWAP_ATTACK_DETECTED') {
      icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
    } else if (activeError === 'CHALLENGE_REQUIRED') {
      icon = <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 animate-pulse" />;
    } else {
      icon = <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />;
    }
  } else if (guideState === 'CAPTURED') {
    title = '✓ Photo Captured';
    subtitle = 'Saving portrait...';
    severity = 'success';
    icon = <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-apple-accent" />;
  } else if (guideState === 'PHONE_DETECTED') {
    title = 'Smartphone Detected ❌';
    subtitle = 'Mobile phone / screen playback detected. Remove device';
    severity = 'error';
    icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
  } else if (guideState === 'CAPTURING' || (guideState === 'READY' && holdProgress > 0)) {
    title = `Hold still... ${Math.round(holdProgress * 100)}%`;
    subtitle = 'Capturing biometric portrait';
    severity = 'ready';
    icon = <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-apple-accent animate-pulse" />;
  } else if (guideState === 'READY') {
    title = 'Target Locked ✓';
    subtitle = 'Hold steady for auto-capture';
    severity = 'ready';
    icon = <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-apple-accent" />;
  } else if (guideState === 'SWAP_ATTACK_DETECTED') {
    title = 'Face Swap Detected ❌';
    subtitle = 'Face changed! Complete live check with the same person';
    severity = 'error';
    icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
  } else if (guideState === 'SCREEN_SPOOF_DETECTED') {
    title = 'Screen Replay Detected';
    subtitle = 'Digital screen or video playback detected. Look directly at camera';
    severity = 'error';
    icon = <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
  } else if (guideState === 'CHALLENGE_TURN_LEFT') {
    title = 'Turn Head Left ◀';
    subtitle = 'Slightly turn head to your left';
    severity = 'warning';
    icon = <Move className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-pulse" />;
  } else if (guideState === 'CHALLENGE_TURN_RIGHT') {
    title = 'Turn Head Right ▶';
    subtitle = 'Slightly turn head to your right';
    severity = 'warning';
    icon = <Move className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-pulse" />;
  } else if (guideState === 'CHALLENGE_SMILE') {
    title = 'Smile Slightly 😊';
    subtitle = 'Give a slight smile to verify live presence';
    severity = 'warning';
    icon = <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-pulse" />;
  } else if (guideState === 'FACE_OCCLUDED') {
    title = 'Uncover your face';
    subtitle = 'Remove hand or object covering mouth & chin';
    severity = 'error';
    icon = <Hand className="w-4 h-4 sm:w-5 sm:h-5 text-apple-red animate-pulse" />;
  } else if (guideState === 'GLASSES_DETECTED') {
    title = 'Please remove glasses';
    subtitle = 'Remove spectacles / eyeglasses for biometric scan';
    severity = 'warning';
    icon = <Glasses className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-bounce" />;
  } else if (guideState === 'BLINK_PROMPT') {
    title = 'Step 1: Blink your eyes';
    subtitle = 'Blink once to start liveness check';
    severity = 'warning';
    icon = <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-pulse" />;
  } else if (guideState === 'SEARCHING') {
    title = 'Position face in frame';
    subtitle = 'Align inside the oval guide';
    severity = 'normal';
    icon = <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400 animate-pulse" />;
  } else {
    title = 'Look straight at camera';
    subtitle = 'Position face inside the oval';
  }

  const containerStyles = {
    normal: 'border-white/15 bg-zinc-900/90 text-white',
    ready: 'border-apple-accent/60 bg-black/90 text-apple-accent shadow-glow-green',
    success: 'border-apple-accent/70 bg-black/90 text-apple-accent shadow-glow-green',
    warning: 'border-amber-500/60 bg-black/90 text-amber-300 shadow-glow-amber',
    error: 'border-red-500/60 bg-black/90 text-apple-red shadow-glow-red',
  };

  const animationKey = activeError || (guideState === 'CAPTURED' ? 'captured' : severity === 'ready' ? 'ready' : guideState);

  return (
    <div className="w-full flex justify-center items-center pointer-events-none z-30 px-3">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={animationKey}
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2 }}
          className={`glass-pill px-4 py-2 sm:px-5 sm:py-2.5 rounded-full flex items-center gap-3 border shadow-2xl transition-colors duration-200 max-w-[90vw] sm:max-w-md ${containerStyles[severity]}`}
        >
          <div className="shrink-0">{icon}</div>
          <div className="flex flex-col text-left overflow-hidden">
            <span
              className={`text-xs sm:text-sm font-bold tracking-tight leading-tight truncate ${
                severity === 'ready' || severity === 'success'
                  ? 'text-apple-accent'
                  : severity === 'warning'
                  ? 'text-amber-300'
                  : severity === 'error'
                  ? 'text-apple-red'
                  : 'text-white'
              }`}
            >
              {title}
            </span>
            {subtitle && (
              <span className="text-[10px] sm:text-[11px] text-zinc-400 mt-0.5 leading-tight font-medium truncate">
                {subtitle}
              </span>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
