import { Injectable } from '@nestjs/common';
import type { Sql } from '@shared/types/sql.types.js';

@Injectable()
export class SequencesRepository {
  /**
   * Increments and returns the counter for (prefix, year). The upsert row-locks the
   * counter until the caller's transaction ends, so numbers are gapless: a rollback
   * gives the number back.
   */
  async increment(tx: Sql, prefix: string, year: number): Promise<number> {
    const rows = await tx.query<{ last_value: number }[]>(
      `INSERT INTO sequences (prefix, year, last_value) VALUES ($1, $2, 1)
       ON CONFLICT (prefix, year) DO UPDATE SET last_value = sequences.last_value + 1
       RETURNING last_value`,
      [prefix, year],
    );
    return rows[0].last_value;
  }
}
