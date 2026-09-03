// ==============================================================================
// SingleFaceCapture Frontend — Module Exports Entry Point
// ==============================================================================

// Full KYC Flow & Pages
export { App as KYCVerificationFlow } from './App';
export { SingleFaceCapturePage } from './pages/SingleFaceCapturePage';
export { SingleCompletionScreen } from './pages/SingleCompletionScreen';
export { GalleryPage } from './pages/GalleryPage';

// Flow Step Components
export { UserRegistrationStep } from './components/flow/UserRegistrationStep';
export { PanUploadStep } from './components/flow/PanUploadStep';

// Core Camera & Biometric UI Components
export { CinematicCameraView } from './components/camera/CinematicCameraView';
export { BiometricFaceGuide } from './components/face-guide/BiometricFaceGuide';
export { DynamicBiometricMeshOverlay } from './components/face-guide/DynamicBiometricMeshOverlay';
export { CentralStatusBanner } from './components/status/CentralStatusBanner';

// Hooks
export { useSingleBiometricCaptureSession } from './hooks/useSingleBiometricCaptureSession';

// Client-Side AI & Anti-Spoofing Engines
export { AntiSpoofDetector } from './face-engine/antiSpoofDetector';
export { EyeStateDetector } from './face-engine/eyeStateDetector';
export { GlassesDetector } from './face-engine/glassesDetector';
export { PhoneDetector } from './face-engine/phoneDetector';
export { ScreenBezelDetector } from './face-engine/screenBezelDetector';
export { CloseScreenDetector } from './face-engine/closeScreenDetector';
export { QualityEvaluator } from './face-engine/qualityEvaluator';

// API Client
export { apiClient, ApiClient } from './services/apiClient';
