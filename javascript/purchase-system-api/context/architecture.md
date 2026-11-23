# Architecture Context

HARD CONTRACT: file placement, stack choices, and boundary rules here are
non-negotiable for every build and fix — `/review` files a bug for any violation. Derived from the
`nest-monolith-api` reference template; keep it locked.

## Stack

| Layer                 | Technology                                              | Role               |
| --------------------- | ------------------------------------------------------- | ------------------ |
| Runtime               | Node.js ≥ 24 LTS (`node:24-alpine`)                     | server runtime     |
| Language              | TypeScript 6.0 — strict, **ES modules** (`"type": "module"`, `.js` import suffixes), decorators + metadata on | all source |
| Framework             | NestJS 12 on the **Fastify** adapter (`@nestjs/platform-fastify` + `fastify`) | HTTP API |
| Database              | PostgreSQL 16 via **TypeORM `DataSource`** used as a query runner (`dataSource.query`) — raw parameterized SQL only, no entity ORM mapping | persistence |
| Migrations            | numbered forward-only `.sql` files, tracked in a `migrations` table | schema |
| Cache / sessions      | Redis 7 via `ioredis`                                   | cache, rate-limit store, ephemeral state |
| Events                | Kafka 3.9 via `kafkajs` + **transactional outbox** (`shared/outbox/*`, `domain_events`) — parity D3 | async domain events |
| Background jobs       | Kafka consumers in `subscribers/` + cron provider (RabbitMQ dropped 2026-11-09) | background work    |
| Scheduling            | `@nestjs/schedule` `ScheduleModule.forRoot()` imported in `app.module.ts`; custom `shared/providers/cron.provider` (croner) runs the daily deadline reminders (FEAT-04) and the outbox sweeper | scheduled jobs     |
| Realtime              | WebSocket push via the `ws` library (`shared/providers/realtime.provider.ts`, per-user socket registry) — NOT socket.io | push to clients |
| Validation            | Zod (via a `ZodValidationPipe`); env validated with Zod | input + env validation |
| Auth                  | JWT access+refresh (`jsonwebtoken`), password hashing via `bcryptjs` (`shared/utils/bcrypt.ts`, SALT_ROUNDS=12), `otplib` (2FA, later) | identity |
| Logging               | `pino` via `nestjs-pino` (`pino-pretty` in dev)         | structured logs |
| API docs              | `@nestjs/swagger`                                       | `/api/docs` |
| File storage          | S3-compatible (in-country in production, SeaweedFS in dev) | providers |
| Excel export          | `exceljs` (added in FEAT-09) | reporting |
| Later (installed, not wired) | Nodemailer (SMTP), Telegram, SMS (Eskiz.uz), ESF (Didox/Faktura.uz), CBU rates, Cloudinary, PDFKit, QRCode | providers |
| Testing               | Vitest (`vitest.config.ts`, e2e `vitest.config.e2e.ts`) + supertest + `@nestjs/testing` | tests |
| Quality               | ESLint + Prettier (no git hooks yet — one root hook later) | lint/format |
| Build                 | `tsc -p tsconfig.json` (path aliases via tsconfig `paths`) | compile to `dist/` |

Package manager: **pnpm** is canonical for this project (real infra, `pnpm test`).
Use one lockfile; do not mix package managers.

## Commands

| Action | Command |
| --- | --- |
| Dev server | `pnpm start:dev` (`nest start --watch`) |
| Lint | `pnpm run lint` |
| Format check | `pnpm run format:check` |
| Typecheck | `pnpm run typecheck` (`tsc --noEmit`) |
| Build (native gate) | `pnpm run build` (`tsc -p tsconfig.json`) |
| Start (prod) | `pnpm start:prod` → `node dist/main.js` |
| Tests | `pnpm test` (vitest) · e2e `pnpm test:e2e` · coverage `pnpm test:cov` |
| Migrate | `pnpm run db:migrate` |
| Seed | `pnpm run db:seed` |
| Full dev stack (app + infra) | `docker compose -f docker/compose/docker-compose.dev.yml up` |
| Infra only (no app) | `docker compose -f docker/compose/docker-compose.images.yml up` |

