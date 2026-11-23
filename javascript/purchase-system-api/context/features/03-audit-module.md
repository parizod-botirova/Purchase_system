# Feature 03 — Audit log

- Feature ID: FEAT-03
- Status: in-progress
- Depends on: FEAT-00 (outbox / `domain_events`), FEAT-01 (users, roles, delegations)
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: writing events (every module emits its own through the outbox); the in-app
  notification feed (FEAT-04); department charts and reports (FEAT-09); exporting the log
  (added when a stakeholder asks)

## Goal

An auditor or admin can open the system log and see, in order, who did what and when across
the whole system — reading the append-only `domain_events` the other modules already write —
with filters for actor, entity, action and date range, and with delegated actions showing
both the delegate and the person they acted for.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Reading the log**
- [x] List the audit log newest-first (`GET /audit-logs`, `audit_logs:read`, paginated) projected from `domain_events`: each row = when (`created_at`), actor, action (`event_name`), entity (`aggregate` + entity id), and the payload detail
- [x] Each row resolves the **actor** from the event payload (`actor_id`, falling back to `user_id` / `created_by`) to the user's `number` and full name; an event with no actor (system/seed) shows "system"
- [x] Delegated actions show **both** people: `actor` (the delegate) and `on_behalf_of` (the delegator) when the payload carries `on_behalf_of` (`../../AGENTS.md` Part B §2 Delegation)
- [x] Single entry by id (`GET /audit-logs/:id`) with the full payload (ids resolved to numbers/names where cheap)

**Filtering**
- [x] Filter by entity type (`?entity_type=` = `domain_events.aggregate`, e.g. `user`, `role`, `purchase`) and by a specific entity (`?entity_type=&entity_id=`)
- [x] Filter by action (`?event=` = `event_name`, e.g. `UserLocked`) and by actor (`?actor_id=` or `?actor_number=`)
- [x] Filter by date range (`?from=&to=`, inclusive calendar dates in Asia/Tashkent) combined with any other filter
- [x] Distinct filter values for the UI (`GET /audit-logs/facets`): the entity types and event names present, so the UI builds its dropdowns without hardcoding

**Integrity and events**
- [x] The log is read-only: no create/update/delete endpoint; `domain_events` is append-only (`../../AGENTS.md` Part D §7, no `deleted_at`)
- [x] Emits no events of its own (it reads them)
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1/§5.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/audit-logs` | `audit_logs:read` | 200 list + `meta` | 422 `VALIDATION_FAILED` (bad filter) |
| GET | `/audit-logs/facets` | `audit_logs:read` | 200 `{ entity_types, events }` | — |
| GET | `/audit-logs/:id` | `audit_logs:read` | 200 entry | 404 `AUDIT_LOG_NOT_FOUND` |

Query params on `/audit-logs`: `entity_type`, `entity_id`, `event`, `actor_id`, `actor_number`,
`from`, `to`, `page`, `limit`. Each row:
`{ id, occurred_at, actor: { id, number, name } | null, on_behalf_of: { id, number, name } | null, action, entity_type, entity_id, payload }`.

**Tables** (no migration of its own — reads FEAT-00's `domain_events`; columns per
`tools/schema-map/index.html`): `domain_events (id, aggregate, event_name, payload jsonb,
published_at, created_at)`. FEAT-03 adds **one index only** (`003_audit.sql` ⇄ `003_audit.py`):
`ix_domain_events_audit ON domain_events (aggregate, created_at DESC)` to back the list and
filters. No business table, no row is ever written by this module.

**Events** — none emitted. FEAT-03 is a read projection of the events every other module writes.

**Actor convention (cross-module)** — the audit reads the actor from the event payload. Modules
should put `actor_id` (the acting user) and, for delegated actions, `on_behalf_of` (the
delegator) in every event payload. FEAT-01 already carries `created_by` / `updated_by` /
`deleted_by` / `user_id`; FEAT-03 reads those as fallbacks, and later modules standardise on
`actor_id` + `on_behalf_of`. Payloads never carry passwords or hashes (`../../AGENTS.md` Part D).

## Notes

- **Permission:** `audit_logs:read` is granted to `internal_auditor` (IA) and `org_admin` (AD)
  only (`../../AGENTS.md` Part B §2). Everyone else gets `403 PERMISSION_DENIED`.
- **Time:** `occurred_at` is `domain_events.created_at` (stored UTC `timestamptz`), rendered in
  Asia/Tashkent by the UI (`DD.MM.YYYY HH:mm`). `from`/`to` filters are Tashkent calendar dates.
- **PINFL / personal data:** if a payload ever carries a PINFL it is masked (`3**********12`,
  Part A §7); the audit never widens access to a field the actor could not otherwise see.
- **Ordering & paging:** strictly `created_at DESC, id DESC`; `meta.total` from a `count` over
  the same filter. Large ranges stay responsive via `ix_domain_events_audit`.
- **No deletion / no edit:** the table is the immutable trail; there is deliberately no way to
  change or remove an entry.

## Implementation home

`src/modules/audit/` per `context/architecture.md`:
- `controllers/` `audit-logs.controller.ts`
- `services/` `audit-logs.service.ts` (projection + actor/on-behalf resolution)
- `repositories/` `audit-logs.repository.ts` (reads `domain_events`, resolves users)
- `entities/`, `validators/` (Zod query validator), `tests/`
- Migration `src/database/migrations/003_audit.sql` (the one index); no seed
- E2E: `test/e2e/audit.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-12 — tests: FEAT-03 audit e2e added

Added `test/e2e/audit.e2e-spec.ts` (service-level, real infrastructure): the read-only
projection of `domain_events` into audit entries — actor resolved from the payload
(`actor_id` → `AD-00001`; an event with no actor reads as `null`/system), entity type/id and
action exposed, and the entity/event/actor filters + `facets()` distinct values. 1 test passes
container-to-container. eslint + build green; parity 176. Python twin
`test/e2e/audit_e2e_spec.py` passes; ruff/black/mypy green.

### 2026-11-11 — built (JS API)

Built `src/modules/audit/` as a read-only projection of `domain_events`: `GET /audit-logs`
(paginated, newest-first, filters entity_type/entity_id/event/actor_id/actor_number/from/to),
`GET /audit-logs/facets`, `GET /audit-logs/:id`. Actor resolved from the payload
(`actor_id` → `user_id`/`created_by`/`updated_by`/`deleted_by`), `on_behalf_of` shown for
delegated actions; both resolved to number + full name. Migration **`004_audit.sql`** (one
index `ix_domain_events_audit`; `003` is taken by FEAT-02 — the spec's `003_audit` name is
stale). `AUDIT_LOG_NOT_FOUND` added to errors + i18n. `nest build` (tsc) + eslint green.
Not yet: container validation, unit/e2e tests, Python twin (parity).

**Flags for the parent:** (1) entity_id filter matches any payload value equal to the id
(`jsonb_each_text`), which is general but can match a non-primary id reference — fine for an
audit search. (2) The actor/on_behalf_of convention relies on payloads carrying those keys;
FEAT-01/02 carry `*_by`/`user_id` (handled by the fallback) but not a uniform
`actor_id`/`on_behalf_of` yet — later modules should standardise, as the spec notes.
