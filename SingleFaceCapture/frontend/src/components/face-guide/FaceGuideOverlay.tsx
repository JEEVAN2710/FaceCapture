import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { FaceQualityResult } from '../../types/face';
import { FaceIdTicksRing } from './FaceIdTicksRing';
import { calculateGuideOval } from '../../utils/geometry';

interface FaceGuideOverlayProps {
  containerWidth: number;
  containerHeight: number;
  qualityResult: FaceQualityResult | null;
  holdProgress: number; // 0 to 1
  isReady: boolean;
}

export const FaceGuideOverlay: React.FC<FaceGuideOverlayProps> = ({
  containerWidth,
  containerHeight,
  qualityResult,
  holdProgress,
  isReady,
}) => {
  const oval = useMemo(
    () => calculateGuideOval(containerWidth, containerHeight),
    [containerWidth, containerHeight]
  );

  const isFaceDetected = qualityResult?.isFaceDetected ?? false;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden flex items-center justify-center">
      {/* SVG Mask Cutout (Darkens surrounding area, keeps oval transparent) */}
      <svg className="absolute inset-0 w-full h-full">
        <defs>
          <mask id="face-oval-mask">
            {/* White background reveals mask */}
            <rect width="100%" height="100%" fill="white" />
            {/* Black ellipse punches a hole in the mask */}
            <ellipse
              cx={oval.centerX}
              cy={oval.centerY}
              rx={oval.radiusX}
              ry={oval.radiusY}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.65)"
          mask="url(#face-oval-mask)"
        />
      </svg>

      {/* FaceID Segmented Ticks Ring */}
      <FaceIdTicksRing
        radiusX={oval.radiusX}
        radiusY={oval.radiusY}
        centerX={oval.centerX}
        centerY={oval.centerY}
        isReady={isReady}
        holdProgress={holdProgress}
      />

      {/* Main Oval Guide Border */}
      <motion.div
        animate={{
          scale: isReady ? 1.02 : isFaceDetected ? 1.0 : 0.98,
          borderColor: isReady
            ? '#30d158'
            : isFaceDetected
            ? 'rgba(255, 255, 255, 0.45)'
            : 'rgba(255, 255, 255, 0.2)',
          boxShadow: isReady
            ? '0 0 35px rgba(48, 209, 88, 0.5), inset 0 0 20px rgba(48, 209, 88, 0.3)'
            : '0 0 15px rgba(0, 0, 0, 0.5)',
        }}
        transition={{ duration: 0.25 }}
        style={{
          position: 'absolute',
          left: oval.centerX - oval.radiusX,
          top: oval.centerY - oval.radiusY,
          width: oval.width,
          height: oval.height,
          borderRadius: '50%',
          borderWidth: isReady ? '3px' : '2px',
          borderStyle: 'solid',
        }}
      >
        {/* Eye Level Alignment Indicator Bars */}
        <div className="absolute top-[38%] -left-3 w-2.5 h-0.5 bg-white/40 rounded-full" />
        <div className="absolute top-[38%] -right-3 w-2.5 h-0.5 bg-white/40 rounded-full" />

        {/* Chin Level Alignment Indicator */}
        <div className="absolute bottom-[6%] left-1/2 -translate-x-1/2 w-4 h-0.5 bg-white/30 rounded-full" />
      </motion.div>
    </div>
  );
};
