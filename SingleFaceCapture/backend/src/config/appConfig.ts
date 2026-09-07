import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Helper to dynamically read boolean flags from backend/.env
 */
function readEnvBoolean(keys: string[], defaultVal: boolean = true): boolean {
  try {
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      for (const key of keys) {
        if (parsed[key] !== undefined) {
          const normalized = String(parsed[key]).trim().toLowerCase();
          return !['false', '0', 'off', 'disabled', 'no'].includes(normalized);
        }
      }
    }
  } catch (err) {
    // fallback to process.env
  }

  for (const key of keys) {
    if (process.env[key] !== undefined) {
      const normalized = String(process.env[key]).trim().toLowerCase();
      return !['false', '0', 'off', 'disabled', 'no'].includes(normalized);
    }
  }

  return defaultVal;
}

/**
 * Check if Biometric Face Matching is enabled (IS_FACE_MATCHING_ENABLED=true/false)
 * Reads dynamically from backend/.env so editing the .env file takes effect immediately.
 */
export function isFaceMatchingEnabled(): boolean {
  return readEnvBoolean(['IS_FACE_MATCHING_ENABLED', 'IS_MATCH', 'ENABLE_FACE_MATCHING'], true);
}

/**
 * Check if Accurate Device GPS & Reverse Geocoding is enabled (IS_ACCURATE_LOCATION_ENABLED=true/false)
 * Reads dynamically from backend/.env so editing the .env file takes effect immediately.
 */
export function isAccurateLocationEnabled(): boolean {
  return readEnvBoolean([
    'IS_ACCURATE_LOCATION_ENABLED',
    'IS_LOCATION_ENABLED',
    'ENABLE_ACCURATE_LOCATION',
    'ENABLE_GPS_LOCATION',
    'ENABLE_LOCATION_AUDIT',
  ], true);
}

