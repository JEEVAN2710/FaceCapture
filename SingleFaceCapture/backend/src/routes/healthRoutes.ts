import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/database';
import { isFaceMatchingEnabled, isAccurateLocationEnabled } from '../config/appConfig';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const dbHealth = await checkDatabaseHealth();
  const isHealthy = dbHealth.status === 'UP';

  const responsePayload = {
    status: isHealthy ? 'healthy' : 'degraded',
    server: {
      status: 'UP',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      service: 'SingleFaceCapture Backend API',
      version: '1.0.0',
    },
    config: {
      isFaceMatchingEnabled: isFaceMatchingEnabled(),
      isAccurateLocationEnabled: isAccurateLocationEnabled(),
    },

    database: {
      type: 'MySQL',
      status: dbHealth.status,
      message: dbHealth.message,
      latencyMs: dbHealth.latencyMs,
    },
  };

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: responsePayload,
    message: isHealthy ? 'All services operational' : 'Database connection error',
  });
});

export default router;
