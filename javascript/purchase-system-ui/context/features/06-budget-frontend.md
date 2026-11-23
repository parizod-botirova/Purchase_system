# Feature 06 — Department budgets (frontend)

- Feature ID: FEAT-06
- Status: todo
- Depends on: FEAT-06 of the API (endpoints registered in the API's `context/api-context.md`)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Out of scope: committed/spent charts and the home dashboard (FEAT-09 UI); the stage-2
  over-budget warning inside a purchase (FEAT-07 UI).

## Goal

The economist (IQ) sees each department's budget for a year — allocated (derived from the
approved plan) against an optional cap — sets caps and budget codes, and the CEO (BD) reads
the same. The screen consumes FEAT-06 of the API and invents no endpoint (Part D rule 4).

## Screens

- **10 — Department budgets:** a list of departments for the year with allocated vs cap, a
  utilization bar and `over_cap` flag; filter by year.
- **11 — Budget detail:** one department's allocated breakdown (the approved positions that sum
  to it), with cap and budget-code editors for `budgets:update`.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Budget list (`/budgets` or a tab under reports) renders departments for the selected year from `GET /budgets?year=`, each with allocated, cap, utilization bar and `over_cap` badge
- [ ] Year selector (defaults to the current plan year)
- [ ] Budget detail (11) shows the approved-position breakdown from `GET /budgets/:department_id`
- [ ] Set / clear a cap (`PUT /budgets/:department_id/cap`) — shown only for `budgets:update` (IQ); a cap below allocated is accepted and the row shows `over_cap`
- [ ] Set the budget code (`PUT /budgets/:department_id/code`) — `budgets:update` only
- [ ] BD sees the same read views without the cap/code editors
- [ ] Amounts render tiyin→so'm (space thousands, comma decimal); all copy via `t(...)` in `uz/ru/en`; tokens-only styling, a11y, lint, typecheck, build, tests pass

## Contract

Consumes FEAT-06 of the API (source of truth: the API's `context/api-context.md`):
`GET /budgets`, `GET /budgets/:department_id`, `PUT /budgets/:department_id/cap`,
`PUT /budgets/:department_id/code`. The UI invents no endpoint.

## Notes

- **Roles** (Part B §2): `budgets:read` = IQ, BD (read the views); `budgets:update` = IQ only
  (cap + code editors). Buttons render by the effective permissions from `GET /auth/me`.
- **Derived allocated** (Part B §5a): allocated = Σ approved plan positions; it is read-only in
  the UI (it changes only when FEAT-05 approves/cancels a position). The UI shows it, never
  edits it.
- **Money** (Part A §2): integer tiyin from the API; display so'm without decimals, space
  thousands, comma decimal; cap input captures so'm and converts to tiyin before `PUT`.
- **Locale/format:** default `uz`, `DD.MM.YYYY`, `Asia/Tashkent`; department names from
  `name_uz/ru/en` with `uz` fallback.
- **Guard is UX-only:** a `401/403` clears the session; the backend is the authz source of truth.

## Implementation home

`src/features/budget/` per `context/architecture.md`: `pages/` (budget list, budget detail),
`components/` (utilization bar, cap/code editors), `services/budget.service.ts`, `types/`
(snake_case mirrors), `hooks/`; route under `/budgets` (or a reports tab) in
`src/app/router.tsx`; strings in `src/shared/i18n/messages/{uz,ru,en}.json`.

## Check log

<!-- Written by /review. -->
