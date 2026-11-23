# Feature 00 — Backend Setup & Scaffold

- Feature ID: FEAT-00
- Status: in-progress
- Depends on: none (this is the foundation — every other feature depends on it)
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: any domain module logic (identity, audit, procurement); they are their own features

> Source of truth for the project scaffold. No feature module may start until this
> feature is `done` and the app boots clean.

> **Already done (2026-11-08 setup):** NestJS 12 scaffold, Fastify adapter in `src/main.ts`,
> all stack libraries installed (`package.json`), ESLint + Prettier + Vitest configured;
> lint/typecheck/build/test/test:e2e pass. Remaining FEAT-00 work = everything below
> (env schema, Docker, DB/Redis/Kafka/S3 storage wiring, outbox, health, Swagger, aliases).

## Goal

Stand up the API as a runnable **NestJS modular monolith on the Fastify
adapter**: validate env at boot with Zod, connect Postgres + Redis + Kafka +
S3 storage, run forward-only raw SQL migrations, expose health + Swagger, and
prove the app builds (`nest build`) and boots (`node dist/main.js`) clean with all
the foundation modules registered.

## Stack (locked — from the reference template)

| Layer            | Choice                                                                       |
| ---------------- | ---------------------------------------------------------------------------- |
| Runtime          | Node.js ≥ 24 LTS (`node:24-alpine`)                                          |
| Framework        | NestJS 12 + **Fastify** adapter (`@nestjs/platform-fastify`) — installed     |
| Language         | TypeScript 6.0 (strict, ES modules, decorators + metadata)                  |
| Database         | PostgreSQL 16 via **TypeORM `DataSource`** as a query runner (`dataSource.query`) — raw parameterized SQL only |
| Migrations       | Numbered forward-only `.sql` files + `migrate.ts` runner (tracked in a `migrations` table) |
| Cache / sessions | Redis 7 (`ioredis`)                                                          |
| Events           | Kafka 3.9 (`kafkajs`) + transactional outbox **wired** (`shared/outbox/*`, `domain_events`, sweeper started at boot) — parity D3 |
| Background jobs  | no separate broker: Kafka consumers in `subscribers/` (event-driven) + the cron provider (scheduled); RabbitMQ dropped 2026-11-09 |
| Scheduling       | `@nestjs/schedule` `ScheduleModule.forRoot()` imported; custom `shared/providers/cron.provider` (croner) for scheduled jobs (deadline reminders, outbox sweeper) |
| Realtime         | WebSocket push via the `ws` library (`shared/providers/realtime.provider.ts`) — NOT socket.io |
| Validation       | Zod via a `ZodValidationPipe`; env validated with Zod                       |
| Auth primitives  | `jsonwebtoken` (access + refresh), `bcryptjs` password hashing (`shared/utils/bcrypt.ts`, SALT_ROUNDS=12); `otplib` installed for 2FA later |
| Logging          | `pino` via `nestjs-pino` (`pino-pretty` in dev)                             |
| API docs         | `@nestjs/swagger` (`/api/docs`)                                             |
| File storage     | S3-compatible (in-country in production, SeaweedFS in Docker for dev) via `shared/providers/storage.provider.ts` |
| Later (installed, not wired in MVP) | Nodemailer, Telegram, SMS (Eskiz), ESF (Didox/Faktura.uz), CBU rates, Cloudinary, PDFKit, QRCode |
| Testing          | Vitest + supertest (`@nestjs/testing`)                                      |
| Tooling          | ESLint + Prettier (no git hooks yet)                                        |
| Build            | `nest build` → `dist/`; run `node dist/main.js`                             |

Package manager: **pnpm** (real-infra tests run via `pnpm test`). One lockfile;
do not mix package managers.

## Folder structure (HARD CONTRACT)

TypeScript path aliases (`tsconfig.json` `paths`, resolved at build by `tsc` and
in dev/tests by `tsconfig-paths`): `@/*`, `@configs/*`, `@modules/*`,
`@shared/*`, `@events/*`, `@database/*`. Use them across top-level
folders; sibling layers within a module use relative imports.

