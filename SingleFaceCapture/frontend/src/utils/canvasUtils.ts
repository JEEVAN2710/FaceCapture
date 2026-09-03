import { NormalizedLandmark } from '../types/face';
import {
  LEFT_EYE_CONNECTIONS,
  LIPS_CONNECTIONS,
  OVAL_FACEMESH_CONNECTIONS,
  RIGHT_EYE_CONNECTIONS,
} from './geometry';

/**
 * Captures high resolution still frame from video element cropped to match the exact portrait camera preview viewport
 */
export const captureVideoFrame = async (
  video: HTMLVideoElement,
  mirror = false,
  aspectRatio = 4 / 5 // Matches exact 4:5 portrait preview viewport
): Promise<{ dataUrl: string; blob: Blob; width: number; height: number }> => {
  const vidW = video.videoWidth || 1280;
  const vidH = video.videoHeight || 720;

  // Calculate the source rectangle from video that corresponds to the displayed aspect ratio (object-cover center crop)
  let sx = 0;
  let sy = 0;
  let sWidth = vidW;
  let sHeight = vidH;

  if (aspectRatio) {
    const videoRatio = vidW / vidH;
    if (videoRatio > aspectRatio) {
      // Video is wider than target aspect ratio (e.g. 16:9 vs 4:5): crop left & right
      sWidth = Math.round(vidH * aspectRatio);
      sx = Math.round((vidW - sWidth) / 2);
    } else {
      // Video is taller than target aspect ratio: crop top & bottom
      sHeight = Math.round(vidW / aspectRatio);
      sy = Math.round((vidH - sHeight) / 2);
    }
  }

  // High quality output dimensions matching the exact 4:5 ratio
  const outputWidth = Math.min(sWidth, 960);
  const outputHeight = Math.round(outputWidth / aspectRatio);

  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Unable to create 2D rendering context for frame capture.');
  }

  if (mirror) {
    ctx.translate(outputWidth, 0);
    ctx.scale(-1, 1);
  }

  ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, outputWidth, outputHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to generate image blob from canvas'));
      },
      'image/jpeg',
      0.95
    );
  });

  return {
    dataUrl,
    blob,
    width: outputWidth,
    height: outputHeight,
  };
};

/**
 * Draws Face Mesh landmarks & contours onto an overlay canvas
 */
export const drawFaceMesh = (
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  mirror = false,
  color = 'rgba(48, 209, 88, 0.65)'
): void => {
  ctx.clearRect(0, 0, width, height);

  if (!landmarks || landmarks.length === 0) return;

  ctx.save();
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.fillStyle = color;

  const drawConnections = (connections: [number, number][]) => {
    for (const [startIdx, endIdx] of connections) {
      const p1 = landmarks[startIdx];
      const p2 = landmarks[endIdx];
      if (p1 && p2) {
        ctx.beginPath();
        ctx.moveTo(p1.x * width, p1.y * height);
        ctx.lineTo(p2.x * width, p2.y * height);
        ctx.stroke();
      }
    }
  };

  drawConnections(OVAL_FACEMESH_CONNECTIONS);
  drawConnections(LEFT_EYE_CONNECTIONS);
  drawConnections(RIGHT_EYE_CONNECTIONS);
  drawConnections(LIPS_CONNECTIONS);

  // Draw subtle dots on key anchor points
  const keyPoints = [1, 33, 263, 61, 291, 199, 10, 152];
  for (const idx of keyPoints) {
    const pt = landmarks[idx];
    if (pt) {
      ctx.beginPath();
      ctx.arc(pt.x * width, pt.y * height, 2.5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  ctx.restore();
};
