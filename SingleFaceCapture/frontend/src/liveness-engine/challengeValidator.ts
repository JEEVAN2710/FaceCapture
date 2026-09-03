import { ChallengeStep, BlinkResult, MotionTrajectoryResult } from './types';
import { NormalizedLandmark } from '../types/face';
import { LIVENESS_CONFIG } from './config';

export class ChallengeValidator {
  /**
   * Evaluates and updates the status and progress of the active challenge step
   */
  public static evaluateStep(
    step: ChallengeStep,
    pose: { yaw: number; pitch: number; roll: number },
    _landmarks: NormalizedLandmark[],
    blinkResult: BlinkResult,
    motionResult: MotionTrajectoryResult,
    timestamp = performance.now()
  ): {
    updatedStep: ChallengeStep;
    isCompleted: boolean;
    isFailed: boolean;
    reason?: string;
  } {
    const updated = { ...step };

    if (!updated.startTime) {
      updated.startTime = timestamp;
      updated.status = 'IN_PROGRESS';
    }

    const elapsed = timestamp - updated.startTime;

    // Check for timeout
    if (elapsed > LIVENESS_CONFIG.CHALLENGE_TIMEOUT_MS) {
      updated.status = 'EXPIRED';
      return {
        updatedStep: updated,
        isCompleted: false,
        isFailed: true,
        reason: 'Challenge timed out. Please follow the instructions promptly.',
      };
    }

    let isCompleted = false;

    switch (step.type) {
      case 'BLINK': {
        if (blinkResult.detected && blinkResult.phase === 'COMPLETED') {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (blinkResult.phase === 'CLOSING' || blinkResult.phase === 'CLOSED') {
          updated.progress = Math.max(updated.progress, 55);
          updated.status = 'HOLDING';
        } else {
          // Progress based on frontal alignment ready for blink
          const isFrontal = Math.abs(pose.yaw) <= LIVENESS_CONFIG.POSE_FRONTAL_TOLERANCE;
          updated.progress = isFrontal ? Math.max(updated.progress, 20) : 0;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }

      case 'TURN_LEFT': {
        const target = -LIVENESS_CONFIG.POSE_YAW_THRESHOLD;
        const currentYaw = pose.yaw;

        if (motionResult.isValidTrajectory) {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (currentYaw < target) {
          // In holding zone
          const holdRatio = Math.min(1.0, motionResult.durationMs / (LIVENESS_CONFIG.POSE_STABILITY_FRAMES * 33));
          updated.progress = Math.round(50 + holdRatio * 50);
          updated.status = 'HOLDING';
        } else if (currentYaw < 0) {
          // Moving in correct direction
          const motionFraction = Math.min(1.0, Math.abs(currentYaw) / LIVENESS_CONFIG.POSE_YAW_THRESHOLD);
          updated.progress = Math.round(motionFraction * 50);
          updated.status = 'IN_PROGRESS';
        } else {
          updated.progress = 0;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }

      case 'TURN_RIGHT': {
        const target = LIVENESS_CONFIG.POSE_YAW_THRESHOLD;
        const currentYaw = pose.yaw;

        if (motionResult.isValidTrajectory) {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (currentYaw > target) {
          const holdRatio = Math.min(1.0, motionResult.durationMs / (LIVENESS_CONFIG.POSE_STABILITY_FRAMES * 33));
          updated.progress = Math.round(50 + holdRatio * 50);
          updated.status = 'HOLDING';
        } else if (currentYaw > 0) {
          const motionFraction = Math.min(1.0, currentYaw / LIVENESS_CONFIG.POSE_YAW_THRESHOLD);
          updated.progress = Math.round(motionFraction * 50);
          updated.status = 'IN_PROGRESS';
        } else {
          updated.progress = 0;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }

      case 'LOOK_UP': {
        const target = -LIVENESS_CONFIG.POSE_PITCH_THRESHOLD;
        const currentPitch = pose.pitch;

        if (motionResult.isValidTrajectory) {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (currentPitch < target) {
          const holdRatio = Math.min(1.0, motionResult.durationMs / (LIVENESS_CONFIG.POSE_STABILITY_FRAMES * 33));
          updated.progress = Math.round(50 + holdRatio * 50);
          updated.status = 'HOLDING';
        } else if (currentPitch < 0) {
          const motionFraction = Math.min(1.0, Math.abs(currentPitch) / LIVENESS_CONFIG.POSE_PITCH_THRESHOLD);
          updated.progress = Math.round(motionFraction * 50);
          updated.status = 'IN_PROGRESS';
        } else {
          updated.progress = 0;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }

      case 'LOOK_DOWN': {
        const target = LIVENESS_CONFIG.POSE_PITCH_THRESHOLD;
        const currentPitch = pose.pitch;

        if (motionResult.isValidTrajectory) {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (currentPitch > target) {
          const holdRatio = Math.min(1.0, motionResult.durationMs / (LIVENESS_CONFIG.POSE_STABILITY_FRAMES * 33));
          updated.progress = Math.round(50 + holdRatio * 50);
          updated.status = 'HOLDING';
        } else if (currentPitch > 0) {
          const motionFraction = Math.min(1.0, currentPitch / LIVENESS_CONFIG.POSE_PITCH_THRESHOLD);
          updated.progress = Math.round(motionFraction * 50);
          updated.status = 'IN_PROGRESS';
        } else {
          updated.progress = 0;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }

      case 'RETURN_CENTER': {
        const isCentered =
          Math.abs(pose.yaw) <= LIVENESS_CONFIG.POSE_FRONTAL_TOLERANCE &&
          Math.abs(pose.pitch) <= LIVENESS_CONFIG.POSE_FRONTAL_TOLERANCE;

        if (isCentered && motionResult.isValidTrajectory) {
          updated.progress = 100;
          updated.status = 'COMPLETED';
          updated.completedAt = timestamp;
          isCompleted = true;
        } else if (isCentered) {
          const holdRatio = Math.min(1.0, motionResult.durationMs / (LIVENESS_CONFIG.POSE_STABILITY_FRAMES * 33));
          updated.progress = Math.round(30 + holdRatio * 70);
          updated.status = 'HOLDING';
        } else {
          updated.progress = 10;
          updated.status = 'IN_PROGRESS';
        }
        break;
      }
    }

    return {
      updatedStep: updated,
      isCompleted,
      isFailed: false,
    };
  }
}
