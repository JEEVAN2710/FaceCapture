import { Router } from 'express';
import { livenessController } from '../controllers/livenessController';

const router = Router();

router.post('/session', (req, res) => livenessController.startSession(req, res));
router.post('/challenge', (req, res) => livenessController.submitChallenge(req, res));
router.post('/analyze', (req, res) => livenessController.analyze(req, res));

export default router;
