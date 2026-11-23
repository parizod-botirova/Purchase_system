import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { OrganizationRow } from '../entities/organization.entity.js';

export interface OrganizationFields {
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  legal_name: string | null;
  stir: string | null;
  address: string | null;
}

/** The single company profile row (Part B §7). */
@Injectable()
export class OrganizationRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async get(): Promise<OrganizationRow | null> {
    const rows = await this.db.query<OrganizationRow[]>(
      `SELECT id, name_uz, name_ru, name_en, legal_name, stir, address, updated_at
         FROM organization WHERE singleton = true`,
    );
    return rows[0] ?? null;
  }

  /** Patch the single row in the caller's transaction (null fields are left unchanged). */
  async update(tx: Sql, fields: OrganizationFields, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE organization
          SET name_uz    = COALESCE($1, name_uz),
              name_ru    = COALESCE($2, name_ru),
              name_en    = COALESCE($3, name_en),
              legal_name = COALESCE($4, legal_name),
              stir       = COALESCE($5, stir),
              address    = COALESCE($6, address),
              updated_by = $7,
              updated_at = now()
        WHERE singleton = true`,
      [
        fields.name_uz,
        fields.name_ru,
        fields.name_en,
        fields.legal_name,
        fields.stir,
        fields.address,
        actorId,
      ],
    );
  }
}
