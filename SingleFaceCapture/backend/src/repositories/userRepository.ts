import { ResultSetHeader } from 'mysql2/promise';
import { dbPool } from '../config/database';
import { UserRow } from '../types/database';

export class UserRepository {
  /**
   * Create a new user record in the users table
   */
  public async createUser(fullName: string, email?: string): Promise<number> {
    const sql = `
      INSERT INTO users (full_name, email)
      VALUES (?, ?)
    `;
    const [result] = await dbPool.execute<ResultSetHeader>(sql, [
      fullName.trim(),
      email ? email.trim() : null,
    ]);
    return result.insertId;
  }

  /**
   * Find a user by their primary key ID
   */
  public async findById(id: number): Promise<UserRow | null> {
    const sql = `SELECT * FROM users WHERE id = ? LIMIT 1`;
    const [rows] = await dbPool.execute<UserRow[]>(sql, [id]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find a user by email address
   */
  public async findByEmail(email: string): Promise<UserRow | null> {
    const sql = `SELECT * FROM users WHERE email = ? LIMIT 1`;
    const [rows] = await dbPool.execute<UserRow[]>(sql, [email.trim()]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Get all users (recent first)
   */
  public async getAll(limit = 50): Promise<UserRow[]> {
    const sql = `SELECT * FROM users ORDER BY id DESC LIMIT ?`;
    const [rows] = await dbPool.execute<UserRow[]>(sql, [limit.toString()]);
    return rows;
  }
}

export const userRepository = new UserRepository();
