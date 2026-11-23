import {
  Global,
  Inject,
  Module,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { DataSource } from 'typeorm';
import { createDataSource } from '@configs/database.js';
import { createRedis } from '@configs/redis.js';
import { EventService } from '@events/event.service.js';
import { CacheService } from '@shared/cache/cache.service.js';
import { DATA_SOURCE, REDIS } from '@shared/constants/tokens.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { OutboxSweeper } from '@shared/outbox/outbox.sweeper.js';
import { CronProvider } from '@shared/providers/cron.provider.js';
import { StorageProvider } from '@shared/providers/storage.provider.js';
import { FilesController } from './controllers/files.controller.js';
import { FilesRepository } from './repositories/files.repository.js';
import { SequencesRepository } from './repositories/sequences.repository.js';
import { SettingsRepository } from './repositories/settings.repository.js';
import { FilesService } from './services/files.service.js';
import { SequencesService } from './services/sequences.service.js';
import { SettingsService } from './services/settings.service.js';

/**
 * Module 00 (core): infrastructure clients and the shared services every module uses.
 * Global, so feature modules inject these without importing CoreModule.
 */
@Global()
@Module({
  controllers: [FilesController],
  providers: [
    {
      provide: DATA_SOURCE,
      useFactory: async (): Promise<DataSource> =>
        createDataSource().initialize(),
    },
    {
      provide: REDIS,
      useFactory: async (): Promise<Redis> => {
        const redis = createRedis();
        await redis.connect();
        return redis;
      },
    },
    EventService,
    StorageProvider,
    CronProvider,
    CacheService,
    OutboxRepository,
    OutboxSweeper,
    SequencesRepository,
    SequencesService,
    SettingsRepository,
    SettingsService,
    FilesRepository,
    FilesService,
  ],
  exports: [
    DATA_SOURCE,
    REDIS,
    EventService,
    StorageProvider,
    CronProvider,
    CacheService,
    OutboxRepository,
    OutboxSweeper,
    SequencesService,
    SettingsService,
    FilesService,
  ],
})
export class CoreModule implements OnApplicationBootstrap, OnModuleDestroy {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly events: EventService,
    private readonly storage: StorageProvider,
  ) {}

  /** Connect Kafka (and create topics) and make sure the files bucket exists. */
  async onApplicationBootstrap(): Promise<void> {
    await this.events.connect();
    await this.storage.ensureBucket();
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
    if (this.db.isInitialized) await this.db.destroy();
  }
}
