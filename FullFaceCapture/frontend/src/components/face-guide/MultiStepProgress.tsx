import React from 'react';
import { CaptureStep, MultiAngleSession } from '../../types/capture';
import { Check, User, ArrowRight, ArrowLeft } from 'lucide-react';

interface MultiStepProgressProps {
  currentStep: CaptureStep;
  session: MultiAngleSession;
  onSelectStep?: (step: CaptureStep) => void;
}

export const MultiStepProgress: React.FC<MultiStepProgressProps> = ({
  currentStep,
  session,
  onSelectStep,
}) => {
  const steps: { id: CaptureStep; label: string; icon: React.ReactNode; isDone: boolean }[] = [
    {
      id: 'FRONT',
      label: 'Straight',
      icon: <User className="w-3.5 h-3.5" />,
      isDone: !!session.front,
    },
    {
      id: 'RIGHT',
      label: 'Right Profile',
      icon: <ArrowRight className="w-3.5 h-3.5" />,
      isDone: !!session.right,
    },
    {
      id: 'LEFT',
      label: 'Left Profile',
      icon: <ArrowLeft className="w-3.5 h-3.5" />,
      isDone: !!session.left,
    },
  ];

  return (
    <div className="flex items-center justify-center gap-2 p-1.5 rounded-full glass-panel border border-white/10 shadow-lg">
      {steps.map((step, idx) => {
        const isActive = currentStep === step.id;
        const isDone = step.isDone;

        return (
          <button
            key={step.id}
            onClick={() => isDone && onSelectStep && onSelectStep(step.id)}
            disabled={!isDone && !isActive}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-300 ${
              isDone
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-glow-green cursor-pointer'
                : isActive
                ? 'bg-apple-accent text-black font-bold shadow-glow-green scale-105'
                : 'bg-zinc-800/60 text-zinc-400 border border-white/5 opacity-60'
            }`}
          >
            <span className="flex items-center justify-center">
              {isDone ? <Check className="w-3 h-3 text-emerald-400 stroke-[3]" /> : step.icon}
            </span>
            <span>
              {idx + 1}. {step.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
