import { Redis } from 'ioredis';
import { env } from './env.js';

export function createRedis(url = env().REDIS_URL): Redis {
  return new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 3 });
}
