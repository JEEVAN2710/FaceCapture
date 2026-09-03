import { NormalizedLandmark } from '../types/face';
import { BlinkResult } from './types';
import { LIVENESS_CONFIG } from './config';

export class BlinkDetector {
  private phase: 'OPEN' | 'CLOSING' | 'CLOSED' | 'OPENING' | 'COMPLETED' = 'OPEN';
  private closeStartTime: number | null = null;
  private lastBlinkResult: BlinkResult | null = null;
  private blinkHistory: number[] = []; // Timestamps of recent completed blinks

  public reset(): void {
    this.phase = 'OPEN';
    this.closeStartTime = null;
    this.lastBlinkResult = null;
  }

  /**
   * Calculates Eye Aspect Ratio (EAR) for left and right eyes from 468 MediaPipe landmarks
   */
  public static calculateEAR(landmarks: NormalizedLandmark[]): { leftEar: number; rightEar: number; avgEar: number } {
    if (!landmarks || landmarks.length < 468) {
      return { leftEar: 0.3, rightEar: 0.3, avgEar: 0.3 };
    }

    const dist = (p1: NormalizedLandmark, p2: NormalizedLandmark) =>
      Math.hypot(p1.x - p2.x, p1.y - p2.y);

    // Left Eye: 33 (outer), 133 (inner), 160/144 (pair 1), 158/153 (pair 2)
    const p33 = landmarks[33];
    const p133 = landmarks[133];
    const p160 = landmarks[160];
    const p144 = landmarks[144];
    const p158 = landmarks[158];
    const p153 = landmarks[153];

    // Right Eye: 362 (inner), 263 (outer), 385/380 (pair 1), 387/373 (pair 2)
    const p362 = landmarks[362];
    const p263 = landmarks[263];
    const p385 = landmarks[385];
    const p380 = landmarks[380];
    const p387 = landmarks[387];
    const p373 = landmarks[373];

    if (!p33 || !p133 || !p160 || !p144 || !p158 || !p153 ||
        !p362 || !p263 || !p385 || !p380 || !p387 || !p373) {
      return { leftEar: 0.3, rightEar: 0.3, avgEar: 0.3 };
    }

    const leftHorizontal = Math.max(0.001, dist(p33, p133));
    const leftVertical = dist(p160, p144) + dist(p158, p153);
    const leftEar = leftVertical / (2.0 * leftHorizontal);

    const rightHorizontal = Math.max(0.001, dist(p362, p263));
    const rightVertical = dist(p385, p380) + dist(p387, p373);
    const rightEar = rightVertical / (2.0 * rightHorizontal);

    const avgEar = (leftEar + rightEar) / 2.0;

    return {
      leftEar: Number(leftEar.toFixed(3)),
      rightEar: Number(rightEar.toFixed(3)),
      avgEar: Number(avgEar.toFixed(3)),
    };
  }

  /**
   * Updates blink state machine for the current frame
   */
  public update(
    landmarks: NormalizedLandmark[],
    timestamp = performance.now(),
    blendshapes?: { categories?: Array<{ categoryName: string; score: number }> }
  ): BlinkResult {
    const { leftEar, rightEar, avgEar } = BlinkDetector.calculateEAR(landmarks);

    // Also check MediaPipe blendshape blink categories if present
    let blendshapeBlinkScore = 0;
    if (blendshapes?.categories) {
      for (const cat of blendshapes.categories) {
        if (cat.categoryName === 'eyeBlinkLeft' || cat.categoryName === 'eyeBlinkRight') {
          blendshapeBlinkScore = Math.max(blendshapeBlinkScore, cat.score);
        }
      }
    }

    const isClosed = avgEar < LIVENESS_CONFIG.BLINK_EAR_THRESHOLD || blendshapeBlinkScore > 0.55;
    const isOpen = avgEar >= (LIVENESS_CONFIG.BLINK_EAR_THRESHOLD + 0.05) && blendshapeBlinkScore < 0.25;

    switch (this.phase) {
      case 'OPEN':
        if (isClosed) {
          this.phase = 'CLOSING';
          this.closeStartTime = timestamp;
        }
        break;

      case 'CLOSING':
        if (isClosed) {
          this.phase = 'CLOSED';
        } else if (isOpen) {
          // Aborted closure
          this.phase = 'OPEN';
          this.closeStartTime = null;
        }
        break;

      case 'CLOSED':
        if (isOpen && this.closeStartTime !== null) {
          const duration = timestamp - this.closeStartTime;
          if (
            duration >= LIVENESS_CONFIG.BLINK_MIN_DURATION_MS &&
            duration <= LIVENESS_CONFIG.BLINK_MAX_DURATION_MS
          ) {
            this.phase = 'COMPLETED';
            const confidence = Math.min(1.0, 0.7 + (1.0 - avgEar) * 0.5);
            this.blinkHistory.push(timestamp);

            this.lastBlinkResult = {
              detected: true,
              confidence,
              phase: 'COMPLETED',
              startTime: this.closeStartTime,
              endTime: timestamp,
              durationMs: Math.round(duration),
              leftEar,
              rightEar,
              avgEar,
            };

            // Auto-return to open state after recording
            setTimeout(() => {
              this.phase = 'OPEN';
              this.closeStartTime = null;
            }, 50);

            return this.lastBlinkResult;
          } else if (duration > LIVENESS_CONFIG.BLINK_MAX_DURATION_MS) {
            // Prolonged eye closure (not a normal blink)
            this.phase = 'OPEN';
            this.closeStartTime = null;
          }
        }
        break;

      case 'COMPLETED':
        this.phase = 'OPEN';
        this.closeStartTime = null;
        break;
    }

    return {
      detected: false,
      confidence: 0,
      phase: this.phase,
      startTime: this.closeStartTime ?? undefined,
      leftEar,
      rightEar,
      avgEar,
    };
  }

  public getLastBlink(): BlinkResult | null {
    return this.lastBlinkResult;
  }
}
