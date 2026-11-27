import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { FilesService } from '../../src/modules/core/services/files.service.js';
import { CheckpointsService } from '../../src/modules/procurement/services/checkpoints.service.js';
import { PurchasesService } from '../../src/modules/procurement/services/purchases.service.js';
import type { MarkCheckpointInput } from '../../src/modules/procurement/validators/purchases.validator.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import type { AuthUser } from '../../src/shared/types/auth.types.js';
import { bootTestApp, startDocs } from '../helpers.js';

/**
 * FEAT-07 — the 10-stage engine, exercised at the service layer against a real database.
 * Drives a purchase from stage 1 to `completed` through checkpoints, required documents and
 * exchange movements, and covers the two hard rejection paths (contract over max, unbalanced
 * exchange). Service-level so it hits the real transaction path where BUG-07-1 lived: the
 * stage never advanced because the completion check read outside the mutation transaction.
 */
describe('Procurement 07 — 10-stage engine (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let purchases: PurchasesService;
  let checkpoints: CheckpointsService;
  let actor: AuthUser;
  let fileId: string;
  const items: string[] = [];

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    // Isolate the fixtures: clear any plan/purchase data left by an earlier run
    // (CASCADE removes the dependent purchase rows); a no-op on a fresh CI database.
    await db.query('TRUNCATE purchases, plan_items, plan_positions, plan_years CASCADE');
    purchases = app.get(PurchasesService);
    checkpoints = app.get(CheckpointsService);

    const [admin] = await db.query<{ id: string }[]>(
      "SELECT id FROM users WHERE number = 'AD-00001'",
    );
    const [dept] = await db.query<{ id: string }[]>(
      "SELECT id FROM departments WHERE slug = 'administratsiya'",
    );
    actor = {
      id: admin.id,
      session_id: '00000000-0000-0000-0000-0000000000aa',
      must_change_password: false,
      permissions: [
        'purchases:create',
        'purchases:read',
        'checkpoints:mark:lot_available',
        'checkpoints:mark:lot_applied',
        'checkpoints:mark:deposit_sent',
        'checkpoints:mark:legal_review',
        'checkpoints:mark:contract_account_closed',
        'checkpoints:mark:goods_arrived',
        'checkpoints:mark:invoice_closed',
      ],
    };

    const [year] = await db.query<{ id: string }[]>(
      "INSERT INTO plan_years (year, status, approved_by, approved_at) VALUES (2099, 'approved', $1, now()) RETURNING id",
      [admin.id],
    );
    for (let i = 0; i < 4; i += 1) {
      const [pos] = await db.query<{ id: string }[]>(
        `INSERT INTO plan_positions (number, plan_year_id, department_id, name_uz, estimated_amount_minor, status, approved_by, approved_at)
         VALUES ($1, $2, $3, 'E2E test position', 5000000, 'approved', $4, now()) RETURNING id`,
        [`RJ-2099-E2E-${i}`, year.id, dept.id, admin.id],
      );
      const [item] = await db.query<{ id: string }[]>(
        'INSERT INTO plan_items (number, plan_position_id, quarter, planned_amount_minor) VALUES ($1, $2, 1, 5000000) RETURNING id',
        [`RJ-2099-E2E-${i}-1`, pos.id],
      );
      items.push(item.id);
    }

    const file = await app.get(FilesService).upload({
      file_name: 'e2e.pdf',
      mime_type: 'application/pdf',
      body: Buffer.from('%PDF-1.4 e2e'),
      uploaded_by: admin.id,
    });
    fileId = file.id;
  }, 60000);

  afterAll(async () => {
    await app.close();
  }, 30000);

  const stageOf = async (id: string) =>
    (await purchases.detailById(id)).current_stage_no as number;
  const versionOf = async (id: string) =>
    (await purchases.detailById(id)).version as number;
  // mark a checkpoint with a fresh version each time
  async function tick(id: string, code: string): Promise<void> {
    await checkpoints.mark(
      id,
      { version: await versionOf(id), code: code as MarkCheckpointInput['code'] },
      actor,
    );
  }

  /** Start a purchase and drive it through stages 2–3 to the start of stage 4 (deposit
   * recorded, winner not yet determined). Returns the purchase id. */
  async function driveToStage4(itemId: string, depositMinor: number): Promise<string> {
    // step 1 needs the department's report and specification (decision 2026-11-25)
    await expect(purchases.start({ plan_item_id: itemId, method: 'e_shop' }, actor)).rejects.toMatchObject({
      code: ErrorCode.START_DOCUMENTS_REQUIRED,
    });
    // the optional resolution (unplanned items) must be a real file too
    await expect(
      purchases.start(
        { plan_item_id: itemId, method: 'e_shop', ...(await startDocs(db)), resolution_file_id: '00000000-0000-0000-0000-000000000000' },
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.START_DOCUMENTS_REQUIRED });
    const started = await purchases.start(
      { plan_item_id: itemId, method: 'e_shop', ...(await startDocs(db)), resolution_file_id: fileId },
      actor,
    );
    const id = started.id as string;
    expect((started.documents as { document_kind: string }[]).map((d) => d.document_kind).sort()).toEqual([
      'report',
      'resolution',
      'specification',
    ]);
    expect(started.current_stage_no).toBe(2);

    // stage 2: references + allocation + approve
    await purchases.document(id, { document_kind: 'price_reference', file_id: fileId }, actor);
    await purchases.referencePrice(id, { version: await versionOf(id), reference_price_minor: 900000 }, actor);
    await purchases.allocation(id, { version: await versionOf(id), budget_code: 'B-01', max_price_minor: 1200000 });
    const approved = await purchases.approve(id, { version: await versionOf(id) }, actor);
    expect(approved.current_stage_no).toBe(3); // BUG-07-1: must advance off stage 2

    // stage 3: lot available + applied
    await tick(id, 'lot_available');
    await tick(id, 'lot_applied');
    expect(await stageOf(id)).toBe(4);

    // stage 4: deposit
    await purchases.exchange(id, { version: await versionOf(id), kind: 'deposit', amount_minor: depositMinor }, actor);
    await tick(id, 'deposit_sent');
    return id;
  }

  /** From the start of stage 4 (after driveToStage4), set the winning price and run the
   * rest of the stages up to the start of stage 10 (report status not yet set). */
  async function driveToStage10(id: string): Promise<void> {
    await purchases.contractPrice(id, { version: await versionOf(id), contract_price_minor: 1000000 }, actor);
    expect(await stageOf(id)).toBe(5);

    await tick(id, 'legal_review');
    await purchases.contract(id, { version: await versionOf(id), resolution_date: '2099-12-01', payment_term_days: 10, contract_file_id: fileId }, actor);
    expect(await stageOf(id)).toBe(6);

    await tick(id, 'contract_account_closed');
    expect(await stageOf(id)).toBe(7);

    await purchases.deliveryDate(id, { version: await versionOf(id), delivery_due_date: '2099-12-20' });
    expect(await stageOf(id)).toBe(8);

    await purchases.document(id, { document_kind: 'power_of_attorney', file_id: fileId }, actor);
    await tick(id, 'goods_arrived');
    await purchases.goodsStatus(id, { version: await versionOf(id), compliant: true }, actor);
    expect(await stageOf(id)).toBe(9);

    await purchases.document(id, { document_kind: 'invoice', file_id: fileId }, actor);
    await tick(id, 'invoice_closed');
    expect(await stageOf(id)).toBe(10);
  }

  it('drives a purchase through all ten stages to completed (balanced exchange)', async () => {
    const id = await driveToStage4(items[0], 1000000); // deposit == contract → balanced
    await driveToStage10(id);
    await purchases.reportStatus(id, { version: await versionOf(id), report_status: 'fully_closed' });
    const done = await purchases.complete(id, { version: await versionOf(id) }, actor);
    expect(done.status).toBe('completed');
  });

  it('keeps non-compliant goods at stage 8 until the resent goods are accepted', async () => {
    const id = await driveToStage4(items[3], 1000000);
    await purchases.contractPrice(id, { version: await versionOf(id), contract_price_minor: 1000000 }, actor);
    await tick(id, 'legal_review');
    await purchases.contract(id, { version: await versionOf(id), resolution_date: '2099-12-01', payment_term_days: 10, contract_file_id: fileId }, actor);
    await tick(id, 'contract_account_closed');
    await purchases.deliveryDate(id, { version: await versionOf(id), delivery_due_date: '2099-12-20' });
    await purchases.document(id, { document_kind: 'power_of_attorney', file_id: fileId }, actor);
    await tick(id, 'goods_arrived');

    await expect(
      purchases.goodsStatus(id, { version: await versionOf(id), compliant: false }, actor),
    ).rejects.toMatchObject({ code: ErrorCode.REASON_REQUIRED });

    const rejected = await purchases.goodsStatus(id, { version: await versionOf(id), compliant: false, comment: 'Eshik singan, qaytarildi' }, actor);
    expect(rejected.current_stage_no).toBe(8);
    const ticked = (rejected.checkpoints as { checkpoint_code: string }[]).map((c) => c.checkpoint_code);
    expect(ticked).not.toContain('goods_compliant');

    const accepted = await purchases.goodsStatus(id, { version: await versionOf(id), compliant: true }, actor);
    expect(accepted.current_stage_no).toBe(9);
    // the return stays recorded after the resent goods are accepted ("Tovar qaytarildi")
    const [delivery] = await db.query<{ goods_compliant: boolean; goods_returned: boolean }[]>(
      'SELECT goods_compliant, goods_returned FROM purchase_deliveries WHERE purchase_id = $1',
      [id],
    );
    expect(delivery).toEqual({ goods_compliant: true, goods_returned: true });
  });

  it('refuses a contract price above the economist max (CONTRACT_PRICE_EXCEEDS_MAX)', async () => {
    const id = await driveToStage4(items[1], 1000000);
    await expect(
      purchases.contractPrice(id, { version: await versionOf(id), contract_price_minor: 1_300_000 }, actor),
    ).rejects.toMatchObject({ code: ErrorCode.CONTRACT_PRICE_EXCEEDS_MAX });
    // the stage did not advance on the rejected write
    expect(await stageOf(id)).toBe(4);
  });

  it('refuses completion when the exchange does not balance, unless a comment explains it', async () => {
    const id = await driveToStage4(items[2], 500000); // deposit < contract → unbalanced
    await driveToStage10(id);
    await purchases.reportStatus(id, { version: await versionOf(id), report_status: 'has_defects' });
    await expect(
      purchases.complete(id, { version: await versionOf(id) }, actor),
    ).rejects.toMatchObject({ code: ErrorCode.EXCHANGE_UNBALANCED });
    const done = await purchases.complete(id, { version: await versionOf(id), comment: 'Qoldiq keyingi davrda' }, actor);
    expect(done.status).toBe('completed');
  });
});
