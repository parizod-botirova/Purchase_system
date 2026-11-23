import { Injectable } from '@nestjs/common';
import { CacheService } from '@shared/cache/cache.service.js';
import { SettingsRepository } from '../repositories/settings.repository.js';

const CODE = /^[a-z][a-z0-9_]*$/;
const key = (code: string) => `settings:${code}`;

/** System rules as data (`settings` table), cached in Redis; a write drops the cache. */
@Injectable()
export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly cache: CacheService,
  ) {}

  async get<T>(code: string, fallback: T): Promise<T> {
    const cached = await this.cache.get<{ v: T }>(key(code));
    if (cached) return cached.v;
    const stored = (await this.repo.find(code)) as T | undefined;
    const value = stored === undefined ? fallback : stored;
    await this.cache.set(key(code), { v: value });
    return value;
  }

  async set(
    code: string,
    value: unknown,
    updatedBy: string | null = null,
  ): Promise<void> {
    if (!CODE.test(code)) throw new Error(`invalid settings code: ${code}`);
    await this.repo.upsert(code, value, updatedBy);
    await this.cache.del(key(code));
  }
}
