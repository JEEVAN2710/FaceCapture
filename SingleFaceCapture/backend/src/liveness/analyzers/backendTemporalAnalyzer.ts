import { BackendTemporalSummary, BackendFrameSample, LivenessChallengeType } from '../types/livenessTypes';

export class BackendTemporalAnalyzer {
  /**
   * Independently validates submitted temporal telemetry against assigned challenges
   */
  public static validate(
    challenges: LivenessChallengeType[],
    summary: BackendTemporalSummary,
    samples: BackendFrameSample[]
  ): { valid: boolean; score: number; signals: string[] } {
    const signals: string[] = [];
    let score = 95;

    if (!samples || samples.length < 3) {
      signals.push('INSUFFICIENT_TEMPORAL_SAMPLES');
      return { valid: false, score: 30, signals };
    }

    // 1. Kinematic Range Check against assigned challenge requirements
    for (const challenge of challenges) {
      if (challenge === 'TURN_LEFT') {
        if (summary.yawRange[0] > -6) {
          signals.push('UNSATISFIED_LEFT_YAW_RANGE');
          score -= 30;
        }
      } else if (challenge === 'TURN_RIGHT') {
        if (summary.yawRange[1] < 6) {
          signals.push('UNSATISFIED_RIGHT_YAW_RANGE');
          score -= 30;
        }
      } else if (challenge === 'LOOK_UP') {
        if (summary.pitchRange[0] > -4) {
          signals.push('UNSATISFIED_UP_PITCH_RANGE');
          score -= 30;
        }
      } else if (challenge === 'LOOK_DOWN') {
        if (summary.pitchRange[1] < 4) {
          signals.push('UNSATISFIED_DOWN_PITCH_RANGE');
          score -= 30;
        }
      }
    }

    // 2. Discontinuity Check (Catches sudden device swaps)
    if (summary.discontinuitiesCount > 2) {
      signals.push('DISCONTINUITY_SPIKES_DETECTED');
      score -= 35;
    }

    score = Math.max(0, Math.min(100, score));
    const valid = score >= 50;

    return {
      valid,
      score,
      signals,
    };
  }
}
