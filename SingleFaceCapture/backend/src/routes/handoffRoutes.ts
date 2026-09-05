import { Router } from 'express';
import { handoffController } from '../controllers/handoffController';

const router = Router();

// Create cross-device session token and QR code URL
router.post('/create', handoffController.create.bind(handoffController));

// Get session details on mobile QR scan
router.get('/:token', handoffController.getSession.bind(handoffController));

// Get session status (polled by PC)
router.get('/:token/status', handoffController.getStatus.bind(handoffController));

// Complete session (posted by mobile upon capture)
router.post('/:token/complete', handoffController.complete.bind(handoffController));

export default router;
