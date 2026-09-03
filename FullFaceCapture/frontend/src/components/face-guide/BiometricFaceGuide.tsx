import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GuideState, PoseStep } from '../../types/ui';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  Sun,
  AlertCircle,
  Zap,
} from 'lucide-react';

interface BiometricFaceGuideProps {
  guideState: GuideState;
  currentPose: PoseStep;
  holdProgress: number; // 0 to 1
  containerWidth: number;
  containerHeight: number;
  screenFlash?: boolean;
}

export const BiometricFaceGuide: React.FC<BiometricFaceGuideProps> = ({
  guideState,
  currentPose,
  holdProgress,
  containerWidth,
  containerHeight,
  screenFlash = false,
}) => {
  // Dimensions for the biometric aperture
  const dimensions = useMemo(() => {
    const minDim = Math.min(containerWidth, containerHeight);
    const width = Math.round(Math.max(260, Math.min(360, minDim * 0.72)));
    const height = Math.round(width * 1.32);
    const centerX = Math.round(containerWidth / 2);
    const centerY = Math.round(containerHeight * 0.51);
    const radiusX = Math.round(width / 2);
    const radiusY = Math.round(height / 2);

    return { width, height, centerX, centerY, radiusX, radiusY };
  }, [containerWidth, containerHeight]);

  // Generate radial tick coordinates
  const ticks = useMemo(() => {
    const items = [];
    const count = 48;
    const rx = dimensions.radiusX + 18;
    const ry = dimensions.radiusY + 18;
    const tickLen = 8;

    for (let i = 0; i < count; i++) {
      const theta = (i / count) * 2 * Math.PI - Math.PI / 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      items.push({
        id: i,
        x1: dimensions.centerX + rx * cos,
        y1: dimensions.centerY + ry * sin,
        x2: dimensions.centerX + (rx + tickLen) * cos,
        y2: dimensions.centerY + (ry + tickLen) * sin,
        progressFraction: i / count,
      });
    }
    return items;
  }, [dimensions]);

  // Determine state colors and styles
  const isReady = guideState === 'READY' || guideState === 'CAPTURING';
  const isSuccess = guideState === 'CAPTURED';
  const isWarning = guideState === 'FACE_NOT_CENTERED' || guideState === 'LOW_LIGHT';
  const isError = guideState === 'ERROR';
  const isSearching = guideState === 'SEARCHING';
  const isTorchActive = screenFlash || guideState === 'LOW_LIGHT';

  const borderColor = isTorchActive
    ? '#ffffff'
    : isSuccess || isReady
    ? '#30d158'
    : isWarning
    ? '#ffd60a'
    : isError
    ? '#ff453a'
    : isSearching
    ? 'rgba(10, 132, 255, 0.7)'
    : 'rgba(255, 255, 255, 0.25)';

  const glowShadow = isTorchActive
    ? '0 0 50px rgba(255, 255, 255, 0.9), inset 0 0 30px rgba(255, 255, 255, 0.6)'
    : isSuccess || isReady
    ? '0 0 35px rgba(48, 209, 88, 0.45), inset 0 0 20px rgba(48, 209, 88, 0.2)'
    : isWarning
    ? '0 0 30px rgba(255, 214, 10, 0.4)'
    : isError
    ? '0 0 30px rgba(255, 69, 58, 0.45)'
    : isSearching
    ? '0 0 30px rgba(10, 132, 255, 0.35)'
    : '0 0 15px rgba(0, 0, 0, 0.6)';

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden">
      {/* Screen Flash Ring / Dark Vignette Punchout Mask */}
      <svg className="absolute inset-0 w-full h-full">
        <defs>
          <mask id="biometric-guide-mask">
            <rect width="100%" height="100%" fill="white" />
            <ellipse
              cx={dimensions.centerX}
              cy={dimensions.centerY}
              rx={dimensions.radiusX}
              ry={dimensions.radiusY}
              fill="black"
            />
          </mask>
        </defs>

        {/* Luminous Solid White Screen Flash Torch OR Dark Cinematic Mask */}
        <rect
          width="100%"
          height="100%"
          fill={isTorchActive ? '#ffffff' : 'rgba(0, 0, 0, 0.72)'}
          className="transition-colors duration-300"
          mask="url(#biometric-guide-mask)"
        />
      </svg>

      {/* Radial Segmented Ticks Ring */}
      <svg className="absolute inset-0 w-full h-full">
        {ticks.map((tick) => {
          const isFilled = holdProgress > 0 && tick.progressFraction <= holdProgress;
          const stroke = isFilled
            ? '#30d158'
            : isTorchActive
            ? 'rgba(0, 0, 0, 0.6)'
            : isReady || isSuccess
            ? 'rgba(48, 209, 88, 0.5)'
            : isWarning
            ? 'rgba(255, 214, 10, 0.45)'
            : isError
            ? 'rgba(255, 69, 58, 0.5)'
            : 'rgba(255, 255, 255, 0.18)';

          return (
            <line
              key={tick.id}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              stroke={stroke}
              strokeWidth={isFilled ? 3.5 : isReady ? 2.5 : 1.8}
              strokeLinecap="round"
              className="transition-colors duration-150"
              style={{
                filter: isFilled ? 'drop-shadow(0 0 6px #30d158)' : undefined,
              }}
            />
          );
        })}
      </svg>

      {/* Main Oval Aperture Guide */}
      <motion.div
        animate={{
          scale: isSuccess ? 1.05 : isReady ? 1.02 : 1.0,
          borderColor,
          boxShadow: glowShadow,
        }}
        transition={{ duration: 0.3 }}
        style={{
          position: 'absolute',
          left: dimensions.centerX - dimensions.radiusX,
          top: dimensions.centerY - dimensions.radiusY,
          width: dimensions.width,
          height: dimensions.height,
          borderRadius: '50%',
          borderWidth: isTorchActive || isReady || isSuccess ? '3px' : '2px',
          borderStyle: 'solid',
        }}
      >
        {/* Subtle Horizontal Eye Alignment Reference Marks */}
        <div className={`absolute top-[38%] -left-3.5 w-3 h-0.5 rounded-full ${isTorchActive ? 'bg-black/60' : 'bg-white/40'}`} />
        <div className={`absolute top-[38%] -right-3.5 w-3 h-0.5 rounded-full ${isTorchActive ? 'bg-black/60' : 'bg-white/40'}`} />

        {/* Subtle Chin Level Marker */}
        <div className={`absolute bottom-[6%] left-1/2 -translate-x-1/2 w-4 h-0.5 rounded-full ${isTorchActive ? 'bg-black/60' : 'bg-white/30'}`} />

        {/* Holographic Laser Scanning Beam during SEARCHING */}
        {isSearching && !isTorchActive && (
          <motion.div
            initial={{ top: '10%' }}
            animate={{ top: ['10%', '85%', '10%'] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_12px_rgba(10,132,255,0.8)]"
          />
        )}

        {/* Directional Angle Guides */}
        <AnimatePresence>
          {currentPose === 'LEFT' && (
            <motion.div
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="absolute -left-12 top-1/2 -translate-y-1/2 flex items-center gap-1.5 p-2 rounded-full bg-black/80 border border-white/20 text-emerald-400 shadow-glow-green"
            >
              <ArrowLeft className="w-5 h-5 animate-pulse" />
            </motion.div>
          )}

          {currentPose === 'RIGHT' && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="absolute -right-12 top-1/2 -translate-y-1/2 flex items-center gap-1.5 p-2 rounded-full bg-black/80 border border-white/20 text-emerald-400 shadow-glow-green"
            >
              <ArrowRight className="w-5 h-5 animate-pulse" />
            </motion.div>
          )}

          {currentPose === 'UP' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute left-1/2 -top-12 -translate-x-1/2 flex items-center gap-1.5 p-2 rounded-full bg-black/80 border border-white/20 text-emerald-400 shadow-glow-green"
            >
              <ArrowUp className="w-5 h-5 animate-pulse" />
            </motion.div>
          )}

          {currentPose === 'DOWN' && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute left-1/2 -bottom-12 -translate-x-1/2 flex items-center gap-1.5 p-2 rounded-full bg-black/80 border border-white/20 text-emerald-400 shadow-glow-green"
            >
              <ArrowDown className="w-5 h-5 animate-pulse" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* State Icon Accents */}
        <div className="absolute top-4 right-4">
          {isTorchActive && (
            <div className="p-1.5 rounded-full bg-black/70 text-amber-300 border border-white/20 shadow-md">
              <Zap className="w-4 h-4 fill-current" />
            </div>
          )}
          {guideState === 'LOW_LIGHT' && !isTorchActive && (
            <div className="p-1.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Sun className="w-4 h-4 animate-spin-slow" />
            </div>
          )}
          {guideState === 'ERROR' && (
            <div className="p-1.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
              <AlertCircle className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* Success Checkmark Burst on CAPTURED */}
        <AnimatePresence>
          {isSuccess && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-xs rounded-full"
            >
              <div className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-apple-accent text-apple-accent flex items-center justify-center shadow-glow-green">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <span className="text-xs font-bold text-apple-accent tracking-wider uppercase">
                  Captured
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
