import React from 'react';
import { motion } from 'framer-motion';
import { PoseStep, CapturedPoseItem } from '../../types/ui';
import { POSE_STEPS } from '../../hooks/useMockCaptureSession';
import { Check } from 'lucide-react';

interface PoseStepProgressProps {
  currentPoseIndex: number;
  capturedPoses: Map<PoseStep, CapturedPoseItem>;
  onSelectStep?: (index: number) => void;
}

export const PoseStepProgress: React.FC<PoseStepProgressProps> = ({
  currentPoseIndex,
  capturedPoses,
  onSelectStep,
}) => {
  return (
    <div className="flex items-center gap-1 sm:gap-2 p-1.5 rounded-full glass-panel border border-white/10 shadow-xl backdrop-blur-xl">
      {POSE_STEPS.map((pose, idx) => {
        const isDone = capturedPoses.has(pose.step);
        const isActive = currentPoseIndex === idx && !isDone;
        const isPast = currentPoseIndex > idx;

        return (
          <button
            key={pose.step}
            onClick={() => onSelectStep && onSelectStep(idx)}
            title={pose.title}
            className={`group relative flex items-center justify-center transition-all duration-300 focus:outline-none ${
              isActive
                ? 'px-3 py-1 bg-apple-accent text-black rounded-full shadow-glow-green scale-105'
                : isDone
                ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-glow-green'
                : isPast
                ? 'w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-zinc-800 text-zinc-400 border border-white/10'
                : 'w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-zinc-900/60 text-zinc-500 border border-white/5 opacity-60'
            }`}
          >
            {isDone ? (
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            ) : isActive ? (
              <motion.div
                layout
                className="flex items-center gap-1.5 text-[11px] font-bold tracking-tight uppercase"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-black animate-pulse" />
                <span>{pose.step.replace('_', ' ')}</span>
              </motion.div>
            ) : (
              <span className="text-[10px] font-semibold font-mono">{idx + 1}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
