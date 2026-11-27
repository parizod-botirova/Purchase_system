# Feature 09 — Dashboard & reports (frontend)

- Feature ID: FEAT-09
- Status: todo
- Depends on: FEAT-09 of the API
- App: `javascript/purchase-system-ui`
- Consumes: FEAT-09 of the API (`../purchase-system-api/context/api-context.md`)
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL`, dev port)
- Out of scope: writing any data; the purchase/issue screens (FEAT-07/08); the audit log
  (FEAT-03)

## Goal

The home page (Bosh sahifa) shows each role the live state of procurement at a glance —
open issues, overdue answers, paused deadlines, the quarter plan, purchases by stage — and
the reports page shows department spend as charts. Both read-only; lists export to Excel.

## Screens

- **03 — Bosh sahifa / Dashboard** (`/`): the KPI tiles + the quarter-plan chart + the
  "active purchases by stage (overdue first)" list.
- **10 / 11 — Department reports** (`/reports`): planned vs cap vs committed vs spent per
  department and year, as charts + a table, with Excel export.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Dashboard tiles render the Part B §5c figures from `GET /dashboard`: open issues,
      overdue answers, paused purchases + total paused working days, issues solved this month
      + average answer time (working days)
- [x] Quarter-plan chart: per quarter, plan items stacked as completed / in progress / not started / overdue (Part B §1a, 2026-11-23); current quarter marked; clicking the overdue part opens Reja grafigi → Kechikkan
- [ ] "Active purchases by stage" list, overdue first, each row linking to the purchase
- [ ] Department-spend report (`/reports`): grouped bar chart planned / cap / committed /
      spent per department for a chosen year; a table beneath with the same numbers
- [ ] Year selector drives `GET /reports/department-spend?year=`; purchases-by-stage chart
      from `GET /reports/purchases-by-stage`
- [ ] Export buttons: purchase list → `POST /exports/purchases`, report → `POST /exports/reports`;
      a toast with the download link; past exports listed from `GET /exports`
- [ ] Figures respect role scope (the API returns only what the caller may see); tiles the
      role has no permission for are not rendered (`dashboard:read` vs `reports:read`)
- [ ] Loading skeletons, empty states, and error states on every tile/chart
- [ ] All money shown as so'm with a space thousands separator (tiyin → so'm, Part A §2)

## API consumed

From the FEAT-09 API (never invent endpoints — Part D rule 4):
`GET /dashboard`, `GET /reports/department-spend?year=`, `GET /reports/purchases-by-stage`,
`POST /exports/purchases`, `POST /exports/reports`, `GET /exports`. The `{ success, data }`
envelope and minor-unit amounts come from the API; the UI formats and charts them.

## Notes

- Charts use the project chart library over design tokens (no hardcoded colors); light/dark
  safe. Numbers format with a space thousands separator and comma decimal (`1 250 000,50`).
- Dates `DD.MM.YYYY`, time `HH:mm`, Asia/Tashkent; "this month" matches the API's Tashkent
  month. Week starts Monday.
- Locale uz (default) / ru / en through `t(...)`; stage names, quarters and department names
  resolve from the API's `name_uz/ru/en` with uz fallback — no hardcoded copy.
- The dashboard is the landing route after sign-in for XT and BD (`dashboard:read`); other
  roles land on their most relevant list. Reports are for XT, IQ, KP, IA, BD (`reports:read`).
- Amounts are never recomputed client-side from parts; the UI shows what the views return.

## Implementation home

`src/features/reporting/` per `context/architecture.md`:
- `pages/` `dashboard.page.tsx`, `reports.page.tsx`
- `components/` `kpi-tile`, `quarter-plan-chart`, `stage-breakdown-list`,
  `department-spend-chart`, `export-button`, `year-select`
- `services/reporting.service.ts`, `types/reporting.ts` (snake_case mirror)
- Routes: `/` (dashboard) and `/reports` under the dashboard layout

## Check log

<!-- Written by /review. -->
