import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { UnitRow } from '../entities/planning.entity.js';

/** Measurement units catalog (read-only in FEAT-05). */
@Injectable()
export class UnitsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async list(): Promise<UnitRow[]> {
    return this.db.query<UnitRow[]>(
      `SELECT id, code, name_uz, name_ru, name_en, mxik, is_active
         FROM units WHERE is_active = true ORDER BY code`,
    );
  }
}
