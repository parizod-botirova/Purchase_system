export const TEST_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/purchase_js_test',
  REDIS_URL: 'redis://:redis@localhost:6379',
  KAFKA_BROKERS: 'localhost:9094',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  SESSION_TOKEN_SECRET: 'c'.repeat(32),
  STORAGE_ENDPOINT: 'http://localhost:9000',
  STORAGE_BUCKET: 'purchase-files',
  STORAGE_ACCESS_KEY: 'storage',
  STORAGE_SECRET_KEY: 'storage12345',
  SEED_ADMIN_PASSWORD: 'Admin12345',
} as const;

for (const [key, value] of Object.entries(TEST_ENV)) {
  process.env[key] ??= value;
}
