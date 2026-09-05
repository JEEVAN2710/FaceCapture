import dotenv from 'dotenv';
dotenv.config();

/**
 * Check if Biometric Face Matching is enabled
 * Reads process.env.ENABLE_FACE_MATCHING or process.env.IS_MATCH (defaults to true)
 */
export function isFaceMatchingEnabled(): boolean {
  const envVal = process.env.ENABLE_FACE_MATCHING ?? process.env.IS_MATCH ?? 'true';
  const normalized = envVal.toString().trim().toLowerCase();
  return !(
    normalized === 'false' ||
    normalized === '0' ||
    normalized === 'off' ||
    normalized === 'disabled' ||
    normalized === 'no'
  );
}
