import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { DashboardService } from '../../src/modules/reporting/services/dashboard.service.js';
import { ReportsService } from '../../src/modules/reporting/services/reports.service.js';
import { PlanPositionsService } from '../../src/modules/planning/services/plan-positions.service.js';
import { PlanYearsService } from '../../src/modules/planning/services/plan-years.service.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-09 — reporting at the service layer against real infrastructure: the dashboard (Part B
 * §5c shape + clean-slate figures), the purchases-by-stage report, and department-spend over
 * the `department_spend_v` view — an approved plan position makes a department's `planned` the
 * sum of its approved positions, with nothing committed or spent until purchases exist.
 */
describe('Reporting 09 — dashboard + department spend (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let dashboard: DashboardService;
  let reports: ReportsService;
  let years: PlanYearsService;
  let positions: PlanPositionsService;
  let adId: string;
  let deptId: string;
  const YEAR = 2099;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    dashboard = app.get(DashboardService);
    reports = app.get(ReportsService);
    years = app.get(PlanYearsService);
    positions = app.get(PlanPositionsService);
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    [{ id: deptId }] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  it('dashboard shape + clean-slate figures, and department-spend planned = approved positions', async () => {
    // one approved plan position (estimate 1000, split Q1 600 + Q2 400) for the department
    const year = await years.create({ year: YEAR });
    const pos = await positions.create(
      {
        plan_year_id: year.id,
        department_id: deptId,
        name_uz: 'Hisobot',
        estimated_amount_minor: 1000,
        items: [
          { quarter: 1, planned_amount_minor: 600 },
          { quarter: 2, planned_amount_minor: 400 },
        ],
      },
      adId,
    );
    await positions.approve(pos.id as string, adId);

    // dashboard: the exact Part B §5c keys, and clean-slate figures (purchases truncated)
    const dash = await dashboard.get();
    expect(Object.keys(dash).sort()).toEqual(
      [
        'avg_answer_working_days',
        'issues_past_answer_deadline',
        'issues_solved_this_month',
        'open_issues',
        'paused',
        'plan_by_quarter',
        'purchases_by_stage',
      ].sort(),
    );
    expect(dash.open_issues).toBe(0); // issues cascade-deleted with the purchases
    expect((dash.paused as { purchases: number }).purchases).toBe(0);
    expect(dash.purchases_by_stage).toEqual([]); // no purchases exist
    // plan-by-quarter reflects the approved position's two quarters
    const byQuarter = new Map(
      (dash.plan_by_quarter as { quarter: number; positions: number; purchases: number }[]).map((r) => [r.quarter, r]),
    );
    expect([...byQuarter.keys()].sort()).toEqual([1, 2]);
    expect(byQuarter.get(1)?.positions).toBe(1);
    expect(byQuarter.get(1)?.purchases).toBe(0);

    // the purchases-by-stage report is empty with no active purchases
    expect(await reports.purchasesByStage()).toEqual([]);

    // department-spend: planned = the approved position's estimate; nothing committed/spent, no cap
    const spend = await reports.departmentSpend(YEAR);
    const admin = spend.find((r) => r.slug === 'administratsiya');
    expect(admin).toBeDefined();
    expect(admin?.planned_amount_minor).toBe('1000');
    expect(admin?.committed_amount_minor).toBe('0');
    expect(admin?.spent_amount_minor).toBe('0');
    expect(admin?.cap_amount_minor).toBeNull();
  });
});
