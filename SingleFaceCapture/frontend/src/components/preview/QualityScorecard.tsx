import React from 'react';
import { FaceQualityResult } from '../../types/face';
import { Award, Compass, Move, Sun, Zap, Eye } from 'lucide-react';

interface QualityScorecardProps {
  quality: FaceQualityResult;
}

export const QualityScorecard: React.FC<QualityScorecardProps> = ({ quality }) => {
  const { position, pose, lighting, sharpness, eyes, overallQualityScore } = quality;

  const scoreItems = [
    {
      id: 'centering',
      label: 'Centering',
      score: position.centeringScore,
      icon: <Move className="w-4 h-4 text-blue-400" />,
      subtext: `${position.centeringStatus.replace('_', ' ')}`,
    },
    {
      id: 'distance',
      label: 'Distance',
      score: position.distanceScore,
      icon: <Move className="w-4 h-4 text-emerald-400" />,
      subtext: `${position.distanceStatus.replace('_', ' ')}`,
    },
    {
      id: 'pose',
      label: 'Head Pose',
      score: pose.overallPoseScore,
      icon: <Compass className="w-4 h-4 text-purple-400" />,
      subtext: `Y:${Math.round(pose.yaw)}° P:${Math.round(pose.pitch)}° R:${Math.round(pose.roll)}°`,
    },
    {
      id: 'lighting',
      label: 'Lighting & Contrast',
      score: lighting.score,
      icon: <Sun className="w-4 h-4 text-amber-400" />,
      subtext: `Lum: ${lighting.meanLuminance}/255`,
    },
    {
      id: 'sharpness',
      label: 'Sharpness',
      score: sharpness.sharpnessScore,
      icon: <Zap className="w-4 h-4 text-cyan-400" />,
      subtext: `Var: ${sharpness.laplacianVariance}`,
    },
    {
      id: 'eyes',
      label: 'Eye Openness',
      score: eyes.score,
      icon: <Eye className="w-4 h-4 text-emerald-400" />,
      subtext: eyes.areEyesOpen ? 'Open & clear' : 'Blink detected',
    },
  ];

  const getScoreBadge = (score: number) => {
    if (score >= 85) return 'text-apple-accent bg-apple-accent/15 border-apple-accent/30';
    if (score >= 70) return 'text-blue-400 bg-blue-500/15 border-blue-500/30';
    if (score >= 50) return 'text-amber-400 bg-amber-500/15 border-amber-500/30';
    return 'text-apple-red bg-apple-red/15 border-apple-red/30';
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Overall Score Header */}
      <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900/90 border border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-apple-accent/15 text-apple-accent border border-apple-accent/30 shadow-glow-green">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Capture Quality Score</h4>
            <p className="text-xs text-zinc-400">Aggregated AI biometric validation</p>
          </div>
        </div>

        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-apple-accent">
            {overallQualityScore}
          </span>
          <span className="text-xs text-zinc-500">/100</span>
        </div>
      </div>

      {/* Metric Breakdown Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {scoreItems.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-2xl bg-zinc-900/60 border border-white/5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </div>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full border ${getScoreBadge(
                  item.score
                )}`}
              >
                {Math.round(item.score)}%
              </span>
            </div>

            {/* Micro Progress Bar */}
            <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  item.score >= 75
                    ? 'bg-apple-accent'
                    : item.score >= 50
                    ? 'bg-amber-400'
                    : 'bg-apple-red'
                }`}
                style={{ width: `${Math.max(5, item.score)}%` }}
              />
            </div>

            <span className="text-[10px] text-zinc-400 truncate">{item.subtext}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
