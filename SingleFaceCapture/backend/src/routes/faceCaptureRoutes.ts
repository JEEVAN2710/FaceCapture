import { Router } from 'express';
import { faceCaptureController } from '../controllers/faceCaptureController';
import { uploadFaceFile } from '../middleware/uploadMiddleware';

const router = Router();

// POST /api/face-capture - Store single live face capture
router.post('/', uploadFaceFile, (req, res, next) => faceCaptureController.storeFaceCapture(req, res, next));

// GET /api/face-capture/:id - Get face capture by ID
router.get('/:id', (req, res, next) => faceCaptureController.getFaceCapture(req, res, next));

export default router;