```
src/
├── main.ts                 ← bootstrap: NestFactory + Fastify adapter, global prefix api/v1,
│                              global filter, swagger, raw-body parser, shutdown hooks, workers
├── app.module.ts           ← root @Module: imports core + feature modules; global APP_GUARD providers
├── app.controller.ts       ← @Public API info + liveness/readiness routes
├── app.service.ts          ← API metadata + Postgres/Redis/Kafka/S3 readiness probes
├── configs/                ← env.ts (Zod) · database.ts (TypeORM DataSource) · redis.ts · kafka.ts · swagger.ts
├── database/               ← migrate.ts · seed.ts · migrations/NNN_*.sql · seeds/
├── events/                 ← event.service.ts · event.topics.ts · publishers/ · subscribers/
├── modules/<name>/         ← one folder per domain module (controllers/services/repositories/entities/validators/subscribers)
└── shared/                 ← guards · filters · interceptors · pipes · decorators · providers · utils
                              constants · errors · i18n · outbox · cache · types · validators
Dockerfile                  ← multi-stage: development / builder / production
docker/                     ← compose/ · environments/ · images/ (postgres, redis, kafka, seaweedfs)
scripts/                    ← deploy.sh · health.sh · rollback.sh · smoke.sh
```

New top-level folders require developer approval.

## Modules registered at boot

> PROJECT OVERRIDE (purchase-system): this repo starts from **context files only —
> there is no template code**. "Status in template" below describes the reference
> design to build, not code that exists. The template's `analytic` and `payment`
> (Stripe) modules are **removed** for this project (see `context/project-overview.md`).

Foundation modules (registered in `app.module.ts` by this feature as empty shells,
built out by their own features):

| Module       | Built in   |
| ------------ | ---------- |
| identity     | FEAT-01    |
| organization | FEAT-02    |
| audit        | FEAT-03    |
| notification | FEAT-04    |

Business modules (`planning`, `budget`, `procurement`, `issue`, `reporting`, FEAT-05…09)
are registered by their own features, not here.

## Cross-cutting invariants (established here)

