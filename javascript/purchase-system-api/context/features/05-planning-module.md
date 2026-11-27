# Feature 05 — Annual plan (Reja grafigi)

- Feature ID: FEAT-05
- Status: in-progress
- Depends on: FEAT-02
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: budgets and caps (FEAT-06, which derives a department budget from the approved
  plan sum); purchases that run from a plan item (FEAT-07); reporting charts (FEAT-09). This
  feature only plans; it starts no purchase.

## Goal

Each department proposes what it will buy next year; the plan collects positions with a
quarterly split, the CEO approves the plan year, and from then on every purchase must start
from an approved plan item. A planner (XT) builds and edits the plan while it is `collecting`;
the CEO (BD) approves the year — and any position added late — which freezes the numbers and
sets each department's derived budget.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Plan years**
- [x] List plan years (`GET /plan-years`) with status and position/amount totals
- [x] Open a plan year (`POST /plan-years`) in status `collecting` (one row per year)
- [x] Approve a plan year (`POST /plan-years/:id/approve`, `plan:approve`): every `draft` position becomes `approved`, the year becomes `approved`, and each department's derived budget is set (FEAT-06 reads it)
- [x] Close a plan year (`POST /plan-years/:id/close`, `plan:approve`): the year becomes `closed`; no purchase may start from it

**Plan positions**
- [x] List and filter positions (`GET /plan-positions`: by year, department, status, search; paginated) — `plan:read` sees all, `plan:read:own_department` only its own
- [x] Position card (`GET /plan-positions/:id`) with its quarterly items
- [x] Create a position (`POST /plan-positions`): department, subject (`name_uz/ru/en`), estimated amount, quarterly split → gapless number `RJ-<year>-<5 digits>`, status `draft`
- [x] Edit a `draft` position (`PATCH /plan-positions/:id`): subject, amount, department
- [x] Cancel a `draft` position (`POST /plan-positions/:id/cancel`, reason) → status `cancelled`
- [x] Add a position after the year is approved: it is created with `added_after_approval = true` and stays `draft` until the CEO approves it
- [x] Approve a late position (`POST /plan-positions/:id/approve`, `plan:approve`) → `approved`, folded into the derived budget

**Quarterly items**
- [x] Each position carries quarterly items (`quarter` 1–4, `planned_amount_minor` in tiyin), numbered `RJ-<year>-<5 digits>-<quarter>`; the four quarters sum to the position amount
- [ ] A plan item has at most one purchase that is not `stopped` (the API refuses a second; FEAT-07 enforces the partial unique index)

**Overdue plan items (decision 2026-11-23, Part B §1a)**
- [x] An item is *overdue* (derived, never stored) when its approved position is in a year that is not closed, the item is `open`, BD has not allowed a late start, its quarter has ended (Asia/Tashkent) and no purchase other than a `stopped` one uses it (`OVERDUE_SQL` in `plan-items.repository.ts`)
- [x] A purchase cannot start on an overdue item (`PLAN_ITEM_OVERDUE`) or a cancelled one (`PLAN_ITEM_CANCELLED`) — FEAT-07 `purchases.service.ts`
- [x] XT proposes (`POST /plan-items/:id/decisions`, `plan_decisions:create`): `continue`, `move` (to the current or a later, unused quarter of the same year) or `cancel`, reason required; one open proposal per item (`PLAN_DECISION_PENDING`); BD is notified (`plan_decision_proposed`)
- [x] BD approves (`POST /plan-item-decisions/:id/approve`, `plan_decisions:decide`, optional comment) → applied: continue sets `late_allowed`; move changes `quarter`; cancel sets the item `cancelled`, removes its amount from the position (budgets drop with it) and cancels the position when no open item is left
- [x] BD rejects (`POST /plan-item-decisions/:id/reject`, comment required) → nothing changes, XT may propose again; XT is notified of either outcome (`plan_decision_made`)
- [x] No deadline for the decision; a reminder (`plan_items_overdue`) goes to XT and BD at 08:00 on the first day of each quarter
- [x] History: `GET /plan-item-decisions?plan_position_id=&status=` (`plan:read`); the position card carries `decisions`; the list has `overdue=true`, `overdue_items`, `pending_decisions`
- [x] Dashboard `plan_by_quarter` splits each quarter into `completed / in_progress / not_started / overdue` with `timing` (FEAT-09)
- [x] Migration `013_plan_item_decisions.sql`; e2e `test/e2e/plan-decisions.e2e-spec.ts`

