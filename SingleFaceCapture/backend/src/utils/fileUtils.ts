import fs from 'fs';
import path from 'path';

export const ensureDirExists = (dirPath: string): void => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

export const getUploadDirectory = (): string => {
  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  const fullPath = path.isAbsolute(uploadDir)
    ? uploadDir
    : path.resolve(process.cwd(), uploadDir);
  ensureDirExists(fullPath);
  return fullPath;
};

export const getFileExtension = (filename: string): string => {
  return path.extname(filename).toLowerCase();
};
