import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { EntityManager } from 'typeorm';
import { createDataSource } from '@configs/database.js';
import { hashPassword } from '@shared/utils/bcrypt.js';

/**
 * Dev CLI: fill the database with a large, realistic demo dataset so the whole app shows
 * populated — users across every role, departments & positions, a 2026 annual plan, budgets,
 * many purchases spread across all 10 stages and statuses, and issues — plus the rows the
 * real workflow leaves behind: audit-log events (`domain_events`, already marked published so
 * the outbox sweeper never replays them), in-app notifications, issue deadline pauses,
 * document/attachment metadata (`files` rows under `demo/` with no stored bytes, so downloads
 * return not-found) and user delegations. Development only.
 *
 *   node dist/database/seed-demo-data.js [--reset] [--purchases N] [--users N] [--issues N]
 *   pnpm db:seed:demo-data -- --reset --purchases 1000
 *
 * Without --reset it refuses to run when demo data already exists (guards on the `xaridlar`
 * department). --reset wipes the plan/purchase/issue/budget tables, notifications, delegations,
 * the demo files and the business-aggregate audit events (keeping users, departments and the
 * base admin) and regenerates at the requested scale. Demo users sign in with the
 * password `Demo12345`. All work runs in one transaction.
 */

const DEMO_PASSWORD = 'Demo12345';
const YEAR = 2026;
const PAD = (v: number, n: number) => String(v).padStart(n, '0');

const NORMS = [1, 3, 2, 3, 3, 5, 2, 5, 3, 3];
const sumNorms = (upto: number) => NORMS.slice(0, upto).reduce((a, b) => a + b, 0);
const rint = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const minDate = (a: Date, b: Date) => (a < b ? a : b);
/** Mon–Fri days in (from, to]; ignores holidays — close enough for demo pause lengths. */
function weekdaysBetween(from: Date, to: Date): number {
  let n = 0;
  for (let d = addDays(from, 1); d <= to; d = addDays(d, 1)) if (d.getDay() % 6 !== 0) n++;
  return n;
}

// Required documents per stage (mirrors the `stage_required_documents` seed), with the role
// that uploads them and a Latin file-name stem.
const DOCUMENTS: Array<{ kind: string; stage: number; role: string; stem: string; copies: number }> = [
  { kind: 'report', stage: 1, role: 'procurement_officer', stem: 'hisobot', copies: 1 },
  { kind: 'specification', stage: 1, role: 'procurement_officer', stem: 'spetsifikatsiya', copies: 1 },
  { kind: 'price_reference', stage: 2, role: 'procurement_officer', stem: 'narx_manbai', copies: 3 },
  { kind: 'contract', stage: 5, role: 'procurement_officer', stem: 'shartnoma', copies: 1 },
  { kind: 'power_of_attorney', stage: 8, role: 'facility_manager', stem: 'ishonchnoma', copies: 1 },
  { kind: 'invoice', stage: 9, role: 'accountant', stem: 'hisob_faktura', copies: 1 },
];

// Notification kinds each role receives (AGENTS.md Part B §5b).
const NOTIFY_KINDS: Record<string, string[]> = {
  procurement_officer: ['step_assigned', 'purchase_returned', 'issue_raised', 'deadline_soon', 'deadline_passed'],
  economist: ['step_assigned', 'deadline_soon', 'deadline_passed', 'issue_answered'],
  accountant: ['step_assigned', 'deadline_soon', 'deadline_passed', 'issue_answered'],
  lawyer: ['step_assigned', 'deadline_soon', 'deadline_passed', 'issue_answered'],
  facility_manager: ['step_assigned', 'deadline_soon', 'deadline_passed', 'issue_answered'],
  department_head: ['issue_answered'],
};

const DELEGATION_REASONS = ['Mehnat ta’tili', 'Xizmat safari', 'Kasallik varaqasi', 'O‘qish (malaka oshirish)'];

interface Args {
  reset: boolean;
  purchases: number;
  users: number;
  issues: number;
}
function parseArgs(argv: string[]): Args {
  const o: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--reset') o.reset = true;
    else if (a === '--purchases') o.purchases = argv[++i];
    else if (a === '--users') o.users = argv[++i];
    else if (a === '--issues') o.issues = argv[++i];
  }
  const purchases = Number(o.purchases ?? 1000);
  return {
    reset: Boolean(o.reset),
    purchases,
    users: Number(o.users ?? 120),
    issues: Number(o.issues ?? Math.round(purchases * 0.15)),
  };
}

const CHECKPOINTS: Array<{ code: string; stage: number; role: string }> = [
  { code: 'references_submitted', stage: 2, role: 'procurement_officer' },
  { code: 'lot_available', stage: 3, role: 'procurement_officer' },
  { code: 'lot_applied', stage: 3, role: 'procurement_officer' },
  { code: 'deposit_sent', stage: 4, role: 'accountant' },
  { code: 'winner_determined', stage: 4, role: 'procurement_officer' },
  { code: 'legal_review', stage: 5, role: 'lawyer' },
  { code: 'contract_uploaded', stage: 5, role: 'procurement_officer' },
  { code: 'contract_account_closed', stage: 6, role: 'accountant' },
  { code: 'goods_arrived', stage: 8, role: 'facility_manager' },
  { code: 'goods_compliant', stage: 8, role: 'facility_manager' },
  { code: 'invoice_closed', stage: 9, role: 'accountant' },
  { code: 'purchase_completed', stage: 10, role: 'procurement_officer' },
];

