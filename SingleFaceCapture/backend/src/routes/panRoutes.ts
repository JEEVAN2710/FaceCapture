import { Router } from 'express';
import { panController } from '../controllers/panController';
import { uploadPanFile } from '../middleware/uploadMiddleware';

const router = Router();

// POST /api/pan/upload - Upload PAN card image and details
router.post('/upload', uploadPanFile, (req, res, next) => panController.uploadPan(req, res, next));

// GET /api/pan/:id - Get PAN document
router.get('/:id', (req, res, next) => panController.getPanDocument(req, res, next));

export default router;
