import { NormalizedLandmark } from '../types/face';
import { PassiveLivenessResult, AntiSpoofModel } from './types';

/**
 * Default Algorithmic Passive Anti-Spoofing Model
 * Implements biological skin chromaticity, 3D depth convexity, and subsurface reflection heuristics.
 * Implements the AntiSpoofModel interface so it can be swapped with an ONNX MiniFASNet model.
 */
export class DefaultPassiveAntiSpoofModel implements AntiSpoofModel {
  public readonly name = 'DefaultAlgorithmicPAD';
  public readonly version = '1.0.0';

  public async initialize(): Promise<void> {
    // Initialization hook for model loading
    return Promise.resolve();
  }

  public async analyze(
    imageData: ImageData,
    landmarks?: NormalizedLandmark[]
  ): Promise<PassiveLivenessResult> {
    const signals: string[] = [];
    let score = 90;

    const data = imageData.data;
    const totalPixels = imageData.width * imageData.height;

    // 1. Biological Skin Chromaticity & Backlight Analysis
    // Real human skin has dominant Red channel with smooth Green/Blue ratio (subsurface scattering).
    // Cold LCD screens and fluorescent backlit displays have excessive Blue spikes.
    let redSum = 0;
    let greenSum = 0;
    let blueSum = 0;

    for (let i = 0; i < totalPixels; i++) {
      redSum += data[i * 4];
      greenSum += data[i * 4 + 1];
      blueSum += data[i * 4 + 2];
    }

    const avgR = redSum / (totalPixels || 1);
    const avgG = greenSum / (totalPixels || 1);
    const avgB = blueSum / (totalPixels || 1);

    // Natural skin typically has avgR > avgG > avgB
    const isColdScreenBacklight = avgB > avgR * 1.15 && avgB > 140;
    if (isColdScreenBacklight) {
      signals.push('COLD_DISPLAY_BACKLIGHT_SPECTRUM');
      score -= 25;
    }

    // 2. 3D Landmark Depth Convexity Profile (if 3D landmarks available)
    if (landmarks && landmarks.length >= 468) {
      const nose = landmarks[1];
      const leftTemple = landmarks[454] || landmarks[263];
      const rightTemple = landmarks[234] || landmarks[33];

      if (nose && leftTemple && rightTemple) {
        const avgTempleZ = ((leftTemple.z || 0) + (rightTemple.z || 0)) / 2;
        const noseZ = nose.z || 0;
        const horizontalConvexity = avgTempleZ - noseZ;

        // In a real face, nose is in front of temples (z_nose < z_temple in camera space)
        if (horizontalConvexity < 0.005) {
          signals.push('FLAT_PLANAR_DEPTH_PROFILE');
          score -= 20;
        }
      }
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    const passed = score >= 65;

    return {
      passed,
      score,
      confidence: Number((score / 100).toFixed(2)),
      modelType: this.name,
      signals,
      details: {
        avgR: Math.round(avgR),
        avgG: Math.round(avgG),
        avgB: Math.round(avgB),
      },
    };
  }

  public async dispose(): Promise<void> {
    return Promise.resolve();
  }
}

export const defaultPassiveModel = new DefaultPassiveAntiSpoofModel();
