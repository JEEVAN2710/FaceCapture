/**
 * Adaptive Performance Engine for Low-End Smartphones and Laptops
 * Automatically measures actual real-time FPS and device hardware concurrency.
 * If severe lag (< 18 FPS) or low-end hardware is detected, automatically disables
 * heavy canvas mesh drawing while preserving 100% biometric validation & security.
 */

export class AdaptivePerformanceEngine {
  private static frameTimes: number[] = [];
  private static lastFrameTimestamp = 0;
  private static isLowEndHardware = false;
  private static isLagging = false;
  private static lowFpsStreak = 0;
  private static listeners: ((isLowPerformanceMode: boolean) => void)[] = [];

  static {
    // Initial hardware capability check
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      const cores = navigator.hardwareConcurrency || 4;
      const mem = (navigator as any).deviceMemory || 4; // GB of RAM
      const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

      // Low-end device criteria: <= 4 CPU cores or <= 2GB RAM on mobile
      if (cores <= 4 && (mem <= 2 || isMobile)) {
        this.isLowEndHardware = true;
        this.isLagging = true;
      }
    }
  }

  /**
   * Records a frame timestamp to measure real-time FPS
   */
  public static recordFrame(now = performance.now()): void {
    if (this.lastFrameTimestamp > 0) {
      const delta = now - this.lastFrameTimestamp;
      if (delta > 0 && delta < 1000) {
        this.frameTimes.push(delta);
        if (this.frameTimes.length > 25) {
          this.frameTimes.shift();
        }

        // Calculate average FPS over recent 25 frames
        const avgDelta = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
        const currentFps = 1000 / avgDelta;

        if (currentFps < 18) {
          this.lowFpsStreak++;
          if (this.lowFpsStreak >= 15 && !this.isLagging) {
            this.isLagging = true;
            this.notifyListeners();
          }
        } else if (currentFps >= 26) {
          this.lowFpsStreak = Math.max(0, this.lowFpsStreak - 1);
          if (this.lowFpsStreak === 0 && this.isLagging && !this.isLowEndHardware) {
            this.isLagging = false;
            this.notifyListeners();
          }
        }
      }
    }
    this.lastFrameTimestamp = now;
  }

  /**
   * Returns true if the system should disable heavy canvas mesh animation
   */
  public static shouldDisableHeavyMesh(): boolean {
    return this.isLowEndHardware || this.isLagging;
  }

  public static isLowPerformanceMode(): boolean {
    return this.shouldDisableHeavyMesh();
  }

  public static subscribe(callback: (isLowPerformanceMode: boolean) => void): () => void {
    this.listeners.push(callback);
    callback(this.shouldDisableHeavyMesh());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  private static notifyListeners(): void {
    const isLow = this.shouldDisableHeavyMesh();
    for (const listener of this.listeners) {
      listener(isLow);
    }
  }

  public static reset(): void {
    this.frameTimes = [];
    this.lastFrameTimestamp = 0;
    this.lowFpsStreak = 0;
  }
}
