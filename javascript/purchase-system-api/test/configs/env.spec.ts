import { parseEnv } from '../../src/configs/env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://:p@localhost:6379',
  KAFKA_BROKERS: 'localhost:9094',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  SESSION_TOKEN_SECRET: 'c'.repeat(32),
  STORAGE_ENDPOINT: 'http://localhost:9000',
  STORAGE_BUCKET: 'purchase-files',
  STORAGE_ACCESS_KEY: 'k',
  STORAGE_SECRET_KEY: 's',
  SEED_ADMIN_PASSWORD: 'Admin12345',
};

describe('parseEnv', () => {
  it('accepts the MVP keys and fills defaults', () => {
    const e = parseEnv(valid);
    expect(e.APP_PORT).toBe(8080);
    expect(e.APP_TIMEZONE).toBe('Asia/Tashkent');
    expect(e.APP_DEFAULT_LOCALE).toBe('uz');
    expect(e.FILE_MAX_MB).toBe(20);
    expect(e.API_DOCS_ENABLED).toBe(true);
  });

  it('lists every missing key', () => {
    expect(() => parseEnv({})).toThrow(
      /DATABASE_URL[\s\S]*SEED_ADMIN_PASSWORD/,
    );
  });

  it('rejects secrets shorter than 32 characters', () => {
    expect(() => parseEnv({ ...valid, JWT_ACCESS_SECRET: 'short' })).toThrow(
      /JWT_ACCESS_SECRET: must be at least 32/,
    );
  });

  it('rejects a timezone other than Asia/Tashkent', () => {
    expect(() => parseEnv({ ...valid, APP_TIMEZONE: 'UTC' })).toThrow(
      /APP_TIMEZONE/,
    );
  });
});