Installed 2026-11-08 from the current `@nestjs/cli` scaffold (NestJS 12, ESM, Vitest) — the
template's NestJS 10 / CommonJS / Jest stack is superseded; lint is ESLint + typescript-eslint.

CRITICAL — run the built output, never `tsx`/`ts-node` in prod: NestJS DI relies on
emitted decorator metadata. Build with `tsc -p tsconfig.json`, then run
`node dist/main.js`. (`tsx` does not emit decorator metadata and DI breaks.)

Build, `/review` and `/solve` run exactly these — keep them accurate.

## Folder structure

Unified with the twin API: **same tree, same names; only separators/extension differ**
(`AGENTS.md` Part D §6 — HARD RULE). Source root is `src/`; all tests live in `test/`.

```
src/
├── main.ts ← bootstrap: NestFactory + FastifyAdapter, global prefix api/v1, filters, swagger, outbox sweeper
├── app.module.ts ← root @Module: imports feature modules, global APP_GUARD providers
├── app.controller.ts ← public API info + health/live/ready routes
├── app.service.ts ← API metadata + dependency readiness probes
├── configs/                   ← env.ts, database.ts, redis.ts, kafka.ts, swagger.ts
├── database/
│   ├── migrate.ts · seed.ts
│   ├── migrations/NNN_<slug>.sql ← numbered, forward-only (schema source of truth, D1)
│   └── seeds/
├── events/                    ← event.service.ts, event.topics.ts, publishers/, subscribers/
├── modules/<name>/            ← one folder per domain module (see Module shape)
└── shared/
    ├── guards/                ← jwt-auth.guard.ts, permission.guard.ts
    ├── filters/               ← app-exception.filter.ts
    ├── interceptors/          ← logging.interceptor.ts
    ├── decorators/            ← public.decorator.ts, current-user.decorator.ts, require-permissions.decorator.ts
    ├── pipes/                 ← zod-validation.pipe.ts (NestJS-only slot)
    ├── providers/             ← storage.provider.ts, realtime.provider.ts, cron.provider.ts (MVP); email/sms/telegram/einvoice/pdf providers are added by the later feature that needs them
    ├── utils/                 ← response, transaction, crypto, bcrypt, idempotency, readiness, logger
    ├── constants/             ← errors, roles, status
    ├── errors/                ← app.error.ts
    ├── i18n/                  ← translator, locales/{uz,ru,en}
    ├── outbox/                ← outbox.repository.ts, outbox.sweeper.ts
    ├── cache/                 ← cache.service.ts
    ├── types/                 ← api.types.ts (envelope), provider + i18n types
    └── validators/            ← pagination.validator.ts, uz identifiers (stir, mfo, mxik, phone)
test/
├── main.spec.ts · app.spec.ts   ← global bootstrap/root behavior
├── setup.ts · helpers.ts
├── configs/ · database/ · core/ · shared/   ← unit/integration tests by area
└── e2e/              ← HTTP + real-infrastructure suites
```

### Module shape (every `src/modules/<name>/`)

```
<name>.module.ts           ← module entry (aggregates controllers)
controllers/<x>.controller.ts ← thin: validate → service → envelope
services/<x>.service.ts     ← business logic
repositories/<x>.repository.ts ← all DB access (raw parameterized SQL)
entities/<x>.entity.ts      ← row shapes (TS interfaces)
validators/<x>.validator.ts ← request/response schemas (Zod)
subscribers/<x>.subscriber.ts ← Kafka consumers (optional)
```

Module tests are centralized at `test/<module>/`; no test files live below `src/`.

Every file a build or fix creates must fit this tree **and have its twin in the other API**
(same feature). New top-level folders require developer approval first.

## Boundary rules (HARD)

1. Controllers stay thin — parse, validate (`@Body(new ZodValidationPipe(Schema))`),
   delegate to a service, return the envelope. No business logic.
2. Business logic lives in services; **all SQL lives in repositories** (raw
   parameterized `dataSource.query(text, params)` / `QueryRunner`, never string-built).
