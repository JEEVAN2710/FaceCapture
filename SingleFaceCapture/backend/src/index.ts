// ==============================================================================
// SingleFaceCapture Backend — Module Exports Entry Point
// ==============================================================================

// Services
export { faceComparisonService, FaceComparisonService, FaceComparisonResult } from './services/faceComparisonService';
export { PanValidationService, PanValidationResult } from './services/panValidationService';
export { ImageEnhancerService } from './services/imageEnhancerService';
export { panService, PanService } from './services/panService';
export { faceCaptureService, FaceCaptureService } from './services/faceCaptureService';
export { verificationService, VerificationService } from './services/verificationService';
export { userService, UserService } from './services/userService';

// Database & Repositories
export { dbPool, initDatabaseConnection, closeDatabasePool } from './config/database';
export { userRepository } from './repositories/userRepository';
export { panRepository } from './repositories/panRepository';
export { faceCaptureRepository } from './repositories/faceCaptureRepository';
export { verificationRepository } from './repositories/verificationRepository';

// Routes (for mounting into existing Express apps)
export { default as userRoutes } from './routes/userRoutes';
export { default as panRoutes } from './routes/panRoutes';
export { default as faceCaptureRoutes } from './routes/faceCaptureRoutes';
export { default as verificationRoutes } from './routes/verificationRoutes';
export { default as healthRoutes } from './routes/healthRoutes';
export { default as livenessRoutes } from './liveness/routes/livenessRoutes';

// Express Application
export { default as app } from './server';
