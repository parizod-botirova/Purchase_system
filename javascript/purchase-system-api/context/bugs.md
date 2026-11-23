# Bugs

Every bug for this app. `/review` adds bugs, `/solve` fixes them, the developer decides
`wont-fix`. Format and statuses: `AGENTS.md` §2–§3. Newest first.

| Bug | Feature | Severity | Status |
| --- | --- | --- | --- |
| BUG-07-1 | FEAT-07 | critical | solved |
| BUG-01-1 | FEAT-01 | important | solved |
| BUG-00-5 | FEAT-00 | important | open |
| BUG-00-4 | FEAT-00 | important | solved |
| BUG-00-1 | FEAT-00 | critical | solved |
| BUG-00-2 | FEAT-00 | important | solved |
| BUG-00-3 | FEAT-00 | minor | solved |

<!-- Bug blocks go below this line, newest first. -->

### BUG-07-1 — Stage never advances: the completion check reads outside the mutation transaction
- Feature: FEAT-07 · Capability: completing the last checkpoint of a stage auto-starts the next with its deadline
- Severity: critical
- Status: solved
- Found: 2026-11-11 by /review (full 10-stage walk)
- Where: `src/modules/procurement/services/stages.service.ts` (`isCurrentStageComplete` → `purchases.allocationOf` / `activeCheckpointCodes` / `deliveryOf`)
- Expected: when the action that completes a stage commits (e.g. stage-2 `approve` sets `approved_at`), `tryAdvance` sees it and advances to the next stage
- Actual: the completion-check reads ran on `this.db` (a pooled connection), not the open transaction `tx`, so they could not see the just-applied `approved_at`/checkpoint (still uncommitted in `tx`). `isCurrentStageComplete` returned false, the purchase stayed on stage 2 forever, and every later stage then `409 STAGE_NOT_CURRENT`. The whole procurement workflow could not progress past stage 2. The core test missed it because stage 2 never completed there (reference-price `422` without a document)
- Fix: thread `tx` through the three completion-check reads (`activeCheckpointCodes`, `allocationOf`, `deliveryOf` take an optional `sql: Sql = this.db`); `isCurrentStageComplete(tx, …)` and `tryAdvance` pass the transaction. Proven by the full 10-stage walk (XR-2026-000004): start → stages 2…10 → `completed`, with checkpoints, required documents and a balanced exchange (deposit 200 000 + payment 800 000 = contract 1 000 000). Same fix mirrored in the Python twin (BUG-07-1 there) (2026-11-11)

### BUG-01-1 — FEAT-01 has no Python twin: parity gate fails (26 files)
- Feature: FEAT-01 · Capability: Gates (lint, typecheck, build, unit + e2e tests, `./tools/check-api-parity.sh`)
- Severity: important
- Status: solved
- Found: 2026-11-11 by /review
- Solved: 2026-11-11
- Where: `python/purchase-system-api/src` (no `modules/identity`, no `002_identity`, no identity seed)
- Expected: every FEAT-01 JS file has its Python twin in the same feature (`../../AGENTS.md` Part D §6); the parity gate passes
- Actual: `tools/check-api-parity.sh` fails — 26 JS files have no Python twin, all FEAT-01: the whole `src/modules/identity/*` (controllers, services, repositories, entities, validators — 23 files), `src/database/seeds/identity_seed`, `src/shared/decorators/allow_password_change_decorator`, `src/shared/utils/bcrypt`. The JS side of FEAT-01 is built and integration-validated; the Python side is not started
- Fix: built FEAT-01 in `python/purchase-system-api` — Alembic `002_identity` (schema identical to `002_identity.sql`), the identity seed, services/controllers/repositories/validators, and the outbox events (D2 dotted names). `tools/check-api-parity.sh` now passes (86 twin files). Validated container-to-container against the py stack (auth incl. must-change gate, roles CRUD, delegations overlap/revoke, users) and `pg_dump --schema-only` matches JS (285 lines). Two FEAT-00 blockers were fixed to boot the PY app at all — see the Python `bugs.md`: Alembic never committed, and `AIOKafkaProducer` rejected a kwarg (2026-11-11)
- Note: the parity total was 26 (all FEAT-01), **down from the 54 in BUG-00-1** — the Python FEAT-00 filenames were present, so BUG-00-1 is stale; `/review 00` should mark it solved

### BUG-00-5 — Standalone seed one-off commits nothing
- Feature: FEAT-00 · Capability: seed (`pnpm run db:seed` writes the base seed idempotently)
- Severity: important
- Status: open
- Found: 2026-11-11 during FEAT-01 integration testing
- Where: `src/database/seed.ts` (`seed()` runs each step in `db.transaction(...)`)
- Expected: `node dist/database/seed.js` against an empty/partial database commits the base seed (10 roles, permission catalog, grants, settings, `AD-00001`) and exits
- Actual: run as a standalone one-off on the dev network, the script connects but commits **nothing** — roles/permissions/settings/`AD-00001` unchanged after the run. The process does now exit (a `process.exit(0)` backstop was added 2026-11-11), but no rows are written. The **same** seed committed `core_settings` when run through the prod-stack entrypoint earlier, so the failure is specific to the standalone dev one-off, not the SQL. Not yet root-caused: the standalone script's `db.transaction()` appears not to commit, while the app's request-time `db.transaction()` (e.g. create-user) commits normally against the same DataSource config
- Note: the 2026-11-11 `process.exit` backstop in `migrate.ts` / `seed.ts` / PY `seed.py` fixes hang-on-exit only; the no-commit remains. Workaround in use: seed the needed rows via `psql`

