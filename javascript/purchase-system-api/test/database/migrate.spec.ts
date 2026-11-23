import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';

// BUG-00-2 regression: everything migrate() does — lock, bookkeeping, migrations,
// unlock — must run on ONE dedicated session, never on the shared pool.
function fakeDb() {
  const session: string[] = [];
  const runner = {
    connect: async () => undefined,
    release: async () => undefined,
    startTransaction: async () => void session.push('BEGIN'),
    commitTransaction: async () => void session.push('COMMIT'),
    rollbackTransaction: async () => void session.push('ROLLBACK'),
    query: async (sql: string) => {
      session.push(sql.trim().split(/\s+/).slice(0, 2).join(' '));
      return sql.includes('SELECT name FROM migrations') ? [] : [];
    },
  };
  const db = {
    createQueryRunner: () => runner,
    query: async () => {
      throw new Error('migrate() must not use the pooled db.query()');
    },
    transaction: async () => {
      throw new Error('migrate() must not use db.transaction()');
    },
  } as unknown as DataSource;
  return { db, session };
}

describe('migrate()', () => {
  it('takes the lock, migrates and unlocks on one session', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
    writeFileSync(join(dir, '001_first.sql'), 'CREATE TABLE a (id int);');
    const { db, session } = fakeDb();

    expect(await migrate(db, dir)).toEqual(['001_first']);
    const lock = session.indexOf('SELECT pg_advisory_lock($1)');
    const unlock = session.indexOf('SELECT pg_advisory_unlock($1)');
    expect(lock).toBeGreaterThan(-1);
    expect(unlock).toBeGreaterThan(lock);
    // BUG-00-4: nothing (not even CREATE TABLE migrations) runs before the lock
    expect(session.slice(0, lock)).toEqual([]);
    expect(session.slice(lock, unlock)).toEqual(
      expect.arrayContaining([
        'BEGIN',
        'CREATE TABLE',
        'INSERT INTO',
        'COMMIT',
      ]),
    );
  });
});
