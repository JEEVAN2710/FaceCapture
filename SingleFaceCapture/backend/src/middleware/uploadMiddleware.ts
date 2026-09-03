import multer, { FileFilterCallback } from 'multer';
import { Request } from 'express';
import { getUploadDirectory } from '../utils/fileUtils';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

const uploadDir = getUploadDirectory();

// Disk storage for raw file archiving
const diskStorage = multer.diskStorage({
  destination: (_req: Request, _file: Express.Multer.File, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req: Request, file: Express.Multer.File, cb) => {
    const uniqueSuffix = uuidv4();
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `raw_${Date.now()}_${uniqueSuffix}${ext}`);
  },
});

// Memory storage for direct Base64 encoding into MySQL
const memoryStorage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ];
  if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, WEBP`));
  }
};

const maxSizeBytes = (parseInt(process.env.MAX_FILE_SIZE_MB || '15', 10) || 15) * 1024 * 1024;

export const uploadSingleImage = multer({
  storage: diskStorage,
  fileFilter,
  limits: {
    fileSize: maxSizeBytes,
    files: 1,
  },
}).single('image');

export const uploadPanFile = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1,
  },
}).single('image');

export const uploadFaceFile = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB
    files: 1,
  },
}).single('image');
