import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';

@Injectable()
export class SettingsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async find(code: string): Promise<unknown> {
    const rows = await this.db.query<{ value: unknown }[]>(
      'SELECT value FROM settings WHERE code = $1',
      [code],
    );
    return rows[0]?.value;
  }

  async upsert(
    code: string,
    value: unknown,
    updatedBy: string | null,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO settings (code, value, updated_by, updated_at) VALUES ($1, $2, $3, now())
       ON CONFLICT (code) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [code, JSON.stringify(value), updatedBy],
    );
  }

  /** Seeds a default without touching a value an admin already changed. */
  async insertDefault(code: string, value: unknown): Promise<void> {
    await this.db.query(
      'INSERT INTO settings (code, value) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING',
      [code, JSON.stringify(value)],
    );
  }
}