- **Env validated at boot** with Zod (`configs/env.ts`); invalid/missing env →
  `process.exit(1)`. Secrets `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
  `SESSION_TOKEN_SECRET` enforced **≥ 32 chars** by the schema.
- **Global guards** via `APP_GUARD` in `app.module.ts`: `JwtAuthGuard` then
  `PermissionGuard` (allowlist model). Routes opt out with `@Public()`.
- **Global filter** `AppExceptionFilter` maps `AppError` → localized JSON
  envelope `{ success:false, error:{ code, message, fields? } }`.
- **Global prefix** `api/v1` set in `main.ts`; controllers self-prefix.
- **Migrations** numbered, forward-only, idempotent; `uuid_generate_v4()` PKs,
  `TIMESTAMPTZ` timestamps, no `deleted_at` (deactivate instead: `../../AGENTS.md` Part D §7).
- **Graceful shutdown** via `app.enableShutdownHooks()` (drains HTTP → workers → pool).
- **Raw-body** parser available for signed inbound webhooks (none in MVP; later ESF and Telegram).
- **Timezone** `Asia/Tashkent` for business dates; DB stores `TIMESTAMPTZ` (UTC).
- **Money** stored as integer minor units (`BIGINT` tiyin), default currency `UZS` — see `../../AGENTS.md` Part A (Uzbekistan domain).
- **Docker** — layout, images, ports and rules are `../../AGENTS.md` Part D §4 (project
  `purchase-js-dev` for dev, `purchase-js-prod` for prod). Two dev modes: infra-only (`docker-compose.images.yml`, app on the host via
  `pnpm run start:dev` using `localhost` + host ports) and full stack
  (`docker-compose.dev.yml`, app in a container using service names such as `postgres:5432`,
  `kafka:9092`, `storage:9000`). `.env.example` documents both forms.
- All user-facing strings localized through `shared/i18n`.

## Environment variables (canonical keys)

Exactly the MVP list in `../../AGENTS.md` Part D §8 (`NODE_ENV` here, `APP_ENV` in the
FastAPI twin). Secret values live only in `.env.local` (git-ignored); `.env.example` mirrors
every key with placeholders and documents both the in-Docker (`@postgres:5432`) and host
(`localhost` + published port) forms. Host ports for this API: Postgres 5432, Redis 6379, Kafka 9094, storage 9000.

## Database tables (this feature owns: module 00 core)

`sequences` (gapless numbers), `files` (upload metadata), `settings` (system rules as
data), `domain_events` (outbox) and `processed_events` (consumer
idempotency). Columns follow `../../AGENTS.md` Part D §7; the table list for every module
is `tools/schema-map/index.html`. Module tables (`users`, `roles`, …) are created by
their own features, not here.

## Commands

- Dev: `pnpm start:dev` · Build: `pnpm build` · Start: `pnpm start:prod` (`node dist/main.js`)
- Lint: `pnpm run lint` · Typecheck: `pnpm run typecheck` · Test: `pnpm test`
- Migrate: `pnpm run db:migrate` · Seed: `pnpm run db:seed`
- Infra only: `docker compose -f docker/compose/docker-compose.images.yml up`

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [x] `pnpm install` succeeds against the single committed lockfile.
- [x] `src/` matches the folder contract; cross-folder imports use the path aliases (`@configs/*`, `@modules/*`, `@shared/*`, `@events/*`, `@database/*`).
- [x] `.env.example` lists every key of `../../AGENTS.md` Part D §8 with placeholders, in both the in-Docker and the host form; `.env.local` (git-ignored) holds real secrets.
- [x] `configs/env.ts` (Zod) validates the env at boot and exits on any missing/invalid key; the three secrets must be ≥ 32 chars.
- [ ] `pnpm run db:migrate` applies the forward-only migrations to an empty database; running it again changes nothing; the core tables match the twin (schema parity check).
- [x] Boot connects Postgres, Redis, Kafka and S3 storage; shutdown (`enableShutdownHooks`) drains HTTP, consumers and the pool.
- [x] The four foundation modules (identity, organization, audit, notification) are registered as empty shells and the app boots clean.
- [x] The outbox sweeper publishes an event written inside a transaction; a rolled-back transaction publishes nothing (D3).
- [x] Global prefix `/api/v1`; global `JwtAuthGuard` + `PermissionGuard` (deny by default, `@Public()` opt-out) are wired.
- [x] Success/error envelope helpers and the global exception filter return `{ success, data, meta? }` / `{ success, error }`; pagination meta is `{ page, limit, total, total_pages }`; a test rejects camelCase keys in responses (D4/D5).
- [x] `GET /health` and `/health/live` → 200; `/health/ready` → 200 with all dependencies up, 503 when one is down.
- [x] API docs render at `/api/docs` (Swagger) when `API_DOCS_ENABLED=true`.
- [x] `pnpm run build` exits 0 and `node dist/main.js` boots with no runtime errors in the first 5 seconds.
- [x] Lint, typecheck, build and tests pass.

**Docker infrastructure (identical in both twins; `../../AGENTS.md` Part D §4)**
- [x] `docker/` folder with `compose/docker-compose.images.yml`, `compose/docker-compose.dev.yml`, `environments/.env.docker.example` and `images/{postgres,redis,kafka,seaweedfs}` exactly as in Part D §4
- [x] `docker compose -p <project> -f docker/compose/docker-compose.images.yml up -d` starts Postgres, Redis, Kafka (KRaft) and SeaweedFS (S3), all reporting healthy, on this API's host ports from Part D §4
- [x] Postgres init adds `pgcrypto` and `btree_gist` (the database comes from `POSTGRES_DB`); Redis runs with a password and AOF; the API creates the files bucket at boot
- [x] Kafka has an internal listener for containers and a host listener for the app on the host; topics are created by the app at boot (auto-create off)
- [x] `docker-compose.dev.yml` runs the API in a container with hot reload against service names; the API waits for healthy infra
- [ ] Named volumes keep data across `down`; `down -v` resets it; both API stacks run at the same time with no port clash
- [x] Multi-stage `Dockerfile` (development / builder / production) builds and the production image boots
- [x] RabbitMQ client removed from dependencies (`amqplib` + `@types/amqplib` / `aio-pika`) and from the code tree

**Deployment: entrypoint, production stack, CI/CD (added 2026-11-10; fold into the tally on the next `/review`)**
- [x] `docker/entrypoint.sh` is the production image ENTRYPOINT: retries migrations while the DB warms up, runs the base seed when `SEED_ON_BOOT=true`, then execs the API (dev stays hot-reload).
- [x] The multi-stage production image builds with the entrypoint wired; `.dockerignore` excludes `.env.*` and the `docker/` compose/env/images subdirs so no secret is baked in.
- [x] `docker/compose/docker-compose.prod.yml` — self-contained prod stack: the GHCR image plus its own Postgres/Redis/Kafka/SeaweedFS on an internal network, only the API port published, `restart: unless-stopped`, secret passwords from `.env.prod`; validates with `compose config`.
- [x] `docker/environments/.env.prod.example` lists every key with `CHANGE_ME` placeholders; the real `.env.prod` is git-ignored.
- [x] `scripts/{deploy,health,rollback,smoke}.sh` (folder contract): `deploy.sh <tag>` pulls+starts this stack from GHCR, `smoke.sh` waits on `/health/ready`, `rollback.sh <tag>` redeploys an older tag, `health.sh` prints status.
- [x] Per-app `.github/workflows/ci.yml` (each app is its own GitHub repo; this folder is the repo root): on push/PR to master+main — the app's own gates (JS: lint/format/typecheck/build/test; PY: ruff/black/mypy/pytest).
- [x] Per-app `.github/workflows/cd.yml`: after CI is green — build+push this app's image to GHCR, then SSH-deploy via `scripts/deploy.sh` + `scripts/smoke.sh`; `master`→`dev`, `main`→`prod`; secrets from the app repo's GitHub Environments. Cross-app file/schema/contract parity is a post-split cross-repo concern, not a per-app CI job.
- [ ] First CI run is green end-to-end on GitHub's Docker (full migrate-on-boot, both stacks, contract) — not provable on the dev host (no compose daemon; 2 GiB Podman VM).
- [ ] First CD deploy reaches the dev VPS and `smoke.sh` passes — needs the `dev`/`prod` GitHub Environments, their secrets, and VPS prep (repo clone, Docker, filled `.env.prod`).

**Core module 00 (identical in both twins)**
- [x] Env keys exactly as `../../AGENTS.md` Part D §8; later-integration keys (Telegram, SMS, ESF, CBU, Cloudinary, SMTP) are not required
- [x] Base error codes in `shared/constants/errors`, identical in both twins: `VALIDATION_FAILED` (422), `AUTH_REQUIRED` (401), `PERMISSION_DENIED` (403), `NOT_FOUND` (404), `VERSION_CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500); messages localized uz/ru/en from `Accept-Language`
- [x] `sequences` + a numbering service: `next(prefix, year)` row-locks inside the caller's transaction and returns the formatted number (`XR-2026-000123`, `XT-00012`); a rolled-back transaction does not consume a number
- [x] `settings` + a settings service: typed read with code defaults, cached in Redis, cache dropped on write
- [x] `files` + an S3-compatible storage provider (SeaweedFS in Docker for dev): upload with size limit `FILE_MAX_MB` and allowed types (pdf, doc/docx, xls/xlsx, jpg, png), sha256 stored, short-lived download URLs; generic `POST /files` (multipart, `documents:upload`) + `GET /files/:id/download` (302 → signed URL) built in `core/controllers`
- [x] Base seed and demo seed runners (`../../AGENTS.md` Part D §9), idempotent; demo refuses to run in production
- [x] Scheduler wired for daily jobs at a Tashkent time (first job: deadline reminders, FEAT-04); outbox sweeper on an interval
- [ ] `tools/check-schema-parity.sh` and the `tools/contract-tests/` runner exist and pass on the empty APIs (`../../AGENTS.md` Part D §10)

## Check log

### 2026-11-10 — deployment build: entrypoint, prod stack, CI/CD
- Added `docker/entrypoint.sh` (migrate-on-boot + optional base seed) wired as the production ENTRYPOINT; dev unchanged. Added self-contained `docker-compose.prod.yml` + `.env.prod.example` (real `.env.prod` git-ignored), `scripts/{deploy,health,rollback,smoke}.sh`, and the root `.github/workflows/{ci,cd}.yml` (GHCR images; `master`→dev, `main`→prod over SSH).
- Fixed `.dockerignore` in both twins: JS excluded the whole `docker/` dir (would break `COPY docker/entrypoint.sh`); PY excluded no env files (would bake `.env.prod` into the image). Both now exclude secrets but keep the entrypoint.
- Verified on Podman 6.1.4: four compose files pass `compose config`; the JS production image builds (333 MB) with the entrypoint; 8 scripts pass `sh -n`; file parity 60/60. Full migrate-on-boot + contract need a compose daemon (unavailable here) and are covered by CI on first push.
- New deployment capabilities added above; run `/review 00` to fold them into the X/30 tally.

### 2026-11-10 — /review: 27/30 available, 1 open bug
- Confirmed solved: BUG-00-4 (two migrator processes on a fresh database, 10 rounds: 0/20 failures, no advisory lock left), BUG-00-2, BUG-00-3
- [ ] Migrations — applied and idempotent on an empty DB, race-safe; no open JS bug, but "the core tables match the twin" needs the Python FEAT-00
- [ ] Docker "both stacks at once" and [ ] parity tools — need the Python twin (not bugs)
- Other 27 capabilities re-proven: unit 25/25, e2e 21/21, contract tests 6/6 (js), `node dist/main.js` boots, `/health/ready` all four dependencies up
- Gates: install ✓ lint ✓ typecheck ✓ build ✓ test ✓ e2e ✓ format ✓ · parity ✗ (BUG-00-1, 54 files)
- No new bugs

### 2026-11-10 — /solve: BUG-00-4 solved
- `migrate()` locks before creating the `migrations` table; e2e race on a fresh database + unit order check.
- Migrations capability stays `[ ]`: no open JS bug on it now, but "the core tables match the twin" needs the Python FEAT-00. Still 27/30; open bugs: BUG-00-1.

### 2026-11-10 — /review: 27/30 available, 2 open bugs
- Confirmed solved: BUG-00-2 (migration lock on one `QueryRunner`; no advisory lock left after two runs on an empty DB) and BUG-00-3 (HS512 token → 401, e2e)
- [ ] Migrations — applied and idempotent on an empty DB (`001_core`, then "up to date"), but broken: BUG-00-4 (two migrators on a fresh DB, one crashes 5/10); schema parity with the twin still not provable
- [ ] Docker "both stacks at once" and [ ] parity tools — unchanged: need the Python twin (not a bug)
- All other 27 capabilities re-proven: unit 25/25, e2e 20/20, contract tests 6/6 (js), `node dist/main.js` boots and `/health/ready` reports all four dependencies up
- Gates: install ✓ lint ✓ typecheck ✓ build ✓ test ✓ e2e ✓ format ✓ · parity ✗ (BUG-00-1, 54 files)
- Warnings: "error codes identical in both twins" and the other parity claims are proven on the JS side only until the Python FEAT-00 exists

### 2026-11-10 — /solve: BUG-00-3 solved
- JWT guard accepts only HS256 (developer decision); e2e proves an HS512 token gets 401.

### 2026-11-10 — /solve: BUG-00-2 solved
- `migrate()` runs lock, migrations and unlock on one `QueryRunner`; unit + e2e regression tests.
- Migrations capability stays `[ ]`: lock fixed, but schema parity with the twin is still not provable (needs the Python FEAT-00). Still 27/30; open bugs: BUG-00-1.
