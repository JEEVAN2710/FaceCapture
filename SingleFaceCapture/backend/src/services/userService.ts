import { userRepository } from '../repositories/userRepository';
import { CreateUserDto, CreateUserResponse } from '../types/database';
import { logger } from '../utils/logger';

export class UserService {
  /**
   * Create a new user with validation
   */
  public async createUser(dto: CreateUserDto): Promise<CreateUserResponse> {
    if (!dto.fullName || dto.fullName.trim().length === 0) {
      throw new Error('Full name is required');
    }

    if (dto.email && dto.email.trim().length > 0) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(dto.email.trim())) {
        throw new Error('Invalid email format');
      }
    }

    const userId = await userRepository.createUser(dto.fullName, dto.email);
    logger.info(`User created successfully with ID: ${userId}`);

    return {
      success: true,
      userId,
      message: 'User created successfully',
    };
  }

  /**
   * Check if a user exists by ID
   */
  public async getUserById(userId: number) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }
    return user;
  }
}

export const userService = new UserService();
