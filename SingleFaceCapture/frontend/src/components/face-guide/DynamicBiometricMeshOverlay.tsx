import React, { useRef, useEffect } from 'react';
import { FaceQualityResult } from '../../types/face';
import { GuideState } from '../../types/ui';
import { AdaptivePerformanceEngine } from '../../face-engine/adaptivePerformanceEngine';

interface DynamicBiometricMeshOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  qualityResult: FaceQualityResult | null;
  guideState: GuideState;
  containerWidth: number;
  containerHeight: number;
}

// Biometric Constellation Geometric Edge Connections (Triangulated Facial Graph)
const MESH_CONNECTIONS: [number, number][] = [
  // Forehead & Temple Contours
  [10, 67], [10, 297], [10, 168],
  [67, 109], [297, 338],
  [109, 127], [338, 356],
  [127, 33], [356, 263],

  // Eyebrows
  [70, 63], [63, 105], [105, 66], [66, 107],
  [336, 296], [296, 334], [334, 293], [293, 300],

  // Eyes & Orbits
  [33, 160], [160, 158], [158, 133], [133, 153], [153, 144], [144, 33],
  [362, 385], [385, 387], [387, 263], [263, 373], [373, 380], [380, 362],

  // Nose Bridge & Ridge
  [107, 168], [336, 168],
  [133, 168], [168, 362],
  [168, 6], [6, 197], [197, 4],
  [4, 98], [4, 327],
  [98, 2], [327, 2],

  // Cheekbones & Mid-Face Triangulation
  [33, 234], [263, 454],
  [133, 98], [362, 327],
  [234, 93], [454, 323],
  [93, 98], [323, 327],

  // Mouth & Lips
  [98, 61], [327, 291],
  [2, 0], [0, 61], [0, 291],
  [61, 13], [13, 291],
  [61, 14], [14, 291],
  [61, 17], [291, 17],

  // Jawline & Chin
  [234, 58], [454, 288],
  [58, 172], [288, 397],
  [172, 152], [397, 152],
  [17, 152],
  [93, 172], [323, 397],
];

// Key Biometric Anchor Nodes
const KEY_ANCHOR_NODES = [
  10,       // Forehead apex
  127, 356, // Temples
  70, 300,  // Eyebrow tails
  33, 263,  // Outer eye corners
  133, 362, // Inner eye corners
  468, 473, // Eye pupils
  168, 6,   // Nose bridge
  4,        // Nose tip
  98, 327,  // Nostrils
  234, 454, // Cheeks
  61, 291,  // Mouth corners
  0, 17,    // Lips center
  152,      // Chin bottom
];

