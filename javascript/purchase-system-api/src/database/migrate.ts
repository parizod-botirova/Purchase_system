import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DataSource } from 'typeorm';
import { createDataSource } from '@configs/database.js';

const MIGRATIONS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  'migrations',
);
const LOCK_KEY = 735_100_001; // advisory lock: one migrator at a time

/**
 * Applies every `NNN_<slug>.sql` not yet in `migrations`, each in its own transaction.
 * Everything runs on ONE dedicated session: a Postgres advisory lock belongs to the session
 * that took it, so lock, migrations and unlock must never go through the shared pool.
 * Returns the names applied.
 */
export async function migrate(
  db: DataSource,
  dir = MIGRATIONS_DIR,
): Promise<string[]> {
  const session = db.createQueryRunner();
  await session.connect();
  try {
    // Lock first: concurrent CREATE TABLE IF NOT EXISTS on a fresh database races (BUG-00-4).
    await session.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    try {
      await session.query(`CREATE TABLE IF NOT EXISTS migrations (
        name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT pk_migrations PRIMARY KEY (name))`);
      const done = new Set(
        (
          (await session.query('SELECT name FROM migrations')) as {
            name: string;
          }[]
        ).map((r) => r.name),
      );
      const files = readdirSync(dir)
        .filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
        .sort();
      const applied: string[] = [];
      for (const file of files) {
        const name = file.replace(/\.sql$/, '');
        if (done.has(name)) continue;
        await session.startTransaction();
        try {
          await session.query(readFileSync(join(dir, file), 'utf8'));
          await session.query('INSERT INTO migrations (name) VALUES ($1)', [
            name,
          ]);
          await session.commitTransaction();
        } catch (err) {
          await session.rollbackTransaction();
          throw err;
        }
        applied.push(name);
      }
      return applied;
    } finally {
      await session.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
    }
  } finally {
    await session.release();
  }
}

async function main(): Promise<void> {
  const db = await createDataSource().initialize();
  try {
    const applied = await migrate(db);
    console.log(
      applied.length
        ? `applied: ${applied.join(', ')}`
        : 'database is up to date',
    );
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Exit explicitly: nothing but the pg pool is opened here, but force a clean exit so the
  // process never lingers (and `migrate && seed` chains can proceed). db.destroy() already ran.
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
