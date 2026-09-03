import { FrameSample, TemporalAnalysisResult } from './types';
import { LIVENESS_CONFIG } from './config';

export class TemporalAnalyzer {
  private buffer: FrameSample[] = [];
  private maxBufferSize = LIVENESS_CONFIG.TEMPORAL_WINDOW_SIZE;

  public reset(): void {
    this.buffer = [];
  }

  public addSample(sample: FrameSample): void {
    this.buffer.push(sample);
    if (this.buffer.length > this.maxBufferSize) {
      this.buffer.shift();
    }
  }

  public getSamples(): FrameSample[] {
    return [...this.buffer];
  }

  /**
   * Evaluates the rolling temporal frame buffer
   */
  public analyze(): TemporalAnalysisResult {
    const samples = this.buffer;
    const signals: string[] = [];

    if (samples.length < 8) {
      return {
        passed: true,
        score: 80,
        isFrozen: false,
        isRepeatedFrame: false,
        isImpossibleVelocity: false,
        isDiscontinuous: false,
        trajectorySmoothness: 100,
        sizeVariance: 0.05,
        luminanceVariance: 0.05,
        sampleCount: samples.length,
        signals: ['BUFFER_FILLING'],
      };
    }

    // 1. Frozen Frame & Zero Motion Detection (Static photo presentation)
    let totalLandmarkMovement = 0;
    let totalPoseMovement = 0;
    let duplicateFrameCount = 0;

    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];

      // Measure nose tip and pupil delta
      const prevNose = prev.landmarks[4] || prev.landmarks[1];
      const currNose = curr.landmarks[4] || curr.landmarks[1];

      if (prevNose && currNose) {
        const dNose = Math.hypot(currNose.x - prevNose.x, currNose.y - prevNose.y);
        totalLandmarkMovement += dNose;

        if (dNose < 0.00008) {
          duplicateFrameCount++;
        }
      }

      const dPose = Math.hypot(
        curr.pose.yaw - prev.pose.yaw,
        curr.pose.pitch - prev.pose.pitch,
        curr.pose.roll - prev.pose.roll
      );
      totalPoseMovement += dPose;
    }

    const avgLandmarkMovement = totalLandmarkMovement / (samples.length - 1);
    const avgPoseMovement = totalPoseMovement / (samples.length - 1);

    // If completely motionless across entire 30-frame buffer (static photo)
    const isFrozen = avgLandmarkMovement < 0.00015 && avgPoseMovement < 0.08 && duplicateFrameCount > (samples.length * 0.75);
    if (isFrozen) {
      signals.push('FROZEN_IMAGE_OR_STATIC_PHOTO');
    }

    // 2. Exact Repeated Frames (Looping video playback or frozen stream)
    const isRepeatedFrame = duplicateFrameCount >= (samples.length * 0.85);
    if (isRepeatedFrame) {
      signals.push('IDENTICAL_FRAME_REPETITION');
    }

    // 3. Spatial Discontinuity & Sudden Jumps (Swap / Substitution attack)
    let isDiscontinuous = false;
    let isImpossibleVelocity = false;

    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      const dt = Math.max(1, curr.timestamp - prev.timestamp);

      // Bounding box center displacement
      const prevCenterX = prev.boundingBox.x + prev.boundingBox.width / 2;
      const prevCenterY = prev.boundingBox.y + prev.boundingBox.height / 2;
      const currCenterX = curr.boundingBox.x + curr.boundingBox.width / 2;
      const currCenterY = curr.boundingBox.y + curr.boundingBox.height / 2;

      const dCenter = Math.hypot(currCenterX - prevCenterX, currCenterY - prevCenterY);

      if (dCenter > 110) {
        isDiscontinuous = true;
        signals.push('SPATIAL_DISCONTINUITY_JUMP');
      }

      // Angular velocity
      const dAngle = Math.hypot(
        curr.pose.yaw - prev.pose.yaw,
        curr.pose.pitch - prev.pose.pitch
      );
      const vel = dAngle / dt; // deg/ms
      if (vel > LIVENESS_CONFIG.POSE_MAX_VELOCITY_DEG_PER_MS) {
        isImpossibleVelocity = true;
        signals.push('IMPOSSIBLE_ANGULAR_VELOCITY');
      }
    }

    // 4. Statistical Variance of Facial Size & Luminance
    let sizeSum = 0;
    let lumSum = 0;
    for (const s of samples) {
      sizeSum += s.boundingBox.width * s.boundingBox.height;
      lumSum += s.lighting.meanLuminance;
    }
    const meanSize = sizeSum / samples.length;
    const meanLum = lumSum / samples.length;

    let sizeVarSum = 0;
    let lumVarSum = 0;
    for (const s of samples) {
      sizeVarSum += Math.pow((s.boundingBox.width * s.boundingBox.height) - meanSize, 2);
      lumVarSum += Math.pow(s.lighting.meanLuminance - meanLum, 2);
    }
    const sizeVariance = Math.sqrt(sizeVarSum / samples.length) / Math.max(1, meanSize);
    const luminanceVariance = Math.sqrt(lumVarSum / samples.length);

    // 5. Score Calculation
    let score = 95;
    if (isFrozen) score -= 65;
    if (isRepeatedFrame) score -= 50;
    if (isDiscontinuous) score -= 60;
    if (isImpossibleVelocity) score -= 45;

    score = Math.max(0, Math.min(100, Math.round(score)));
    const passed = !isFrozen && !isRepeatedFrame && !isDiscontinuous && !isImpossibleVelocity && score >= 65;

    return {
      passed,
      score,
      isFrozen,
      isRepeatedFrame,
      isImpossibleVelocity,
      isDiscontinuous,
      trajectorySmoothness: Math.max(0, 100 - Math.round(avgPoseMovement * 10)),
      sizeVariance: Number(sizeVariance.toFixed(4)),
      luminanceVariance: Number(luminanceVariance.toFixed(2)),
      sampleCount: samples.length,
      signals,
    };
  }
}