const DEPARTMENTS: Array<{ slug: string; uz: string; ru: string; en: string }> = [
  { slug: 'rahbariyat', uz: 'Rahbariyat', ru: 'Руководство', en: 'Management' },
  { slug: 'axborot-xavfsizligi', uz: 'Axborot xavfsizligi bo‘limi', ru: 'Отдел информационной безопасности', en: 'Information Security' },
  { slug: 'dasturiy-taminot', uz: 'Dasturiy ta’minot bo‘limi', ru: 'Отдел разработки ПО', en: 'Software Development' },
  { slug: 'data-markaz', uz: 'Ma’lumotlar markazi', ru: 'Дата-центр', en: 'Data Center' },
  { slug: 'tarmoq-infratuzilma', uz: 'Tarmoq va infratuzilma bo‘limi', ru: 'Сети и инфраструктура', en: 'Network & Infrastructure' },
  { slug: 'moliya', uz: 'Moliya bo‘limi', ru: 'Финансовый отдел', en: 'Finance' },
  { slug: 'yuridik', uz: 'Yuridik bo‘lim', ru: 'Юридический отдел', en: 'Legal' },
  { slug: 'kadrlar', uz: 'Kadrlar bo‘limi', ru: 'Отдел кадров', en: 'Human Resources' },
  { slug: 'xaridlar', uz: 'Xaridlar bo‘limi', ru: 'Отдел закупок', en: 'Procurement' },
  { slug: 'xojalik', uz: 'Xo‘jalik bo‘limi', ru: 'Хозяйственный отдел', en: 'Facilities' },
  { slug: 'ichki-nazorat', uz: 'Ichki nazorat bo‘limi', ru: 'Отдел внутреннего контроля', en: 'Internal Control' },
];

const LAST = ['Karimov', 'Abdullayev', 'Yusupov', 'Islomov', 'Toshmatov', 'Qodirov', 'Saidov', 'Rahmonov', 'Nazarov', 'Komilov', 'Sobirov', 'Tursunov', 'Normatov', 'Qosimov', 'Mirzayev', 'Ergashev', 'Ismoilov', 'Rahimov', 'Sultonov', 'Jalolov', 'Xolmatov', 'Yoqubov', 'Umarov', 'Hamidov', 'Bekmurodov', 'Aliyev', 'Validov', 'Ziyodov', 'Sharipov', 'Oripov'];
const FIRST_M = ['Jasur', 'Bekzod', 'Alisher', 'Jamshid', 'Ulug‘bek', 'Sherzod', 'Akmal', 'Bahrom', 'Rustam', 'Shavkat', 'Doniyor', 'Oybek', 'Sardor', 'Sanjar', 'Aziz', 'Farrux', 'Kamron', 'Islom', 'Temur', 'Bobur'];
const FIRST_F = ['Nodira', 'Kamola', 'Malika', 'Zarina', 'Gulnora', 'Feruza', 'Dilnoza', 'Sevara', 'Nilufar', 'Shahnoza', 'Madina', 'Zebo', 'Gavhar', 'Oydin', 'Laylo', 'Nargiza', 'Dilfuza', 'Munisa', 'Charos', 'Sitora'];
const MID = ['Olim', 'Baxtiyor', 'Shavkat', 'Farhod', 'Akmal', 'Sobir', 'Davron', 'Zafar', 'Qahramon', 'Shuhrat', 'Erkin', 'Jamshid', 'Anvar', 'Rustam', 'Botir', 'Karim', 'Oybek', 'Alisher'];

const SUBJECTS = [
  'Serverlar va saqlash tizimlari', 'Antivirus litsenziyalari', 'Tarmoq kommutatorlari',
  'UPS va batareyalar', 'Dasturiy ta’minot obunasi', 'Ofis mebeli', 'Xodimlar kompyuterlari',
  'Yong‘in o‘chirish tizimi', 'Kriptografik modullar', 'Strukturali kabel tizimi',
  'Videokuzatuv tizimi', 'Kirish nazorati tizimi', 'Printerlar va skanerlar', 'Konditsionerlar',
  'Server shkaflari', 'Operatsion tizim litsenziyalari', 'Ma’lumotlar bazasi litsenziyalari',
  'Bulutli infratuzilma', 'Elektr ta’minoti ishlari', 'Telefoniya tizimi',
];
const BRANDS = ['Dell', 'HP', 'Cisco', 'Lenovo', 'APC', 'Fortinet', 'Veeam', 'Microsoft', 'Huawei', 'Eaton', 'Kaspersky', 'Oracle'];

// Operational roles that random specialists are drawn from.
const SPECIALIST_ROLES = [
  'procurement_officer', 'procurement_officer', 'procurement_officer', 'economist', 'accountant',
  'accountant', 'lawyer', 'facility_manager', 'compliance_officer', 'internal_auditor',
];