**Units**
- [x] Units catalog (`GET /units`): `code`, `name_uz/ru/en`, linked to the MXIK classifier (Part A §4); read by planners and FEAT-07

**Seed, events and gates**
- [x] Seed the units catalog (dona, kg, litr, m, m², … ) with `name_uz/ru/en`
- [x] Every approval/cancel writes a domain event through the outbox (see Events)
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/plan-years` | `plan:read` | 200 list | — |
| POST | `/plan-years` | `plan:create` | 201 year | 409 `PLAN_YEAR_EXISTS` · 422 `VALIDATION_FAILED` |
| POST | `/plan-years/:id/approve` | `plan:approve` | 200 year | 404 `PLAN_YEAR_NOT_FOUND` · 409 `PLAN_YEAR_NOT_COLLECTING` |
| POST | `/plan-years/:id/close` | `plan:approve` | 200 year | 404 · 409 `PLAN_YEAR_NOT_APPROVED` |
| GET | `/plan-positions` | `plan:read` · `plan:read:own_department` | 200 list + `meta` | — |
| GET | `/plan-positions/:id` | `plan:read` · `plan:read:own_department` | 200 position + items | 404 `PLAN_POSITION_NOT_FOUND` |
| POST | `/plan-positions` | `plan:create` | 201 position | 404 `PLAN_YEAR_NOT_FOUND` · 409 `PLAN_YEAR_CLOSED` · 422 `VALIDATION_FAILED` · 422 `QUARTERS_SUM_MISMATCH` |
| PATCH | `/plan-positions/:id` | `plan:update` | 200 | 404 · 409 `PLAN_POSITION_NOT_DRAFT` · 422 |
| POST | `/plan-positions/:id/cancel` | `plan:update` | 200 | 404 · 409 `PLAN_POSITION_NOT_DRAFT` · 422 `REASON_REQUIRED` |
| POST | `/plan-positions/:id/approve` | `plan:approve` | 200 | 404 · 409 `PLAN_POSITION_NOT_DRAFT` |
| GET | `/units` | `plan:read` | 200 list | — |

Every route also returns 401 `AUTH_REQUIRED`, 403 `PERMISSION_DENIED` where it applies.

**Tables** (migration `005_planning.sql` ⇄ Alembic `005_planning.py`; columns per
`tools/schema-map/index.html`): `plan_years`, `plan_positions`, `plan_items`, `units`.
`plan_positions.number` and `plan_items.number` come from `sequences` (Part B §6), gapless
per year. `plan_items.quarter` is checked `BETWEEN 1 AND 4`. A partial unique index on
`purchases(plan_item_id) WHERE status <> 'stopped'` is owned by FEAT-07, not here.

**Events** (D2 mapping; payloads carry ids only)

| NestJS | FastAPI |
| --- | --- |
| `PlanYearApproved` · `PlanYearClosed` | `plan_year.approved` · `plan_year.closed` |
| `PlanPositionCreated` · `PlanPositionApproved` · `PlanPositionCancelled` | `plan_position.created` · `plan_position.approved` · `plan_position.cancelled` |

## Notes

- **Statuses** (Part B §3): plan year `collecting → approved → closed`; plan position
  `draft → approved | cancelled`. A purchase may start only from an item of an **approved**
  position in a year that is not `closed` (FEAT-07 checks this).
- **Approval sets the budget.** Approving the year (or a late position) is what makes a
  department's budget exist: budget = Σ approved positions for that year (FEAT-06 §5a derives
  it; this feature only flips the status and emits the event).
- **No purchase without a plan item** (Part B §1). An unplanned need becomes a late position
  (`added_after_approval = true`) on an **approved** year: number `RT-…`, stored `approved` on
  entry (the economist and CEO approve before XT enters it; decision 2026-11-25), and the
  purchase starts from it.
  - [x] Position created in an approved year → `RT-` number, `approved`, unplanned tab (e2e `planning`)
- **Quantity (decision 2026-11-25, Figma "Miqdori").** `plan_positions.quantity` — optional free
  text, 1–100 chars ("60 dona"), migration `014_plan_position_quantity.sql`; accepted on create
  and update, returned on list and card. The Figma form enters **one quarter per entry**; the API
  still accepts 1–4 items, so older split positions stay valid.
  - [x] `quantity` stored and returned (e2e `planning`)
- [x] `GET /plan-positions?startable=true` — only positions with an item a purchase can start on now (approved, year not closed, item open, no non-stopped purchase, not overdue; same rules as `POST /purchases`). Feeds the "Xarid boshlash" picker (decision 2026-11-26; e2e `plan-decisions`)
- **Money is integer tiyin** (Part A §2): `estimated_amount_minor`, `planned_amount_minor`.
  The four quarterly items must sum to the position's estimated amount, else `QUARTERS_SUM_MISMATCH`.
- **Numbering** (Part B §6): `RJ-2027-00021` (position), `RJ-2027-00021-1` (its Q1 item),
  gapless, generated inside the creating transaction.
- **Proposals are due by 15 October** for the next year (`plan_proposal_due`, a setting); the
  API does not hard-block after the date but surfaces it for FEAT-09.
- Names follow `../../AGENTS.md` Part D §7 (`name_uz/ru/en`, Latin `code`/`number`).

## Implementation home

`src/modules/planning/` per `context/architecture.md`:
- `controllers/` `plan-years.controller.ts`, `plan-positions.controller.ts`, `units.controller.ts`
- `services/` `plan-years.service.ts`, `plan-positions.service.ts`, `units.service.ts`
- `repositories/` `plan-years.repository.ts`, `plan-positions.repository.ts`, `plan-items.repository.ts`, `units.repository.ts`
- `entities/`, `validators/` (Zod, snake_case)
- Migration `src/database/migrations/005_planning.sql`; seed `src/database/seeds/units.seed.ts`
- E2E: `test/e2e/planning.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-23 — built: decisions on overdue plan items

