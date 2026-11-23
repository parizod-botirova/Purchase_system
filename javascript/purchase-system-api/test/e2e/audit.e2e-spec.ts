import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { AuditLogsService } from '../../src/modules/audit/services/audit-logs.service.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-03 — the system log, read-only, projected from `domain_events`: each row resolves the
 * actor from the event payload (an event with no actor reads as "system"), exposes the entity
 * type/id and action, filters by entity/event/actor, and offers distinct facet values.
 */
describe('Audit 03 — system log projection (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let audit: AuditLogsService;
  let adId: string;
  const PID = '11111111-1111-1111-1111-111111111111';

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE domain_events CASCADE'); // start from a clean log
    audit = app.get(AuditLogsService);
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");

    await db.query(
      `INSERT INTO domain_events (aggregate, event_name, payload) VALUES
         ('user', 'UserCreated', jsonb_build_object('actor_id', $1::text, 'user_id', $1::text)),
         ('purchase', 'PurchaseStarted', jsonb_build_object('actor_id', $1::text, 'purchase_id', $2::text)),
         ('role', 'RoleUpdated', '{}'::jsonb)`,
      [adId, PID],
    );
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  it('projects events with actor resolution, filters and facets', async () => {
    const all = await audit.list({ page: 1, limit: 20 });
    expect(all.total).toBe(3);

    const userEntry = all.items.find((i) => i.action === 'UserCreated');
    expect(userEntry?.entity_type).toBe('user');
    expect(userEntry?.entity_id).toBe(adId); // from payload.user_id
    expect((userEntry?.actor as { number?: string } | null)?.number).toBe('AD-00001'); // resolved

    const roleEntry = all.items.find((i) => i.action === 'RoleUpdated');
    expect(roleEntry?.actor).toBeNull(); // no actor in the payload → system

    // filters
    expect((await audit.list({ entity_type: 'role', page: 1, limit: 20 })).total).toBe(1);
    expect((await audit.list({ event: 'PurchaseStarted', page: 1, limit: 20 })).total).toBe(1);
    expect((await audit.list({ actor_id: adId, page: 1, limit: 20 })).total).toBe(2); // user + purchase

    const byEntity = await audit.list({ entity_type: 'purchase', entity_id: PID, page: 1, limit: 20 });
    expect(byEntity.total).toBe(1);
    expect(byEntity.items[0].action).toBe('PurchaseStarted');

    // facets for the UI dropdowns
    const facets = await audit.facets();
    expect(facets.entity_types).toEqual(expect.arrayContaining(['user', 'purchase', 'role']));
    expect(facets.events).toEqual(expect.arrayContaining(['UserCreated', 'PurchaseStarted', 'RoleUpdated']));
  });
});
