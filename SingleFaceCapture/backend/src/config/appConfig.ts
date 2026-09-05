import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Check if Biometric Face Matching is enabled (IsMatch=true/false)
 * Reads dynamically from backend/.env so editing the .env file takes effect immediately.
 */
export function isFaceMatchingEnabled(): boolean {
  try {
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      const fileVal = parsed.IS_MATCH ?? parsed.ENABLE_FACE_MATCHING;
      if (fileVal !== undefined) {
        const normalized = String(fileVal).trim().toLowerCase();
        return !['false', '0', 'off', 'disabled', 'no'].includes(normalized);
      }
    }
  } catch (err) {
    // fallback to process.env
  }

  const envVal = process.env.IS_MATCH ?? process.env.ENABLE_FACE_MATCHING ?? 'true';
  const normalized = String(envVal).trim().toLowerCase();
  return !['false', '0', 'off', 'disabled', 'no'].includes(normalized);
}