3. No raw DB rows returned to the client — map to response types via the envelope.
4. Modules do not import each other's repositories directly — cross-module work goes
   through Kafka events or shared providers. (Service-to-service `@modules/*` calls
   exist where the reference uses them; new coupling needs approval.)
5. Controllers self-prefix via `@Controller('<path>')`; the app sets the global
   prefix `api/v1` in `main.ts`. Modules are registered in `app.module.ts`.
6. Never mutate data structures — return new objects (immutability everywhere).
7. Multi-write operations run inside a transaction (`shared/utils/transaction.ts` /
   a TypeORM `QueryRunner`).

## Cross-cutting invariants

- **Env validated at boot** with Zod (`configs/env.ts`); invalid env → `process.exit(1)`.
- **Secrets ≥ 32 chars** (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_TOKEN_SECRET`) —
  enforced by the schema.
- **Global guards** via `APP_GUARD` in `app.module.ts`: `JwtAuthGuard` then
  `PermissionGuard`. Routes opt out with `@Public()`.
- **Migrations** numbered, forward-only, idempotent; `uuid_generate_v4()` PKs;
  `TIMESTAMPTZ` timestamps; soft deletes via `deleted_at`.
- **Graceful shutdown** via `app.enableShutdownHooks()` (drains HTTP → workers → pool).
- **Health endpoints**: `/health` + `/health/live` (liveness), `/health/ready`
  (readiness).
- **Response envelope** (`shared/types/api.types.ts`, emitted via `shared/utils/response.ts`):
  - success: `{ success: true, data, meta? }`
  - error: `{ success: false, error: { code, message, fields? } }`
  - paginated: `data` is the items array, `meta: { page, limit, total, total_pages }`; all JSON keys snake_case (parity D4/D5)
- All user-facing strings go through i18n (`shared/i18n`).
- **Docker networking** — two dev modes share one named Docker network:
  (a) **full stack** (`docker/compose/docker-compose.dev.yml` runs app + Postgres + Redis
  + Kafka + S3 storage) and (b) **infra-only** (`docker/compose/docker-compose.images.yml`
  runs just the infra; the app runs on the host via `pnpm run start:dev`). The app
  **inside** Docker reaches infra by **Compose service name as host — never `localhost`**
  (`DATABASE_URL=postgresql://…@postgres:5432/<db>`, `REDIS_URL=redis://redis:6379`,
  `KAFKA_BROKERS=kafka:9092` internal listener). The
  app **on the host** against infra-only Docker uses `localhost` + published ports.
  `.env.example` documents both forms.

## Decisions log

Locked decisions agents must not re-litigate.

- **NestJS-native request layer** — guards/filters/interceptors/pipes/decorators and
  `@Controller`/`@Module`; globals via `APP_GUARD`/`APP_FILTER`/`APP_INTERCEPTOR`.
- **Fastify adapter** over Express — for throughput; a content-type parser preserves
  the raw body for signed inbound webhooks (none in MVP; later ESF and Telegram).
- **Raw SQL over ORM mapping** — TypeORM is used only as a connection/`DataSource`;
  repositories run raw parameterized queries. Migrations are raw `.sql`.
- **Transactional outbox** — events are written to `domain_events` in the same
  transaction as the data and published by the outbox sweeper (parity D3).
- **snake_case on the wire** — DTO/response fields are snake_case, declared directly in
  Zod schemas and types; no hidden case-conversion layer (parity D4).
- **Parity with `python/purchase-system-api`** — all D1–D6 decisions in
  `../../AGENTS.md` Part D (Language parity) §3 are locked. The SQL migrations here are the schema
  source of truth (D1).
- **Build = `nest build` (tsc), run = `node dist/main.js`** — never run TypeScript directly in prod;
  decorator metadata must be emitted for DI.
- **Modular monolith** — one deployable, domain modules isolated by folder + event
  boundaries (not separate services).
- **One shared Docker network; service-name hosts in-container** — every container
  joins one named network declared in the Compose file; the in-Docker app addresses infra
  by Compose service name (`postgres`/`redis`/`kafka`/`storage`), never `localhost`. Host
  runs use `localhost` + published ports. Both env forms are documented in `.env.example`.
