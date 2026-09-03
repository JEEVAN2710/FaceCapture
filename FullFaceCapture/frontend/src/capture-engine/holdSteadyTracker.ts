export class HoldSteadyTracker {
  private holdStartTime: number | null = null;
  private requiredHoldDurationMs: number;
  private consecutiveReadyFrames = 0;
  private minConsecutiveFrames = 5; // Avoid spurious single-frame triggers

  constructor(requiredHoldDurationMs = 1200) {
    this.requiredHoldDurationMs = requiredHoldDurationMs;
  }

  public setHoldDuration(durationMs: number): void {
    this.requiredHoldDurationMs = durationMs;
  }

  /**
   * Updates tracker with current frame readiness
   * Returns current hold progress (0.0 to 1.0) and whether hold is complete
   */
  public update(isReady: boolean, now = performance.now()): { progress: number; isComplete: boolean } {
    if (!isReady) {
      this.reset();
      return { progress: 0, isComplete: false };
    }

    this.consecutiveReadyFrames++;

    if (this.consecutiveReadyFrames < this.minConsecutiveFrames) {
      return { progress: 0, isComplete: false };
    }

    if (this.holdStartTime === null) {
      this.holdStartTime = now;
    }

    const elapsed = now - this.holdStartTime;
    const progress = Math.min(1.0, elapsed / this.requiredHoldDurationMs);
    const isComplete = progress >= 1.0;

    return {
      progress,
      isComplete,
    };
  }

  public reset(): void {
    this.holdStartTime = null;
    this.consecutiveReadyFrames = 0;
  }
}
