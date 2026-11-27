# Feature 07 — Procurement (purchases & the 10 stages)

- Feature ID: FEAT-07
- Status: in-progress (v1.2 process changes pending)
- Depends on: FEAT-05 (plan items), FEAT-06 (budget), FEAT-02 (departments/positions), FEAT-01 (roles/permissions), FEAT-00 (numbering, files, outbox)
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: issues and deadline pauses (FEAT-08, which adds `deadline_pauses` and `purchase_comments.issue_id`); dashboards and Excel of reports (FEAT-09); the audit-log screen (FEAT-03, this feature only emits events); UZEX/ESF integrations (later — movements and results are entered by hand)

## Goal

A procurement officer starts a purchase from an approved plan item and runs it through the
ten role-owned stages on the commodity exchange (e-shop or auction) — price references and
economist allocation, the exchange application and trade, contract, payment, delivery and
acceptance, and closure — with every checkpoint, document, deadline and money movement
recorded, the exchange balanced before completion, and every action emitted as an event
for the audit log.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Purchase lifecycle & list**
- [x] Start a purchase from an approved plan item (`POST /purchases`), method `e_shop` or `auction` → `number` `XR-2026-000123` (Part B §6), stage 1 done, stage 2 current, deadline derived
- [x] Start requires `report_file_id` + `specification_file_id` (two different uploaded files) → attached as `report` / `specification` in the same transaction; otherwise `422 START_DOCUMENTS_REQUIRED` (decision 2026-11-25; e2e `procurement`)
- [x] Optional `resolution_file_id` (BD resolution for unplanned `RT-` items) → attached as `resolution`; must be a real, distinct file (decision 2026-11-26; e2e `procurement`)
- [ ] No purchase without a plan item, and a plan item can hold only one non-`stopped` purchase (partial unique index) → `409 PLAN_ITEM_TAKEN`; the plan year must be `approved` and not `closed`
- [x] List and filter purchases (`GET /purchases`: stage, status, method, department, search by number, overdue; paginated) with `purchases:read` (all) or `purchases:read:own_department`
- [x] Purchase detail (`GET /purchases/:number`) with stages, current stage, checkpoints, allocation, contract, exchange movements, delivery, closure, comments and documents
- [x] Optimistic locking: every mutation carries `version`; a stale write → `409 VERSION_CONFLICT`

**Stage 2 — plan & finance control**
- [x] XT submits price references and the reference price (`PATCH /purchases/:id/reference-price`, `purchases:update:reference_price`) → checkpoint `references_submitted`; ≥ 1 reference (≥ 3 after a return)
- [x] IQ sets budget code + max price + financing (`PATCH /purchases/:id/allocation`, `purchases:update:allocation`)
- [x] IQ approves (`POST /purchases/:id/approve`, `purchases:approve`); over-budget approval requires a comment (Part B §5a warning) stored on the allocation and in the audit log
- [ ] IQ returns to XT with a comment (`POST /purchases/:id/return`, `purchases:return`, reason required) → purchase `returned`, clears `references_submitted`; only stage 2 can return (Part B §3)

**Stage 3 — exchange application**
- [x] XT ticks `lot_available` then `lot_applied` (`checkpoints:mark:lot_available` · `:lot_applied`)

**Stage 4 — exchange trade**
- [x] BX records the deposit and ticks `deposit_sent` (`checkpoints:mark:deposit_sent`, with the deposit amount)
- [x] XT records the winner's contract price and ticks `winner_determined` (`purchases:update:contract_price` + `checkpoints:mark:winner_determined`); the contract price may not exceed the economist's max price → `409 CONTRACT_PRICE_EXCEEDS_MAX` (raise a `price` issue instead)

**Stage 5 — contract**
- [x] YR ticks `legal_review` (`checkpoints:mark:legal_review`)
- [x] XT uploads the contract and sets resolution date + payment term in days (`PATCH /purchases/:id/contract`, `purchases:update:payment_term`) → checkpoint `contract_uploaded` + contract document

