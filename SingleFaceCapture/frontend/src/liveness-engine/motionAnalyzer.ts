import { MotionTrajectoryResult, LivenessChallengeType } from './types';
import { LIVENESS_CONFIG } from './config';

interface PoseHistoryPoint {
  timestamp: number;
  yaw: number;
  pitch: number;
  roll: number;
}

export class MotionAnalyzer {
  private history: PoseHistoryPoint[] = [];
  private startPose: { yaw: number; pitch: number; roll: number } | null = null;
  private peakPose: { yaw: number; pitch: number; roll: number } | null = null;
  private holdFrameCount = 0;
  private isThresholdReached = false;

  public reset(): void {
    this.history = [];
    this.startPose = null;
    this.peakPose = null;
    this.holdFrameCount = 0;
    this.isThresholdReached = false;
  }

  /**
   * Evaluates the motion trajectory of a given challenge in real time
   */
  public update(
    challengeType: LivenessChallengeType,
    currentPose: { yaw: number; pitch: number; roll: number },
    timestamp = performance.now()
  ): MotionTrajectoryResult {
    const point: PoseHistoryPoint = {
      timestamp,
      yaw: currentPose.yaw,
      pitch: currentPose.pitch,
      roll: currentPose.roll,
    };

    if (!this.startPose) {
      this.startPose = { ...currentPose };
    }

    if (!this.peakPose) {
      this.peakPose = { ...currentPose };
    }

    // Keep up to 45 recent points (~1.5s)
    this.history.push(point);
    if (this.history.length > 45) {
      this.history.shift();
    }

    // Update peak displacement depending on challenge
    switch (challengeType) {
      case 'TURN_LEFT':
        if (currentPose.yaw < this.peakPose.yaw) this.peakPose = { ...currentPose };
        break;
      case 'TURN_RIGHT':
        if (currentPose.yaw > this.peakPose.yaw) this.peakPose = { ...currentPose };
        break;
      case 'LOOK_UP':
        if (currentPose.pitch < this.peakPose.pitch) this.peakPose = { ...currentPose };
        break;
      case 'LOOK_DOWN':
        if (currentPose.pitch > this.peakPose.pitch) this.peakPose = { ...currentPose };
        break;
      case 'RETURN_CENTER':
        // Minimal displacement from zero
        this.peakPose = { ...currentPose };
        break;
    }

    // 1. Calculate Instantaneous and Max Velocities
    let currentVelocity = 0;
    let maxVelocity = 0;
    let discontinuities = 0;
    let isImpossibleVelocity = false;

    for (let i = 1; i < this.history.length; i++) {
      const p1 = this.history[i - 1];
      const p2 = this.history[i];
      const dt = Math.max(1, p2.timestamp - p1.timestamp);

      const dYaw = Math.abs(p2.yaw - p1.yaw);
      const dPitch = Math.abs(p2.pitch - p1.pitch);
      const dAngle = Math.hypot(dYaw, dPitch);
      const vel = dAngle / dt; // deg/ms

      if (i === this.history.length - 1) {
        currentVelocity = vel * 1000; // deg/sec
      }
      maxVelocity = Math.max(maxVelocity, vel * 1000);

      // Check for impossible velocity jump (> 0.40 deg/ms = 400 deg/sec)
      if (vel > LIVENESS_CONFIG.POSE_MAX_VELOCITY_DEG_PER_MS) {
        discontinuities++;
        isImpossibleVelocity = true;
      }
    }

    // 2. Trajectory Smoothness Calculation (Variance of angular velocity)
    let smoothnessScore = 100;
    if (this.history.length >= 5) {
      let velSum = 0;
      const vels: number[] = [];
      for (let i = 1; i < this.history.length; i++) {
        const dt = Math.max(1, this.history[i].timestamp - this.history[i - 1].timestamp);
        const dAngle = Math.hypot(
          this.history[i].yaw - this.history[i - 1].yaw,
          this.history[i].pitch - this.history[i - 1].pitch
        );
        const v = dAngle / dt;
        vels.push(v);
        velSum += v;
      }
      const meanV = velSum / vels.length;
      let varV = 0;
      for (const v of vels) {
        varV += Math.pow(v - meanV, 2);
      }
      const stdV = Math.sqrt(varV / vels.length);
      smoothnessScore = Math.max(0, Math.min(100, Math.round(100 - stdV * 250)));
    }

    // 3. Challenge Specific Threshold Validation
    let targetReached = false;
    switch (challengeType) {
      case 'TURN_LEFT':
        targetReached = currentPose.yaw < -LIVENESS_CONFIG.POSE_YAW_THRESHOLD;
        break;
      case 'TURN_RIGHT':
        targetReached = currentPose.yaw > LIVENESS_CONFIG.POSE_YAW_THRESHOLD;
        break;
      case 'LOOK_UP':
        targetReached = currentPose.pitch < -LIVENESS_CONFIG.POSE_PITCH_THRESHOLD;
        break;
      case 'LOOK_DOWN':
        targetReached = currentPose.pitch > LIVENESS_CONFIG.POSE_PITCH_THRESHOLD;
        break;
      case 'RETURN_CENTER':
        targetReached =
          Math.abs(currentPose.yaw) <= LIVENESS_CONFIG.POSE_FRONTAL_TOLERANCE &&
          Math.abs(currentPose.pitch) <= LIVENESS_CONFIG.POSE_FRONTAL_TOLERANCE;
        break;
    }

    if (targetReached) {
      this.holdFrameCount++;
      if (this.holdFrameCount >= LIVENESS_CONFIG.POSE_STABILITY_FRAMES) {
        this.isThresholdReached = true;
      }
    } else {
      this.holdFrameCount = Math.max(0, this.holdFrameCount - 1);
    }

    const durationMs = this.history.length > 1
      ? Math.round(this.history[this.history.length - 1].timestamp - this.history[0].timestamp)
      : 0;

    const isValidTrajectory =
      this.isThresholdReached &&
      !isImpossibleVelocity &&
      discontinuities === 0 &&
      this.history.length >= 6;

    const confidence = isValidTrajectory
      ? Math.min(1.0, 0.75 + (smoothnessScore / 400))
      : Math.min(0.7, (this.holdFrameCount / LIVENESS_CONFIG.POSE_STABILITY_FRAMES) * 0.7);

    return {
      isValidTrajectory,
      confidence,
      smoothnessScore,
      currentVelocity: Math.round(currentVelocity),
      maxVelocity: Math.round(maxVelocity),
      startPose: this.startPose || currentPose,
      peakPose: this.peakPose || currentPose,
      currentPose,
      durationMs,
      discontinuities,
      isImpossibleVelocity,
    };
  }

  public getHoldFrames(): number {
    return this.holdFrameCount;
  }
}
