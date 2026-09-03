import React from 'react';
import { motion } from 'framer-motion';
import { HeadPose } from '../../types/face';
import { CaptureStep } from '../../types/capture';

interface PoseRadarProps {
  pose: HeadPose;
  isReady: boolean;
  targetStep?: CaptureStep;
}

export const PoseRadar: React.FC<PoseRadarProps> = ({ pose, isReady, targetStep = 'FRONT' }) => {
  const maxAngle = 28;
  const radarRadius = 24;

  const dotX = Math.max(-radarRadius, Math.min(radarRadius, (pose.yaw / maxAngle) * radarRadius));
  const dotY = Math.max(-radarRadius, Math.min(radarRadius, (pose.pitch / maxAngle) * radarRadius));

  // Target target zone offset depending on capture angle
  const targetZoneX =
    targetStep === 'RIGHT'
      ? Math.round((22 / maxAngle) * radarRadius)
      : targetStep === 'LEFT'
      ? Math.round((-22 / maxAngle) * radarRadius)
      : 0;

  return (
    <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl glass-panel shadow-lg border border-white/10 backdrop-blur-md">
      <div className="flex items-center justify-between w-full px-1 text-[10px] text-zinc-400 font-medium uppercase tracking-wider">
        <span>{targetStep === 'RIGHT' ? 'Right Turn' : targetStep === 'LEFT' ? 'Left Turn' : 'Pose'}</span>
        <span className={pose.isWithinThreshold ? 'text-apple-accent' : 'text-zinc-400'}>
          {Math.round(pose.overallPoseScore)}%
        </span>
      </div>

      <div className="relative w-16 h-16 rounded-full border border-white/20 bg-black/40 flex items-center justify-center overflow-hidden">
        {/* Crosshairs */}
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />

        {/* Target Zone Circle */}
        <motion.div
          animate={{ x: targetZoneX, y: 0 }}
          transition={{ type: 'spring', damping: 22, stiffness: 280 }}
          className={`w-6 h-6 rounded-full border border-dashed transition-colors duration-200 ${
            pose.isWithinThreshold ? 'border-apple-accent bg-apple-accent/15' : 'border-white/30'
          }`}
        />

        {/* User's head orientation dot */}
        <motion.div
          animate={{ x: dotX, y: dotY }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className={`absolute w-3 h-3 rounded-full shadow-md transition-colors duration-200 ${
            isReady
              ? 'bg-apple-accent shadow-glow-green'
              : pose.isWithinThreshold
              ? 'bg-emerald-400'
              : 'bg-amber-400 shadow-glow-amber'
          }`}
        />
      </div>

      <div className="flex gap-2 text-[10px] font-mono text-zinc-400">
        <span>Y:{Math.round(pose.yaw)}°</span>
        <span>P:{Math.round(pose.pitch)}°</span>
      </div>
    </div>
  );
};