type Row = Record<string, unknown>;
async function one(tx: EntityManager, sql: string, params: unknown[] = []): Promise<Row> {
  const rows = (await tx.query(sql, params)) as Row[];
  return rows[0];
}
/** Multi-row insert: rows is an array of value tuples matching cols. */
async function bulk(tx: EntityManager, table: string, cols: string[], rows: unknown[][]): Promise<void> {
  if (!rows.length) return;
  const params: unknown[] = [];
  const tuples = rows.map(
    (r) => '(' + r.map((v) => (params.push(v), `$${params.length}`)).join(', ') + ')',
  );
  await tx.query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES ${tuples.join(', ')}`, params);
}
/** `bulk` in chunks, keeping each statement well under Postgres' 65 535-parameter limit. */
async function bulkChunked(tx: EntityManager, table: string, cols: string[], rows: unknown[][]): Promise<void> {
  const size = Math.max(1, Math.floor(30_000 / cols.length));
  for (let i = 0; i < rows.length; i += size) await bulk(tx, table, cols, rows.slice(i, i + size));
}
async function seqNext(tx: EntityManager, prefix: string, year: number): Promise<number> {
  const r = await one(
    tx,
    `INSERT INTO sequences (prefix, year, last_value) VALUES ($1, $2, 1)
     ON CONFLICT (prefix, year) DO UPDATE SET last_value = sequences.last_value + 1
     RETURNING last_value`,
    [prefix, year],
  );
  return Number(r.last_value);
}

async function resetBusinessData(tx: EntityManager): Promise<void> {
  const tables = [
    'deadline_pauses', 'issue_attachments', 'issue_messages', 'issues',
    'purchase_comments', 'purchase_documents', 'purchase_closures', 'purchase_deliveries',
    'exchange_transactions', 'purchase_contracts', 'purchase_allocations',
    'purchase_status_history', 'purchase_checkpoints', 'purchase_stages', 'purchases',
    'plan_items', 'plan_positions', 'department_budget_caps', 'plan_years',
  ];
  for (const t of tables) await tx.query(`DELETE FROM ${t}`);
  await tx.query(`DELETE FROM notifications`);
  await tx.query(`DELETE FROM user_delegations`);
  await tx.query(`DELETE FROM files WHERE storage_key LIKE 'demo/%'`);
  // Events of the wiped aggregates point at rows that no longer exist; identity/organization
  // events (sign-ins, users, roles, departments) are kept.
  await tx.query(
    `DELETE FROM domain_events
      WHERE aggregate IN ('purchase', 'issue', 'deadline', 'plan_position', 'plan_year', 'delegation', 'budget')`,
  );
}

async function seed(tx: EntityManager, args: Args): Promise<string> {
  const demoExists =
    ((await tx.query(`SELECT 1 FROM departments WHERE slug = 'xaridlar'`)) as Row[]).length > 0;
  if (demoExists && !args.reset) return 'already-seeded';
  if (args.reset) await resetBusinessData(tx);

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const roleRows = (await tx.query(`SELECT id, code, id_prefix FROM roles`)) as Array<{
    id: string;
    code: string;
    id_prefix: string;
  }>;
  const roleByCode = new Map(roleRows.map((r) => [r.code, r]));
  const ptRows = (await tx.query(`SELECT id, code FROM position_types`)) as Array<{ id: string; code: string }>;
  const ptByCode = new Map(ptRows.map((p) => [p.code, p.id]));
  const headType = ptByCode.get('head')!;
  const specType = ptByCode.get('specialist')!;

  // Departments: reuse existing demo departments, else create them.
  const deptId = new Map<string, string>();
  for (const d of DEPARTMENTS) {
    const existing = (await tx.query(`SELECT id FROM departments WHERE slug = $1`, [d.slug])) as Row[];
    if (existing.length) {
      deptId.set(d.slug, existing[0].id as string);
    } else {
      const r = await one(
        tx,
        `INSERT INTO departments (slug, name_uz, name_ru, name_en) VALUES ($1, $2, $3, $4) RETURNING id`,
        [d.slug, d.uz, d.ru, d.en],
      );
      deptId.set(d.slug, r.id as string);
    }
  }
  const deptSlugs = [...deptId.keys()].filter((s) => s !== 'rahbariyat');

  async function makeUser(roleCode: string, dept: string, head: boolean): Promise<string> {
    const role = roleByCode.get(roleCode)!;
    const female = Math.random() < 0.4;
    const last = pick(LAST) + (female ? 'a' : '');
    const first = pick(female ? FIRST_F : FIRST_M);
    const middle = pick(MID) + (female ? 'ovna' : 'ovich');
    const position = await one(
      tx,
      `INSERT INTO positions (department_id, position_type_id, name_uz, name_ru, name_en, is_head)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      head
        ? [deptId.get(dept), headType, 'Bo‘lim boshlig‘i', 'Начальник отдела', 'Department head', true]
        : [deptId.get(dept), specType, 'Mutaxassis', 'Специалист', 'Specialist', false],
    );
    const seq = await seqNext(tx, role.id_prefix, 0);
    const number = `${role.id_prefix}-${PAD(seq, 5)}`;
    const user = await one(
      tx,
      `INSERT INTO users (number, status, position_id) VALUES ($1, 'active', $2) RETURNING id`,
      [number, position.id],
    );
    const email = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + seq + '@unicon.uz';
    await tx.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)`, [user.id, role.id]);
    await tx.query(
      `INSERT INTO user_profiles (user_id, last_name, first_name, middle_name, email)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, last, first, middle, email],
    );
    await tx.query(`INSERT INTO user_settings (user_id, locale) VALUES ($1, 'uz')`, [user.id]);
    await tx.query(
      `INSERT INTO user_security (user_id, password_hash, must_change_password) VALUES ($1, $2, false)`,
      [user.id, passwordHash],
    );
    return user.id as string;
  }

  // Ensure a CEO + one head per department exists (only when missing), then top up specialists.
  const existingCount = Number(
    ((await tx.query(`SELECT count(*)::int AS c FROM users WHERE number <> 'AD-00001'`)) as Row[])[0].c,
  );
  if (existingCount === 0) {
    await makeUser('ceo', 'rahbariyat', true);
    for (const slug of deptSlugs) await makeUser('department_head', slug, true);
  }
  let made = 0;
  while (existingCount + made < args.users) {
    await makeUser(pick(SPECIALIST_ROLES), pick(deptSlugs), false);
    made++;
  }

  // Representative user per role (for authorship / checkpoint marking).
  const roleUsers = (await tx.query(
    `SELECT r.code, array_agg(u.id) AS ids
       FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
      GROUP BY r.code`,
  )) as Array<{ code: string; ids: string[] }>;
  const repByRole = new Map(roleUsers.map((r) => [r.code, r.ids]));
  const rep = (code: string) => repByRole.get(code)?.[0] ?? null;
  const xt = rep('procurement_officer')!;
  const iq = rep('economist');
  const ceo = rep('ceo');
  const ownerFor = (code: string) => rep(CHECKPOINTS.find((c) => c.code === code)!.role) ?? xt;

  // Rows collected while generating, inserted in bulk at the end (files before the tables that
  // reference them). Audit events carry the same aggregate/name/payload as the live services.
  const events: unknown[][] = [];
  const event = (aggregate: string, name: string, payload: Record<string, unknown>, at: Date) => {
    const iso = at.toISOString();
    events.push([aggregate, name, JSON.stringify(payload), iso, iso]);
  };
  const files: unknown[][] = [];
  const purchaseDocs: unknown[][] = [];
  const issueAttachments: unknown[][] = [];
  const addFile = (key: string, name: string, uploader: string | null, at: Date): string => {
    const id = randomUUID();
    files.push([id, key, name, 'application/pdf', rint(40, 900) * 1024, randomBytes(32).toString('hex'), uploader, at.toISOString()]);
    return id;
  };

  // Plan years.
  await tx.query(`INSERT INTO plan_years (year, status, closed_at) VALUES (2025, 'closed', now())`);
  const planYear = await one(
    tx,
    `INSERT INTO plan_years (year, status, approved_by, approved_at) VALUES ($1, 'approved', $2, now()) RETURNING id`,
    [YEAR, ceo],
  );
  await tx.query(`INSERT INTO plan_years (year, status) VALUES (2027, 'collecting')`);
  const planApprovedAt = new Date(YEAR - 1, 11, 20, 11, 0);
  event('plan_year', 'PlanYearApproved', { plan_year_id: planYear.id, approved_by: ceo }, planApprovedAt);

  // Plan positions (one quarterly item each). More positions than purchases → some stay unpurchased.
  const positionCount = Math.ceil(args.purchases * 1.15);
  const itemPool: Array<{ id: string; dept: string; subject: string; amount: number }> = [];
  for (let i = 0; i < positionCount; i++) {
    const dept = pick(deptSlugs);
    const subject = `${pick(SUBJECTS)} — ${pick(BRANDS)}`;
    const amount = rint(50, 2000) * 1_000_000 * 100; // 50M–2B so'm, in tiyin
    const pseq = await seqNext(tx, 'RJ', YEAR);
    const number = `RJ-${YEAR}-${PAD(pseq, 5)}`;
    const pos = await one(
      tx,
      `INSERT INTO plan_positions
         (number, plan_year_id, department_id, name_uz, estimated_amount_minor, status,
          created_by, approved_by, approved_at)
       VALUES ($1, $2, $3, $4, $5, 'approved', $6, $7, now()) RETURNING id`,
      [number, planYear.id, deptId.get(dept), subject, amount, xt, ceo],
    );
    const quarter = rint(1, 4);
    const item = await one(
      tx,
      `INSERT INTO plan_items (number, plan_position_id, quarter, planned_amount_minor)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [`${number}-${quarter}`, pos.id, quarter, amount],
    );
    itemPool.push({ id: item.id as string, dept, subject, amount });
    const proposedAt = new Date(YEAR - 1, 8 + rint(0, 1), rint(1, 28), rint(9, 17), rint(0, 59));
    event('plan_position', 'PlanPositionCreated', { plan_position_id: pos.id, created_by: xt }, proposedAt);
    event('plan_position', 'PlanPositionApproved', { plan_position_id: pos.id, approved_by: ceo }, planApprovedAt);
  }

  // Budget caps per department.
  for (const slug of deptSlugs) {
    await tx.query(
      `INSERT INTO department_budget_caps (department_id, year, cap_amount_minor, budget_code, set_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (department_id, year) DO NOTHING`,
      [deptId.get(slug), YEAR, rint(2000, 8000) * 1_000_000 * 100, `BUD-${YEAR}-${slug.slice(0, 3).toUpperCase()}`, iq],
    );
  }

  const today = new Date();
  const purchaseIds: string[] = [];
  const activeByStage: Array<{ id: string; stage: number }> = [];

  for (let i = 0; i < args.purchases; i++) {
    const item = itemPool[i];
    // started between early Jan and ~5 days ago, so a realistic spread (some overdue).
    const started = addDays(new Date(YEAR, 0, 5), rint(0, 305));
    if (started > addDays(today, -2)) started.setTime(addDays(today, -rint(2, 40)).getTime());

    const roll = Math.random();
    let status: 'active' | 'returned' | 'stopped' | 'completed';
    let current: number;
    if (roll < 0.12) {
      status = 'completed';
      current = 10;
    } else if (roll < 0.17) {
      status = 'stopped';
      current = rint(2, 6);
    } else if (roll < 0.23) {
      status = 'returned';
      current = 2;
    } else {
      status = 'active';
      current = rint(2, 10);
    }
    const completed = status === 'completed';
    const doneThrough = completed ? 10 : current - 1;
    const method = Math.random() < 0.5 ? 'e_shop' : 'auction';

    const pseq = await seqNext(tx, 'XR', YEAR);
    const number = `XR-${YEAR}-${PAD(pseq, 6)}`;
    const overallDue = addDays(started, sumNorms(10));
    const purchase = await one(
      tx,
      `INSERT INTO purchases
         (number, plan_item_id, department_id, method, status, current_stage_no, overall_due_on,
          started_by, started_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [number, item.id, deptId.get(item.dept), method, status, current, isoDate(overallDue), xt, started.toISOString()],
    );
    const pid = purchase.id as string;
    purchaseIds.push(pid);
    if (status === 'active') activeByStage.push({ id: pid, stage: current });

    // Stage rows (bulk).
    const stageRows: unknown[][] = [];
    for (let n = 1; n <= 10; n++) {
      const stageStart = addDays(started, sumNorms(n - 1));
      const stageDue = addDays(started, sumNorms(n));
      let st: 'pending' | 'current' | 'done' = 'pending';
      if (completed || n <= doneThrough) st = 'done';
      else if (n === current) st = 'current';
      stageRows.push([
        pid, n, st, isoDate(stageDue),
        st === 'pending' ? null : stageStart.toISOString(),
        st === 'done' ? stageDue.toISOString() : null,
      ]);
    }
    await bulk(tx, 'purchase_stages', ['purchase_id', 'stage_no', 'status', 'due_on', 'started_at', 'done_at'], stageRows);

    // Checkpoints for done stages (bulk).
    const cpRows = CHECKPOINTS.filter((c) => c.stage <= doneThrough).map((c) => [
      pid, c.code, ownerFor(c.code), addDays(started, sumNorms(c.stage)).toISOString(),
    ]);
    await bulk(tx, 'purchase_checkpoints', ['purchase_id', 'checkpoint_code', 'marked_by', 'marked_at'], cpRows);

    // Status history.
    const hist: unknown[][] = [[pid, 'active', xt, started.toISOString(), null]];
    if (status === 'returned') hist.push([pid, 'returned', iq, new Date().toISOString(), 'Narx manbalari qayta ko‘rib chiqilsin']);
    if (status === 'stopped') hist.push([pid, 'stopped', xt, new Date().toISOString(), 'Ehtiyoj bekor qilindi']);
    if (completed) hist.push([pid, 'completed', xt, addDays(started, sumNorms(10)).toISOString(), null]);
    await bulk(tx, 'purchase_status_history', ['purchase_id', 'status', 'changed_by', 'changed_at', 'reason'], hist);

    // Money.
    const maxPrice = item.amount;
    const referencePrice = Math.round(maxPrice * 0.98);
    const contractPrice = Math.round(maxPrice * (0.82 + Math.random() * 0.12));
    const deposit = Math.round(contractPrice * 0.05);
    const commission = Math.round(contractPrice * 0.01);
    const refund = deposit - commission;
    const stage2Done = doneThrough >= 2;
    await tx.query(
      `INSERT INTO purchase_allocations
         (purchase_id, reference_price_minor, budget_code, max_price_minor, financing, approved_at, approved_by)
       VALUES ($1, $2, $3, $4, 'own_funds', $5, $6)`,
      [
        pid, referencePrice,
        stage2Done ? `BUD-${YEAR}-${item.dept.slice(0, 3).toUpperCase()}` : null,
        stage2Done ? maxPrice : null,
        stage2Done ? addDays(started, sumNorms(2)).toISOString() : null,
        stage2Done ? iq : null,
      ],
    );
    if (doneThrough >= 4) {
      const stage5Done = doneThrough >= 5;
      await tx.query(
        `INSERT INTO purchase_contracts (purchase_id, contract_price_minor, resolution_date, payment_term_days)
         VALUES ($1, $2, $3, $4)`,
        [pid, contractPrice, stage5Done ? isoDate(addDays(started, sumNorms(5))) : null, stage5Done ? pick([10, 14, 20, 30]) : null],
      );
    }
    const ex: unknown[][] = [];
    if (doneThrough >= 4) ex.push([pid, 'deposit', deposit, rep('accountant'), addDays(started, sumNorms(4)).toISOString()]);
    if (doneThrough >= 6) {
      ex.push([pid, 'payment', contractPrice, rep('accountant'), addDays(started, sumNorms(6)).toISOString()]);
      ex.push([pid, 'commission', commission, rep('accountant'), addDays(started, sumNorms(6)).toISOString()]);
    }
    if (completed) ex.push([pid, 'refund', refund, rep('accountant'), new Date().toISOString()]);
    await bulk(tx, 'exchange_transactions', ['purchase_id', 'kind', 'amount_minor', 'recorded_by', 'created_at'], ex);

    if (doneThrough >= 7) {
      const arrived = doneThrough >= 8;
      await tx.query(
        `INSERT INTO purchase_deliveries (purchase_id, delivery_due_date, goods_arrived_at, goods_compliant)
         VALUES ($1, $2, $3, $4)`,
        [pid, isoDate(addDays(started, sumNorms(7) + 10)), arrived ? addDays(started, sumNorms(8)).toISOString() : null, arrived ? true : null],
      );
    }
    if (completed)
      await tx.query(
        `INSERT INTO purchase_closures (purchase_id, report_status, commission_minor, refund_minor, completed_at, completed_by)
         VALUES ($1, 'fully_closed', $2, $3, $4, $5)`,
        [pid, commission, refund, addDays(started, sumNorms(10)).toISOString(), xt],
      );
    const comment = await one(
      tx,
      `INSERT INTO purchase_comments (purchase_id, stage_no, body, author_id, created_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [pid, current, `${item.subject} bo‘yicha jarayon ${current}-bosqichda.`, xt, started.toISOString()],
    );

    // Audit trail of what happened so far, in the order the live services emit it.
    const stageAt = (n: number) => addDays(started, sumNorms(n));
    event('purchase', 'PurchaseStarted', { purchase_id: pid }, started);
    event('purchase', 'PurchaseCommented', { purchase_id: pid, comment_id: comment.id }, started);
    for (const c of CHECKPOINTS.filter((cp) => cp.stage <= doneThrough))
      event('purchase', 'CheckpointMarked', { purchase_id: pid, checkpoint_code: c.code }, stageAt(c.stage));
    if (stage2Done) event('purchase', 'PurchaseApproved', { purchase_id: pid }, stageAt(2));
    for (const e of ex) event('purchase', 'ExchangeRecorded', { purchase_id: pid, kind: e[1] }, new Date(e[4] as string));
    if (doneThrough >= 4) event('purchase', 'ContractPriceSet', { purchase_id: pid }, stageAt(4));
    if (doneThrough >= 7) event('purchase', 'DeliveryDateSet', { purchase_id: pid }, stageAt(7));
    if (doneThrough >= 8) event('purchase', 'GoodsStatusSet', { purchase_id: pid, compliant: true }, stageAt(8));
    const lastStarted = completed ? 10 : current;
    for (let n = 2; n <= lastStarted; n++)
      event('purchase', 'StageAdvanced', { purchase_id: pid, stage_no: n }, stageAt(n - 1));
    if (status === 'returned') event('purchase', 'PurchaseReturned', { purchase_id: pid }, today);
    if (status === 'stopped') event('purchase', 'PurchaseStopped', { purchase_id: pid }, today);
    if (completed) event('purchase', 'PurchaseCompleted', { purchase_id: pid }, stageAt(10));

    // Required documents of every stage reached (metadata only — no bytes in storage).
    for (const d of DOCUMENTS) {
      if (d.stage > Math.max(1, doneThrough)) continue;
      const uploader = rep(d.role) ?? xt;
      const at = addDays(started, sumNorms(d.stage - 1));
      for (let c = 1; c <= d.copies; c++) {
        const suffix = d.copies > 1 ? `_${c}` : '';
        const fileId = addFile(`demo/purchases/${pid}/${randomUUID()}.pdf`, `${d.stem}${suffix}_${number}.pdf`, uploader, at);
        const docId = randomUUID();
        purchaseDocs.push([docId, pid, d.kind, fileId, uploader, at.toISOString()]);
        event('purchase', 'DocumentAttached', { purchase_id: pid, document_id: docId }, at);
      }
      if (d.kind === 'contract') event('purchase', 'ContractUploaded', { purchase_id: pid }, at);
    }
  }

  // Issues on random purchases.
  const types = ['price', 'document', 'deadline', 'other'];
  const statuses = ['new', 'in_progress', 'answered', 'closed'];
  const raiserRoles = ['department_head', 'economist', 'accountant', 'lawyer', 'facility_manager'];
  const issueTotal = Math.min(args.issues, purchaseIds.length);
  // Open issues only sit on active purchases (Part B §3: none on stopped/completed ones).
  const activeIds = activeByStage.map((a) => a.id);
  const pauses: unknown[][] = [];
  const seededIssues: Array<{ id: string; number: string; purchaseId: string; raiser: string; answeredAt: Date | null }> = [];
  for (let i = 0; i < issueTotal; i++) {
    const status = pick(statuses);
    const open = status === 'new' || status === 'in_progress';
    const pid = open && activeIds.length ? pick(activeIds) : pick(purchaseIds);
    const type = pick(types);
    const stageNo = rint(2, 9);
    const raiser = rep(pick(raiserRoles)) ?? xt;
    const iseq = await seqNext(tx, 'MU', YEAR);
    const number = `MU-${YEAR}-${PAD(iseq, 5)}`;
    const raisedAt = addDays(today, -rint(1, 25));
    raisedAt.setHours(rint(9, 17), rint(0, 59));
    const pickedAt = status === 'new' ? null : minDate(addDays(raisedAt, rint(0, 1)), today);
    const answered = status === 'answered' || status === 'closed';
    const answeredAt = answered ? minDate(addDays(raisedAt, rint(1, 5)), today) : null;
    const closedAt = status === 'closed' && answeredAt ? minDate(addDays(answeredAt, rint(0, 2)), today) : null;
    const issue = await one(
      tx,
      `INSERT INTO issues
         (number, purchase_id, stage_no, type, status, raised_by, raised_at, response_due_on, picked_by,
          picked_at, answered_at, closed_at, resolved)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
      [
        number, pid, stageNo, type, status, raiser, raisedAt.toISOString(), isoDate(addDays(raisedAt, 3)),
        pickedAt ? xt : null, pickedAt?.toISOString() ?? null,
        answeredAt?.toISOString() ?? null, closedAt?.toISOString() ?? null,
        closedAt ? Math.random() < 0.8 : null,
      ],
    );
    const iid = issue.id as string;
    const problem = await one(
      tx,
      `INSERT INTO issue_messages (issue_id, kind, body, author_id, created_at) VALUES ($1, 'problem', $2, $3, $4) RETURNING id`,
      [iid, 'Bosqichda muammo aniqlandi, ko‘rib chiqish so‘raladi.', raiser, raisedAt.toISOString()],
    );
    if (answeredAt)
      await tx.query(
        `INSERT INTO issue_messages (issue_id, kind, body, author_id, created_at) VALUES ($1, 'solution', $2, $3, $4)`,
        [iid, 'Muammo hal qilindi.', xt, answeredAt.toISOString()],
      );
    if (Math.random() < 0.3) {
      const fileId = addFile(`demo/issues/${iid}/${randomUUID()}.pdf`, `muammo_${number}.pdf`, raiser, raisedAt);
      issueAttachments.push([iid, problem.id, fileId, raiser, raisedAt.toISOString()]);
    }
    // The deadline is paused from raising until the answer (Part B §4).
    pauses.push([
      pid, iid, stageNo, raisedAt.toISOString(), answeredAt?.toISOString() ?? null,
      answeredAt ? weekdaysBetween(raisedAt, answeredAt) : null,
    ]);
    event('issue', 'IssueRaised', { issue_id: iid, purchase_id: pid }, raisedAt);
    event('deadline', 'DeadlinePaused', { purchase_id: pid, issue_id: iid }, raisedAt);
    if (pickedAt) event('issue', 'IssuePicked', { issue_id: iid, picked_by: xt }, pickedAt);
    if (answeredAt) {
      event('issue', 'IssueAnswered', { issue_id: iid, answered_by: xt }, answeredAt);
      event('deadline', 'DeadlineResumed', { purchase_id: pid, issue_id: iid }, answeredAt);
    }
    if (closedAt) event('issue', 'IssueClosed', { issue_id: iid, closed_by: raiser }, closedAt);
    seededIssues.push({ id: iid, number, purchaseId: pid, raiser, answeredAt });
  }

  // Delegations: a few substitutes between people of the same role — active, past and revoked.
  const adminId = ((await tx.query(`SELECT id FROM users WHERE number = 'AD-00001'`)) as Row[])[0]?.id ?? null;
  const delegations: unknown[][] = [];
  const delegationRoles = ['procurement_officer', 'accountant', 'economist', 'lawyer', 'facility_manager', 'procurement_officer'];
  const usedDelegators = new Set<string>();
  delegationRoles.forEach((roleCode, idx) => {
    const ids = (repByRole.get(roleCode) ?? []).filter((id) => !usedDelegators.has(id));
    if (ids.length < 2) return;
    const [userId, delegateId] = [ids[ids.length - 1], ids[ids.length - 2]];
    usedDelegators.add(userId);
    const kind = idx < 3 ? 'active' : idx < 5 ? 'past' : 'revoked';
    const startsOn = kind === 'past' ? addDays(today, -rint(20, 40)) : addDays(today, -rint(1, 5));
    const endsOn = kind === 'past' ? addDays(startsOn, rint(5, 10)) : addDays(today, rint(5, 14));
    const createdAt = addDays(startsOn, -1);
    const id = randomUUID();
    delegations.push([
      id, userId, delegateId, isoDate(startsOn), isoDate(endsOn), pick(DELEGATION_REASONS), adminId,
      createdAt.toISOString(), kind === 'revoked' ? today.toISOString() : null, kind === 'revoked' ? adminId : null,
    ]);
    event('delegation', 'DelegationCreated', { delegation_id: id, user_id: userId, delegate_id: delegateId }, createdAt);
    if (kind === 'revoked')
      event('delegation', 'DelegationRevoked', { delegation_id: id, user_id: userId, delegate_id: delegateId }, today);
  });

  // In-app notifications per recipient, by the kinds their role receives (Part B §5b).
  const notifications: unknown[][] = [];
  const answeredByRaiser = new Map<string, typeof seededIssues>();
  for (const s of seededIssues)
    if (s.answeredAt) answeredByRaiser.set(s.raiser, [...(answeredByRaiser.get(s.raiser) ?? []), s]);
  const recipients = (await tx.query(
    `SELECT u.id, r.code FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
      WHERE u.status = 'active'`,
  )) as Array<{ id: string; code: string }>;
  for (const u of recipients) {
    const kinds = NOTIFY_KINDS[u.code];
    if (!kinds) continue;
    const count = rint(6, 20);
    for (let n = 0; n < count; n++) {
      const kind = pick(kinds);
      const at = addDays(today, -rint(0, 30));
      at.setHours(rint(8, 19), rint(0, 59));
      let entityType = 'purchase';
      let entityId: string;
      let params: Record<string, unknown>;
      if (kind === 'issue_raised' || kind === 'issue_answered') {
        const pool = kind === 'issue_answered' ? answeredByRaiser.get(u.id) : seededIssues;
        if (!pool?.length) continue;
        const s = pick(pool);
        entityType = 'issue';
        entityId = s.id;
        params = kind === 'issue_raised' ? { purchase_id: s.purchaseId, issue_number: s.number } : { purchase_id: s.purchaseId };
      } else {
        const a = activeByStage.length ? pick(activeByStage) : { id: pick(purchaseIds), stage: 2 };
        entityId = a.id;
        params =
          kind === 'purchase_returned' ? { stage_no: 2 }
          : kind === 'step_assigned' ? { stage_no: a.stage }
          : { stage_no: a.stage, due_on: isoDate(addDays(at, kind === 'deadline_soon' ? 1 : -1)) };
      }
      const read = Math.random() < 0.6;
      notifications.push([
        u.id, kind, entityType, entityId, JSON.stringify(params), read,
        read ? minDate(addDays(at, rint(0, 2)), today).toISOString() : null, at.toISOString(),
      ]);
    }
  }

  await bulkChunked(tx, 'files', ['id', 'storage_key', 'file_name', 'mime_type', 'size_bytes', 'sha256', 'uploaded_by', 'created_at'], files);
  await bulkChunked(tx, 'purchase_documents', ['id', 'purchase_id', 'document_kind', 'file_id', 'uploaded_by', 'created_at'], purchaseDocs);
  await bulkChunked(tx, 'issue_attachments', ['issue_id', 'message_id', 'file_id', 'uploaded_by', 'created_at'], issueAttachments);
  await bulkChunked(tx, 'deadline_pauses', ['purchase_id', 'issue_id', 'stage_no', 'paused_from', 'resumed_at', 'working_days'], pauses);
  await bulkChunked(
    tx, 'user_delegations',
    ['id', 'user_id', 'delegate_id', 'starts_on', 'ends_on', 'reason', 'created_by', 'created_at', 'revoked_at', 'revoked_by'],
    delegations,
  );
  await bulkChunked(
    tx, 'notifications',
    ['user_id', 'kind', 'entity_type', 'entity_id', 'params', 'is_read', 'read_at', 'created_at'],
    notifications,
  );
  await bulkChunked(tx, 'domain_events', ['aggregate', 'event_name', 'payload', 'published_at', 'created_at'], events);

  const userTotal = Number(
    ((await tx.query(`SELECT count(*)::int AS c FROM users`)) as Row[])[0].c,
  );
  return (
    `${userTotal} users, ${deptSlugs.length + 1} departments, ${positionCount} plan positions, ` +
    `${args.purchases} purchases, ${issueTotal} issues, ${purchaseDocs.length} documents, ` +
    `${issueAttachments.length} issue attachments, ${pauses.length} deadline pauses, ` +
    `${delegations.length} delegations, ${notifications.length} notifications, ${events.length} audit events`
  );
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const db = await createDataSource().initialize();
  try {
    const result = await db.transaction((tx) => seed(tx, args));
    if (result === 'already-seeded') {
      console.log('Demo data already present. Re-run with --reset to wipe and regenerate at scale.');
    } else {
      console.log(`Demo data seeded: ${result}.\nEvery demo user signs in with password "${DEMO_PASSWORD}".`);
    }
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
