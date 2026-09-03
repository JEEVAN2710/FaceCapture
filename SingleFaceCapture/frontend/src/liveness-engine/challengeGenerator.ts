import { LivenessChallengeType, ChallengeStep } from './types';
import { LIVENESS_CONFIG } from './config';

export class ChallengeGenerator {
  private static readonly CHALLENGE_POOL: LivenessChallengeType[] = [
    'TURN_LEFT',
    'TURN_RIGHT',
    'LOOK_UP',
    'LOOK_DOWN',
    'BLINK',
  ];

  /**
   * Generates a cryptographically randomized sequence of challenges.
   * Ensures no consecutive identical challenges and guarantees diversity.
   */
  public static generateSequence(count = LIVENESS_CONFIG.CHALLENGE_COUNT): ChallengeStep[] {
    const sequence: LivenessChallengeType[] = [];
    const availablePool = [...this.CHALLENGE_POOL];

    // Use Web Crypto API where available, fallback to Math.random
    const getRandomIndex = (max: number): number => {
      if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
        const array = new Uint32Array(1);
        window.crypto.getRandomValues(array);
        return array[0] % max;
      }
      return Math.floor(Math.random() * max);
    };

    while (sequence.length < count) {
      const remainingChoices = availablePool.filter(
        (type) => sequence.length === 0 || sequence[sequence.length - 1] !== type
      );

      const chosen = remainingChoices[getRandomIndex(remainingChoices.length)];
      sequence.push(chosen);
    }

    // Always finish with a RETURN_CENTER alignment challenge before final capture
    sequence.push('RETURN_CENTER');

    return sequence.map((type, index) => ({
      id: `step_${index + 1}_${type}_${Date.now()}_${getRandomIndex(1000)}`,
      type,
      title: this.getChallengeTitle(type, index + 1, sequence.length),
      instruction: this.getChallengeInstruction(type),
      status: 'PENDING',
      progress: 0,
    }));
  }

  public static getChallengeTitle(type: LivenessChallengeType, stepNumber?: number, totalSteps?: number): string {
    const prefix = stepNumber && totalSteps ? `Step ${stepNumber} of ${totalSteps}: ` : '';
    switch (type) {
      case 'TURN_LEFT':
        return `${prefix}Turn Head Left ◀`;
      case 'TURN_RIGHT':
        return `${prefix}Turn Head Right ▶`;
      case 'LOOK_UP':
        return `${prefix}Tilt Head Up ▲`;
      case 'LOOK_DOWN':
        return `${prefix}Tilt Head Down ▼`;
      case 'BLINK':
        return `${prefix}Blink Eyes`;
      case 'RETURN_CENTER':
        return `${prefix}Look Straight`;
      default:
        return `${prefix}Live Action`;
    }
  }

  public static getChallengeInstruction(type: LivenessChallengeType): string {
    switch (type) {
      case 'TURN_LEFT':
        return 'Slightly turn your head to your left';
      case 'TURN_RIGHT':
        return 'Slightly turn your head to your right';
      case 'LOOK_UP':
        return 'Slightly raise your chin and look up';
      case 'LOOK_DOWN':
        return 'Slightly lower your chin and look down';
      case 'BLINK':
        return 'Blink your eyes naturally once';
      case 'RETURN_CENTER':
        return 'Align head straight with the camera and hold still';
      default:
        return 'Follow on-screen motion prompt';
    }
  }
}