Developer decision: when a quarter ends and an item has no purchase, XT proposes continue / move /
cancel and the General Director decides; no deadline ("current situation, might be edited
later"). Gates: lint, typecheck, build, 33 unit tests; e2e plan-decisions (3), planning, reporting,
budget, notification, procurement pass when run one file at a time (run together, the suites
truncate each other's tables — pre-existing). Python twin paused (Part D note).

### 2026-11-12 — tests: FEAT-05 planning e2e added

Added `test/e2e/planning.e2e-spec.ts` (service-level, real infrastructure): the plan-year
lifecycle `collecting → approved → closed` with its guards (`PLAN_YEAR_NOT_APPROVED`,
`PLAN_YEAR_NOT_COLLECTING`, `PLAN_YEAR_EXISTS`) and the plan-position lifecycle
`draft → approved | cancelled` with the quarters-sum rule (`QUARTERS_SUM_MISMATCH`),
cancel-reason (`REASON_REQUIRED`), draft-only guard (`PLAN_POSITION_NOT_DRAFT`) and the
closed-year refusal (`PLAN_YEAR_CLOSED`). 2 tests pass container-to-container. eslint + build
green; parity 174. Python twin `test/e2e/planning_e2e_spec.py` passes; ruff/black/mypy green.

### 2026-11-11 — built (JS API)

Planning module built in `javascript/purchase-system-api`: migration `006_planning.sql`
(note: 006, not the spec's stale 005 — 005 is notification) with `units`, `plan_years`,
`plan_positions`, `plan_items` (explicit constraints, tiyin money, quarter 1–4 CHECK,
gapless `RJ` numbers); `units.seed.ts` (10 units + `plan_proposal_due` setting); the module
(plan-years create/approve/close, plan-positions list/card/create/edit/cancel/approve with
the quarterly split + `QUARTERS_SUM_MISMATCH`, units read). `RJ-<year>-<5>` from the
`sequences` service in the creating transaction; items numbered `<position>-<quarter>`.
Approval flips every draft position to `approved` and emits the event (FEAT-06 derives the
budget). `plan:read` / `plan:read:own_department` OR-access is enforced in the service
(the guard is single-permission); the `:own_department` scope resolves the department from
the user's position. `nest build` (tsc) + eslint on changed files PASS. Container
validation, the twin-shared tests and the Python twin are pending (parent).
