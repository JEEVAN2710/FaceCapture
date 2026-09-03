import { Router } from 'express';
import { captureController } from '../controllers/captureController';
import { uploadSingleImage } from '../middleware/uploadMiddleware';

const router = Router();

// Upload and process face capture image
router.post('/upload', uploadSingleImage, (req, res, next) => {
  captureController.uploadCapture(req, res, next);
});

// Alias for explicit process endpoint
router.post('/process', uploadSingleImage, (req, res, next) => {
  captureController.uploadCapture(req, res, next);
});

// Retrieve capture history
router.get('/history', (req, res) => {
  captureController.getHistory(req, res);
});

// Retrieve single capture by ID
router.get('/:id', (req, res) => {
  captureController.getById(req, res);
});

// Delete capture
router.delete('/:id', (req, res) => {
  captureController.deleteById(req, res);
});

export default router;
