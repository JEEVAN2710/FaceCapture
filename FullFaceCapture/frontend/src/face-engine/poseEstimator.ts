import { NormalizedLandmark, HeadPose } from '../types/face';

// Landmark indexes in MediaPipe 468/478 Face Mesh
const NOSE_TIP = 1;
const FOREHEAD = 10;        // Top center of forehead
const GLABELLA = 168;       // Midpoint between eyebrows
const CHIN = 152;           // Bottom tip of chin
const RIGHT_EYE_OUTER = 33; // Subject's right eye (camera-left in front camera)
const LEFT_EYE_OUTER = 263; // Subject's left eye (camera-right in front camera)
const RIGHT_TEMPLE = 234;   // Subject's right outer cheek/temple
const LEFT_TEMPLE = 454;    // Subject's left outer cheek/temple

export class PoseEstimator {
  /**
   * Estimates robust 3D head pose (yaw, pitch, roll) in degrees from 3D facial landmarks
   * Conventions:
   *  - yaw > 0 : User turned head to THEIR RIGHT
   *  - yaw < 0 : User turned head to THEIR LEFT
   *  - pitch < 0 : User tilted head UP (chin up)
   *  - pitch > 0 : User tilted head DOWN (chin down)
   *  - roll : Lateral head tilt
   */
  public static estimatePose(
    landmarks: NormalizedLandmark[],
    transformationMatrix?: number[]
  ): HeadPose {
    if (!landmarks || landmarks.length < 468) {
      return {
        yaw: 0,
        pitch: 0,
        roll: 0,
        isWithinThreshold: false,
        yawScore: 0,
        pitchScore: 0,
        rollScore: 0,
        overallPoseScore: 0,
      };
    }

    let yaw = 0;
    let pitch = 0;
    let roll = 0;

    const nose = landmarks[NOSE_TIP];
    const forehead = landmarks[FOREHEAD] || landmarks[GLABELLA];
    const chin = landmarks[CHIN];
    const rightEye = landmarks[RIGHT_EYE_OUTER];
    const leftEye = landmarks[LEFT_EYE_OUTER];
    const rightTemple = landmarks[RIGHT_TEMPLE] || rightEye;
    const leftTemple = landmarks[LEFT_TEMPLE] || leftEye;

    // 1. Roll: Angle of the eye line in 2D image plane
    const dX = leftEye.x - rightEye.x;
    const dY = leftEye.y - rightEye.y;
    roll = Math.atan2(dY, dX) * (180 / Math.PI);

    // 2. Robust 3D Yaw (Turn Left / Right)
    // Uses 3D depth disparity between left and right temples + 2D nose horizontal offset
    const dZ_temple = (leftTemple.z || 0) - (rightTemple.z || 0);
    const dX_temple = leftTemple.x - rightTemple.x;
    const yaw3D = -Math.atan2(dZ_temple, Math.max(0.1, Math.abs(dX_temple))) * (180 / Math.PI) * 1.5;

    const eyeMidX = (rightEye.x + leftEye.x) / 2;
    const eyeSpan = Math.hypot(dX, dY);
    const noseOffsetX = eyeMidX - nose.x;
    const yaw2D = (noseOffsetX / Math.max(0.01, eyeSpan * 0.35)) * 40;

    // Weighted combination of 3D depth differential and 2D landmark geometry
    yaw = 0.6 * yaw3D + 0.4 * yaw2D;

    // 3. Robust 3D Pitch (Tilt Up / Down)
    // Uses 3D depth differential between forehead and chin (Immune to hand-on-mouth occlusion)
    const dZ_vert = (forehead.z || 0) - (chin.z || 0);
    const dY_vert = chin.y - forehead.y;
    const pitch3D = -Math.atan2(dZ_vert, Math.max(0.1, dY_vert)) * (180 / Math.PI) * 1.6;

    // Proportional check based on glabella-to-nose vs nose-to-chin
    const glabella = landmarks[GLABELLA] || forehead;
    const upperY = nose.y - glabella.y;
    const lowerY = chin.y - nose.y;
    const vertRatio = upperY / Math.max(0.01, lowerY);
    const pitch2D = (vertRatio - 0.75) * 45;

    pitch = 0.65 * pitch3D + 0.35 * pitch2D;

    // Optional MediaPipe facial transformation matrix override if present
    if (transformationMatrix && transformationMatrix.length === 16) {
      const m00 = transformationMatrix[0];
      const m01 = transformationMatrix[4];
      const m02 = transformationMatrix[8];
      const m12 = transformationMatrix[9];
      const m22 = transformationMatrix[10];

      const matPitch = Math.atan2(-m12, m22) * (180 / Math.PI);
      const matYaw = -Math.atan2(m02, Math.sqrt(m12 * m12 + m22 * m22)) * (180 / Math.PI);
      const matRoll = Math.atan2(-m01, m00) * (180 / Math.PI);

      if (!isNaN(matYaw) && !isNaN(matPitch)) {
        yaw = 0.5 * yaw + 0.5 * matYaw;
        pitch = 0.5 * pitch + 0.5 * matPitch;
        roll = matRoll;
      }
    }

    // Clamp values to realistic ranges (-45 to +45 deg)
    yaw = Math.max(-45, Math.min(45, Math.round(yaw * 10) / 10));
    pitch = Math.max(-45, Math.min(45, Math.round(pitch * 10) / 10));
    roll = Math.max(-45, Math.min(45, Math.round(roll * 10) / 10));

    // Quality thresholds
    const yawThreshold = 8.0;
    const pitchThreshold = 8.0;
    const rollThreshold = 7.0;

    const yawScore = Math.max(0, Math.round(100 - (Math.abs(yaw) / 25) * 100));
    const pitchScore = Math.max(0, Math.round(100 - (Math.abs(pitch) / 25) * 100));
    const rollScore = Math.max(0, Math.round(100 - (Math.abs(roll) / 20) * 100));

    const isWithinThreshold =
      Math.abs(yaw) <= yawThreshold &&
      Math.abs(pitch) <= pitchThreshold &&
      Math.abs(roll) <= rollThreshold;

    const overallPoseScore = Math.round(yawScore * 0.4 + pitchScore * 0.4 + rollScore * 0.2);

    return {
      yaw,
      pitch,
      roll,
      isWithinThreshold,
      yawScore,
      pitchScore,
      rollScore,
      overallPoseScore,
    };
  }
}
