import { Router } from 'express';
import { sendSuccess } from '../utils/responseHelper';

const router = Router();

router.get('/', (_req, res) => {
  sendSuccess(
    res,
    {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      service: 'FaceCapture Backend API',
      version: '1.0.0',
    },
    'Health check passed'
  );
});

export default router;
