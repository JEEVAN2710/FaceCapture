import { PoseStep } from '../types/ui';

/**
 * Generates an SVG silhouette avatar matching the requested pose angle
 */
export const generateMockPoseThumbnail = (step: PoseStep, seedColor = '#30d158'): string => {
  let yawOffset = 0;
  let pitchOffset = 0;
  let label = 'Center';

  switch (step) {
    case 'CENTER':
      yawOffset = 0;
      pitchOffset = 0;
      label = 'Center Pose';
      break;
    case 'LEFT':
      yawOffset = -26;
      pitchOffset = 0;
      label = 'Left Profile';
      break;
    case 'RIGHT':
      yawOffset = 26;
      pitchOffset = 0;
      label = 'Right Profile';
      break;
    case 'UP':
      yawOffset = 0;
      pitchOffset = -22;
      label = 'Upward Angle';
      break;
    case 'DOWN':
      yawOffset = 0;
      pitchOffset = 22;
      label = 'Downward Angle';
      break;
    case 'FINAL_CENTER':
      yawOffset = 0;
      pitchOffset = 0;
      label = 'Final Center';
      break;
  }

  const cx = 120 + yawOffset * 1.2;
  const cy = 130 + pitchOffset * 1.2;

  const svgString = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300" width="240" height="300">
      <defs>
        <linearGradient id="bgGrad_${step}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0c0d12" />
          <stop offset="100%" stop-color="#030305" />
        </linearGradient>
        <radialGradient id="aura_${step}" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="${seedColor}" stop-opacity="0.25" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="240" height="300" rx="20" fill="url(#bgGrad_${step})" />
      <rect width="240" height="300" rx="20" fill="url(#aura_${step})" />

      <!-- High-tech Grid Background -->
      <path d="M 0 60 L 240 60 M 0 120 L 240 120 M 0 180 L 240 180 M 0 240 L 240 240" stroke="rgba(255,255,255,0.04)" stroke-width="1" />
      <path d="M 60 0 L 60 300 M 120 0 L 120 300 M 180 0 L 180 300" stroke="rgba(255,255,255,0.04)" stroke-width="1" />

      <!-- Head & Shoulders Silhouette -->
      <g transform="translate(${yawOffset * 0.4}, ${pitchOffset * 0.4})">
        <!-- Shoulders -->
        <path d="M 30 300 C 40 240 80 230 120 230 C 160 230 200 240 210 300 Z" fill="#18181c" stroke="rgba(255,255,255,0.12)" stroke-width="1.5" />
        
        <!-- Neck -->
        <path d="M 100 190 L 100 235 L 140 235 L 140 190 Z" fill="#1f2026" />

        <!-- Head Oval -->
        <ellipse cx="${cx}" cy="${cy}" rx="48" ry="62" fill="#262833" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />
        
        <!-- Biometric Facial Mesh Feature Marks -->
        <circle cx="${cx - 16}" cy="${cy - 8}" r="4" fill="${seedColor}" opacity="0.85" />
        <circle cx="${cx + 16}" cy="${cy - 8}" r="4" fill="${seedColor}" opacity="0.85" />
        <path d="M ${cx} ${cy - 4} L ${cx} ${cy + 14} L ${cx + 5} ${cy + 16}" stroke="${seedColor}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.8" />
        <path d="M ${cx - 14} ${cy + 30} Q ${cx} ${cy + 34} ${cx + 14} ${cy + 30}" stroke="${seedColor}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.8" />

        <!-- 3D Contour Target Vector Lines -->
        <ellipse cx="${cx}" cy="${cy}" rx="38" ry="52" fill="none" stroke="${seedColor}" stroke-width="1" stroke-dasharray="3 3" opacity="0.4" />
      </g>

      <!-- Stamp Badge -->
      <rect x="14" y="14" width="70" height="20" rx="10" fill="rgba(0,0,0,0.6)" stroke="rgba(255,255,255,0.1)" />
      <text x="49" y="28" fill="#e4e4e7" font-size="9" font-family="-apple-system, sans-serif" font-weight="600" text-anchor="middle">${label}</text>

      <!-- Biometric Lock Checkmark -->
      <g transform="translate(196, 14)">
        <circle cx="10" cy="10" r="10" fill="#30d158" fill-opacity="0.2" stroke="#30d158" stroke-width="1" />
        <path d="M 6 10 L 9 13 L 14 7" stroke="#30d158" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" />
      </g>

      <!-- Bottom Resolution stamp -->
      <text x="14" y="284" fill="#71717a" font-size="8" font-family="monospace">BIO-PASSED • 1080P</text>
    </svg>
  `;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;
};
