# Feature 05 — Annual plan (frontend)

- Feature ID: FEAT-05
- Status: todo
- Depends on: FEAT-05 of the API (endpoints registered in the API's `context/api-context.md`)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Out of scope: budget views (FEAT-06 UI); starting a purchase from a plan item (FEAT-07 UI).

## Goal

A planner (XT) opens the plan year, adds and edits positions with a quarterly split while it
is `collecting`, and the CEO (BD) approves or closes the year; a department head (BR) sees
only its own department's plan. The screen never invents endpoints — it consumes FEAT-05 of
the API (Part D rule 4).

## Screens

- **04 — Plan list (Reja grafigi):** the plan year with its positions, status badges, quarter
  columns and totals; filter by department/status; export.
- **04a — Add / edit position:** form for a position (department, subject `uz/ru/en`, estimated
  amount, four quarterly amounts) with live quarter-sum validation.
- **05 — Plan detail:** one position with its quarterly items, history and actions
  (approve / cancel) shown by permission.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Plan list (`/plan`) renders the year, positions, quarter columns and totals from `GET /plan-positions`, with status badges (`draft`/`approved`/`cancelled`) and year status (`collecting`/`approved`/`closed`)
- [ ] Department + status filters and search; a `plan:read:own_department` user (BR) sees only its department (the API scopes it — the UI shows no picker)
- [ ] Add position (04a): a form posting `POST /plan-positions`; the four quarters must sum to the estimated amount before submit (mirrors `QUARTERS_SUM_MISMATCH`)
- [ ] Edit a `draft` position (`PATCH /plan-positions/:id`); the form is read-only once the position is `approved` or `cancelled`
- [ ] Cancel a `draft` position with a required reason (`POST /plan-positions/:id/cancel`)
- [ ] CEO (BD) approves the year (`POST /plan-years/:id/approve`) and closes it (`POST /plan-years/:id/close`); the actions appear only for `plan:approve`
- [ ] CEO approves a late position (`added_after_approval`) from the plan detail (05)
- [ ] Plan detail (05) shows the position, its quarterly items and the unit (from `GET /units`)
- [x] "Kechikkan · N" tab (`?overdue=true`, deep link from the dashboard): positions with an overdue item; a red badge in the list ("Kechikkan" / "Qaror kutilmoqda")
- [x] Position card: item state (purchase / overdue / awaiting decision / late start allowed / cancelled); per overdue item XT proposes continue / move (quarter picker: current or later, unused) / cancel with a reason; BD approves or rejects (comment required to reject); decision history — `OverdueDecisionPanel.tsx`
- [x] Notifications for `plan_decision_proposed`, `plan_decision_made` (approved / rejected) and `plan_items_overdue` open Reja grafigi → Kechikkan
- [ ] Excel export of the list (`reports:export` / the list export endpoint)
- [ ] Amounts render as tiyin→so'm with space thousands and comma decimals; dates `DD.MM.YYYY`; all copy via `t(...)` in `uz/ru/en`; tokens-only styling, a11y, lint, typecheck, build, tests pass

## Contract

Consumes FEAT-05 of the API (source of truth: the API's `context/api-context.md`):
`GET /plan-years`, `POST /plan-years/:id/approve`, `POST /plan-years/:id/close`,
`GET /plan-positions`, `GET /plan-positions/:id`, `POST /plan-positions`,
`PATCH /plan-positions/:id`, `POST /plan-positions/:id/cancel`,
`POST /plan-positions/:id/approve`, `GET /units`. The UI invents no endpoint.

## Notes

- **Roles per screen** (Part B §2): XT creates/edits/cancels positions; BD approves/closes the
  year and approves late positions (view-only otherwise); BR reads only its own department; IQ,
  KP, IA read the whole plan. Buttons appear by the effective permissions from `GET /auth/me`.
- **Money** (Part A §2): the API returns integer tiyin; display so'm without decimals
  (`1 250 000 so'm`), space thousands, comma decimal; never parse money as float. Quarter inputs
  capture so'm and convert to tiyin before posting.
- **Locale/format:** default `uz` (Latin), `DD.MM.YYYY`, `HH:mm`, Monday week start,
  `Asia/Tashkent`. Position subject edits all three of `name_uz/ru/en`; the UI falls back to
  `uz` when a translation is empty.
- **Guard is UX-only:** a `401/403` clears the session; the backend is the authz source of truth.

## Implementation home

`src/features/planning/` per `context/architecture.md`: `pages/` (plan list, position form,
plan detail), `components/`, `services/planning.service.ts` (typed `api` calls), `types/`
(snake_case mirrors of the API), `hooks/`; routes mounted under `/plan` in `src/app/router.tsx`;
strings in `src/shared/i18n/messages/{uz,ru,en}.json`.

## Check log

<!-- Written by /review. -->
