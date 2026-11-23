# Progress Tracker

Single source of truth for build state. Every stage that changes state updates this file
before finishing. Sessions resume from this file, not from chat history.

---

## Next

> The single next action. Every stage updates this line as its last step.

- **2026-11-20 (Figma pass):** Purchase window rebuilt to Figma (`features/procurement/detail/*`, new `pages/PurchaseDetailPage.tsx`; the old page is kept as `pages/PurchaseDetailPageLegacy.tsx` — to restore, point `/purchases/:number` in `app/router.tsx` at it). List: role column sets + "Ustunlar" picker (`features/procurement/list/*`). Reja grafigi: tabs (Yillik reja / Rejaga yangi kiritilgan), quarter, linked purchase, quarterly sub-items with bought status. Menu follows Figma per role; Hisobotlar → Bo'limlar grafigi (charts kept). API: additive read fields only (detail info, list columns, plan quarters/links, `unplanned` filter). Not yet verified in the browser: per-role menus (Docker stopped mid-check). Pending: plan quantity (needs a schema column), API v1.2 workflow.
- **2026-11-20:** Charts moved to MUI X Charts v9 (`@mui/x-charts`; recharts removed). Dashboard: issues donut, quarter chart (click selects the quarter card), stacked stage chart (click → `/procurement?stage=N`, overdue part adds `overdue=true`); Reports: department budget chart (click → department filter) + utilization gauge. Theme bridge: `shared/components/charts/` (tokens resolved from CSS vars, light/dark). Next: UI for the v1.2 process changes once the API has them.
- Run `/review 00` for this app after FEAT-00 is `done` in both APIs.

---

## Features

Counts mirror the feature files; statuses follow `AGENTS.md` §2 (`todo` · `in-progress` · `done`).

| Feature | Title | Status | Capabilities ([x]/total) | Open bugs | Updated |
| ------- | ----- | ------ | ------------------------ | --------- | ------- |
| FEAT-00 | Setup & scaffold | todo | 0/11 (not checked yet) | 0 | 2026-11-08 |

---

## Session notes

Append-only, newest first. One dated line per significant event.

- 2026-11-10 — UI filename contract standardized: custom React components/pages/layouts/providers use PascalCase; hooks and non-component modules use camelCase; generated shadcn primitives remain lowercase.
- 2026-11-09 — Single-company decision: one seeded organization, departments → positions (`is_head`), no `organization_id` on business tables. Modules 00–09 and the permission catalog are in `../../AGENTS.md`.
- 2026-11-08 — Workflow skills (`review`, `solve`; `parse-feature` was merged into `review` the same day) at the workspace root; features carry a capability checklist; bugs live in `context/bugs.md`; no task or bug folders.
- 2026-11-08 — Parity decisions D1–D6 locked (see `../../AGENTS.md` Part D (Language parity) §3).

## Open questions

Unresolved ambiguities any agent has surfaced. Cleared by the developer.

- VERIFY items in `../../AGENTS.md` Part A (Uzbekistan domain) (VAT, ESF, data residency) need confirmation from a local accountant/lawyer.
- Parity with the twin app `python/purchase-system-ui` — divergences D1–D6 DECIDED 2026-11-08 (`../../AGENTS.md` Part D (Language parity) §3); keep new divergences out or log them here.
