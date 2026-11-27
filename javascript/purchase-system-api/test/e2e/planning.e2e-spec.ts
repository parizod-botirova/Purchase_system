import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { PlanPositionsService } from '../../src/modules/planning/services/plan-positions.service.js';
import { PlanYearsService } from '../../src/modules/planning/services/plan-years.service.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-05 — the annual plan at the service layer against a real database: the plan-year
 * lifecycle (collecting → approved → closed) and the plan-position lifecycle (draft →
 * approved | cancelled), with the state guards and the quarters-sum rule.
 */
describe('Planning 05 — plan years + positions (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let years: PlanYearsService;
  let positions: PlanPositionsService;
  let adId: string;
  let deptId: string;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    years = app.get(PlanYearsService);
    positions = app.get(PlanPositionsService);
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    [{ id: deptId }] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  const position = (planYearId: string, nameUz: string) => ({
    plan_year_id: planYearId,
    department_id: deptId,
    name_uz: nameUz,
    estimated_amount_minor: 1000,
    items: [
      { quarter: 1 as const, planned_amount_minor: 600 },
      { quarter: 2 as const, planned_amount_minor: 400 },
    ],
  });

  it('plan-year lifecycle collecting → approved → closed, with guards', async () => {
    const year = await years.create({ year: 2095 });
    expect(year.status).toBe('collecting');

    await expect(years.close(year.id, adId)).rejects.toMatchObject({ code: ErrorCode.PLAN_YEAR_NOT_APPROVED });
    expect((await years.approve(year.id, adId)).status).toBe('approved');
    await expect(years.approve(year.id, adId)).rejects.toMatchObject({ code: ErrorCode.PLAN_YEAR_NOT_COLLECTING });
    await expect(years.create({ year: 2095 })).rejects.toMatchObject({ code: ErrorCode.PLAN_YEAR_EXISTS });
    expect((await years.close(year.id, adId)).status).toBe('closed');
  });

  it('plan-position lifecycle draft → approved | cancelled, with quarters-sum and state guards', async () => {
    const year = await years.create({ year: 2096 });

    // the four quarters must sum to the estimated amount
    await expect(
      positions.create({ ...position(year.id, 'Xato'), items: [{ quarter: 1, planned_amount_minor: 999 }] }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.QUARTERS_SUM_MISMATCH });

    const pos = await positions.create(position(year.id, 'Noutbuklar'), adId);
    expect(pos.status).toBe('draft');
    expect(String(pos.number)).toMatch(/^RJ-2096-/);

    await expect(positions.cancel(pos.id as string, undefined, adId)).rejects.toMatchObject({ code: ErrorCode.REASON_REQUIRED });
    expect((await positions.approve(pos.id as string, adId)).status).toBe('approved');
    await expect(positions.approve(pos.id as string, adId)).rejects.toMatchObject({ code: ErrorCode.PLAN_POSITION_NOT_DRAFT });

    const pos2 = await positions.create(position(year.id, 'Printerlar'), adId);
    expect((await positions.cancel(pos2.id as string, 'Kerak emas.', adId)).status).toBe('cancelled');

    // an approved year takes unplanned positions: RT-…, approved on entry (decision 2026-11-25)
    await years.approve(year.id, adId);
    const rt = await positions.create({ ...position(year.id, 'Shoshilinch'), quantity: '60 dona' }, adId);
    expect(String(rt.number)).toMatch(/^RT-2096-\d{5}$/);
    expect(rt.status).toBe('approved');
    expect(rt.added_after_approval).toBe(true);
    expect(rt.quantity).toBe('60 dona');
    expect((rt.items as { number: string }[])[0].number).toMatch(/^RT-2096-\d{5}-[1-4]$/);

    // no position may be added to a closed year
    await years.close(year.id, adId);
    await expect(positions.create(position(year.id, 'Kech'), adId)).rejects.toMatchObject({ code: ErrorCode.PLAN_YEAR_CLOSED });
  });
});