export const DynamicBiometricMeshOverlay: React.FC<DynamicBiometricMeshOverlayProps> = ({
  qualityResult,
  guideState,
  containerWidth,
  containerHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedLandmarksRef = useRef<{ x: number; y: number }[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, containerWidth, containerHeight);

    const landmarks = qualityResult?.landmarks;
    if (!landmarks || landmarks.length < 468 || !qualityResult.isFaceDetected) {
      smoothedLandmarksRef.current = [];
      return;
    }

    // High-performance Exponential Moving Average (EMA) smoothing for jitter-free animation
    const alpha = 0.70;
    const currentPts = landmarks.map((lm) => ({
      x: (1.0 - lm.x) * containerWidth,
      y: lm.y * containerHeight,
    }));

    if (smoothedLandmarksRef.current.length !== currentPts.length) {
      smoothedLandmarksRef.current = currentPts;
    } else {
      for (let i = 0; i < currentPts.length; i++) {
        smoothedLandmarksRef.current[i] = {
          x: smoothedLandmarksRef.current[i].x * (1 - alpha) + currentPts[i].x * alpha,
          y: smoothedLandmarksRef.current[i].y * (1 - alpha) + currentPts[i].y * alpha,
        };
      }
    }

    const pts = smoothedLandmarksRef.current;

    const isSpoofed =
      guideState === 'SCREEN_SPOOF_DETECTED' ||
      guideState === 'SWAP_ATTACK_DETECTED' ||
      guideState === 'PHONE_DETECTED' ||
      qualityResult.antiSpoof?.isScreenOrVideoDetected ||
      qualityResult.antiSpoof?.swapDetected;
    const isReady = !isSpoofed && (guideState === 'READY' || guideState === 'CAPTURING' || guideState === 'CAPTURED');
    const isOccluded = qualityResult.occlusion?.isOccluded;
    const isWearingGlasses = qualityResult.glasses?.isWearingGlasses;

    // Check if device is low-end or lagging -> skip heavy mesh for maximum smoothness
    const isLiteMode = AdaptivePerformanceEngine.shouldDisableHeavyMesh();

    ctx.save();

    if (!isLiteMode) {
      // 1. Batched Single-Pass Draw for All Mesh Lines
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = isSpoofed
        ? 'rgba(255, 69, 58, 0.85)'
        : isReady
        ? 'rgba(48, 209, 88, 0.75)'
        : isOccluded
        ? 'rgba(255, 69, 58, 0.65)'
        : isWearingGlasses
        ? 'rgba(255, 214, 10, 0.65)'
        : 'rgba(255, 255, 255, 0.35)';

      ctx.beginPath();
      for (let i = 0; i < MESH_CONNECTIONS.length; i++) {
        const [idxA, idxB] = MESH_CONNECTIONS[i];
        const pA = pts[idxA];
        const pB = pts[idxB];
        if (pA && pB) {
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
        }
      }
      ctx.stroke();

      // 2. Batched Single-Pass Draw for Outer Halos
      ctx.fillStyle = isSpoofed
        ? 'rgba(255, 69, 58, 0.45)'
        : isReady
        ? 'rgba(48, 209, 88, 0.35)'
        : isOccluded
        ? 'rgba(255, 69, 58, 0.35)'
        : isWearingGlasses
        ? 'rgba(255, 214, 10, 0.35)'
        : 'rgba(255, 255, 255, 0.28)';

      ctx.beginPath();
      for (let i = 0; i < KEY_ANCHOR_NODES.length; i++) {
        const pt = pts[KEY_ANCHOR_NODES[i]];
        if (pt) {
          ctx.moveTo(pt.x + 3.5, pt.y);
          ctx.arc(pt.x, pt.y, 3.5, 0, 2 * Math.PI);
        }
      }
      ctx.fill();

      // 3. Batched Single-Pass Draw for Inner Core Dots
      ctx.fillStyle = isSpoofed
        ? 'rgba(255, 69, 58, 0.95)'
        : isReady
        ? 'rgba(48, 209, 88, 0.95)'
        : isOccluded
        ? 'rgba(255, 69, 58, 0.95)'
        : isWearingGlasses
        ? 'rgba(255, 214, 10, 0.95)'
        : 'rgba(255, 255, 255, 0.85)';

      ctx.beginPath();
      for (let i = 0; i < KEY_ANCHOR_NODES.length; i++) {
        const pt = pts[KEY_ANCHOR_NODES[i]];
        if (pt) {
          ctx.moveTo(pt.x + 1.8, pt.y);
          ctx.arc(pt.x, pt.y, 1.8, 0, 2 * Math.PI);
        }
      }
      ctx.fill();
    }

    // 4. Draw Sci-Fi Biometric Corner Brackets (Ultra-lightweight)
    let minPxX = containerWidth, minPxY = containerHeight, maxPxX = 0, maxPxY = 0;
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (pt.x < minPxX) minPxX = pt.x;
      if (pt.x > maxPxX) maxPxX = pt.x;
      if (pt.y < minPxY) minPxY = pt.y;
      if (pt.y > maxPxY) maxPxY = pt.y;
    }

    const padX = (maxPxX - minPxX) * 0.12;
    const padY = (maxPxY - minPxY) * 0.12;

    const bX = Math.max(8, minPxX - padX);
    const bY = Math.max(8, minPxY - padY);
    const bW = Math.min(containerWidth - bX - 8, maxPxX - minPxX + padX * 2);
    const bH = Math.min(containerHeight - bY - 8, maxPxY - minPxY + padY * 2);

    const cornerLen = Math.min(26, Math.max(16, bW * 0.14));
    const bracketColor = isSpoofed
      ? '#ff453a'
      : isReady
      ? '#30d158'
      : isOccluded
      ? '#ff453a'
      : isWearingGlasses
      ? '#ffd60a'
      : 'rgba(255, 255, 255, 0.70)';

    ctx.strokeStyle = bracketColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // Top-Left Corner ┌
    ctx.moveTo(bX, bY + cornerLen);
    ctx.lineTo(bX, bY);
    ctx.lineTo(bX + cornerLen, bY);

    // Top-Right Corner ┐
    ctx.moveTo(bX + bW - cornerLen, bY);
    ctx.lineTo(bX + bW, bY);
    ctx.lineTo(bX + bW, bY + cornerLen);

    // Bottom-Left Corner └
    ctx.moveTo(bX, bY + bH - cornerLen);
    ctx.lineTo(bX, bY + bH);
    ctx.lineTo(bX + cornerLen, bY + bH);

    // Bottom-Right Corner ┘
    ctx.moveTo(bX + bW - cornerLen, bY + bH);
    ctx.lineTo(bX + bW, bY + bH);
    ctx.lineTo(bX + bW, bY + bH - cornerLen);
    ctx.stroke();

    ctx.restore();
  }, [containerHeight, containerWidth, guideState, qualityResult]);

  return (
    <canvas
      ref={canvasRef}
      width={containerWidth}
      height={containerHeight}
      className="absolute inset-0 w-full h-full pointer-events-none z-15"
    />
  );
};
