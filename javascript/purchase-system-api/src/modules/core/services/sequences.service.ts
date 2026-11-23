import { Injectable } from '@nestjs/common';
import type { Sql } from '@shared/types/sql.types.js';
import { SequencesRepository } from '../repositories/sequences.repository.js';

const PREFIX = /^[A-Z]{2}$/;

/** Business numbers (AGENTS.md Part B §6): `XR-2026-000123`, `RJ-2027-00021`, `XT-00012`. */
@Injectable()
export class SequencesService {
  constructor(private readonly repo: SequencesRepository) {}

  /**
   * Next number inside the caller's transaction.
   * `year = 0` means a counter without a year (user IDs).
   */
  async next(
    tx: Sql,
    prefix: string,
    year: number,
    width: number,
  ): Promise<string> {
    if (!PREFIX.test(prefix))
      throw new Error(`invalid sequence prefix: ${prefix}`);
    const value = await this.repo.increment(tx, prefix, year);
    const digits = String(value).padStart(width, '0');
    return year > 0 ? `${prefix}-${year}-${digits}` : `${prefix}-${digits}`;
  }
}
