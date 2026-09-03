import React from 'react';
import { PoseStep, CapturedPoseItem } from '../../types/ui';
import { Check, ShieldCheck } from 'lucide-react';

interface PoseStepProgressProps {
  currentPoseIndex?: number;
  capturedPoses?: Map<PoseStep, CapturedPoseItem>;
  onSelectStep?: (index: number) => void;
}

export const PoseStepProgress: React.FC<PoseStepProgressProps> = ({
  capturedPoses,
}) => {
  const isDone = capturedPoses?.has('CENTER');

  return (
    <div className="flex items-center gap-1 sm:gap-2 px-3 py-1.5 rounded-full glass-panel border border-white/10 shadow-xl backdrop-blur-xl">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
        <ShieldCheck className="w-3.5 h-3.5 text-apple-accent" />
        <span>Frontal Portrait</span>
      </div>
      {isDone && (
        <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center">
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}
    </div>
  );
};
