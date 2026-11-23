import { existsSync, readFileSync } from 'node:fs';
import { parseEnv as parseDotenv } from 'node:util';
import { z } from 'zod';

/**
 * Environment contract — exactly the MVP keys of AGENTS.md Part D §8.
 * Parsed once at boot; any missing or invalid key stops the process.
 */
const secret = z.string().min(32, 'must be at least 32 characters');
const bool = z
  .enum(['true', 'false'])
  .default('true')
  .transform((v) => v === 'true');

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  APP_NAME: z.string().min(1).default('purchase-system-api'),
  APP_PORT: z.coerce.number().int().positive().default(8080),
  APP_LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  APP_CORS_ORIGINS: z.string().default('http://localhost:5173'),
  API_DOCS_ENABLED: bool,

  APP_TIMEZONE: z.literal('Asia/Tashkent').default('Asia/Tashkent'),
  APP_DEFAULT_LOCALE: z.enum(['uz', 'ru', 'en']).default('uz'),

  DATABASE_URL: z.string().url(),
  DB_POOL_MIN: z.coerce.number().int().min(0).default(2),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),

  REDIS_URL: z.string().url(),
  KAFKA_BROKERS: z.string().min(1),
  KAFKA_CLIENT_ID: z.string().min(1).default('purchase-system-api'),
  KAFKA_GROUP_ID: z.string().min(1).default('purchase-system-api'),

  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  SESSION_TOKEN_SECRET: secret,
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(604800),

  STORAGE_ENDPOINT: z.string().url(),
  STORAGE_BUCKET: z.string().min(3),
  STORAGE_ACCESS_KEY: z.string().min(1),
  STORAGE_SECRET_KEY: z.string().min(1),
  STORAGE_REGION: z.string().min(1).default('us-east-1'),
  FILE_MAX_MB: z.coerce.number().int().positive().default(20),

  SEED_ADMIN_PASSWORD: z.string().min(8),
});

export type Env = z.infer<typeof envSchema>;

/** Parse an env object; throws with every invalid key listed. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map(
      (i) => `  ${i.path.join('.')}: ${i.message}`,
    );
    throw new Error(`Invalid environment:\n${lines.join('\n')}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Load `.env.local` (outside production) without overriding variables already set. */
export function loadEnvFile(path = '.env.local'): void {
  if (process.env.NODE_ENV === 'production' || !existsSync(path)) return;
  for (const [key, value] of Object.entries(
    parseDotenv(readFileSync(path, 'utf8')),
  )) {
    process.env[key] ??= value;
  }
}

/** The validated env of this process (parsed on first use). */
export function env(): Env {
  if (!cached) {
    loadEnvFile();
    cached = parseEnv(process.env);
  }
  return cached;
}

/** Tests only: forget the cached env after changing process.env. */
export function resetEnvForTests(): void {
  cached = undefined;
}
