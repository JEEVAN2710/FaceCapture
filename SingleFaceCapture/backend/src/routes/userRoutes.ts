import { Router } from 'express';
import { userController } from '../controllers/userController';

const router = Router();

// POST /api/users - Create a new user
router.post('/', (req, res, next) => userController.createUser(req, res, next));

// GET /api/users/:id - Fetch user by ID
router.get('/:id', (req, res, next) => userController.getUserById(req, res, next));

export default router;
