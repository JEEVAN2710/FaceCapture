import React from 'react';
import { motion } from 'framer-motion';
import { HeadPose } from '../../types/face';
import { PoseStep } from '../../types/ui';
import { Crosshair, Check } from 'lucide-react';

interface PoseTargetBoxProps {
  pose: HeadPose;
  currentPose: PoseStep;
  isReady: boolean;
  holdProgress: number;
}

export const PoseTargetBox: React.FC<PoseTargetBoxProps> = ({
  pose,
  currentPose,
  isReady,
  holdProgress,
}) => {
  // Target position offset in coordinate space (-24 to +24 pixels)
  let targetBoxX = 0;
  let targetBoxY = 0;
  let label = 'Center';

  switch (currentPose) {
    case 'CENTER':
    case 'FINAL_CENTER':
      targetBoxX = 0;
      targetBoxY = 0;
      label = 'Aim Center';
      break;
    case 'LEFT':
      targetBoxX = -22;
      targetBoxY = 0;
      label = 'Aim Left';
      break;
    case 'RIGHT':
      targetBoxX = 22;
      targetBoxY = 0;
      label = 'Aim Right';
      break;
    case 'UP':
      targetBoxX = 0;
      targetBoxY = -18;
      label = 'Aim Up';
      break;
    case 'DOWN':
      targetBoxX = 0;
      targetBoxY = 18;
      label = 'Aim Down';
      break;
  }

  // User's live head orientation pointer mapped to -30px to +30px
  const maxAngle = 35;
  const pointerX = Math.max(-30, Math.min(30, (pose.yaw / maxAngle) * 30));
  const pointerY = Math.max(-30, Math.min(30, (pose.pitch / maxAngle) * 30));

  const isLocked = isReady;

  return (
    <div className="flex flex-col items-center gap-1 p-1.5 sm:p-2 rounded-2xl glass-panel shadow-2xl border border-white/15 backdrop-blur-xl pointer-events-auto">
      {/* Header */}
      <div className="flex items-center justify-between w-full px-1 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase">
        <span className={isLocked ? 'text-apple-accent' : 'text-zinc-300'}>{label}</span>
        {isLocked ? (
          <span className="text-apple-accent font-mono flex items-center gap-0.5">
            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" /> Locked
          </span>
        ) : (
          <span className="text-zinc-400 font-mono">Y:{Math.round(pose.yaw)}°</span>
        )}
      </div>

      {/* Target Aiming Radar Arena (68x68px on mobile, 76x76px on sm) */}
      <div className="relative w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-xl border border-white/15 bg-black/70 flex items-center justify-center overflow-hidden">
        {/* Subtle Crosshairs */}
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />

        {/* Dynamic Target Box (User must steer pointer into this box) */}
        <motion.div
          animate={{ x: targetBoxX, y: targetBoxY }}
          transition={{ type: 'spring', damping: 20, stiffness: 280 }}
          className={`absolute w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl border-2 transition-all duration-200 flex items-center justify-center ${
            isLocked
              ? 'border-apple-accent bg-apple-accent/25 shadow-glow-green scale-105'
              : 'border-dashed border-white/40 bg-white/5'
          }`}
        >
          {isLocked ? (
            <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-apple-accent stroke-[3]" />
          ) : (
            <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white/40" />
          )}
        </motion.div>

        {/* User's Live Head Orientation Pointer Dot */}
        <motion.div
          animate={{ x: pointerX, y: pointerY }}
          transition={{ type: 'spring', damping: 24, stiffness: 350 }}
          className={`absolute w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full shadow-lg transition-colors duration-150 z-10 ${
            isLocked
              ? 'bg-apple-accent shadow-glow-green scale-110'
              : 'bg-amber-400 shadow-glow-amber'
          }`}
        >
          <div className="w-full h-full rounded-full animate-ping opacity-30 bg-current" />
        </motion.div>

        {/* Hold Progress Radial Bar inside radar when locked */}
        {isLocked && holdProgress > 0 && (
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
            <circle
              cx="34"
              cy="34"
              r="28"
              fill="none"
              stroke="#30d158"
              strokeWidth="2.5"
              strokeDasharray={2 * Math.PI * 28}
              strokeDashoffset={2 * Math.PI * 28 * (1 - holdProgress)}
              className="transition-all duration-75 sm:hidden"
            />
            <circle
              cx="38"
              cy="38"
              r="32"
              fill="none"
              stroke="#30d158"
              strokeWidth="2.5"
              strokeDasharray={2 * Math.PI * 32}
              strokeDashoffset={2 * Math.PI * 32 * (1 - holdProgress)}
              className="transition-all duration-75 hidden sm:block"
            />
          </svg>
        )}
      </div>
    </div>
  );
};