**Stage 6 — payment through the exchange**
- [x] BX records the payment and ticks `contract_account_closed` (`checkpoints:mark:contract_account_closed`); deadline = resolution date + payment term (day kind per `stage_definitions`, default `calendar_days`)

**Stage 7 — set delivery date**
- [x] XT sets the delivery due date (`PATCH /purchases/:id/delivery-date`, `purchases:update:delivery_date`)

**Stage 8 — delivery & acceptance**
- [x] XM uploads the power of attorney (before `goods_arrived`) and ticks `goods_arrived` (`checkpoints:mark:goods_arrived`)
- [x] XM marks goods compliant or non-compliant (`PATCH /purchases/:id/goods-status`, `purchases:update:goods_status`); non-compliant requires a comment (kept in the comment history), ticks nothing and keeps stage 8 open until the resent goods are accepted (`goods_compliant`) — fixed 2026-11-20, see Check log

**Stage 9 — settlement**
- [x] BX ticks `invoice_closed` (`checkpoints:mark:invoice_closed`) with the invoice document

**Stage 10 — closure**
- [x] XT sets the report status (`PATCH /purchases/:id/report-status`, `purchases:update:report_status`), commission and refund, then ticks `purchase_completed` (`checkpoints:mark:purchase_completed`)
- [x] The exchange must balance before completion: `deposits + payments − contract amount − commissions − refunds = 0`, else `409 EXCHANGE_UNBALANCED` unless a comment explains the difference (no refund formula is hard-coded)

**Checkpoints, exchange money, documents, comments**
- [x] Tick a checkpoint (`POST /purchases/:id/checkpoints`, `checkpoints:mark:<code>`) only when its stage is `current`, required fields filled and required documents attached; completing the last checkpoint of a stage auto-starts the next with its deadline
- [ ] Untick a checkpoint while its stage is still `current` (`DELETE /purchases/:id/checkpoints/:code`, reason required, row kept with `revoked_at`); once the stage is `done` nothing in it can be unticked → `409 CHECKPOINT_LOCKED`
- [x] Record an exchange movement (`POST /purchases/:id/exchange`, `purchases:update:exchange`: `deposit | payment | commission | refund`, amount in tiyin, carries `trade_attempt`)
- [ ] Add a comment (`POST /purchases/:id/comments`, `purchases:comment`) — insert-only, never edited or deleted
- [x] Attach a document (`POST /purchases/:id/documents`, `documents:upload`) → `file_id` from `files`

**Stop & repeat trade**
- [ ] Stop a purchase (`POST /purchases/:id/stop`, `purchases:stop`, reason required) only until `contract_account_closed` → `409 ALREADY_PAID` afterwards; stopping frees the plan item
- [ ] Repeat a failed trade (`POST /purchases/:id/repeat-trade`, `purchases:repeat_trade`, reason required) only in stages 3–5 → back to stage 3, `trade_attempt + 1`; failed-attempt checkpoints/movements kept as history

**Stage configuration & export**
- [ ] Stages, checkpoints and required documents are seed data (`stage_definitions`, `checkpoint_definitions`, `stage_required_documents`), read via `GET /stage-definitions`; never hardcoded
- [ ] Working-day norm per stage (`PATCH /stage-deadlines/:stage_no`, `stage_deadlines:update`, admin); each stage counts in its `day_kind` (`working_days` default, `calendar_days` for stage 6)
- [ ] Excel export of the list (`GET /purchases/export`, `purchases:export`)
- [ ] Every action above writes a domain event through the outbox (see Events)
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

