import React from 'react';

interface HoldSteadyRingProps {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
}

export const HoldSteadyRing: React.FC<HoldSteadyRingProps> = ({
  progress,
  size = 80,
  strokeWidth = 4,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progress * circumference;

  return (
    <svg
      width={size}
      height={size}
      className="absolute inset-0 pointer-events-none -rotate-90"
    >
      {/* Background Track */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255, 255, 255, 0.15)"
        strokeWidth={strokeWidth}
      />
      {/* Active Progress Track */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#30d158"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        className="transition-all duration-100 ease-out"
        style={{
          filter: progress > 0 ? 'drop-shadow(0 0 6px rgba(48, 209, 88, 0.8))' : undefined,
        }}
      />
    </svg>
  );
};
