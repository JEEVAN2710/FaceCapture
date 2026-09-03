import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { sendError } from '../utils/responseHelper';
import multer from 'multer';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void => {
  logger.error(`Unhandled Error: ${err.message}`, err.stack);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 'Uploaded image exceeds maximum allowable file size limit.', 413);
      return;
    }
    sendError(res, `File upload error: ${err.message}`, 400);
    return;
  }

  sendError(res, err.message || 'Internal Server Error', 500);
};
