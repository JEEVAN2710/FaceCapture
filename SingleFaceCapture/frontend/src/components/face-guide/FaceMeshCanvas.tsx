import React, { useRef, useEffect } from 'react';
import { NormalizedLandmark } from '../../types/face';
import { drawFaceMesh } from '../../utils/canvasUtils';

interface FaceMeshCanvasProps {
  landmarks?: NormalizedLandmark[];
  width: number;
  height: number;
  mirror?: boolean;
  isVisible?: boolean;
}

export const FaceMeshCanvas: React.FC<FaceMeshCanvasProps> = ({
  landmarks,
  width,
  height,
  mirror = false,
  isVisible = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isVisible) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (landmarks && landmarks.length > 0) {
      drawFaceMesh(ctx, landmarks, width, height, mirror, 'rgba(48, 209, 88, 0.7)');
    } else {
      ctx.clearRect(0, 0, width, height);
    }
  }, [landmarks, width, height, mirror, isVisible]);

  if (!isVisible) return null;

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
    />
  );
};
