import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import captureRoutes from './routes/captureRoutes';
import healthRoutes from './routes/healthRoutes';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { getUploadDirectory } from './utils/fileUtils';
import { logger } from './utils/logger';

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
      // Allow requests with no origin (like mobile apps, curl, postman) or matching client
      if (!origin || origin === CLIENT_URL || origin.includes('localhost') || origin.includes('127.0.0.1')) {
        callback(null, true);
      } else {
        callback(null, true); // Permissive in dev mode for standalone experience
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  })
);

// Body Parsers
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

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
app.use('/api/capture', captureRoutes);

// Root informational endpoint
app.get('/', (_req, res) => {
  res.json({
    name: 'FaceCapture Backend API',
    version: '1.0.0',
    status: 'online',
    endpoints: {
      health: '/api/health',
      upload: '/api/capture/upload',
      history: '/api/capture/history',
    },
  });
});

// Error handling middleware
app.use(errorHandler);

// Start Server
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    logger.info(`=========================================`);
    logger.info(`FaceCapture API Server listening on port ${PORT}`);
    logger.info(`Uploads directory: ${uploadDir}`);
    logger.info(`Health check: http://localhost:${PORT}/api/health`);
    logger.info(`=========================================`);
  });
}

export default app;
