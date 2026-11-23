import type { FastifyReply } from 'fastify';
import type { Redis } from 'ioredis';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import type { EventService } from '@events/event.service.js';
import { DATA_SOURCE, REDIS } from '@shared/constants/tokens.js';
import type { StorageProvider } from '@shared/providers/storage.provider.js';
import { AppController } from '../src/app.controller.js';
import { AppService } from '../src/app.service.js';
import { configureApp, createAdapter } from '../src/bootstrap.js';
import { EventService as EventServiceToken } from '../src/events/event.service.js';
import { StorageProvider as StorageProviderToken } from '../src/shared/providers/storage.provider.js';

describe('AppController', () => {
  const db = { query: vi.fn().mockResolvedValue([]) } as unknown as DataSource;
  const redis = { ping: vi.fn().mockResolvedValue('PONG') } as unknown as Redis;
  const events = {
    ping: vi.fn().mockResolvedValue(undefined),
  } as unknown as EventService;
  const storage = {
    ping: vi.fn().mockResolvedValue(undefined),
  } as unknown as StorageProvider;
  const service = new AppService(db, redis, events, storage);
  const controller = new AppController(service);

  it('returns the API name and version in the envelope', () => {
    expect(controller.info()).toEqual({
      success: true,
      data: { name: 'purchase-system-api', version: '0.1.0' },
    });
  });

  it('returns lightweight health and liveness envelopes', () => {
    expect(controller.health()).toEqual({
      success: true,
      data: { status: 'ok' },
    });
    expect(controller.live()).toEqual({
      success: true,
      data: { status: 'ok' },
    });
  });

  it('checks every dependency for readiness', async () => {
    const reply = { status: vi.fn() } as unknown as FastifyReply;

    await expect(controller.ready(reply)).resolves.toEqual({
      success: true,
      data: {
        status: 'ok',
        checks: { database: 'up', redis: 'up', kafka: 'up', storage: 'up' },
      },
    });
    expect(reply.status).toHaveBeenCalledWith(200);
  });

  it('returns degraded readiness and 503 when a dependency is down', async () => {
    vi.mocked(events.ping).mockRejectedValueOnce(
      new Error('Kafka unavailable'),
    );
    const reply = { status: vi.fn() } as unknown as FastifyReply;

    const result = await controller.ready(reply);

    expect(result.data.status).toBe('degraded');
    expect(result.data.checks.kafka).toBe('down');
    expect(reply.status).toHaveBeenCalledWith(503);
  });

  it('keeps health outside the global prefix and API info inside it', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: DATA_SOURCE, useValue: db },
        { provide: REDIS, useValue: redis },
        { provide: EventServiceToken, useValue: events },
        { provide: StorageProviderToken, useValue: storage },
      ],
    }).compile();
    const app = configureApp(
      moduleRef.createNestApplication<NestFastifyApplication>(createAdapter()),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    try {
      await request(app.getHttpServer()).get('/health').expect(200);
      await request(app.getHttpServer()).get('/health/live').expect(200);
      await request(app.getHttpServer()).get('/api/v1').expect(200);
      await request(app.getHttpServer()).get('/api/v1/health').expect(404);
    } finally {
      await app.close();
    }
  });
});
