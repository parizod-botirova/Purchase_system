# Feature 06 — Department budgets

- Feature ID: FEAT-06
- Status: in-progress
- Depends on: FEAT-05
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: the stage-2 over-budget warning and the committed/spent tallies during a
  purchase (FEAT-07 computes them against this budget); dashboards and charts (FEAT-09). This
  feature owns the budget figure, the optional cap and the budget code — nothing moves money.

## Goal

Each department has a yearly budget that equals the sum of its approved plan positions
(derived, not entered). The economist (IQ) may set an optional cap and a budget code per
department and year, and reads allocated-vs-cap; the CEO (BD) reads budgets too. Committed and
spent are views computed in FEAT-09 from purchases, not stored here.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Budgets (derived)**
- [x] List department budgets for a year (`GET /budgets?year=`): each department with its
      derived `allocated_amount_minor` = Σ approved plan positions, its optional cap and code
- [x] Budget card for one department and year (`GET /budgets/:department_id?year=`) with the
      position breakdown that makes up the allocated amount
- [x] The allocated amount is always recomputed from approved plan positions (FEAT-05), never
      stored as a figure that can drift

**Caps and codes**
- [x] Set an optional yearly cap (`PUT /budgets/:department_id/cap`, `budgets:update`): one row
      per `(department_id, year)`; removing the cap clears it
- [x] Set the budget code (`PUT /budgets/:department_id/code`, `budgets:update`) used by the
      economist's allocation at stage 2 (FEAT-07)
- [x] A cap below the already-allocated amount is allowed but flagged (`over_cap = true`); the
      API never blocks the plan on a cap

**Gates**
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/budgets` | `budgets:read` | 200 list (`?year=`) | 422 `VALIDATION_FAILED` |
| GET | `/budgets/:department_id` | `budgets:read` | 200 budget + breakdown (`?year=`) | 404 `DEPARTMENT_NOT_FOUND` |
| PUT | `/budgets/:department_id/cap` | `budgets:update` | 200 | 404 `DEPARTMENT_NOT_FOUND` · 422 `VALIDATION_FAILED` |
| PUT | `/budgets/:department_id/code` | `budgets:update` | 200 | 404 · 422 `VALIDATION_FAILED` |

Every route also returns 401 `AUTH_REQUIRED`, 403 `PERMISSION_DENIED` where it applies. `year`
defaults to the current plan year when omitted.

**Tables** (migration `006_budget.sql` ⇄ Alembic `006_budget.py`; columns per
`tools/schema-map/index.html`): `department_budget_caps` (unique `(department_id, year)`,
holds the optional cap and the budget code). The **allocated** amount is derived at query time
from `plan_positions` (FEAT-05) joined to the department — it has no table. Committed and spent
are FEAT-09 views over `purchases`; they are **not** stored here (Part B §5a).

**Events** (D2 mapping; payloads carry ids only)

| NestJS | FastAPI |
| --- | --- |
| `BudgetCapSet` · `BudgetCodeSet` | `budget.cap_set` · `budget.code_set` |

## Notes

- **Derived budget** (Part B §5a): department budget = Σ `estimated_amount_minor` of its
  **approved** plan positions for the year. It changes whenever FEAT-05 approves or cancels a
  position; it is never written as a standalone number.
- **Committed vs spent** are **not** this feature: committed = contract-or-max price of
  non-stopped purchases approved at stage 2; spent = contract price where stage-6 payment is
  done. FEAT-09 computes both; FEAT-07 uses this budget for its stage-2 warning.
- **The cap is a soft limit.** Approving over budget is a warning with a required comment at
  stage 2 (FEAT-07), stored on the allocation and the audit log — this feature never blocks on
  the cap; it only records it and flags `over_cap`.
- **Money is integer tiyin** (Part A §2) throughout: `cap_amount_minor`, `allocated_amount_minor`.
- **Scope:** `budgets:read` = IQ and BD; `budgets:update` = IQ only (Part B §2).
- Names and codes follow `../../AGENTS.md` Part D §7.

## Implementation home

`src/modules/budget/` per `context/architecture.md`:
- `controllers/` `budgets.controller.ts`
- `services/` `budgets.service.ts` (derives allocated from `plan_positions`)
- `repositories/` `budgets.repository.ts`, `budget-caps.repository.ts`
- `entities/`, `validators/` (Zod, snake_case)
- Migration `src/database/migrations/006_budget.sql`
- E2E: `test/e2e/budget.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-12 — tests: FEAT-06 budget e2e added

Added `test/e2e/budget.e2e-spec.ts` (service-level, real infrastructure): the allocated amount
is the sum of a department's approved plan positions (a draft position is excluded), a cap
below the allocated amount raises `over_cap` (and a roomy cap clears it), the budget code is
stored, and a cap on an unknown department is refused (`DEPARTMENT_NOT_FOUND`). 2 tests pass
container-to-container. eslint + build green; parity 175. Python twin
`test/e2e/budget_e2e_spec.py` passes; ruff/black/mypy green.

### 2026-11-11 — built (JS API)

Budget module built: migration **007_budget.sql** (`department_budget_caps`, unique
`(department_id, year)`; allocated is **derived**, not stored); `budgets.controller`
(GET `/budgets` + `/budgets/:department_id`, PUT `/budgets/:department_id/cap` + `/code`);
`budgets.service` (allocated = Σ `estimated_amount_minor` of approved `plan_positions`
joined to `plan_years.year`; `over_cap` computed; `year` defaults to the current
Asia/Tashkent year); `budgets.repository` + `budget-caps.repository` (cap/code upsert,
each setter touches only its own column); events `BudgetCapSet`/`BudgetCodeSet` via the
outbox. No new error codes (`DEPARTMENT_NOT_FOUND` reused). `pnpm build` (tsc) + eslint
green. Not yet container-validated or twinned (parent's next steps).
