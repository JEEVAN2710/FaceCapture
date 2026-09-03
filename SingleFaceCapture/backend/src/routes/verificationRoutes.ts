import { Router } from 'express';
import { verificationController } from '../controllers/verificationController';

const router = Router();

// POST /api/face-verification - Create verification record & trigger comparison
router.post('/', (req, res, next) => verificationController.createVerification(req, res, next));

// POST /api/face-verification/:id/compare - Trigger comparison on existing record
router.post('/:id/compare', (req, res, next) => verificationController.compareVerification(req, res, next));

// POST /api/face-verification/compare-direct - Directly compare 2 base64 images
router.post('/compare-direct', (req, res, next) => verificationController.compareDirect(req, res, next));

// GET /api/face-verification/:id - Get verification record by ID
router.get('/:id', (req, res, next) => verificationController.getVerification(req, res, next));

export default router;
