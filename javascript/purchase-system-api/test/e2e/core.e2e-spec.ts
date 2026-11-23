import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Kafka } from 'kafkajs';
import type { DataSource } from 'typeorm';
import { env } from '../../src/configs/env.js';
import { migrate } from '../../src/database/migrate.js';
import { DemoSeedInProductionError, seed } from '../../src/database/seed.js';
import { FilesService } from '../../src/modules/core/services/files.service.js';
import { SequencesService } from '../../src/modules/core/services/sequences.service.js';
import { SettingsService } from '../../src/modules/core/services/settings.service.js';
import { CacheService } from '../../src/shared/cache/cache.service.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { OutboxRepository } from '../../src/shared/outbox/outbox.repository.js';
import { OutboxSweeper } from '../../src/shared/outbox/outbox.sweeper.js';
import { bootTestApp } from '../helpers.js';

describe('Core module 00 (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('migrations are idempotent', async () => {
    expect(await migrate(db)).toEqual([]);
  });

  describe('numbering', () => {
    const year = 1999; // a year no real data uses
    beforeEach(() => db.query("DELETE FROM sequences WHERE prefix = 'ZZ'"));

    it('hands out consecutive numbers', async () => {
      const seq = app.get(SequencesService);
      const a = await db.transaction((tx) => seq.next(tx, 'ZZ', year, 6));
      const b = await db.transaction((tx) => seq.next(tx, 'ZZ', year, 6));
      expect([a, b]).toEqual(['ZZ-1999-000001', 'ZZ-1999-000002']);
    });

    it('a rolled-back transaction does not consume a number (gapless)', async () => {
      const seq = app.get(SequencesService);
      await db.transaction((tx) => seq.next(tx, 'ZZ', year, 6));
      await expect(
        db.transaction(async (tx) => {
          await seq.next(tx, 'ZZ', year, 6);
          throw new Error('rollback');
        }),
      ).rejects.toThrow('rollback');
      expect(await db.transaction((tx) => seq.next(tx, 'ZZ', year, 6))).toBe(
        'ZZ-1999-000002',
      );
    });

    it('concurrent callers never get the same number', async () => {
      const seq = app.get(SequencesService);
      const numbers = await Promise.all(
        Array.from({ length: 10 }, () =>
          db.transaction((tx) => seq.next(tx, 'ZZ', year, 6)),
        ),
      );
      expect(new Set(numbers).size).toBe(10);
    });
  });

  describe('settings', () => {
    // Deleting the row directly bypasses the service, so the test clears the cache too.
    const reset = async () => {
      await db.query("DELETE FROM settings WHERE code = 'test_answer_days'");
      await app.get(CacheService).del('settings:test_answer_days');
    };

    it('reads the default, then a stored value; a write drops the cache', async () => {
      const settings = app.get(SettingsService);
      await reset();
      expect(await settings.get('test_answer_days', 3)).toBe(3);
      await settings.set('test_answer_days', 5);
      expect(await settings.get('test_answer_days', 3)).toBe(5);
      await reset();
    });
  });

  describe('outbox (D3)', () => {
    it('publishes a committed event to Kafka and marks it published; a rollback publishes nothing', async () => {
      const outbox = app.get(OutboxRepository);
      const sweeper = app.get(OutboxSweeper);
      await sweeper.sweepOnce(); // drain anything left from earlier runs

      const committedId = await db.transaction((tx) =>
        outbox.add(tx, 'system', 'TestCommitted', { n: 1 }),
      );
      await expect(
        db.transaction(async (tx) => {
          await outbox.add(tx, 'system', 'TestRolledBack', { n: 2 });
          throw new Error('rollback');
        }),
      ).rejects.toThrow('rollback');

      const consumer = new Kafka({
        clientId: 'e2e',
        brokers: env().KAFKA_BROKERS.split(','),
      }).consumer({ groupId: `e2e-${Date.now()}` });
      await consumer.connect();
      await consumer.subscribe({ topic: 'system.events', fromBeginning: true });
      const seen: string[] = [];
      const done = new Promise<void>((resolve) => {
        void consumer.run({
          eachMessage: async ({ message }) => {
            const body = JSON.parse(message.value!.toString()) as {
              id: string;
              event_name: string;
            };
            seen.push(body.event_name);
            if (body.id === committedId) resolve();
          },
        });
      });

      expect(await sweeper.sweepOnce()).toBe(1);
      await Promise.race([
        done,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('no message')), 20000),
        ),
      ]);
      await consumer.disconnect();

      expect(seen).toContain('TestCommitted');
      expect(seen).not.toContain('TestRolledBack');
      const [row] = await db.query<{ published_at: Date | null }[]>(
        'SELECT published_at FROM domain_events WHERE id = $1',
        [committedId],
      );
      expect(row.published_at).not.toBeNull();
    }, 40000);
  });

  describe('files', () => {
    it('uploads to S3 storage, stores metadata and gives a working download link', async () => {
      const files = app.get(FilesService);
      const body = Buffer.from('%PDF-1.4 test');
      const stored = await files.upload({
        file_name: 'Shartnoma.pdf',
        mime_type: 'application/pdf',
        body,
        uploaded_by: null,
      });
      expect(stored.size_bytes).toBe(body.length);
      const url = await files.downloadUrl(stored.id);
      const res = await fetch(url);
      expect(res.status).toBe(200);
      expect(Buffer.from(await res.arrayBuffer()).equals(body)).toBe(true);
    });
  });

  describe('seeds', () => {
    it('base seed is idempotent', async () => {
      await seed(db, false);
      await seed(db, false);
      const rows = await db.query<{ count: string }[]>(
        "SELECT count(*) FROM settings WHERE code = 'file_max_mb'",
      );
      expect(rows[0].count).toBe('1');
    });

    it('the demo seed refuses to run in production', async () => {
      const original = env().NODE_ENV;
      (env() as { NODE_ENV: string }).NODE_ENV = 'production';
      try {
        await expect(seed(db, true)).rejects.toBeInstanceOf(
          DemoSeedInProductionError,
        );
      } finally {
        (env() as { NODE_ENV: string }).NODE_ENV = original;
      }
    });
  });
});
