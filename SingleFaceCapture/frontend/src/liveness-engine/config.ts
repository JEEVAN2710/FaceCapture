/**
 * Liveness & Anti-Spoofing Configuration
 *
 * Each parameter has a documented impact when increased or decreased.
 */
export const LIVENESS_CONFIG = {
  /**
   * Number of dynamic challenges randomly assigned per liveness verification session.
   * - Increase: Higher security against guessing, longer verification time.
   * - Decrease: Faster user flow, reduced entropy.
   */
  CHALLENGE_COUNT: 2,

  /**
   * Maximum allowed time (milliseconds) for a user to complete an active challenge.
   * - Increase: More accommodating for slower users or network latency.
   * - Decrease: Stricter replay attack prevention, requires prompt response.
   */
  CHALLENGE_TIMEOUT_MS: 10000,

  /**
   * Minimum yaw angle (degrees) required to satisfy TURN_LEFT (< -13°) or TURN_RIGHT (> +13°).
   * - Increase: Requires more pronounced head turn (easier to distinguish from noise).
   * - Decrease: Easier for users with restricted neck mobility, higher false trigger risk.
   */
  POSE_YAW_THRESHOLD: 13,

  /**
   * Minimum pitch angle (degrees) required to satisfy LOOK_UP (< -10°) or LOOK_DOWN (> +10°).
   * - Increase: Requires deeper tilt, more distinctive kinematics.
   * - Decrease: More subtle motion, easier to trigger accidentally.
   */
  POSE_PITCH_THRESHOLD: 10,

  /**
   * Maximum allowed frontal pose tolerance (degrees) when returning to center or blinking.
   * - Increase: More lenient centering.
   * - Decrease: Stricter alignment required before capture.
   */
  POSE_FRONTAL_TOLERANCE: 6.5,

  /**
   * Minimum consecutive frames the user must sustain the challenge pose (e.g. at 30fps, 10 frames ≈ 330ms).
   * - Increase: Ensures deliberate intentional movement, rejects brief motion blur or video cuts.
   * - Decrease: Quicker response, slightly higher risk of transient false-positives.
   */
  POSE_STABILITY_FRAMES: 10,

  /**
   * Maximum allowed angular velocity (degrees per millisecond) before flagging as impossible/unnatural motion.
   * (e.g. 0.35 deg/ms = 350 deg/sec).
   * - Increase: Tolerates very rapid jerky head motions.
   * - Decrease: Catches cuts/splices in video replays or device transitions.
   */
  POSE_MAX_VELOCITY_DEG_PER_MS: 0.40,

  /**
   * Maximum allowable spatial jump of bounding box center (percentage of frame dimension, 0 to 1).
   * Used to detect sudden substitution of phones or photographs.
   * - Increase: Tolerates camera shake/walk.
   * - Decrease: Stricter swap attack detection.
   */
  MAX_SPATIAL_JUMP_RATIO: 0.18,

  /**
   * Eye Aspect Ratio (EAR) threshold below which an eye is considered closed.
   * Standard open eye EAR is 0.28 - 0.38; closed eye EAR is < 0.18.
   * - Increase: More sensitive to partial blinks.
   * - Decrease: Requires fuller eyelid closure.
   */
  BLINK_EAR_THRESHOLD: 0.20,

  /**
   * Minimum duration (milliseconds) for a genuine physiological blink.
   * Natural human blinks last 100ms - 400ms.
   * - Increase: Filters out micro-camera dropouts.
   * - Decrease: Accepts very fast micro-blinks.
   */
  BLINK_MIN_DURATION_MS: 80,

  /**
   * Maximum duration (milliseconds) for a blink event.
   * (If eyes stay closed longer, it is classified as closed eyes, not a blink).
   * - Increase: Accommodates deliberate slow blinks.
   * - Decrease: Strictly distinguishes blinks from prolonged eye closure.
   */
  BLINK_MAX_DURATION_MS: 500,

  /**
   * Rolling buffer window size (number of recent frames) retained for temporal analysis.
   * (30 frames at 30fps = 1.0 second rolling history).
   * - Increase: Longer temporal context, slightly higher memory use.
   * - Decrease: Faster temporal responsiveness, less historical baseline.
   */
  TEMPORAL_WINDOW_SIZE: 30,

  /**
   * Minimum overall liveness score (0 to 100) required for liveness passage.
   * - Increase: Ultra-strict biometric gate, slightly higher false rejection.
   * - Decrease: More forgiving, higher tolerance.
   */
  LIVENESS_PASS_THRESHOLD: 75,

  /**
   * Screen presentation artifact threshold score (0 to 100).
   * Scores below this threshold trigger presentation attack warnings.
   * - Increase: Stricter rejection of screens and high-frequency Moiré patterns.
   * - Decrease: Tolerates lower-quality webcams with sensor noise.
   */
  SCREEN_ARTIFACT_THRESHOLD: 65,

  /**
   * Minimum face quality score required throughout liveness verification.
   */
  QUALITY_MIN_SCORE: 70,

  /**
   * Maximum allowed frame dropout / missing face duration (milliseconds) before resetting the session.
   */
  MAX_FACE_DROPOUT_MS: 300,
} as const;
