import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { PlanItemDecisionsService } from '../../src/modules/planning/services/plan-item-decisions.service.js';
import { PlanPositionsService } from '../../src/modules/planning/services/plan-positions.service.js';
import { PlanYearsService } from '../../src/modules/planning/services/plan-years.service.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

type Item = { id: string; quarter: number; overdue: boolean; status: string; late_allowed: boolean };

/**
 * FEAT-05 — decisions on overdue plan items (Part B §1a, decision 2026-11-23): an item whose
 * quarter ended without a purchase is overdue; XT proposes continue / move / cancel and BD
 * approves (applied) or rejects (comment required).
 */
describe('Planning 05 — overdue plan item decisions (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let years: PlanYearsService;
  let positions: PlanPositionsService;
  let decisions: PlanItemDecisionsService;
  let adId: string;
  let deptId: string;

  /** Today's year and quarter in company time (Asia/Tashkent). */
  const now = new Date(Date.now() + 5 * 3_600_000);
  const thisYear = now.getUTCFullYear();
  const thisQuarter = Math.floor(now.getUTCMonth() / 3) + 1;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_item_decisions, plan_items, plan_positions, plan_years CASCADE');
    years = app.get(PlanYearsService);
    positions = app.get(PlanPositionsService);
    decisions = app.get(PlanItemDecisionsService);
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    [{ id: deptId }] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  /** An approved (unplanned, RT-…) position in an approved `planYearId`, items 100 tiyin each. */
  const approvedPosition = async (planYearId: string, quarters: number[]) => {
    const pos = await positions.create(
      {
        plan_year_id: planYearId,
        department_id: deptId,
        name_uz: `Pozitsiya ${quarters.join('-')}`,
        estimated_amount_minor: quarters.length * 100,
        items: quarters.map((q) => ({ quarter: q, planned_amount_minor: 100 })),
      },
      adId,
    );
    // positions added to an approved year are unplanned (RT-…) and approved on entry
    expect(pos.status).toBe('approved');
    return pos.id as string;
  };
  const cardItems = async (positionId: string) =>
    (await positions.card(positionId, { id: adId, permissions: ['plan:read'] } as never)).items as Item[];

  it('a past-year item is overdue; continue and cancel are applied only after BD approves', async () => {
    const year = await years.create({ year: thisYear - 3 });
    await years.approve(year.id, adId);
    const posId = await approvedPosition(year.id, [1, 2]);
    const [q1, q2] = await cardItems(posId);
    expect(q1.overdue).toBe(true);
    const startableIds = async () =>
      (
        await positions.list(
          { plan_year_id: year.id, startable: true, sort: 'number', order: 'desc', page: 1, limit: 20 } as never,
          { id: adId, permissions: ['plan:read'] } as never,
        )
      ).items.map((p) => p.id);
    // every item is overdue → nothing to start ("Xarid boshlash" picker)
    expect(await startableIds()).toEqual([]);

    // a past year has no later quarter left: only continue or cancel
    await expect(
      decisions.propose(q1.id, { kind: 'move', target_quarter: 4, comment: 'Keyinroq' }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.PLAN_DECISION_BAD_QUARTER });

    // continue: proposed → still overdue → approved → late start allowed
    const cont = await decisions.propose(q1.id, { kind: 'continue', comment: 'Kechikib bo\'lsa ham kerak' }, adId);
    expect(cont.status).toBe('proposed');
    await expect(
      decisions.propose(q1.id, { kind: 'cancel', comment: 'x' }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.PLAN_DECISION_PENDING });
    expect((await cardItems(posId))[0].overdue).toBe(true);
    expect((await decisions.approve(cont.id, {}, adId)).status).toBe('approved');
    const afterContinue = (await cardItems(posId))[0];
    expect(afterContinue.late_allowed).toBe(true);
    expect(afterContinue.overdue).toBe(false);
    expect(await startableIds()).toEqual([posId]); // continue approved → startable again
    await expect(decisions.approve(cont.id, {}, adId)).rejects.toMatchObject({
      code: ErrorCode.PLAN_DECISION_NOT_PROPOSED,
    });
    await expect(
      decisions.propose(q1.id, { kind: 'cancel', comment: 'x' }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.PLAN_ITEM_NOT_OVERDUE });

    // reject needs a comment and changes nothing
    const rej = await decisions.propose(q2.id, { kind: 'cancel', comment: 'Mablag\' yo\'q' }, adId);
    await expect(decisions.reject(rej.id, {}, adId)).rejects.toMatchObject({ code: ErrorCode.REASON_REQUIRED });
    expect((await decisions.reject(rej.id, { comment: 'Hali kerak' }, adId)).status).toBe('rejected');
    expect((await cardItems(posId))[1].status).toBe('open');

    // cancel: the item's amount leaves the position; the position stays approved (Q1 is open)
    const cancel = await decisions.propose(q2.id, { kind: 'cancel', comment: 'Mablag\' yo\'q' }, adId);
    await decisions.approve(cancel.id, { comment: 'Bekor qilinsin' }, adId);
    const [pos] = await db.query<{ status: string; estimated_amount_minor: string }[]>(
      'SELECT status, estimated_amount_minor::text FROM plan_positions WHERE id = $1',
      [posId],
    );
    expect(pos).toEqual({ status: 'approved', estimated_amount_minor: '100' });
    expect((await cardItems(posId))[1].status).toBe('cancelled');
    expect((await decisions.list({ positionId: posId })).length).toBe(3);
  });

  it('cancelling the last open item cancels the whole position', async () => {
    const year = await years.create({ year: thisYear - 2 });
    await years.approve(year.id, adId);
    const posId = await approvedPosition(year.id, [3]);
    const [item] = await cardItems(posId);
    const d = await decisions.propose(item.id, { kind: 'cancel', comment: 'Kerak emas' }, adId);
    await decisions.approve(d.id, {}, adId);
    const [pos] = await db.query<{ status: string; cancel_reason: string }[]>(
      'SELECT status, cancel_reason FROM plan_positions WHERE id = $1',
      [posId],
    );
    expect(pos).toEqual({ status: 'cancelled', cancel_reason: 'Kerak emas' });
  });

  it('move goes to the current or a later free quarter of the same year', async () => {
    if (thisQuarter === 1) return; // nothing has ended yet this year
    const year = await years.create({ year: thisYear });
    await years.approve(year.id, adId);
    const posId = await approvedPosition(year.id, thisQuarter < 4 ? [1, 4] : [1, 3]);
    const [q1] = await cardItems(posId);
    const taken = thisQuarter < 4 ? 4 : 3;
    expect(q1.overdue).toBe(true);
    // the position's other quarter is taken; a quarter that has ended is not allowed
    await expect(
      decisions.propose(q1.id, { kind: 'move', target_quarter: taken, comment: 'x' }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.PLAN_DECISION_BAD_QUARTER });
    await expect(
      decisions.propose(q1.id, { kind: 'move', target_quarter: thisQuarter - 1, comment: 'x' }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.PLAN_DECISION_BAD_QUARTER });

    const target = [thisQuarter, 4].find((q) => q !== taken)!;
    const d = await decisions.propose(q1.id, { kind: 'move', target_quarter: target, comment: 'Moliya' }, adId);
    await decisions.approve(d.id, {}, adId);
    const moved = (await cardItems(posId)).find((i) => i.id === q1.id)!;
    expect(moved.quarter).toBe(target);
    expect(moved.overdue).toBe(false);
  });
});
