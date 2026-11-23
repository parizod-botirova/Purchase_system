import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { NotificationsService, type NotifyInput } from '../../src/modules/notification/services/notifications.service.js';
import { NotificationsRepository } from '../../src/modules/notification/repositories/notifications.repository.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-04 — in-app notifications at the service layer against real infrastructure: the notify
 * fan-out (recipients resolved from a permission, the actor excluded, rows inserted in the
 * caller's transaction) and the own-scoped read feed (list, unread filter, unread-count,
 * mark-one-read that is idempotent and 404s on another user's row, and read-all).
 */
describe('Notification 04 — feed + fan-out (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let notifications: NotificationsService;
  let repo: NotificationsRepository;
  const PID = '22222222-2222-2222-2222-222222222222';
  const FAKE = '33333333-3333-3333-3333-333333333333';

  const step = (actor: string | null): NotifyInput => ({
    kind: 'step_assigned',
    permission: 'users:read',
    entity_type: 'purchase',
    entity_id: PID,
    params: { stage: 2 },
    actor_id: actor,
  });

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE notifications CASCADE');
    notifications = app.get(NotificationsService);
    repo = app.get(NotificationsRepository);
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  it('fan-out excludes the actor, and the own feed lists / counts / marks read', async () => {
    const holders = await repo.resolveRecipients(db, { permission: 'users:read' });
    expect(holders.length).toBeGreaterThanOrEqual(1); // at least the admin holds users:read
    const me = holders[0];

    // fan-out: one row per holder; the actor is excluded from their own event
    const idsAll = await db.transaction((tx) => notifications.notify(tx, step(null)));
    expect(idsAll).toHaveLength(holders.length);
    const idsExcl = await db.transaction((tx) => notifications.notify(tx, step(me)));
    expect(idsExcl).toHaveLength(holders.length - 1);

    // me was notified once (actor=null) and skipped once (actor=me): exactly one unread row
    const feed = await notifications.list(me, { unread: true, page: 1, limit: 20 });
    expect(feed.total).toBe(1);
    const row = feed.items[0];
    expect(row.kind).toBe('step_assigned'); // stable kind, no rendered text
    expect(row.is_read).toBe(false);
    expect(row.entity_id).toBe(PID);
    const nid = row.id;
    expect((await notifications.unreadCount(me)).count).toBe(1);

    // marking another user's / unknown row is a 404
    await expect(notifications.markRead(me, FAKE)).rejects.toMatchObject({ code: ErrorCode.NOTIFICATION_NOT_FOUND });

    // mark one read (idempotent): a second call is a no-op 200, not an error
    expect((await notifications.markRead(me, nid)).is_read).toBe(true);
    expect((await notifications.markRead(me, nid)).is_read).toBe(true);
    expect((await notifications.unreadCount(me)).count).toBe(0);

    // read-all only touches the caller's unread rows
    await db.transaction((tx) => notifications.notify(tx, step(null)));
    expect((await notifications.unreadCount(me)).count).toBe(1);
    expect((await notifications.markAllRead(me)).updated).toBe(1);
    expect((await notifications.unreadCount(me)).count).toBe(0);

    // the unread filter is now empty, but both of me's rows are retained
    expect((await notifications.list(me, { unread: true, page: 1, limit: 20 })).total).toBe(0);
    expect((await notifications.list(me, { page: 1, limit: 20 })).total).toBe(2);
  });
});
