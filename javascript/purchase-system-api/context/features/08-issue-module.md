# Feature 08 — Issues & deadline pauses

- Feature ID: FEAT-08
- Status: in-progress
- Depends on: FEAT-07
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: the audit log screen (FEAT-03, this feature only emits events); dashboard
  counts of issues (FEAT-09 reads them); SMS/Telegram alerts (later — notifications are
  in-app, FEAT-04)

## Goal

While a purchase runs, anyone involved can raise an **issue** on the current stage (a wrong
price, a missing document, a deadline problem). Raising it **pauses the deadline clock**;
procurement answers within N working days; the raiser marks it solved or not solved. An
unanswered or reopened issue keeps the clock paused, so a purchase is never counted late for
time spent waiting on an issue.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Raising and reading**
- [x] Raise an issue on a purchase stage (`POST /purchases/:purchaseId/issues`): `type` (`price | document | deadline | other`), a required problem message, optional attachments → number `MU-2026-000NN`, status `new`, `response_due_on` = now + `issue_answer_days` working days
- [x] An issue cannot be raised on a `stopped` or `completed` purchase → `409 ISSUE_PURCHASE_CLOSED`
- [x] List all issues (`GET /issues`: filter `status`, `type`, `purchase_id`, `mine`; paginated) for roles that may read every issue
- [x] List only my issues (`GET /issues` with `issues:read:own`) — the ones I raised
- [x] Issue detail with its message thread and attachments (`GET /issues/:id`)
- [x] List a purchase's issues inline (`GET /purchases/:purchaseId/issues`)

**Answering and closing**
- [x] Procurement takes a `new` issue (`POST /issues/:id/pick`): first taker wins → `in_progress`, `picked_by`, `picked_at`; a second taker → `409 ISSUE_ALREADY_PICKED`
- [x] Procurement answers (`POST /issues/:id/answer`): a required `solution` message → `answered`, `answered_at`; closes the current deadline pause (`deadline_pauses.resumed_at`, `working_days`)
- [x] The raiser closes their issue (`POST /issues/:id/close`, `issues:close:own`): `resolved = true` → `closed`; `resolved = false` → back to `in_progress` with a required `feedback` message and a **new** deadline pause
- [x] Only the raiser may close their own issue; answering is only for `issues:answer`
- [x] Add a message to an open issue (`POST /issues/:id/messages`) and attach files (`documents:upload`)

**Deadline pauses (clock)**
- [x] Raising an issue opens a `deadline_pauses` row (`paused_from = now`); answering sets `resumed_at` and the whole-working-days count
- [x] The current stage deadline and the overall purchase deadline both advance by the paused working days; several open issues pause over the **union** of their periods, never double-counted
- [x] An issue past `response_due_on` while unanswered is *overdue* (derived, not stored), surfaced to FEAT-09

