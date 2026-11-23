import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { SignInAttemptInput } from '../entities/session.entity.js';

/** Append-only log of every sign-in attempt (success or failure, known user or not). */
@Injectable()
export class SignInAttemptsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async record(attempt: SignInAttemptInput): Promise<void> {
    await this.db.query(
      `INSERT INTO sign_in_attempts
         (user_number_entered, user_id, succeeded, failure_reason, ip, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        attempt.user_number_entered,
        attempt.user_id,
        attempt.succeeded,
        attempt.failure_reason,
        attempt.ip,
        attempt.user_agent,
      ],
    );
  }
}
