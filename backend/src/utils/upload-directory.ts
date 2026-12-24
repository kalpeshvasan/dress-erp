import { mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

export function getUploadDirectory(): string {
  if (process.env.UPLOADS_DIR) {
    return process.env.UPLOADS_DIR;
  }

  if (process.env.VERCEL) {
    return join(tmpdir(), 'dress-erp-uploads');
  }

  return join(__dirname, '..', '..', 'uploads');
}

export function ensureUploadDirectory(): string {
  const uploadDirectory = getUploadDirectory();
  mkdirSync(uploadDirectory, { recursive: true });
  return uploadDirectory;
}
