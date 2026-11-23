# Feature 04 — Notifications (in-app)

- Feature ID: FEAT-04
- Status: in-progress
- Depends on: FEAT-01 (users, permissions, delegations)
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: email / SMS / Telegram / push channels (later integrations, Part A §8); the
  bell/list UI (FEAT-04 frontend); the dashboard counters (FEAT-09); the daily deadline job
  itself (owned by FEAT-07 deadlines, which calls this module's notify service)

## Goal

Every user sees the things that need their attention in one place: when a purchase step
lands in their court, a purchase is returned, an issue is raised or answered, or a deadline
is near. This feature owns the `notifications` table, the service that fans an event out to
the right recipients, and the read API; the business modules (FEAT-07, FEAT-08) trigger it.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Read own feed**
- [x] List own notifications newest-first (`GET /notifications`, signed in, paginated) with an unread filter (`?unread=true`)
- [x] Unread count (`GET /notifications/unread-count` → `{ count }`) for the bell badge
- [x] Mark one read (`PATCH /notifications/:id/read`) — only the recipient's own row → `404 NOTIFICATION_NOT_FOUND` otherwise; idempotent
- [x] Mark all read (`POST /notifications/read-all`) → `{ updated }`
- [x] Every endpoint is own-scoped: a user only ever reads or changes rows where `user_id` is themselves (no permission needed beyond signed-in)

**Fan-out (the notify service, used by other modules)**
- [x] `notify(kind, { entity_type, entity_id, params })` resolves recipients and inserts one row per recipient in the caller's transaction; recipients are **users holding a given permission**, narrowed to a department when the rule is `:own_department` (`../../AGENTS.md` Part B §5b)
- [x] The seven MVP triggers from Part B §5b are modelled as notification `kind`s: step handed over (`step_assigned`), purchase returned at stage 2 (`purchase_returned`), issue raised (`issue_raised`), issue answered (`issue_answered`), deadline in 1 working day (`deadline_soon`), deadline passed (`deadline_passed`)
- [x] A recipient never gets a notification for their own action (the actor is excluded); delegation is respected (an active delegate holding the permission is a recipient)
- [x] Each row stores a stable `kind` + `params` (jsonb) + `entity_type`/`entity_id`, not rendered text — the UI renders uz/ru/en from the `kind` and `params`

**Events and gates**
- [x] Subscribes to the business events that drive Part B §5b (from FEAT-07/08) and calls `notify`; emits `NotificationCreated` so a future real-time channel can push
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1/§5.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/notifications` | signed in (own) | 200 list + `meta` | 422 `VALIDATION_FAILED` |
| GET | `/notifications/unread-count` | signed in (own) | 200 `{ count }` | — |
| PATCH | `/notifications/:id/read` | signed in (own) | 200 | 404 `NOTIFICATION_NOT_FOUND` |
| POST | `/notifications/read-all` | signed in (own) | 200 `{ updated }` | — |

Row shape: `{ id, kind, entity_type, entity_id, params, is_read, read_at, created_at }`.

**Tables** (migration `004_notification.sql` ⇄ `004_notification.py`; columns per
`tools/schema-map/index.html`): `notifications (id uuid, user_id uuid → users, kind text
CHECK in the kind list, entity_type text, entity_id uuid, params jsonb NOT NULL DEFAULT '{}',
is_read boolean NOT NULL DEFAULT false, read_at timestamptz, created_at timestamptz)`.
`entity_type` + `entity_id` point at purchases / issues **without a foreign key** (Part C:
later modules referenced by type + id). Index `ix_notifications_user_unread ON notifications
(user_id, is_read, created_at DESC)`.

**Events**

| NestJS | FastAPI |
| --- | --- |
| `NotificationCreated` | `notification.created` |

Consumed (to create rows) — the Part B §5b triggers, emitted by FEAT-07/08:
`PurchaseStageStarted`, `PurchaseReturned`, `IssueRaised`, `IssueAnswered`,
`DeadlineApproaching`, `DeadlinePassed` (names finalised with those features).

## Notes

- **Recipient resolution** reuses FEAT-01: "users holding permission X" via `role_permissions`
  + `user_roles` + active `user_delegations`; `:own_department` narrows to the department of
  the user's position (FEAT-02). Until FEAT-02/07 exist, `notify` is unit-tested with seeded
  users + permissions and synthetic events.
- **No rendered text stored** — `kind` + `params` only, so uz/ru/en stays in the UI and a
  locale change re-renders old rows (Part A §1). `params` carries ids/numbers, never personal
  data beyond a user number.
- **Idempotency** — marking an already-read row read is a no-op 200; `read-all` only touches
  the caller's unread rows.
- **Retention** — rows are kept (no `deleted_at`, Part D §7); a prune job is out of scope.
- **Not a channel** — this is in-app only; email/SMS/Telegram are later integrations (Part A §8)
  that would subscribe to `NotificationCreated`.

## Implementation home

`src/modules/notification/` per `context/architecture.md`:
- `controllers/` `notifications.controller.ts`
- `services/` `notifications.service.ts` (read API + `notify` fan-out + recipient resolution)
- `repositories/` `notifications.repository.ts`
- `subscribers/` `notification.subscriber.ts` (consumes the §5b business events)
- `entities/`, `validators/`, `tests/`
- Migration `src/database/migrations/004_notification.sql`; no seed (demo rows come from the demo purchases)
- E2E: `test/e2e/notification.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-12 — deadline daily job wired (all six §5b triggers now fire)

Added the last §5b trigger, the time-based one: a daily `deadline_reminders` cron (08:00
Tashkent, via the existing `CronProvider`, paused in tests) runs `DeadlinesService.notifyDeadlines`,
which finds active purchases whose current stage is due within one working day (or overdue)
and notifies that stage's owners — `deadline_soon` / `deadline_passed`. New repo query
`dueStagePurchases`. Both twins; new `deadlines.e2e-spec.ts` ⇄ `deadlines_e2e_spec.py`
(the query finds the due purchase, the job runs); procurement e2e still passes; eslint/tsc +
ruff/black/mypy green; parity 181. The host API boots with the cron registered. All six §5b
notification kinds (`step_assigned`, `purchase_returned`, `issue_raised`, `issue_answered`,
`deadline_soon`, `deadline_passed`) now fire from real activity.

### 2026-11-12 — FEAT-07 stage triggers wired (capability complete)

Wired the remaining §5b triggers into the procurement flow, completing the
subscribe-and-notify capability: a **stage advance** notifies the new stage's first-step
owners (map in `StagesService.tryAdvance`), **references submitted** → the economist
(`purchases:approve`), **legal review / deposit sent** hand off to procurement
(`purchases:update:payment_term` / `:contract_price`), and a **stage-2 return** → procurement
(`purchases:create`). Calls run inside each service's existing transaction; the actor is
excluded (and never holds the next step's permission on an advance, so no self-notify). Both
twins; procurement + issue e2e pass (10-stage walk unbroken), eslint/tsc + ruff/black/mypy
green; parity 179. **Verified live:** reference-price → IQ `step_assigned`; IQ approve →
stage 3 → XT `step_assigned`. Remaining (out of FEAT-04 scope): the `deadline_soon` /
`deadline_passed` daily job (owned by FEAT-07 deadlines).

### 2026-11-12 — FEAT-08 issue triggers wired to notify

Wired the first §5b business events into `notify`: **issue raised** → the procurement
officers who can answer it (`issues:answer`), and **issue answered** → the person who raised
it. Extended `notify` to accept explicit `user_ids` (backend-only, not a wire change) so a
single named recipient (the raiser) can be notified alongside the existing permission-based
fan-out; the actor is still excluded. `IssuesService.raise`/`answer` call it inside their
transaction (the `NotificationCreated` event rides the same outbox). Verified live: IQ raises →
XT is notified `issue_raised`; XT answers → IQ is notified `issue_answered`. Both twins; issue
+ notification e2e pass; eslint/tsc + ruff/black/mypy green; parity 179. **Still `[ ]`:** the
FEAT-07 triggers (`step_assigned` on stage handover, `purchase_returned` at stage 2) and the
`deadline_soon`/`deadline_passed` daily job.

### 2026-11-12 — tests: FEAT-04 notification e2e added

Added `test/e2e/notification.e2e-spec.ts` (service-level, real infrastructure): the `notify`
fan-out resolves recipients from a permission (`users:read`) and inserts one row per holder in
the caller's transaction, excluding the actor (asserted by count, so it is independent of how
many users the dev DB holds); the own-scoped feed then lists newest-first with the unread
filter, the unread-count, mark-one-read (idempotent; `NOTIFICATION_NOT_FOUND` on an unknown
row) and read-all over the caller's unread rows only. 1 test passes container-to-container;
eslint + tsc green; parity 178. Python twin `test/e2e/notification_e2e_spec.py` passes;
ruff/black/mypy green.

### 2026-11-11 — built (JS API)

Notification module built: migration `005_notification.sql` (`notifications` table + the
kind CHECK + `ix_notifications_user_unread`), entity, validator, repository, service,
controller, subscriber hook, module (exports `NotificationsService`). `nest build` (tsc) +
eslint green. **Note: migration numbered 005** — 003 = organization, 004 = audit (spec's
`004_notification` was stale).

- Read own feed (`GET /notifications` + `?unread`, `/unread-count`, `PATCH /:id/read`
  idempotent + `404 NOTIFICATION_NOT_FOUND`, `POST /read-all` → `{ updated }`): built,
  own-scoped (no permission beyond signed-in). `UPDATE … RETURNING` avoided (counts via a
  prior SELECT).
- `notify(tx, { kind, permission, entity_type, entity_id, params, department_id?, actor_id? })`:
  resolves recipients (users holding the permission ∪ active delegates, `:own_department`
  narrows by the user's position department, actor excluded), inserts one row per recipient
  in the caller's transaction, emits `NotificationCreated`. The 6 §5b kinds modelled.
- `[ ]` Not done: the Kafka subscription to the §5b business events (those events don't exist
  until FEAT-07/08 — the `NotificationSubscriber.handle` hook is ready for them); unit/e2e
  tests; container validation (parent's) and the Python twin (parity).
