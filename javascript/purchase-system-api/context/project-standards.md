# Project Standards

Implementation rules for all code. Derived from the `nest-monolith-api`
reference. Backend-only project — UI rules do not apply. Treat as locked.

## Engineering mindset

1. **Think first** — read the feature file (capability, Contract, Notes) and relevant context before writing code.
2. **Scope is sacred** — build the capability the feature file describes; nothing more, nothing less.
3. **Every change is verifiable** — if it can't be tested or observed, it isn't done.
4. **Clean over clever** — boring, readable code wins.
5. **One thing at a time** — never mix refactoring with feature work.
6. **Failures are expected** — handle errors as first-class flow.
7. **Fix root causes** — never patch symptoms or wrap broken code.

## TypeScript & NestJS

- Strict mode (`strict: true`); `experimentalDecorators` + `emitDecoratorMetadata`
  are on (required for DI) — never disable them.
- No `any` — use precise types or `unknown` + narrowing. No `as` to silence errors.
- ES modules (`"type": "module"`); relative imports carry the `.js` suffix. Use the path aliases (`@configs/*`, `@modules/*`,
  `@shared/*`, `@events/*`, `@database/*`) for cross-folder imports;
  within a module use relative sibling imports (`../services`, `../repositories`).
- Explicit return types on exported functions.
- Validate all external input (body, params, query) with Zod via `ZodValidationPipe`
  at the boundary.
- Decorators are the request layer: `@Controller`, `@Get/@Post/...`, `@Body`, `@Param`,
  `@Query`, `@HttpCode`, `@Public`, `@CurrentUser`, `@RequirePermissions`. Cross-cutting
  concerns are guards/filters/interceptors/pipes — not inline controller code.

## Layered module rules

- **Controllers** thin: parse request → validate (`@Body(new ZodValidationPipe(Schema))`)
  → call a service → return a response helper result. No business logic, no SQL.
- **Services** hold business logic, exported as functions. They orchestrate
  repositories, providers, and transactions.
- **Repositories** own all SQL — raw parameterized `dataSource.query(text, params)`
  (or a `QueryRunner` inside a transaction). No SQL anywhere else. Never interpolate
  values into SQL strings; bridge prefixed model fields via column aliasing.
- **Entities** are plain TS interfaces for row shapes — no behavior.
- **Validators** are Zod schemas, one per input surface (export the inferred DTO type).

## Responses & errors

- Every response uses the shared helpers (`shared/utils/response.ts`):
  `successResponse` / `createdResponse` / `paginatedResponse` (+ `paginate`). Controllers
  return objects directly (Fastify adapter) — no manual `reply`.
- Errors flow through `AppError` (`shared/errors/app.error.ts`) and the global
  `AppExceptionFilter` (registered in `main.ts`). Never send ad-hoc error shapes.
- Never leak internals (stack traces, SQL, secrets) in responses; log full context
  server-side via `pino` (prefix the log with the operation).
- No empty catch blocks; expected failures (validation, not-found, conflict) are flow.

## Async wiring

- Async controller methods are awaited by Nest; rejections reach `AppExceptionFilter`.
- Multi-write operations run inside a transaction (`shared/utils/transaction.ts` /
  TypeORM `QueryRunner`).
- Emit domain events only through the outbox (`outboxRepository.add(tx, event)`) inside the
  writing transaction; never call `producer.send()` from a service (parity D3).
- DTO and response field names are snake_case (parity D4).
- Background workers/subscribers start at boot; under `NODE_ENV=test` they stay off.
  Scheduling: `@nestjs/schedule` `ScheduleModule.forRoot()` is imported, but the
  custom `shared/providers/cron.provider` (croner) is
  used for scheduled jobs (daily deadline reminders).

## Database

- Migrations are numbered (`NNN_description.sql`), forward-only, idempotent, and
  tracked in the `migrations` table. Schema changes go through migrations only.
- `uuid_generate_v4()` PKs; `TIMESTAMPTZ` for all timestamps; `created_at`/`updated_at`
  on every table; soft delete via `deleted_at` where applicable.

## Local dev & Docker networking

- Two dev modes: **full stack in Docker** (`docker compose -f docker/compose/docker-compose.dev.yml up`
  runs app + Postgres + Redis + Kafka + S3 storage) or **infra-only**
  (`docker compose -f docker/compose/docker-compose.images.yml up` runs just the infra
  while the app runs on the host via `pnpm run start:dev`).
- All containers join one shared named Docker network (declared in the Compose file,
  attached to every container). The app **inside** Docker reaches infra by **Compose
  service name as host — never `localhost`**: `DATABASE_URL=postgresql://…@postgres:5432/<db>`,
  `REDIS_URL=redis://redis:6379`, `KAFKA_BROKERS=kafka:9092` (internal listener).
- The app **on the host** against infra-only Docker uses `localhost` + published ports.
- `.env.example` documents both forms so either mode boots without edits.

## Security

- Secrets only via env (validated by Zod at boot); secrets ≥ 32 chars. Never hardcode.
- `bcryptjs` for password hashing (`shared/utils/bcrypt.ts`, SALT_ROUNDS=12 — `argon2` is in package.json but unused); JWT for access/refresh; `otplib` for 2FA.
- Security is applied globally in `main.ts` (`@fastify/helmet`, CORS) and via global
  `APP_GUARD`s (`JwtAuthGuard`, `PermissionGuard`); protected routes carry
  `@RequirePermissions()`, public ones carry `@Public()`.
- Signed webhook bodies (later: ESF, Telegram) stay raw for signature verification (`rawBody`).
- Never log tokens, passwords, or PII.

## i18n

- All user-facing strings resolve through `shared/i18n` — no hardcoded message text in
  responses.

## Testing

- Keep every test under `test/`: global bootstrap/root tests at `test/main.spec.ts` and
  `test/app.spec.ts`, area tests in `test/<area>/`, and e2e suites in `test/e2e/`.
- Vitest for unit/integration (supertest for HTTP); new behavior ships with a happy-path test plus at least
  one edge/error case. Use `@nestjs/testing` for module-level tests.
- Pre-existing tests stay green; a capability that breaks them is not `[x]`.

## Comments, TODOs, dependencies

- Comments explain *why*, where the code can't. No TODO/FIXME/HACK without a linked feature capability or bug ID.
- Prefer existing dependencies; a new one requires developer approval (note it in the feature's Check log).
- Before using any third-party library, load its installed skill if present or verify
  against the installed version's docs — APIs drift, training data goes stale.