### BUG-00-4 — Two migrators on a fresh database: one crashes creating `migrations`
- Feature: FEAT-00 · Capability: `pnpm run db:migrate` applies the forward-only migrations…
- Severity: important
- Status: solved
- Found: 2026-11-10 by /review
- Where: `src/database/migrate.ts` (`CREATE TABLE IF NOT EXISTS migrations` runs before `pg_advisory_lock`)
- Expected: any number of migrators started at once on an empty database (e.g. two API replicas on the first deploy) all finish; one applies, the others report "up to date"
- Actual: both race on `CREATE TABLE IF NOT EXISTS`; Postgres raises `duplicate key value violates unique constraint` (pg_type) and one process exits 1. Reproduced 5/10 runs with two `node dist/database/migrate.js` on a fresh database. The existing concurrent e2e misses it because its table already exists
- Fix: `migrate()` takes the advisory lock before `CREATE TABLE IF NOT EXISTS migrations`, so only one migrator touches the catalog at a time. Proven by e2e `two migrators on a fresh database both finish` (10 rounds on a new database, two DataSources; failed with the pg_type duplicate key before the fix) and unit `migrate.spec.ts` (no statement runs before the lock); manual race of two `node dist/database/migrate.js` processes: 0/40 failures (was 5/10) (2026-11-10)

### BUG-00-3 — JWT verification does not pin the algorithm
- Feature: FEAT-00 · Capability: Global prefix `/api/v1`; global `JwtAuthGuard` + `PermissionGuard`
- Severity: minor
- Status: solved
- Found: 2026-11-10 by /review
- Where: `src/shared/guards/jwt-auth.guard.ts` (`jwt.verify(…)`)
- Expected: `jwt.verify(token, secret, { algorithms: ['HS256'] })`, so only the algorithm we sign with is accepted
- Actual: no `algorithms` option; jsonwebtoken 9 still rejects `none`, so this is hardening, not an open hole
- Decision: pin the algorithm? → Pin to HS256 (2026-11-10)
- Fix: `jwt.verify(…, { algorithms: ['HS256'] })` in the guard; `accessToken()` test helper takes an algorithm; e2e `only HS256 tokens are accepted (BUG-00-3)` proves an HS512 token gets 401 AUTH_REQUIRED (failed before the fix) (2026-11-10)

### BUG-00-2 — Migration advisory lock runs on pooled connections and can hang
- Feature: FEAT-00 · Capability: `pnpm run db:migrate` applies the forward-only migrations…
- Severity: important
- Status: solved
- Found: 2026-11-10 by /review
- Where: `src/database/migrate.ts` (`pg_advisory_lock` / `pg_advisory_unlock` via `db.query`)
- Expected: lock, migrations and unlock on one dedicated connection (a `QueryRunner`), so the lock is always released by the session that took it
- Actual: each `db.query` may use a different pool connection; the unlock can miss (returns false) and a later lock call on another connection waits forever. Reproduced: a loop of lock/unlock with other queries in between hung until killed
- Fix: `migrate()` takes one `QueryRunner` and runs lock, the `migrations` table, every migration transaction and unlock on it, then releases it. Proven by `test/database/migrate.spec.ts` (fake DataSource that throws on pooled `db.query`; failed before the fix) and `test/e2e/migrate.e2e-spec.ts` (20 runs under a busy pool leave no advisory lock held; two concurrent runs finish) (2026-11-10)

### BUG-00-1 — API parity gate fails: 54 JS files have no Python twin
- Feature: FEAT-00 · Capability: gates (`./tools/check-api-parity.sh`)
- Severity: critical
- Status: solved
- Found: 2026-11-10 by /review
- Solved: 2026-11-11 by /review 00
- Where: `tools/check-api-parity.sh` → `python/purchase-system-api/src`
- Expected: every new JS file has its Python twin in the same feature (`../../AGENTS.md` Part D §6)
- Actual: 54 files now (the BUG-00-2 tests added `test/database/migrate_spec.py` and `test/e2e/migrate_e2e_spec.py`); the JS side of FEAT-00 is built and the Python side is not yet; solved by building FEAT-00 in `python/purchase-system-api` (`configs/`, `database/`, `events/`, `health_*`, `modules/{core,identity,organization,audit,notification}`, `shared/…`, tests)
- Fix: the full Python API is now built for every module (00–09). `./tools/check-api-parity.sh` passes — **169 twin files match**, 0 untwinned; `pg_dump --schema-only` of both databases is identical (924 lines). Confirmed by `/review 00` on 2026-11-11
