import { createHash, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { Injectable } from '@nestjs/common';
import { env } from '@configs/env.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { StorageProvider } from '@shared/providers/storage.provider.js';
import {
  FilesRepository,
  type FileRow,
} from '../repositories/files.repository.js';

/** Allowed uploads: extension → MIME types we accept for it. */
export const ALLOWED_TYPES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
};

export interface UploadInput {
  file_name: string;
  mime_type: string;
  body: Buffer;
  uploaded_by: string | null;
}

export interface StoredFile {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  created_at: Date;
}

/** Upload rules and metadata; the bytes live in S3. Endpoints come with FEAT-07/08. */
@Injectable()
export class FilesService {
  constructor(
    private readonly repo: FilesRepository,
    private readonly storage: StorageProvider,
  ) {}

  async upload(input: UploadInput): Promise<StoredFile> {
    const maxBytes = env().FILE_MAX_MB * 1024 * 1024;
    if (input.body.length > maxBytes)
      throw new AppError(ErrorCode.FILE_TOO_LARGE, undefined, {
        max_mb: env().FILE_MAX_MB,
      });

    const ext = extname(input.file_name).toLowerCase();
    if (!ALLOWED_TYPES[ext]?.includes(input.mime_type))
      throw new AppError(ErrorCode.FILE_TYPE_NOT_ALLOWED);

    const now = new Date();
    const storageKey = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}${ext}`;
    const sha256 = createHash('sha256').update(input.body).digest('hex');

    await this.storage.put(storageKey, input.body, input.mime_type);
    const row = await this.repo.insert({
      storage_key: storageKey,
      file_name: input.file_name,
      mime_type: input.mime_type,
      size_bytes: String(input.body.length),
      sha256,
      uploaded_by: input.uploaded_by,
    });
    return toStoredFile(row);
  }

  /** A short-lived download link (5 minutes). Callers check permissions first. */
  async downloadUrl(id: string): Promise<string> {
    const row = await this.repo.findById(id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return this.storage.signedGetUrl(row.storage_key, row.file_name);
  }
}

function toStoredFile(row: FileRow): StoredFile {
  return {
    id: row.id,
    file_name: row.file_name,
    mime_type: row.mime_type,
    size_bytes: Number(row.size_bytes),
    sha256: row.sha256,
    created_at: row.created_at,
  };
}
