# API Context — Backend Surface

Machine-readable backend contract: the envelope, auth model, shared conventions,
and the living endpoint registry. `context/api-rules.md` says how to build endpoints;
this file IS the contract they share. Filled from the `nest-monolith-api`
reference — keep it consistent with `context/architecture.md`.

## Response envelope (every endpoint, no exceptions)

Defined once in `shared/types/api.types.ts`; emitted via `shared/utils/response.ts`
helpers (`successResponse` / `createdResponse` / `paginatedResponse`, plus the
service-layer `paginate`). NestJS controllers return these objects directly.

```ts
// success
interface SuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;          // present on paginated lists
}

// error
interface ErrorResponse {
  success: false;
  error: { code: string; message: string; fields?: Record<string, string[]> };
}

interface PaginationMeta { page: number; limit: number; total: number; total_pages: number }  // parity D5
```

Note the error is an **object** (`{ code, message, fields? }`), not a bare string.
Errors are produced by `AppError` and serialized by the global `AppExceptionFilter`.

## Auth model

- Mechanism: **JWT** — access token (`JWT_ACCESS_TTL`, default 900s / 15m) +
  refresh token (`JWT_REFRESH_TTL`, default 604800s / 7d). Passwords hashed
  with `bcryptjs` (`shared/utils/bcrypt.ts`, SALT_ROUNDS=12); 2FA via `otplib` (installed; 2FA is not in MVP). Bearer
  token in `Authorization`; the WebSocket connection uses the same JWT on the handshake.
- Identity in handlers: `JwtAuthGuard` verifies the token and populates the request
  user; controllers read it via the `@CurrentUser()` decorator. `PermissionGuard`
  reads `@RequirePermissions()` metadata and enforces RBAC (driven by the
  `roles` / `permissions` tables).
- Default: **routes are protected by default** — both guards are registered globally
  via `APP_GUARD` in `app.module.ts` (allowlist model, opposite of Express). Public
  routes opt out with `@Public()`. Public: health endpoints, login/register, webhooks.
- Ownership: protected resource access checks the resource belongs to the caller
  (or the role permits) — return 404 for resources the caller must not know exist.

## Pagination convention

- Query params: `?page=1&limit=20`. The pagination schema
  (`shared/validators/pagination.ts`): `page` ≥ 1 (default 1), `limit` 1–100
  (default 20). List endpoints extend it with their own filters.
- Response: `meta: { page, limit, total, total_pages }` per the envelope.

## JSON casing (parity D4)

All request and response field names are **snake_case** (`access_token`, `cost_center_id`,
`total_pages`). Zod schemas and response types declare snake_case keys directly; there is no
global case-conversion interceptor. TS local variables may be camelCase.

## Validation convention

- Library: **Zod**. One schema per input surface, in the module's `validators/`
  folder; shared schemas (e.g. pagination) live in `shared/validators/`.
- Applied via `ZodValidationPipe` (`@Body(new ZodValidationPipe(Schema))`); failure →
  a `ValidationError` (422) with field errors in `error.fields` and a human-readable
  `error.message`, serialized by `AppExceptionFilter`.

## Events / background jobs

- **Kafka** via `events/event.service.ts`. Topics are grouped by aggregate in
  `events/event.topics.ts` (`user.events`, `procurement.events`, with `app.events` as the
  fallback) plus an event-name → topic map.
- **Transactional outbox (wired — parity D3)**: services call `outboxRepository.add()` inside the same transaction as the data write (`domain_events`); `shared/outbox/outbox.sweeper` publishes pending rows to Kafka and marks them published. Services never call `producer.send()` directly.
- **Event names** are PascalCase, e.g. `UserSignedIn`, `PasswordChanged`, `UserRolesChanged`,
  `RolePermissionsChanged` (each feature spec's Events table; full map in `events/event.topics.ts`).
  PascalCase is kept on purpose (parity D2); the FastAPI twin uses dotted lowercase.
- **Idempotency**: consumers dedupe via a `processed_events` table.
- **Background work** (Excel exports, notification fan-out): Kafka consumers in each module's
  `subscribers/`; no separate job broker (RabbitMQ dropped 2026-11-09). Scheduling via the custom
  `shared/providers/cron.provider` (croner): daily deadline reminders at a Tashkent time.
- Domain event names, publishers, and subscribers are added by their owning module.

## Endpoint registry (living document)

Updated by every build or `/solve` fix that adds or changes an endpoint; checked before adding
new ones (reuse > duplicate); audited by /review. One row per `/api/v1` endpoint.
(Ops/health endpoints — `/health`, `/health/live`, `/health/ready` — are owned by
`app.controller.ts`, are infra rather than API endpoints, and are exempt from the registry.)

| Method | Path | Auth | Feature | Purpose |
| --- | --- | --- | --- | --- |
| GET | `/api/v1` | public | FEAT-00 | API name and version |
| GET | `/api/v1/plan-positions/stats` | plan:read | FEAT-05 | Plan-position counts (total / approved / draft / cancelled), own-dept scoped |
| GET | `/api/v1/audit-logs/stats` | audit_logs:read | FEAT-03 | Audit counts (total / today / this week) |
| GET | `/api/v1/departments/stats` | departments:read | FEAT-02 | Department counts (total / active / inactive) |
| GET | `/api/v1/issues/stats` | issues:read | FEAT-08 | Issue counts (total / open / overdue / closed), own-scoped |
| GET | `/api/v1/purchases/stats` | purchases:read | FEAT-07 | Purchase counts (total / active / completed / overdue), own-dept scoped |
| GET | `/api/v1/users/stats` | users:read | FEAT-01 | User counts (total / active / inactive) |
| PATCH | `/api/v1/auth/me` | auth | FEAT-01 | Update own profile (last/first/middle name, phone, email) |
| GET | `/api/v1/auth/sessions` | auth | FEAT-01 | List own active sessions |
| DELETE | `/api/v1/auth/sessions` | auth | FEAT-01 | Revoke all other sessions |
| DELETE | `/api/v1/auth/sessions/:id` | auth | FEAT-01 | Revoke one own session |
| GET | `/api/v1/auth/signature` | auth | FEAT-01 | Own E-IMZO signature metadata + status |
| PUT | `/api/v1/auth/signature` | auth | FEAT-01 | Register/replace own signature metadata |
| DELETE | `/api/v1/auth/signature` | auth | FEAT-01 | Remove own signature |
| GET | `/api/v1/notifications/preferences` | self | FEAT-04 | List own notification preferences |
| PATCH | `/api/v1/notifications/preferences` | self | FEAT-04 | Update own notification preferences (per-kind in-app) |

## Invariants

1. No `/api/v1` endpoint outside the registry.
2. No response outside the envelope (success object / error object).
3. Types shared between layers are defined once in `shared/types` and imported —
   never duplicated by hand.
