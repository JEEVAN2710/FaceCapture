import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/userService';

export class UserController {
  /**
   * POST /api/users
   * Create a new user record
   */
  public async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fullName, email } = req.body;
      const result = await userService.createUser({ fullName, email });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create user',
      });
    }
  }

  /**
   * GET /api/users/:id
   * Fetch a user by ID
   */
  public async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const user = await userService.getUserById(id);
      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message,
      });
    }
  }
}

export const userController = new UserController();
