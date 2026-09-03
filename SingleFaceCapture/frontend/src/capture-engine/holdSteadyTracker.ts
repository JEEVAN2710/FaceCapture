export class HoldSteadyTracker {
  private holdStartTime: number | null = null;
  private requiredHoldDurationMs: number;
  private graceFrames = 0;
  private maxGraceFrames = 4; // Allow up to 4 dropped frames (~120ms) before resetting hold

  constructor(requiredHoldDurationMs = 400) {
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
      this.graceFrames++;
      if (this.graceFrames > this.maxGraceFrames) {
        this.reset();
        return { progress: 0, isComplete: false };
      }
      // Retain progress during brief handheld jitter grace window
      if (this.holdStartTime !== null) {
        const elapsed = now - this.holdStartTime;
        const progress = Math.min(1.0, elapsed / this.requiredHoldDurationMs);
        return { progress, isComplete: progress >= 1.0 };
      }
      return { progress: 0, isComplete: false };
    }

    // Ready frame received -> reset grace counter
    this.graceFrames = 0;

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
    this.graceFrames = 0;
  }
}
