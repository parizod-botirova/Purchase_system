import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Partitioners, type Admin, type Producer } from 'kafkajs';
import { createKafka } from '@configs/kafka.js';
import { ALL_TOPICS } from './event.topics.js';

/** Kafka producer + topic bootstrap. Services never call it directly: they write to the outbox (D3). */
@Injectable()
export class EventService implements OnModuleDestroy {
  private readonly logger = new Logger(EventService.name);
  private readonly kafka = createKafka();
  private producer?: Producer;
  private admin?: Admin;

  async connect(): Promise<void> {
    this.admin = this.kafka.admin();
    await this.admin.connect();
    const existing = new Set(await this.admin.listTopics());
    const missing = ALL_TOPICS.filter((t) => !existing.has(t));
    if (missing.length) {
      await this.admin.createTopics({
        topics: missing.map((topic) => ({
          topic,
          numPartitions: 3,
          replicationFactor: 1,
        })),
      });
      this.logger.log(`created topics: ${missing.join(', ')}`);
    }
    this.producer = this.kafka.producer({
      idempotent: true,
      maxInFlightRequests: 1,
      createPartitioner: Partitioners.DefaultPartitioner,
    });
    await this.producer.connect();
  }

  async publish(
    topic: string,
    key: string,
    value: unknown,
    headers: Record<string, string> = {},
  ): Promise<void> {
    if (!this.producer) throw new Error('Kafka producer is not connected');
    await this.producer.send({
      topic,
      messages: [{ key, value: JSON.stringify(value), headers }],
    });
  }

  /** Readiness probe: the broker answers. */
  async ping(): Promise<boolean> {
    if (!this.admin) return false;
    await this.admin.describeCluster();
    return true;
  }

  async onModuleDestroy(): Promise<void> {
    await this.producer?.disconnect();
    await this.admin?.disconnect();
  }
}
