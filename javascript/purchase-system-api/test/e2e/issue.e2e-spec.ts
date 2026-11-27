import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { IssuesService } from '../../src/modules/issue/services/issues.service.js';
import { PurchasesService } from '../../src/modules/procurement/services/purchases.service.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import type { AuthUser } from '../../src/shared/types/auth.types.js';
import { bootTestApp, startDocs } from '../helpers.js';

/**
 * FEAT-08 — issues and deadline pauses, at the service layer against a real database.
 * Covers the status machine (new → in_progress → answered → closed, and the answered →
 * in_progress "not solved" loop), the raiser-only close guard, the refusal to raise on a
 * stopped purchase, and the deadline-pause open/resume side effects that back it.
 */
describe('Issue 08 — issues + deadline pauses (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let purchases: PurchasesService;
  let issues: IssuesService;
  let actor: AuthUser;
  let activeId: string;
  let stoppedId: string;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    purchases = app.get(PurchasesService);
    issues = app.get(IssuesService);

    const [admin] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    const [dept] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");
    actor = {
      id: admin.id,
      session_id: '00000000-0000-0000-0000-0000000000aa',
      must_change_password: false,
      permissions: ['purchases:create', 'purchases:read', 'purchases:stop'],
    };
    const [year] = await db.query<{ id: string }[]>(
      "INSERT INTO plan_years (year, status, approved_by, approved_at) VALUES (2097, 'approved', $1, now()) RETURNING id",
      [admin.id],
    );
    const items: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      const [pos] = await db.query<{ id: string }[]>(
        `INSERT INTO plan_positions (number, plan_year_id, department_id, name_uz, estimated_amount_minor, status, approved_by, approved_at)
         VALUES ($1, $2, $3, 'Issue test position', 5000000, 'approved', $4, now()) RETURNING id`,
        [`RJ-2097-I${i}`, year.id, dept.id, admin.id],
      );
      const [item] = await db.query<{ id: string }[]>(
        'INSERT INTO plan_items (number, plan_position_id, quarter, planned_amount_minor) VALUES ($1, $2, 1, 5000000) RETURNING id',
        [`RJ-2097-I${i}-1`, pos.id],
      );
      items.push(item.id);
    }
    activeId = (await purchases.start({ plan_item_id: items[0], method: 'e_shop', ...(await startDocs(db)) }, actor)).id as string;
    stoppedId = (await purchases.start({ plan_item_id: items[1], method: 'e_shop', ...(await startDocs(db)) }, actor)).id as string;
    const version = (await purchases.detailById(stoppedId)).version as number;
    await purchases.stop(stoppedId, { version, reason: 'Demo uchun to‘xtatildi.' }, actor);
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  const openPauses = async (issueId: string): Promise<number> => {
    const rows = await db.query<{ c: number }[]>(
      'SELECT count(*)::int AS c FROM deadline_pauses WHERE issue_id = $1 AND resumed_at IS NULL',
      [issueId],
    );
    return rows[0].c;
  };

  it('runs new → in_progress → answered → closed, pausing and resuming the deadline', async () => {
    const raised = await issues.raise(activeId, { type: 'price', problem: 'Narx bozor narxidan yuqori.' }, actor.id);
    const id = raised.id as string;
    expect(raised.status).toBe('new');
    expect(String(raised.number)).toMatch(/^MU-/);
    expect(await openPauses(id)).toBe(1); // raising opened a deadline pause

    expect((await issues.pick(id, actor.id)).status).toBe('in_progress');
    await expect(issues.pick(id, actor.id)).rejects.toMatchObject({ code: ErrorCode.ISSUE_ALREADY_PICKED });

    expect((await issues.answer(id, { solution: 'Narx qayta kelishildi.' }, actor.id)).status).toBe('answered');
    expect(await openPauses(id)).toBe(0); // answering resumed the pause

    // "not solved" requires a comment and reopens the issue, pausing again
    await expect(issues.close(id, { resolved: false }, actor.id)).rejects.toMatchObject({ code: ErrorCode.COMMENT_REQUIRED });
    expect((await issues.close(id, { resolved: false, feedback: 'Yechim yetarli emas.' }, actor.id)).status).toBe('in_progress');
    expect(await openPauses(id)).toBe(1);

    await issues.answer(id, { solution: 'Qayta kelishildi.' }, actor.id);
    expect((await issues.close(id, { resolved: true }, actor.id)).status).toBe('closed');
  });

  it('refuses to raise an issue on a stopped purchase', async () => {
    await expect(
      issues.raise(stoppedId, { type: 'other', problem: 'Nimadir.' }, actor.id),
    ).rejects.toMatchObject({ code: ErrorCode.ISSUE_PURCHASE_CLOSED });
  });

  it('only the raiser may close the issue', async () => {
    const raised = await issues.raise(activeId, { type: 'document', problem: 'Hujjat yetishmayapti.' }, actor.id);
    const id = raised.id as string;
    await issues.pick(id, actor.id);
    await issues.answer(id, { solution: "Hujjat qo‘shildi." }, actor.id);
    await expect(
      issues.close(id, { resolved: true }, '00000000-0000-0000-0000-0000000000ff'),
    ).rejects.toMatchObject({ code: ErrorCode.NOT_ISSUE_RAISER });
  });
});
