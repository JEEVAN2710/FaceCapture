import React, { useMemo } from 'react';

interface FaceIdTicksRingProps {
  radiusX: number;
  radiusY: number;
  centerX: number;
  centerY: number;
  isReady: boolean;
  holdProgress: number; // 0 to 1
  totalTicks?: number;
}

export const FaceIdTicksRing: React.FC<FaceIdTicksRingProps> = ({
  radiusX,
  radiusY,
  centerX,
  centerY,
  isReady,
  holdProgress,
  totalTicks = 48,
}) => {
  // Generate tick coordinates along the ellipse
  const ticks = useMemo(() => {
    const items = [];
    const rx = radiusX + 16;
    const ry = radiusY + 16;
    const tickLen = 10;

    for (let i = 0; i < totalTicks; i++) {
      // Start from top (-PI/2) and go clockwise
      const theta = (i / totalTicks) * 2 * Math.PI - Math.PI / 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      const x1 = centerX + rx * cos;
      const y1 = centerY + ry * sin;
      const x2 = centerX + (rx + tickLen) * cos;
      const y2 = centerY + (ry + tickLen) * sin;

      items.push({
        id: i,
        x1,
        y1,
        x2,
        y2,
        indexRatio: i / totalTicks,
      });
    }
    return items;
  }, [centerX, centerY, radiusX, radiusY, totalTicks]);

  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
      {ticks.map((tick) => {
        const isFilled = holdProgress > 0 && tick.indexRatio <= holdProgress;
        const isActive = isReady || isFilled;

        return (
          <line
            key={tick.id}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={
              isFilled
                ? '#30d158'
                : isReady
                ? 'rgba(48, 209, 88, 0.45)'
                : 'rgba(255, 255, 255, 0.22)'
            }
            strokeWidth={isFilled ? 3.5 : isActive ? 2.5 : 2}
            strokeLinecap="round"
            className="transition-colors duration-150"
            style={{
              filter: isFilled ? 'drop-shadow(0 0 6px rgba(48, 209, 88, 0.8))' : undefined,
            }}
          />
        );
      })}
    </svg>
  );
};
