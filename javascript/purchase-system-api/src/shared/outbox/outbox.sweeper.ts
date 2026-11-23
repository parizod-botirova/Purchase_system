import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { EventService } from '@events/event.service.js';
import { topicFor } from '@events/event.topics.js';
import { env } from '@configs/env.js';
import { OutboxRepository } from './outbox.repository.js';

const INTERVAL_MS = 1000;
const BATCH = 100;

/** Publishes committed outbox rows to Kafka, then marks them published. */
@Injectable()
export class OutboxSweeper implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OutboxSweeper.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly outbox: OutboxRepository,
    private readonly events: EventService,
  ) {}

  onApplicationBootstrap(): void {
    if (env().NODE_ENV === 'test') return; // tests call sweepOnce() themselves
    this.timer = setInterval(() => void this.tick(), INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.sweepOnce();
    } catch (err) {
      this.logger.warn(`outbox sweep failed: ${(err as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  /** One pass: returns how many events were published. */
  async sweepOnce(): Promise<number> {
    return this.outbox.dataSource.transaction(async (tx) => {
      const rows = await this.outbox.lockPending(tx, BATCH);
      for (const row of rows) {
        await this.events.publish(
          topicFor(row.aggregate),
          row.id,
          {
            id: row.id,
            aggregate: row.aggregate,
            event_name: row.event_name,
            payload: row.payload,
            occurred_at: row.created_at,
          },
          { event_name: row.event_name },
        );
      }
      await this.outbox.markPublished(
        tx,
        rows.map((r) => r.id),
      );
      return rows.length;
    });
  }
}