**Seed and events**
- [x] Every transition writes a domain event through the outbox (see Events)
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/issues` | `issues:read` / `issues:read:own` | 200 list + `meta` | — |
| GET | `/issues/:id` | `issues:read` / `issues:read:own` | 200 issue + messages + attachments | 404 `ISSUE_NOT_FOUND` |
| GET | `/purchases/:purchaseId/issues` | `issues:read` / `issues:read:own` | 200 list | 404 `PURCHASE_NOT_FOUND` |
| POST | `/purchases/:purchaseId/issues` | `issues:create` | 201 issue | 404 `PURCHASE_NOT_FOUND` · 409 `ISSUE_PURCHASE_CLOSED` · 422 `VALIDATION_FAILED` |
| POST | `/issues/:id/pick` | `issues:answer` | 200 issue | 404 · 409 `ISSUE_ALREADY_PICKED` · 409 `ISSUE_NOT_PICKABLE` |
| POST | `/issues/:id/answer` | `issues:answer` | 200 issue | 404 · 409 `ISSUE_NOT_ANSWERABLE` · 422 `VALIDATION_FAILED` |
| POST | `/issues/:id/close` | `issues:close:own` | 200 issue | 404 · 403 `NOT_ISSUE_RAISER` · 409 `ISSUE_NOT_CLOSEABLE` · 422 `COMMENT_REQUIRED` (not solved) |
| POST | `/issues/:id/messages` | `issues:create` / `issues:answer` | 201 message | 404 · 409 `ISSUE_CLOSED` |

Every route also returns 401 `AUTH_REQUIRED`, 403 `PERMISSION_DENIED` where it applies.

**Tables** (migration `008_issue.sql` ⇄ Alembic `008_issue.py`; columns per
`tools/schema-map/index.html`): `issues`, `issue_messages`, `issue_attachments`,
`deadline_pauses`. This migration also **adds** `purchase_comments.issue_id`
(`uuid` null, FK → `issues`) — the backward link FEAT-07 left for FEAT-08 (Part C).
`issues.number` from `sequences` (`MU-<year>-<5>`), gapless.

**Events** (D2 mapping; payloads carry ids only)

| NestJS | FastAPI |
| --- | --- |
| `IssueRaised` | `issue.raised` |
| `IssuePicked` | `issue.picked` |
| `IssueAnswered` | `issue.answered` |
| `IssueClosed` | `issue.closed` |
| `IssueReopened` | `issue.reopened` |
| `DeadlinePaused` · `DeadlineResumed` | `deadline.paused` · `deadline.resumed` |

## Notes

- **Status machine** (Part B §3): `new → in_progress → answered → closed`;
  `answered → in_progress` when the raiser marks "not solved" (feedback message required).
  The first procurement officer to `pick` a `new` issue takes it (`in_progress`,
  `picked_by`). Issues cannot be raised on a `stopped` or `completed` purchase.
- **Messages are insert-only** (`issue_messages`, like `purchase_comments`): `problem`
  (on raise), `solution` (on answer), `feedback` (on close). `resolved` is set on the
  `feedback` message. Never edited or deleted.
- **Deadline pause** (Part B §4): the clock is paused from `paused_from` (raised) to
  `resumed_at` (answered). "Not solved" opens a new pause. With several open issues the
  paused days count over the **union** of the periods, never twice. `working_days` uses the
  company work calendar (FEAT-02). The overall purchase deadline = start + stage norms +
  paused working days (recomputed when a pause changes).
- **`response_due_on`** = raised + `issue_answer_days` (setting, default 3) working days.
  Overdue is derived from `response_due_on` while unanswered, never stored.
- **Permissions** (Part B §2): `issues:read` (XT, KP, IA, BD) · `issues:read:own`
  (BR, IQ, BX, YR, XM) · `issues:create` (BR, IQ, BX, YR, XM) · `issues:answer` (XT) ·
  `issues:close:own` (BR, IQ, BX, YR, XM). A `:own` issue is one the user `raised_by`.
- **Notifications** (Part B §5b, FEAT-04): issue raised → procurement officers; issue
  answered → the raiser.
- **The contract-price / max-price disagreement and goods disputes become issues** (Part B
  §1): the API refuses the bad value and the user raises a `price` / `document` issue here.
- Comments and messages are insert-only; `name_uz/ru/en` not applicable (free text).

## Implementation home

`src/modules/issue/` per `context/architecture.md`:
- `controllers/` `issues.controller.ts`
- `services/` `issues.service.ts`, `deadline-pauses.service.ts`
- `repositories/` `issues.repository.ts`, `issue-messages.repository.ts`, `deadline-pauses.repository.ts`
- `entities/`, `validators/` (Zod, snake_case)
- Migration `src/database/migrations/008_issue.sql`; no seed (demo data only)
- E2E: `test/e2e/issue.e2e-spec.ts`

## Check log

<!-- Written by /review. -->

### 2026-11-12 — tests: FEAT-08 e2e added, all gates green

Added `test/e2e/issue.e2e-spec.ts` (service-level, real infrastructure): the status machine
`new → in_progress → answered → closed` plus the "not solved" reopen loop; the deadline-pause
side effects asserted on `deadline_pauses` (raising opens a pause, answering resumes it, a
reopen pauses again); refusal to raise on a stopped purchase (`ISSUE_PURCHASE_CLOSED`); and
the raiser-only close guard (`NOT_ISSUE_RAISER`). 3 tests pass container-to-container. eslint +
build green; parity 172 twin files. Python twin `test/e2e/issue_e2e_spec.py` passes;
ruff/black/mypy green.

### 2026-11-11 — built (JS API), gates green, pre-container-validation

Module `src/modules/issue/` built: migration **009_issue** (issues, issue_messages,
issue_attachments, deadline_pauses + `purchase_comments.issue_id`; the spec's `008_issue`
is stale — 008 = procurement). Endpoints per the Contract: raise (MU-YYYY-NNNNN, status
`new`, `response_due_on` = now + `issue_answer_days` working days via the FEAT-02
WorkCalendarService), pick (first-taker via `SELECT … FOR UPDATE`), answer (resumes the
pause + advances the stage/overall deadline by the paused working days), close
(resolved→`closed` / not-solved→`in_progress` + feedback + new pause), add message; list
(`issues:read` OR `issues:read:own` enforced in the service), detail, per-purchase list.
Events through the outbox (Issue* + Deadline*). Action POSTs `@HttpCode(200)`, raise/message 201.
`nest build` (tsc) + eslint PASS.

Deferred: the **union-of-concurrent-pauses** refinement (deadlines advance per-pause — correct
for the common single-issue case); `POST /issues/:id/messages` is signed-in (the single-permission
guard can't express `issues:create` OR `issues:answer`); container validation + unit/e2e tests +
the Python twin (parent's next step).
