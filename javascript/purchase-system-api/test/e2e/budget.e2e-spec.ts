import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { BudgetsService } from '../../src/modules/budget/services/budgets.service.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-06 — department budgets at the service layer against a real database: the allocated
 * amount is the sum of a department's *approved* plan positions (a draft one is excluded); a
 * cap below the allocated amount raises `over_cap`; the budget code is stored per year.
 */
describe('Budget 06 — department budgets (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let budgets: BudgetsService;
  let adId: string;
  let deptId: string;
  const YEAR = 2094;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    budgets = app.get(BudgetsService);
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    [{ id: deptId }] = await db.query<{ id: string }[]>("SELECT id FROM departments WHERE slug = 'administratsiya'");

    const [year] = await db.query<{ id: string }[]>(
      'INSERT INTO plan_years (year, status, approved_by, approved_at) VALUES ($1, $2, $3, now()) RETURNING id',
      [YEAR, 'approved', adId],
    );
    const insertPos = async (num: string, amount: number, status: string) =>
      db.query(
        `INSERT INTO plan_positions (number, plan_year_id, department_id, name_uz, estimated_amount_minor, status, approved_by, approved_at)
         VALUES ($1, $2, $3, 'Budget test', $4, $5, $6, now())`,
        [num, year.id, deptId, amount, status, adId],
      );
    await insertPos('RJ-2094-00001', 1000, 'approved');
    await insertPos('RJ-2094-00002', 2000, 'approved');
    await insertPos('RJ-2094-00003', 500, 'draft'); // excluded from the allocated sum
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  it('allocated = sum of approved positions; a cap below it flags over_cap; code is stored', async () => {
    const card = await budgets.forDepartment(deptId, YEAR);
    expect(Number(card.allocated_amount_minor)).toBe(3000); // 1000 + 2000, the draft 500 excluded
    expect(card.over_cap).toBe(false);

    const capped = await budgets.setCap(deptId, { year: YEAR, cap_amount_minor: 2000 }, adId);
    expect(capped.over_cap).toBe(true); // cap 2000 < allocated 3000

    const roomy = await budgets.setCap(deptId, { year: YEAR, cap_amount_minor: 5000 }, adId);
    expect(roomy.over_cap).toBe(false);

    const coded = await budgets.setCode(deptId, { year: YEAR, budget_code: 'B-2094-01' }, adId);
    expect(coded.budget_code).toBe('B-2094-01');

    const listed = await budgets.list(YEAR);
    const dept = listed.find((r) => r.department_id === deptId);
    expect(Number(dept?.allocated_amount_minor)).toBe(3000);
  });

  it('refuses a cap on an unknown department', async () => {
    await expect(
      budgets.setCap('00000000-0000-0000-0000-0000000000ff', { year: YEAR, cap_amount_minor: 100 }, adId),
    ).rejects.toMatchObject({ code: ErrorCode.DEPARTMENT_NOT_FOUND });
  });
});
