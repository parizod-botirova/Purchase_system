import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { DataSource } from 'typeorm';
import { env } from '@configs/env.js';
import { EventService } from '@events/event.service.js';
import { DATA_SOURCE, REDIS } from '@shared/constants/tokens.js';
import { StorageProvider } from '@shared/providers/storage.provider.js';

type CheckResult = 'up' | 'down';

export interface ReadinessResult {
  status: 'ok' | 'degraded';
  checks: Record<'database' | 'redis' | 'kafka' | 'storage', CheckResult>;
}

@Injectable()
export class AppService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly events: EventService,
    private readonly storage: StorageProvider,
  ) {}

  info(): { name: string; version: string } {
    return { name: env().APP_NAME, version: '0.1.0' };
  }

  async readiness(): Promise<ReadinessResult> {
    const checks: ReadinessResult['checks'] = {
      database: await this.probe(() => this.db.query('SELECT 1')),
      redis: await this.probe(() => this.redis.ping()),
      kafka: await this.probe(() => this.events.ping()),
      storage: await this.probe(() => this.storage.ping()),
    };
    const allUp = Object.values(checks).every((result) => result === 'up');
    return { status: allUp ? 'ok' : 'degraded', checks };
  }

  private async probe(operation: () => Promise<unknown>): Promise<CheckResult> {
    try {
      await Promise.race([
        operation(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 2000),
        ),
      ]);
      return 'up';
    } catch {
      return 'down';
    }
  }
}