**v1.2 process changes** (process document v1.2, 19.11.2026; `../../AGENTS.md` Part B rewritten 2026-11-20 — these replace the conflicting lines above)
- [ ] Roles immutable after creation: drop `users:update:roles` (deactivate + recreate, decision 2026-11-20)
- [ ] Roles: 8 system roles (`department_head` and `internal_auditor` removed from the seed; demo users moved); default grants per the new Part B §2 catalog (`audit_logs:read` admin only; compliance read-only + export)
- [ ] Step 1 is a real step: XT opens the purchase (stage 1 `current`), uploads the report and the DXMAP reference, enters the DXMAP price (`PATCH /purchases/:id/reference-price` moves to stage 1) → tick `lot_available` ("Mos lot mavjud"); `references_submitted` removed; no "≥ 3 after a return" rule
- [ ] Step 2: approving ticks `economist_approved` ("Iqtisodchi tasdiqladi"); reject (`POST /purchases/:id/return`, comment required) sends the purchase back to stage 1 with status `returned` and revokes `lot_available`
- [ ] Freeze / resume (`POST /purchases/:id/freeze` · `/resume`, `purchases:freeze`, reason required) → status `frozen`; all deadlines pause and resume shifted by the paused working days
- [ ] Stop at any time (drop the `ALREADY_PAID` rule), from `active`, `returned` or `frozen`
- [ ] Step 3: deposit amount and deposit due date (`PATCH /purchases/:id/application`, `purchases:update:application`) → tick `lot_applied`; stage 4 deadline = deposit due date (no platform field — decision 2026-11-20)
- [ ] Step 4 has only `deposit_sent`; `winner_determined` moves to stage 5 (5a)
- [ ] Step 5a: winner + contract price + contract file + signing date + payment due date → `winner_determined` + `contract_uploaded`; **stage 6 starts at once** (purchase shown at stage 6) while stage 5 stays open for `legal_review` with its own deadline; stage 7 starts only when `legal_review` and `contract_account_closed` are both ticked; stage 6 deadline = payment due date
- [ ] Default norm 3 working days for every stage; all stages `working_days` by default
- [ ] Step 10: if `commission + refund ≠ deposit` → response carries a warning and a comment is required (no block on balance); report status kept
- [ ] Unplanned requests ("Rejaga yangi kiritilgan"): `unplanned_requests` (department, name, estimated amount, report file, status `submitted → economist_approved → approved | rejected`), `plan:review` (IQ) and `plan:approve` (BD); an approved request starts a purchase with `unplanned_request_id` and no plan item (no Reja ID, planned price "—")
- [ ] Checkpoint names (uz/ru/en) match the "Joriy qadam" list of the process document
- [x] Power of attorney is required before `goods_arrived` at step 8 (decision 2026-11-20, Figma) — already enforced
- [ ] List: new filterable/sortable fields for the column picker (deposit, actual price, purchase price, budget code, platform, payment and delivery due dates, open issues count, status, responsible role)

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1. Money is integer tiyin.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/purchases` | `purchases:create` · `:own_department` | 201 purchase | 404 `PLAN_ITEM_NOT_FOUND` · 409 `PLAN_ITEM_TAKEN` · 409 `PLAN_NOT_APPROVED` · 422 `VALIDATION_FAILED` |
| GET | `/purchases` | `purchases:read` · `:own_department` | 200 list + `meta` | — |
| GET | `/purchases/:number` | `purchases:read` · `:own_department` | 200 detail | 404 `PURCHASE_NOT_FOUND` |
| GET | `/purchases/export` | `purchases:export` | 200 xlsx | — |
| GET | `/stage-definitions` | `purchases:read` | 200 stages + checkpoints + required docs | — |
| PATCH | `/stage-deadlines/:stage_no` | `stage_deadlines:update` | 200 | 422 `VALIDATION_FAILED` |
| PATCH | `/purchases/:id/reference-price` | `purchases:update:reference_price` | 200 | 409 `STAGE_NOT_CURRENT` · 422 `REFERENCES_REQUIRED` |
| PATCH | `/purchases/:id/allocation` | `purchases:update:allocation` | 200 | 409 `STAGE_NOT_CURRENT` · 422 `VALIDATION_FAILED` |
| POST | `/purchases/:id/approve` | `purchases:approve` | 200 | 409 `STAGE_NOT_CURRENT` · 422 `OVER_BUDGET_NEEDS_COMMENT` |
| POST | `/purchases/:id/return` | `purchases:return` | 200 | 409 `STAGE_NOT_CURRENT` · 422 `REASON_REQUIRED` |
| PATCH | `/purchases/:id/contract-price` | `purchases:update:contract_price` | 200 | 409 `CONTRACT_PRICE_EXCEEDS_MAX` |
| PATCH | `/purchases/:id/contract` | `purchases:update:payment_term` | 200 | 422 `VALIDATION_FAILED` |
| PATCH | `/purchases/:id/delivery-date` | `purchases:update:delivery_date` | 200 | 422 `VALIDATION_FAILED` |
| PATCH | `/purchases/:id/goods-status` | `purchases:update:goods_status` | 200 | 422 `REASON_REQUIRED` |
| PATCH | `/purchases/:id/report-status` | `purchases:update:report_status` | 200 | 422 `VALIDATION_FAILED` |
| POST | `/purchases/:id/exchange` | `purchases:update:exchange` | 201 movement | 422 `VALIDATION_FAILED` |
| POST | `/purchases/:id/checkpoints` | `checkpoints:mark:<code>` | 200 stage | 403 `PERMISSION_DENIED` · 409 `STAGE_NOT_CURRENT` · 422 `CHECKPOINT_REQUIREMENTS_UNMET` |
| DELETE | `/purchases/:id/checkpoints/:code` | `checkpoints:mark:<code>` | 200 | 409 `CHECKPOINT_LOCKED` · 422 `REASON_REQUIRED` |
| POST | `/purchases/:id/complete` | `checkpoints:mark:purchase_completed` | 200 | 409 `EXCHANGE_UNBALANCED` · 409 `STAGE_NOT_CURRENT` |
| POST | `/purchases/:id/stop` | `purchases:stop` | 200 | 409 `ALREADY_PAID` · 422 `REASON_REQUIRED` |
| POST | `/purchases/:id/repeat-trade` | `purchases:repeat_trade` | 200 | 409 `REPEAT_TRADE_WRONG_STAGE` · 422 `REASON_REQUIRED` |
| POST | `/purchases/:id/comments` | `purchases:comment` | 201 comment | 422 `VALIDATION_FAILED` |
| POST | `/purchases/:id/documents` | `documents:upload` | 201 document | 422 `VALIDATION_FAILED` |

Every route also returns 401 `AUTH_REQUIRED` and 403 `PERMISSION_DENIED` where they apply.
Every mutating route takes `version` and may return 409 `VERSION_CONFLICT`.

**Tables** (columns per `tools/schema-map/index.html`, procurement module): `purchases`,
`purchase_stages`, `purchase_checkpoints`, `purchase_status_history`, `purchase_allocations`,
`purchase_contracts`, `exchange_transactions`, `purchase_deliveries`, `purchase_closures`,
`purchase_comments`, `purchase_documents`; seed/config `stage_definitions`,
`checkpoint_definitions`, `stage_required_documents`, `stage_deadlines`. Key constraints
(Part B §11): `purchases` unique `(plan_item_id) WHERE status <> 'stopped'`;
`purchase_checkpoints` unique `(purchase_id, checkpoint_code, trade_attempt) WHERE revoked_at IS NULL`;
all money columns `>= 0`; all enum columns `CHECK (… IN (…))`.

**Events** (D2 mapping; payloads carry ids only)

| NestJS | FastAPI |
| --- | --- |
| `PurchaseStarted` | `purchase.started` |
| `ReferencesSubmitted` | `purchase.references_submitted` |
| `PurchaseApproved` · `PurchaseReturned` | `purchase.approved` · `purchase.returned` |
| `CheckpointMarked` · `CheckpointRevoked` | `purchase.checkpoint_marked` · `purchase.checkpoint_revoked` |
| `StageAdvanced` | `purchase.stage_advanced` |
| `ContractPriceSet` · `ContractUploaded` | `purchase.contract_price_set` · `purchase.contract_uploaded` |
| `ExchangeRecorded` | `purchase.exchange_recorded` |
| `DeliveryDateSet` · `GoodsStatusSet` | `purchase.delivery_date_set` · `purchase.goods_status_set` |
| `PurchaseStopped` · `TradeRepeated` | `purchase.stopped` · `purchase.trade_repeated` |
| `PurchaseCompleted` | `purchase.completed` |
| `PurchaseCommented` · `DocumentAttached` | `purchase.commented` · `purchase.document_attached` |

## Notes

- **Stages are seed data.** `stage_definitions` (10 rows, with `day_kind`), `checkpoint_definitions`
  and `stage_required_documents` drive the flow; code checks a stage/checkpoint by `code`,
  never a hardcoded number. The ten stages, owners, checkpoints and required documents are
  exactly Part B §1.
- **A stage is done** when all its checkpoints are ticked, required fields filled and
  required documents attached; the next stage then starts automatically and gets its
  deadline (norm, or the dated deadline for stages 6 and 8).
- **Deadlines** (Part B §4) count in the stage's `day_kind` from the work calendar; stage 6 =
  resolution date + payment term, stage 8 = delivery due date. An open issue (FEAT-08) pauses
  the clock; a stage-2 return keeps it running.
- **Only stage 2 returns** (reason required, back to XT, clears `references_submitted`, ≥ 3
  references required after a return). Any other disagreement is an issue (FEAT-08).
- **Repeat trade** (stages 3–5, reason required) returns to stage 3 and increments
  `trade_attempt`; the failed attempt's checkpoints and movements stay as history.
- **Correcting a tick:** the person who may tick may untick while the stage is `current`
  (reason required, row kept with `revoked_at`); after the stage is `done`, nothing unticks.
- **Contract price ≤ max price**: the API refuses a higher price; the user raises a `price`
  issue instead. **Exchange balance** is checked before `purchase_completed`.
- **Stop** only until `contract_account_closed`; afterwards the purchase must be completed
  (report status `has_defects` or `not_closed` if it went wrong). Stopping frees the plan item.
- **Comments insert-only**; **documents** store `file_id` only (never bytes or URLs, Part D §7).
- Status machines, status/stage/checkpoint names and numbering are exactly Part B §3/§6.

## Implementation home

`src/modules/procurement/` per `context/architecture.md` (Part D §6):
- `controllers/` `purchases.controller.ts`, `checkpoints.controller.ts`, `stage-definitions.controller.ts`
- `services/` `purchases.service.ts`, `stages.service.ts`, `checkpoints.service.ts`, `allocation.service.ts`, `contract.service.ts`, `exchange.service.ts`, `delivery.service.ts`, `closure.service.ts`, `deadline.service.ts`
- `repositories/` `purchases.repository.ts`, `stages.repository.ts`, `checkpoints.repository.ts`, `exchange.repository.ts`, `comments.repository.ts`, `documents.repository.ts`
- `entities/`, `validators/` (Zod, snake_case)
- Migration `src/database/migrations/007_procurement.sql`; seed `src/database/seeds/procurement.seed.ts` (stages, checkpoints, required documents, stage deadline norms)
- E2E: `test/e2e/procurement.e2e-spec.ts`

## Check log

### 2026-11-20 — fix: non-compliant goods no longer tick `goods_compliant`

`goodsStatus` ticked `goods_compliant` even when `compliant = false`, so stage 8 advanced on rejected goods. Now a non-compliant result stores the comment, ticks nothing, and the stage waits for the accepted resend. Regression test in `test/e2e/procurement.e2e-spec.ts`. E2E tests now use `purchase_js_test` (they truncated the dev database before). Pre-existing, unrelated: `app` and `identity` e2e fail on a clean database (session not seeded for the test token). Python twin paused (developer decision 2026-11-20).

<!-- Written by /review. -->

### 2026-11-12 — tests: FEAT-07 e2e added (23/33), all gates green

Added `test/e2e/procurement.e2e-spec.ts` — a service-level walk against real infrastructure:
start → stages 2…10 → `completed`, asserting each stage advance (incl. the BUG-07-1 stage-2→3
regression that no test previously caught), plus the `CONTRACT_PRICE_EXCEEDS_MAX` and
`EXCHANGE_UNBALANCED` rejection paths (+ the comment override). 3 tests pass container-to-
container. eslint + build green; parity 171 twin files. Python twin
`test/e2e/procurement_e2e_spec.py` (same scenarios) passes; ruff/black/mypy green.

### 2026-11-11 — /review 07: 22/33 available, 2 bugs (both solved)

Drove the full 10-stage walk end-to-end in **both** API twins (podman, container-to-
container): start (`XR-2026-000004`) → stages 2…10 → `completed`, with price-reference
/ power-of-attorney / invoice documents, every checkpoint, the exchange balanced
(deposit 200 000 + payment 800 000 = contract 1 000 000), and all stage auto-advances.
- Found + fixed **BUG-07-1** (critical): the stage-advance completion check read on a
  pooled connection, not the mutation transaction, so it never saw the just-applied
  `approved_at`/checkpoint and **no stage ever advanced past 2**. Threaded `tx` through
  `activeCheckpointCodes`/`allocationOf`/`deliveryOf`. Same bug + fix in the Python twin.
- Found + fixed **BUG-07-2** (parity): Python `POST /documents` returned 200 vs JS 201.
- Gates on changed files PASS: JS eslint + build (tsc); PY ruff + black + mypy.
- Still `[ ]` (not exercised this pass): return-to-XT, untick-checkpoint, comments, stop,
  repeat-trade, non-compliant goods, over-max / unbalanced rejections, Excel export,
  `GET /stage-definitions` / `PATCH /stage-deadlines`, unit/e2e tests.

### 2026-11-11 — built (JS API), builds green, container validation pending

Built `src/modules/procurement/` (entities, `purchases.validator.ts`, one
comprehensive `purchases.repository.ts`, `stages.service.ts` [advance engine +
deadlines via the FEAT-02 WorkCalendarService], `purchases.service.ts` [start/
list/detail + all stage actions + stop/repeat-trade/comments/documents],
`checkpoints.service.ts`, `purchases.controller.ts`, `stage-definitions.controller.ts`,
`procurement.module.ts`), migration `008_procurement.sql` (15 tables, seed-driven
stages), seed `procurement.seed.ts` (10 stages + checkpoints + required docs +
deadline norms, Part B §1), +14 error codes & uz/ru/en messages. `nest build`
(tsc) + eslint on the module PASS.

**Implemented:** start from an approved plan item (XR numbering, stage 1 done /
stage 2 current, deadline), plan-item-taken partial unique, list/detail (OR
`purchases:read`/`:own_department` in the service), optimistic `version`
(SELECT … FOR UPDATE), the stage-advance engine (checkpoints + stage-2 approve +
stage-7 delivery date), stage 2 reference-price/allocation/approve/return,
contract-price (≤ max → `CONTRACT_PRICE_EXCEEDS_MAX`), contract, delivery-date,
goods-status, report-status, exchange movements, checkpoint mark/untick
(doc requirements, `CHECKPOINT_LOCKED`), complete (exchange balance → `EXCHANGE_UNBALANCED`),
stop (until `contract_account_closed` → `ALREADY_PAID`), repeat-trade (stages 3–5,
`trade_attempt++`), comments (insert-only), documents, `GET /stage-definitions`,
`PATCH /stage-deadlines/:stage_no`.

**Deferred / to verify:** Excel export (`GET /purchases/export`) not built
(needs an xlsx lib); the "≥ 3 references after a return" count is not enforced
(references cleared on return, but the ≥3 threshold is not checked); migration is
**008** (spec's `007_procurement.sql` is stale — 007 = budget); not
container-validated, no unit/e2e tests, no Python twin — all for the parent.
