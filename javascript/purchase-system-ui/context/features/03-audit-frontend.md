# Feature 03 — Audit log (frontend)

- Feature ID: FEAT-03
- Status: todo
- Depends on: FEAT-03 of the API (must be in `context/api-context.md`); FEAT-01 UI (auth shell)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Consumes: FEAT-03 of the API
- Out of scope: exporting the log; charts (FEAT-09); writing anything (the log is read-only);
  inventing endpoints not in the API's FEAT-03 contract

## Goal

An auditor or admin opens the system log and reads, newest first, who did what and when
across the whole system, with filters for actor, entity, action and date range, and sees
delegated actions as "X on behalf of Y". The screen only appears for users who may read it.

## Screens

Figma 12 (system log). Route `/audit-log` in the dashboard shell; the sidebar entry shows only
for `audit_logs:read`.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Audit table (`/audit-log`): columns **when** (`DD.MM.YYYY HH:mm`, Asia/Tashkent), **actor**, **action**, **entity**, with newest first and server pagination (`page`/`limit` → `meta.total_pages`)
- [ ] Delegated rows render "actor **on behalf of** delegator" when `on_behalf_of` is present; system/seed actions render "system"
- [ ] Filter bar: entity type, action (both from `GET /audit-logs/facets`, never hardcoded), actor (by number), and a date range (from/to); filters combine and sync to the URL query so a view is shareable
- [ ] Row expand / detail drawer (`GET /audit-logs/:id`) showing the full payload with ids resolved to numbers/names where the API provides them
- [ ] Empty state (no rows for the filter), loading skeletons, and an error state that does not swallow a `403`
- [ ] The whole screen and its sidebar entry are hidden unless `GET /auth/me` includes `audit_logs:read`; a direct visit without it redirects/blocks (backend still enforces)
- [ ] PINFL or other masked fields arrive already masked from the API and are shown as-is (`3**********12`); the UI never un-masks
- [ ] Tokens-only styling, responsive table (horizontal scroll / stacked on narrow), a11y (sortable headers, labelled filters), every string via `t(...)` uz/ru/en

## API consumed

From the API's FEAT-03 contract (`context/api-context.md`): `GET /audit-logs`
(`entity_type`, `entity_id`, `event`, `actor_id`/`actor_number`, `from`, `to`, `page`, `limit`),
`GET /audit-logs/facets`, `GET /audit-logs/:id`, and `GET /auth/me` for the permission gate.
No endpoint is invented (`../../AGENTS.md` Part D rule 4).

## Notes

- **Access** — `audit_logs:read` is only `internal_auditor` (IA) and `org_admin` (AD)
  (`../../AGENTS.md` Part B §2); the sidebar entry and route are gated on it.
- **Time & format** — render `occurred_at` in Asia/Tashkent, `DD.MM.YYYY HH:mm`; date-range
  inputs are Tashkent calendar dates. Thousands space / decimal comma where numbers appear.
- **Action labels** — `event_name` values (e.g. `UserLocked`) map to friendly uz/ru/en labels
  via an i18n lookup keyed by the event name, with a readable fallback for unknown events.
- **Read-only** — no create/edit/delete controls anywhere; the log is the immutable trail.
- **Performance** — paginate on the server; do not fetch the whole log; keep filters in the URL.

## Implementation home

`src/features/audit/`: `pages/audit-log.tsx`, `components/` (filter bar, audit table, detail
drawer, actor cell), `services/audit.service.ts`, `hooks/` (TanStack Query), `types/`
(snake_case mirror), route + gated sidebar entry in `src/app/router.tsx` and the shell,
i18n keys (incl. the event-name label map) in `shared/i18n/messages/{uz,ru,en}.json`.

## Check log

<!-- Written by /review. -->
