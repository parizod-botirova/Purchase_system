import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';

export interface FileRow {
  id: string;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: string;
  sha256: string;
  uploaded_by: string | null;
  created_at: Date;
}

@Injectable()
export class FilesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async insert(row: Omit<FileRow, 'id' | 'created_at'>): Promise<FileRow> {
    const rows = await this.db.query<FileRow[]>(
      `INSERT INTO files (storage_key, file_name, mime_type, size_bytes, sha256, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        row.storage_key,
        row.file_name,
        row.mime_type,
        row.size_bytes,
        row.sha256,
        row.uploaded_by,
      ],
    );
    return rows[0];
  }

  async findById(id: string): Promise<FileRow | undefined> {
    const rows = await this.db.query<FileRow[]>(
      'SELECT * FROM files WHERE id = $1',
      [id],
    );
    return rows[0];
  }
}
