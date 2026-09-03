export const clamp = (val: number, min: number, max: number): number => {
  return Math.min(Math.max(val, min), max);
};

export const lerp = (start: number, end: number, amt: number): number => {
  return (1 - amt) * start + amt * end;
};

export const distance2D = (p1: { x: number; y: number }, p2: { x: number; y: number }): number => {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
};

/**
 * Calculates oval dimensions based on viewport container size
 */
export const calculateGuideOval = (containerWidth: number, containerHeight: number) => {
  const minDim = Math.min(containerWidth, containerHeight);
  // Target width ~ 65% of smaller dimension, clamped between 260px and 380px
  const width = Math.round(clamp(minDim * 0.72, 260, 360));
  // Target aspect ratio for FaceID oval ~ 1.32 (height / width)
  const height = Math.round(width * 1.33);

  const centerX = Math.round(containerWidth / 2);
  const centerY = Math.round(containerHeight * 0.46); // Optical centering (slightly higher than middle)

  return {
    width,
    height,
    centerX,
    centerY,
    radiusX: Math.round(width / 2),
    radiusY: Math.round(height / 2),
  };
};

/**
 * Helper to get subset of key Face Mesh landmarks for holographic mesh rendering
 */
export const OVAL_FACEMESH_CONNECTIONS: [number, number][] = [
  [10, 338], [338, 297], [297, 332], [332, 284], [284, 251], [251, 389],
  [389, 356], [356, 454], [454, 323], [323, 361], [361, 288], [288, 397],
  [397, 365], [365, 379], [379, 378], [378, 400], [400, 377], [377, 152],
  [152, 148], [148, 176], [176, 149], [149, 150], [150, 136], [136, 172],
  [172, 58], [58, 132], [132, 93], [93, 234], [234, 127], [127, 162],
  [162, 21], [21, 54], [54, 103], [103, 67], [67, 109], [109, 10]
];

export const LIPS_CONNECTIONS: [number, number][] = [
  [61, 146], [146, 91], [91, 181], [181, 84], [84, 17], [314, 405],
  [405, 321], [321, 375], [375, 291], [291, 308], [308, 324],
  [324, 318], [318, 402], [402, 317], [317, 14], [14, 87], [87, 178],
  [178, 88], [88, 95], [95, 61]
];

export const LEFT_EYE_CONNECTIONS: [number, number][] = [
  [33, 7], [7, 163], [163, 144], [144, 145], [145, 153], [153, 154],
  [154, 155], [155, 133], [133, 173], [173, 157], [157, 158], [158, 159],
  [159, 160], [160, 161], [161, 246], [246, 33]
];

export const RIGHT_EYE_CONNECTIONS: [number, number][] = [
  [263, 249], [249, 390], [390, 373], [373, 374], [374, 380], [380, 381],
  [381, 382], [382, 362], [362, 398], [398, 384], [384, 385], [385, 386],
  [386, 387], [387, 388], [388, 466], [466, 263]
];
