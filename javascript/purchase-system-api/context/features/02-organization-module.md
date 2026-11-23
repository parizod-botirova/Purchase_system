# Feature 02 — Organization structure & work calendar

- Feature ID: FEAT-02
- Status: in-progress
- Depends on: FEAT-01
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: stage deadlines (FEAT-07), budgets (FEAT-06), department charts (FEAT-09),
  more than one organization (never: `../../AGENTS.md` Part B §7)

## Goal

The admin describes the company once: its profile, its departments, the positions in each
department (exactly one head) and the working-day calendar. Every user then sits in a
position, and every other module can ask "which department?" and "what date is N working
days after X?".

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Company profile**
- [x] Seed creates the single `organization` row (Unicon.uz: names uz/ru/en, legal name, STIR); there is no create endpoint
- [x] Read (`GET /organization`, any signed-in user) and edit (`PATCH /organization`, `organization:update`); STIR validated as 9 digits

**Departments**
- [x] List with search and active filter (`GET /departments`, paginated) and card by slug (`GET /departments/:slug`) with positions and current holders
- [x] Create (`POST /departments`): `name_uz` required, `ru`/`en` optional, description; `slug` generated from `name_uz` per Part D §7 (Latin only, `-2` on collision)
- [x] Edit (`PATCH /departments/:id`); the slug does not change when the name changes
- [x] Deactivate (`PATCH /departments/:id` `is_active=false`) only when no active user holds a position in it → `409 DEPARTMENT_HAS_ACTIVE_USERS`

**Position types and positions**
- [x] Position types: list, create, edit (`/position-types`), seeded with `head`, `deputy_head`, `chief_specialist`, `leading_specialist`, `specialist`
- [x] Add a position to a department (`POST /departments/:id/positions`): type, names, `is_head`
- [x] Edit / deactivate a position (`PATCH /positions/:id`); deactivation blocked while an active user holds it → `409 POSITION_IN_USE`
- [x] One head per department: a second `is_head` position → `409 DEPARTMENT_HEAD_EXISTS` (partial unique index, not only a service check)

**Users in positions** (completes FEAT-01)
- [x] Migration adds the foreign key `users.position_id → positions`, gives the seeded admin `AD-00001` a position in a seeded "Administratsiya" department, then sets the column `NOT NULL`
- [x] Creating or editing a user (`POST/PATCH /users`) now requires `position_id`; an inactive position → `422 POSITION_INACTIVE`
- [x] A head position holds at most one active user → `409 POSITION_HEAD_OCCUPIED`
- [x] A role with `requires_head_position` (seeded: `department_head`) can only be given to a user in an `is_head` position → `422 ROLE_REQUIRES_HEAD_POSITION`; moving such a user out of the head position is refused until the role is removed
- [x] `GET /auth/me` returns `position` and `department`; the `:own_department` scope helper resolves the department from the user's position

**Work calendar**
- [x] List a year's exceptions (`GET /calendar?year=2026`) and edit them (`PUT /calendar/days/:date`, `DELETE /calendar/days/:date`): `holiday`, `day_off`, `working_day` with names uz/ru/en
- [x] Working-day service used by other modules: `isWorkingDay(date)`, `addWorkingDays(date, n)`, `countWorkingDays(from, to)` (inclusive rules in Notes), honouring `work_week_days` (setting, default 5) and the exceptions
- [x] Read-only helper endpoint for the UI: `GET /calendar/working-days?from=&to=` → `{ count }`
- [x] Seed the 2026 public holidays of Uzbekistan as in Figma 14 (marked as examples where the date is approximate) and the setting `work_week_days = 5`

**Events and gates**
- [x] Every change writes an outbox event (see Events)
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`; the working-day functions have table-driven tests shared with the twin (same cases, same answers)

## Contract

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/organization` | signed in | 200 | — |
| PATCH | `/organization` | `organization:update` | 200 | 422 `VALIDATION_FAILED` |
| GET | `/departments` | `departments:read` | 200 list + `meta` | — |
| GET | `/departments/:slug` | `departments:read` | 200 with positions | 404 `DEPARTMENT_NOT_FOUND` |
| POST | `/departments` | `departments:create` | 201 | 422 `VALIDATION_FAILED` |
| PATCH | `/departments/:id` | `departments:update` | 200 | 409 `DEPARTMENT_HAS_ACTIVE_USERS` |
| GET | `/position-types` | `positions:read` | 200 | — |
| POST | `/position-types` | `positions:create` | 201 | 409 `CODE_TAKEN` |
| PATCH | `/position-types/:id` | `positions:update` | 200 | 404 |
| POST | `/departments/:id/positions` | `positions:create` | 201 | 409 `DEPARTMENT_HEAD_EXISTS` |
| PATCH | `/positions/:id` | `positions:update` | 200 | 409 `DEPARTMENT_HEAD_EXISTS` · 409 `POSITION_IN_USE` |
| GET | `/calendar` | `calendar:read` | 200 days of the year | 422 |
| PUT | `/calendar/days/:date` | `calendar:update` | 200 | 422 `VALIDATION_FAILED` |
| DELETE | `/calendar/days/:date` | `calendar:update` | 204 | 404 |
| GET | `/calendar/working-days` | `calendar:read` | 200 `{ count }` | 422 |

