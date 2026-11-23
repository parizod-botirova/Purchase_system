# Feature 09 — Reporting, dashboard & export

- Feature ID: FEAT-09
- Status: in-progress
- Depends on: FEAT-07, FEAT-08
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: writing any business data (reporting is read-only over earlier modules); the
  audit log (FEAT-03); charts rendering (FEAT-09 UI); scheduled report emails (later)

## Goal

Give each role the numbers it needs without touching the workflow: a home **dashboard** with
the live figures (open issues, overdue answers, paused deadlines, plan by quarter, purchases
by stage), **department charts** (planned vs cap vs committed vs spent), and **Excel export**
of the purchase and report lists. Everything here is computed from FEAT-05…08 data through
SQL views — this module owns no business state except an export log.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Dashboard (Bosh sahifa, Part B §5c)**
- [x] `GET /dashboard` returns, exactly: open issues (`new` + `in_progress`), issues past
      their answer deadline, purchases with a paused deadline + total paused working days,
      issues solved this month + average answer time (working days), plan by quarter
      (purchases and positions), and active purchases by stage, overdue first
- [ ] Figures respect the caller's scope: a `:own_department` reader sees only their
      department's purchases and plan; full readers see all

**Reports & charts**
- [x] `GET /reports/department-spend?year=` — per department: planned, cap, committed, spent
      (Part B §5a), from `department_spend_v`
- [x] `GET /reports/purchases-by-stage` — count of active purchases per stage, overdue first
- [x] Committed = contract price (or max price until known) of stage-2-approved, non-stopped
      purchases; Spent = contract price of purchases whose stage 6 (payment) is done
- [x] All amounts are integer tiyin; the API returns minor units, the UI formats

**Export**
- [x] `POST /exports/purchases` builds an Excel of the purchase list for the given filters,
      stores it as a file, writes a `report_exports` row, returns the file reference
- [x] `POST /exports/reports` exports a report (e.g. department spend) to Excel the same way
- [x] `GET /exports` lists my past exports with their filters and file links

**Events**
- [x] Reporting emits **no** domain events (read-only); it only writes `report_exports`
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/dashboard` | `dashboard:read` | 200 figures (§5c) | — |
| GET | `/reports/department-spend?year=` | `reports:read` | 200 rows (planned, cap, committed, spent) | 422 `VALIDATION_FAILED` |
| GET | `/reports/purchases-by-stage` | `reports:read` | 200 counts per stage | — |
| POST | `/exports/purchases` | `purchases:export` | 202 `{ file_id, report_code }` | 422 `VALIDATION_FAILED` |
| POST | `/exports/reports` | `reports:export` | 202 `{ file_id }` | 422 `VALIDATION_FAILED` |
| GET | `/exports` | `reports:export` / `purchases:export` | 200 list + `meta` | — |

Every route also returns 401 `AUTH_REQUIRED` and 403 `PERMISSION_DENIED` where it applies.

**Tables / views** (migration `009_reporting.sql` ⇄ Alembic `009_reporting.py`; columns per
`tools/schema-map/index.html`): one real table `report_exports`, and the read **views**
`dashboard_kpis_v`, `department_spend_v`, `purchase_overview_v`. Views join FEAT-05…08
tables; they are part of the migration so both twins define them identically (the view SQL
is the source of truth in the Nest `.sql`, ported to Alembic — Part D §10).

**Events**: none. Reporting never writes business data; it only inserts `report_exports`.

## Notes

- **Dashboard figures are Part B §5c verbatim** — do not invent extra tiles. "This month" is
  the current calendar month in Asia/Tashkent. Average answer time is in working days from
  `deadline_pauses` (FEAT-08).
- **Committed / spent** (Part B §5a): committed uses the contract price once known, else the
  economist's max price, for stage-2-approved non-stopped purchases; spent uses the contract
  price where stage 6 (payment through the exchange) is done.
- **Scope**: `:own_department` readers (BR) see only their department — the views take a
  department filter from the caller's position; full readers (XT, IQ, KP, IA, BD) see all.
- **Money**: every `_minor` column is `bigint` tiyin (Part A §2); the API never rounds for
  display. Excel export writes so'm with a space thousands separator.
- **Permissions** (Part B §2): `dashboard:read` (XT, BD) · `reports:read` (XT, IQ, KP, IA,
  BD) · `reports:export` (XT, IQ, BD) · `purchases:export` (XT, IQ, BX, YR, XM, KP, IA, BD).
- Overdue and paused figures are **derived** (from `due_on` / `response_due_on` /
  `deadline_pauses`), never stored.

## Implementation home

`src/modules/reporting/` per `context/architecture.md`:
- `controllers/` `dashboard.controller.ts`, `reports.controller.ts`, `exports.controller.ts`
- `services/` `dashboard.service.ts`, `reports.service.ts`, `exports.service.ts` (PDFKit/xlsx)
- `repositories/` `reporting.repository.ts` (reads the views), `report-exports.repository.ts`
- `entities/`, `validators/` (Zod query params, snake_case)
- Migration `src/database/migrations/009_reporting.sql` (the three views + `report_exports`)
- E2E: `test/e2e/reporting.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-12 — tests: FEAT-09 reporting e2e added

Added `test/e2e/reporting.e2e-spec.ts` (service-level, real infrastructure): the dashboard
returns exactly the Part B §5c keys and clean-slate figures (purchases truncated → `open_issues`
0, `paused.purchases` 0, `purchases_by_stage` empty), `plan_by_quarter` reflects an approved
plan position's two quarters, the purchases-by-stage report is empty with no active purchases,
and `department_spend_v` reports the department's `planned` = the approved position estimate
(1000) with `committed`/`spent` 0 and no cap. Read-only; exports (storage-backed) left to
`/review`. 1 test passes container-to-container; eslint + tsc green; parity 179. Python twin
`test/e2e/reporting_e2e_spec.py` passes; ruff/black/mypy green.

### 2026-11-11 — built (JS API)

Migration **010_reporting.sql** (009 = issue; the spec's `009_reporting` is stale):
`report_exports` table + three views `dashboard_kpis_v` (scalar §5c KPIs),
`purchase_overview_v` (per purchase + derived overdue), `department_spend_v`
(per department+year: planned / cap / committed / spent per Part B §5a).
Module `src/modules/reporting/`: `GET /dashboard` (assembles §5c: open issues,
issues past answer deadline, paused purchases + total working days, issues solved
this month + avg answer working days, plan by quarter, purchases by stage overdue
first), `GET /reports/department-spend?year`, `GET /reports/purchases-by-stage`,
`POST /exports/purchases` + `POST /exports/reports` (Excel via **exceljs** →
stored through `FilesService` → `report_exports` row, 202 `{ file_id, report_code }`),
`GET /exports` (own past exports). No domain events. Gates: `nest build` (tsc) +
eslint green.

Deferred / notes: (1) `:own_department` scoping not implemented — the permission
catalog grants `dashboard:read`/`reports:read` only to full readers (XT/IQ/KP/IA/BD),
so BR has no dashboard access in MVP; left `[ ]`. (2) `GET /exports` is own-scoped,
signed-in (the `reports:export` OR `purchases:export` of the Contract can't be an
any-of on the single-permission guard). (3) Excel uses `exceljs` (JS) — the Python
twin should use `openpyxl` (a language-only divergence, like PDFKit/ReportLab).
(4) No container validation, unit/e2e tests, or Python twin — parent's next step.
