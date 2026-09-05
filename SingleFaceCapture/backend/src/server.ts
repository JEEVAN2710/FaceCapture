import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';

import healthRoutes from './routes/healthRoutes';
import userRoutes from './routes/userRoutes';
import panRoutes from './routes/panRoutes';
import faceCaptureRoutes from './routes/faceCaptureRoutes';
import verificationRoutes from './routes/verificationRoutes';
import captureRoutes from './routes/captureRoutes';
import livenessRoutes from './liveness/routes/livenessRoutes';
import handoffRoutes from './routes/handoffRoutes';

import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { getUploadDirectory } from './utils/fileUtils';
import { logger } from './utils/logger';
import { initDatabaseConnection, closeDatabasePool } from './config/database';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Security Headers (configured to allow cross-origin images/static assets)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === CLIENT_URL || origin.includes('localhost') || origin.includes('127.0.0.1')) {
        callback(null, true);
      } else {
        callback(null, true); // Permissive in dev mode for local testing
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  })
);

// Body Parsers (Large payload limit for high-res base64 images)
app.use(express.json({ limit: '35mb' }));
app.use(express.urlencoded({ extended: true, limit: '35mb' }));

// Logging Middleware
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('short'));
  app.use(requestLogger);
}

// Serve Static Uploads
const uploadDir = getUploadDirectory();
app.use('/uploads', express.static(uploadDir));

// Route Mounts
app.use('/api/health', healthRoutes);
app.use('/api/users', userRoutes);
app.use('/api/pan', panRoutes);
app.use('/api/face-capture', faceCaptureRoutes);
app.use('/api/face-verification', verificationRoutes);
app.use('/api/capture', captureRoutes);
app.use('/api/liveness', livenessRoutes);
app.use('/api/handoff', handoffRoutes);

// Root informational endpoint
app.get('/', (_req, res) => {
  res.json({
    name: 'SingleFaceCapture MySQL Backend API',
    version: '1.0.0',
    status: 'online',
    endpoints: {
      health: 'GET /api/health',
      createUser: 'POST /api/users',
      uploadPan: 'POST /api/pan/upload',
      faceCapture: 'POST /api/face-capture',
      faceVerification: 'POST /api/face-verification',
    },
  });
});

// Error handling middleware
app.use(errorHandler);

// Start Server and Initialize Database
let server: ReturnType<typeof app.listen> | null = null;

if (process.env.NODE_ENV !== 'test') {
  server = app.listen(Number(PORT), '0.0.0.0', async () => {
    logger.info(`=========================================`);
    logger.info(`SingleFaceCapture API Server listening on port ${PORT} (0.0.0.0)`);
    logger.info(`Database: ${process.env.DB_NAME || 'face_capture_db'}`);
    logger.info(`Health check: http://localhost:${PORT}/api/health`);
    logger.info(`=========================================`);

    // Connect to MySQL
    await initDatabaseConnection();

    // Warm up Face Recognition & Comparison AI Models
    const { faceComparisonService } = await import('./services/faceComparisonService');
    await faceComparisonService.initModels();
  });
}

// Graceful Shutdown
const handleShutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed.');
      await closeDatabasePool();
      process.exit(0);
    });
  } else {
    await closeDatabasePool();
    process.exit(0);
  }
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

export default app;
