import mysql, { Pool, PoolOptions } from 'mysql2/promise';
import dotenv from 'dotenv';
import { logger } from '../utils/logger';

dotenv.config();

const poolConfig: PoolOptions = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  database: process.env.DB_NAME || 'face_capture_db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
};

// Create MySQL Connection Pool
export const dbPool: Pool = mysql.createPool(poolConfig);

/**
 * Check if the database connection is healthy
 */
export async function checkDatabaseHealth(): Promise<{ status: 'UP' | 'DOWN'; message: string; latencyMs?: number }> {
  const startTime = Date.now();
  try {
    const connection = await dbPool.getConnection();
    try {
      await connection.ping();
      const latencyMs = Date.now() - startTime;
      return {
        status: 'UP',
        message: 'MySQL database connection is healthy',
        latencyMs,
      };
    } finally {
      connection.release();
    }
  } catch (error: any) {
    logger.error(`Database health check failed: ${error.message}`);
    return {
      status: 'DOWN',
      message: `Database connection failed: ${error.message}`,
    };
  }
}

/**
 * Initialize database and test connection on server startup
 */
export async function initDatabaseConnection(): Promise<void> {
  try {
    const health = await checkDatabaseHealth();
    if (health.status === 'UP') {
      logger.info(`MySQL Database connected successfully to [${poolConfig.database}] on ${poolConfig.host}:${poolConfig.port} (${health.latencyMs}ms)`);
    } else {
      logger.warn(`MySQL Database warning: ${health.message}`);
    }
  } catch (err: any) {
    logger.error(`Failed to initialize database connection: ${err.message}`);
  }
}

/**
 * Gracefully close the database connection pool
 */
export async function closeDatabasePool(): Promise<void> {
  try {
    await dbPool.end();
    logger.info('MySQL connection pool closed gracefully');
  } catch (err: any) {
    logger.error(`Error closing MySQL connection pool: ${err.message}`);
  }
}
