import { NormalizedLandmark, PixelBoundingBox } from '../types/face';

export interface CloseScreenResult {
  isCloseScreenDetected: boolean;
  moireScore: number;
  subpixelGridRegularity: number;
  rgbSubpixelDisparity: number;
  perspectiveFlatnessScore: number;
  reason?: string;
}

export class CloseScreenDetector {
  private static canvas: HTMLCanvasElement | null = null;
  private static ctx: CanvasRenderingContext2D | null = null;
  private static closeScreenStreak = 0;
  private static lastEvalTime = 0;
  private static lastResult: CloseScreenResult = {
    isCloseScreenDetected: false,
    moireScore: 0,
    subpixelGridRegularity: 0,
    rgbSubpixelDisparity: 0,
    perspectiveFlatnessScore: 0,
  };

  private static getContext(): CanvasRenderingContext2D | null {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 128;
      this.canvas.height = 128;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  /**
   * Multi-Parameter Optical & Electronic Display Screen Detector
   * Analyzes:
   * 1. Subpixel Grid & Moiré Lattice Harmonics (OLED / LCD / Retina display pixel mesh)
   * 2. RGB Subpixel Channel Phase Disparity (discrete R-G-B subpixel emitter stripes)
   * 3. 3D Volumetric Depth Curvature (Real 3D face convexity vs flat 2D screen plane)
   * 4. Gorilla Glass Planar Specular Reflections (high-intensity surface glare)
   */
  public static analyze(
    video: HTMLVideoElement,
    landmarks: NormalizedLandmark[],
    faceBox?: PixelBoundingBox
  ): CloseScreenResult {
    const now = performance.now();
    if (now - this.lastEvalTime < 50 && this.lastResult) {
      return this.lastResult;
    }
    this.lastEvalTime = now;

    if (!video || video.readyState < 2 || !landmarks || landmarks.length < 468 || !faceBox) {
      this.lastResult = {
        isCloseScreenDetected: false,
        moireScore: 0,
        subpixelGridRegularity: 0,
        rgbSubpixelDisparity: 0,
        perspectiveFlatnessScore: 0,
      };
      return this.lastResult;
    }

    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const ctx = this.getContext();
    if (!ctx) {
      return this.lastResult;
    }

    // 1. Parameter A: 3D Volumetric Facial Depth Convexity (Z-plane curvature)
    const noseTip = landmarks[4];
    const noseBridge = landmarks[168] || landmarks[6];
    const leftTemple = landmarks[127] || landmarks[234];
    const rightTemple = landmarks[356] || landmarks[454];
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];

    let depthRatio = 0.25;
    let isPlanarSurface = false;

    if (noseTip && noseBridge && leftTemple && rightTemple && leftEye && rightEye) {
      const avgTempleZ = ((leftTemple.z || 0) + (rightTemple.z || 0)) / 2;
      const noseZ = noseTip.z || 0;
      const eyeSpan = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
      const deltaZ = Math.abs(avgTempleZ - noseZ);
      depthRatio = eyeSpan > 0 ? deltaZ / eyeSpan : 0.25;

      // Flat 2D screen surface exhibits flat depthRatio < 0.12 (real 3D faces: >= 0.18)
      isPlanarSurface = depthRatio < 0.12;
    }

    // 2. Crop Cheek Region for Pixel-Level Optical Micro-Structure Analysis
    const cropX = Math.max(0, Math.min(vidW - 128, Math.round(faceBox.x + faceBox.width * 0.25)));
    const cropY = Math.max(0, Math.min(vidH - 128, Math.round(faceBox.y + faceBox.height * 0.25)));
    const cropSize = Math.min(128, Math.min(vidW - cropX, vidH - cropY));

    if (cropSize < 48) {
      return this.lastResult;
    }

    ctx.clearRect(0, 0, 128, 128);
    ctx.drawImage(video, cropX, cropY, cropSize, cropSize, 0, 0, 128, 128);

    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, 128, 128);
    } catch {
      return this.lastResult;
    }

    const data = imgData.data;
    const gray = new Float32Array(128 * 128);

    for (let i = 0; i < 128 * 128; i++) {
      const idx = i * 4;
      gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }

    // 3. Parameter B: Subpixel Lattice & Moiré Interference Harmonics
    let highFreqEnergy = 0;
    let horizontalPeriodicitySum = 0;
    let verticalPeriodicitySum = 0;
    let samplePixels = 0;

    // 4. Parameter C: RGB Subpixel Phosphor Stripe Disparity
    let rgbDisparitySum = 0;
    let specularHotspotCount = 0;

    for (let y = 4; y < 124; y += 2) {
      for (let x = 4; x < 124; x += 2) {
        const idx = y * 128 + x;
        const pIdx = idx * 4;

        // Laplacian high-frequency edge energy
        const lap = Math.abs(
          4 * gray[idx] -
          gray[idx - 1] -
          gray[idx + 1] -
          gray[idx - 128] -
          gray[idx + 128]
        );
        highFreqEnergy += lap;
        samplePixels++;

        // Subpixel stride periodicity
        const dX2 = Math.abs(gray[idx] - gray[idx + 2]);
        const dX4 = Math.abs(gray[idx] - gray[idx + 4]);
        const dY2 = Math.abs(gray[idx] - gray[idx + 256]);

        if (dX2 < 4 && dX4 > 12) horizontalPeriodicitySum++;
        if (dY2 < 4) verticalPeriodicitySum++;

        // RGB subpixel phase disparity: on electronic screens, R-G changes rapidly across columns
        const r0 = data[pIdx];
        const g0 = data[pIdx + 1];
        const b0 = data[pIdx + 2];
        const r1 = data[pIdx + 4];
        const g1 = data[pIdx + 5];

        const rgDiff0 = r0 - g0;
        const rgDiff1 = r1 - g1;
        const subpixelDelta = Math.abs(rgDiff0 - rgDiff1);
        rgbDisparitySum += subpixelDelta;

        // Specular screen glass reflection check (saturated pure white glare spot)
        if (r0 > 245 && g0 > 245 && b0 > 245) {
          specularHotspotCount++;
        }
      }
    }

    const avgHighFreq = samplePixels > 0 ? highFreqEnergy / samplePixels : 0;
    const periodicRatio = samplePixels > 0 ? (horizontalPeriodicitySum + verticalPeriodicitySum) / (samplePixels * 2) : 0;
    const avgRgbDisparity = samplePixels > 0 ? rgbDisparitySum / samplePixels : 0;

    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);

    const minPeriodicRatio = isMobileDevice ? 0.32 : 0.28;
    const minHighFreq = isMobileDevice ? 24 : 20;
    const minRgbDisparity = isMobileDevice ? 13.0 : 10.5;
    const minSpecularCount = isMobileDevice ? 12 : 8;

    const hasSpecularGlassGlare = specularHotspotCount >= minSpecularCount;

    // Multi-Parameter Display Detection Criteria:
    // 1. Subpixel Moiré grid periodicity
    // 2. RGB subpixel stripe disparity
    // 3. Planar 2D screen surface + specular reflection or subpixel harmonics
    const isScreenDetectedInFrame =
      (periodicRatio >= minPeriodicRatio && avgHighFreq >= minHighFreq) ||
      avgRgbDisparity >= minRgbDisparity ||
      (isPlanarSurface && (periodicRatio >= 0.24 || hasSpecularGlassGlare));

    if (isScreenDetectedInFrame) {
      this.closeScreenStreak = Math.min(6, this.closeScreenStreak + 2);
    } else {
      this.closeScreenStreak = Math.max(0, this.closeScreenStreak - 1);
    }

    // Stable 3-frame confirmation
    const isCloseScreenDetected = this.closeScreenStreak >= 3;

    this.lastResult = {
      isCloseScreenDetected,
      moireScore: Math.round(periodicRatio * 100),
      subpixelGridRegularity: Math.round(avgHighFreq * 10) / 10,
      rgbSubpixelDisparity: Math.round(avgRgbDisparity * 10) / 10,
      perspectiveFlatnessScore: Math.round(depthRatio * 100),
      reason: isCloseScreenDetected
        ? 'Electronic display subpixel pixel grid / 2D screen playback detected.'
        : undefined,
    };

    return this.lastResult;
  }

  public static reset(): void {
    this.closeScreenStreak = 0;
    this.lastEvalTime = 0;
    this.lastResult = {
      isCloseScreenDetected: false,
      moireScore: 0,
      subpixelGridRegularity: 0,
      rgbSubpixelDisparity: 0,
      perspectiveFlatnessScore: 0,
    };
  }
}
