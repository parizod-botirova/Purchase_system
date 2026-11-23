import { Kafka, logLevel } from 'kafkajs';
import { env } from './env.js';

export function createKafka(): Kafka {
  const e = env();
  return new Kafka({
    clientId: e.KAFKA_CLIENT_ID,
    brokers: e.KAFKA_BROKERS.split(',').map((b) => b.trim()),
    logLevel: logLevel.WARN,
  });
}