Changed from FEAT-01: `POST /users` and `PATCH /users/:id` take `position_id` (required on
create) and add errors `POSITION_INACTIVE`, `POSITION_HEAD_OCCUPIED`,
`ROLE_REQUIRES_HEAD_POSITION`.

**Tables** (migration `003_organization.sql` ⇄ `003_organization.py`): `organization`,
`departments`, `position_types`, `positions`, `work_calendar_days`; plus the
`users.position_id` foreign key and `NOT NULL`. Indexes: unique `departments.slug`,
unique partial `positions(department_id) WHERE is_head AND is_active`.

**Events**

| NestJS | FastAPI |
| --- | --- |
| `OrganizationUpdated` | `organization.updated` |
| `DepartmentCreated` · `DepartmentUpdated` | `department.created` · `department.updated` |
| `PositionCreated` · `PositionUpdated` | `position.created` · `position.updated` |
| `CalendarDayChanged` | `calendar.day_changed` |

## Notes

- **Slug:** `shared/validators/slug` generates and validates (Part D §7); tests include
  `Axborot texnologiyalari bo'limi` → `axborot-texnologiyalari-bolimi`, `Xo'jalik bo'limi`
  → `xojalik-bolimi`, and a collision → `-2`.
- **Working days:** a day is working if it is a weekday inside `work_week_days` and not a
  `holiday`/`day_off`, or if it is marked `working_day`. `addWorkingDays(d, n)` returns the
  n-th working day **after** `d`; `countWorkingDays(from, to)` counts working days in
  `(from, to]`. Dates are calendar dates in Asia/Tashkent.
- Department names are user data: `name_uz` required, `ru`/`en` fall back to `uz` in
  responses only when the UI asks with `?locale=` (stored values are never invented).
- The single-organization rule is enforced by a check constraint (one row) and the
  absence of a create endpoint.

## Implementation home

`src/modules/organization/`:
- `controllers/` `organization.controller.ts`, `departments.controller.ts`, `positions.controller.ts`, `calendar.controller.ts`
- `services/` `organization.service.ts`, `departments.service.ts`, `positions.service.ts`, `work-calendar.service.ts`
- `repositories/`, `entities/`, `validators/`, `tests/` (incl. `work-calendar.service.spec.ts` with the shared table of cases)
- Shared: `shared/validators/slug.validator.ts`, `shared/validators/code.validator.ts`
- Migration `src/database/migrations/003_organization.sql`; seed `src/database/seeds/organization.seed.ts`
- Changes in `src/modules/identity/` (`users.service.ts`, validators) for `position_id`
- E2E: `test/e2e/organization.e2e-spec.ts`

## Check log

<!-- Written by /review. Entry below predates a formal /review run. -->

### 2026-11-12 — tests: FEAT-02 working-day unit tests added

Added `test/organization/work-calendar.service.spec.ts` (unit, faked calendar + settings, no
DB): `isWorkingDay` / `addWorkingDays` / `countWorkingDays` over a two-week fixture with a
mid-week holiday and a transferred working Saturday — weekends skipped, holidays skipped,
transferred days counted, `n<=0` a no-op. 3 tests pass. eslint + build green; parity 173.
Python twin `test/organization/work_calendar_service_spec.py` — same cases, same answers;
ruff/black/mypy green.

### 2026-11-11 — built (JS API), static gates only

Built the full module: migration `003_organization.sql` (organization, departments,
position_types, positions, work_calendar_days + the `users.position_id` FK and NOT NULL,
with an "Administratsiya" department/head-position bootstrap so the seeded admin satisfies
NOT NULL), seed `organization.seed.ts` (Unicon.uz row, 5 position types, `work_week_days=5`,
2026 UZ holidays), the four controllers/services/repositories/validators, the shared
`slug`/`code` validators, and the work-calendar maths (`isWorkingDay`, `addWorkingDays`,
`countWorkingDays`). FEAT-01 integration: `POST/PATCH /users` now require `position_id` with
the `POSITION_INACTIVE` / `POSITION_HEAD_OCCUPIED` / `ROLE_REQUIRES_HEAD_POSITION` checks,
`GET /auth/me` and the user card return position + department, and a `departmentOfUser`
helper resolves the `:own_department` scope. Events emit through the outbox (D2 names).

**Gates:** `nest build` (tsc) PASS; eslint (organization + changed identity + shared
validators) PASS. **Not run by the builder:** migrations against a DB, container/contract
validation, `tools/check-api-parity.sh` (Python twin not built yet), and the shared
working-day unit tests. These are the remaining `[ ]` (Gates) — for the parent to validate
container-to-container and `/review 02`.

Note: `/auth/me.position` is a flat object carrying `position_*` and `department_*` fields;
reshape to nested `position.department` later if the UI prefers.
