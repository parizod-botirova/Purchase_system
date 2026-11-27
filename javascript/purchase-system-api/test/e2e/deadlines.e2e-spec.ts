import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { DeadlinesService } from '../../src/modules/procurement/services/deadlines.service.js';
import { PurchasesService } from '../../src/modules/procurement/services/purchases.service.js';
import { StagesRepository } from '../../src/modules/procurement/repositories/stages.repository.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import type { AuthUser } from '../../src/shared/types/auth.types.js';
import { bootTestApp, startDocs } from '../helpers.js';

/**
 * FEAT-04 §5b — the daily deadline reminder job. A purchase whose current stage is due today
 * is found by the repository query and processed by the job without error (the notification
 * fan-out itself is covered by the notification e2e; the base seed has no stage-owner users).
 */
describe('Deadlines 04 — daily reminder job (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let deadlines: DeadlinesService;
  let repo: StagesRepository;
  let purchaseId: string;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    deadlines = app.get(DeadlinesService);
    repo = app.get(StagesRepository);
    const purchases = app.get(PurchasesService);

    const [admin] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    const [dept] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");
    const actor: AuthUser = {
      id: admin.id,
      session_id: '00000000-0000-0000-0000-0000000000aa',
      must_change_password: false,
      permissions: ['purchases:create', 'purchases:read'],
    };
    const [year] = await db.query<{ id: string }[]>(
      "INSERT INTO plan_years (year, status, approved_by, approved_at) VALUES (2098, 'approved', $1, now()) RETURNING id",
      [admin.id],
    );
    const [pos] = await db.query<{ id: string }[]>(
      `INSERT INTO plan_positions (number, plan_year_id, department_id, name_uz, estimated_amount_minor, status, approved_by, approved_at)
       VALUES ('RJ-2098-D0', $1, $2, 'Deadline test', 5000000, 'approved', $3, now()) RETURNING id`,
      [year.id, dept.id, admin.id],
    );
    const [item] = await db.query<{ id: string }[]>(
      "INSERT INTO plan_items (number, plan_position_id, quarter, planned_amount_minor) VALUES ('RJ-2098-D0-1', $1, 1, 5000000) RETURNING id",
      [pos.id],
    );
    purchaseId = (await purchases.start({ plan_item_id: item.id, method: 'e_shop', ...(await startDocs(db)) }, actor)).id as string;
    // force the current stage (2) to be due today
    await db.query("UPDATE purchase_stages SET due_on = (now() AT TIME ZONE 'Asia/Tashkent')::date WHERE purchase_id = $1 AND status = 'current'", [purchaseId]);
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  it('finds the due purchase and runs the reminder job without error', async () => {
    const today = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
    const due = await repo.dueStagePurchases(today);
    expect(due.some((r) => r.id === purchaseId && r.current_stage_no === 2)).toBe(true);

    // the job runs end-to-end; count is 0 here only because the base seed has no XT users
    const sent = await deadlines.notifyDeadlines();
    expect(typeof sent).toBe('number');
    expect(sent).toBeGreaterThanOrEqual(0);
  });
});
