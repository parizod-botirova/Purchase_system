import type { DataSource } from 'typeorm';
import { createDataSource } from '../../src/configs/database.js';
import { env } from '../../src/configs/env.js';
import { migrate } from '../../src/database/migrate.js';

const LOCK_KEY = 735_100_001;

// BUG-00-2 regression: the advisory lock must be taken and released by the same
// database session, even while the pool serves other queries.
describe('migrate() advisory lock (e2e)', () => {
  let db: DataSource;

  beforeAll(async () => {
    db = await createDataSource().initialize();
  });

  afterAll(async () => {
    await db.destroy();
  });

  const heldLocks = async () =>
    (
      await db.query<{ n: number }[]>(
        "SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND objid = $1",
        [LOCK_KEY],
      )
    )[0].n;

  it('releases the lock after every run, while the pool is busy', async () => {
    for (let i = 0; i < 20; i++) {
      let busy = true;
      // Keep every pool connection churning while migrate() runs.
      const noise = (async () => {
        while (busy) {
          await Promise.all(
            Array.from({ length: 8 }, () => db.query('SELECT 1')),
          );
        }
      })();
      await Promise.race([
        migrate(db),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('migrate() hung')), 5000),
        ),
      ]).finally(() => (busy = false));
      await noise;
      expect(await heldLocks()).toBe(0);
    }
  }, 120000);

  it('two migrators at once both finish (one waits for the other)', async () => {
    const result = await Promise.race([
      Promise.all([migrate(db), migrate(db)]),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('migrate() hung')), 10000),
      ),
    ]);
    expect(result).toEqual([[], []]);
    expect(await heldLocks()).toBe(0);
  }, 15000);

  // BUG-00-4 regression: on an EMPTY database two migrators (e.g. two replicas on the
  // first deploy) must both finish; neither may crash creating the `migrations` table.
  it('two migrators on a fresh database both finish', async () => {
    const name = 'migrate_race_e2e';
    const freshUrl = (() => {
      const url = new URL(env().DATABASE_URL);
      url.pathname = `/${name}`;
      return url.toString();
    })();
    for (let i = 0; i < 10; i++) {
      await db.query(`DROP DATABASE IF EXISTS ${name}`);
      await db.query(`CREATE DATABASE ${name}`);
      const a = await createDataSource(freshUrl).initialize();
      const b = await createDataSource(freshUrl).initialize();
      try {
        const [ra, rb] = await Promise.all([migrate(a), migrate(b)]);
        // exactly one of them applied the migrations; the other found them done
        expect([ra.length > 0, rb.length > 0].filter(Boolean)).toHaveLength(1);
      } finally {
        await a.destroy();
        await b.destroy();
      }
    }
    await db.query(`DROP DATABASE IF EXISTS ${name}`);
  }, 120000);
});
