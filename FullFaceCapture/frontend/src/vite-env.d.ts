/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_MEDIAPIPE_WASM_CDN: string;
  readonly VITE_MEDIAPIPE_MODEL_URL: string;
  readonly VITE_ENABLE_AUDIO_FEEDBACK: string;
  readonly VITE_AUTO_CAPTURE_HOLD_MS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
