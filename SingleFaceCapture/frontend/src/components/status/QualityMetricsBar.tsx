import React from 'react';
import { Check, X, Move, Compass, Sun, Zap } from 'lucide-react';
import { FaceQualityResult } from '../../types/face';

interface QualityMetricsBarProps {
  quality: FaceQualityResult | null;
}

export const QualityMetricsBar: React.FC<QualityMetricsBarProps> = ({ quality }) => {
  if (!quality || !quality.isFaceDetected) return null;

  const { position, pose, lighting, sharpness } = quality;

  const isDistOk = position.distanceStatus === 'optimal';
  const isPoseOk = pose.isWithinThreshold;
  const isLightOk = !lighting.isUnderexposed && !lighting.isOverexposed && !lighting.isHarshShadow;
  const isSharpOk = sharpness.isSharp;

  const metrics = [
    {
      id: 'distance',
      label: 'Distance',
      icon: <Move className="w-3.5 h-3.5" />,
      isOk: isDistOk,
      value: `${Math.round(position.distanceScore)}%`,
    },
    {
      id: 'pose',
      label: 'Pose',
      icon: <Compass className="w-3.5 h-3.5" />,
      isOk: isPoseOk,
      value: `${Math.round(pose.overallPoseScore)}%`,
    },
    {
      id: 'lighting',
      label: 'Lighting',
      icon: <Sun className="w-3.5 h-3.5" />,
      isOk: isLightOk,
      value: `${Math.round(lighting.score)}%`,
    },
    {
      id: 'sharpness',
      label: 'Sharpness',
      icon: <Zap className="w-3.5 h-3.5" />,
      isOk: isSharpOk,
      value: `${Math.round(sharpness.sharpnessScore)}%`,
    },
  ];

  return (
    <div className="flex items-center justify-center gap-2 p-2 rounded-2xl glass-panel border border-white/10 backdrop-blur-md">
      {metrics.map((m) => (
        <div
          key={m.id}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium transition-colors duration-200 ${
            m.isOk
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'bg-zinc-800/80 text-zinc-400 border border-white/5'
          }`}
        >
          <span className="shrink-0">{m.icon}</span>
          <span className="hidden sm:inline">{m.label}</span>
          {m.isOk ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <X className="w-3 h-3 text-zinc-500" />
          )}
        </div>
      ))}
    </div>
  );
};
