import { Injectable } from '@nestjs/common';
import { SettingsService } from '@modules/core/services/settings.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { hashPassword, verifyPassword } from '@shared/utils/bcrypt.js';

/** How many recent password hashes block reuse (FEAT-01 Notes). */
export const PASSWORD_HISTORY_SIZE = 5;

/** Password policy, hashing, and reuse checks (FEAT-01). */
@Injectable()
export class PasswordService {
  constructor(private readonly settings: SettingsService) {}

  /** Policy: >= `password_min_length` (setting, default 8), at least one letter and one
   * digit. Throws `PASSWORD_TOO_WEAK` with the unmet rules. */
  async validatePolicy(password: string): Promise<void> {
    const min = await this.settings.get<number>('password_min_length', 8);
    const problems: string[] = [];
    if (password.length < min) problems.push(`must be at least ${min} characters`);
    if (!/[A-Za-z]/.test(password)) problems.push('must contain a letter');
    if (!/[0-9]/.test(password)) problems.push('must contain a digit');
    if (problems.length > 0)
      throw new AppError(ErrorCode.PASSWORD_TOO_WEAK, { password: problems });
  }

  hash(password: string): Promise<string> {
    return hashPassword(password);
  }

  verify(password: string, hash: string): Promise<boolean> {
    return verifyPassword(password, hash);
  }

  /** True if the password matches any of the given recent hashes (reuse). */
  async matchesAny(password: string, hashes: string[]): Promise<boolean> {
    for (const hash of hashes) {
      if (await verifyPassword(password, hash)) return true;
    }
    return false;
  }
}
