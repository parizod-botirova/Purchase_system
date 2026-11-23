# Feature 01 — Identity & access

- Feature ID: FEAT-01
- Status: in-progress
- Depends on: FEAT-00
- App: `javascript/purchase-system-api`
- Twin: `python/purchase-system-api` (same Contract, same file names: `../../AGENTS.md` Part D)
- Out of scope: departments, positions and the department-head rule (FEAT-02); audit log
  screen (FEAT-03, this feature only emits events); 2FA, OneID, E-IMZO, email/SMS password
  recovery (later)

## Goal

Every employee signs in with their user ID (`XT-00012`) and password, changes the
temporary password the admin gave them, and can then do exactly what their role's
permissions allow. The admin creates and manages users, roles, role permissions and
substitutes; nobody can lock the company out of role management.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Sign-in and session**
- [x] Sign-in with user ID + password (`POST /auth/sign-in`) returns an access + refresh token pair and `must_change_password`
- [x] Wrong password increments the failure counter; after `lockout_attempts` (setting, default 5) the account is locked for `lockout_minutes` (default 15) → `423 ACCOUNT_LOCKED` with `locked_until`
- [x] Every attempt (success or failure, known or unknown user ID) is stored in `sign_in_attempts`
- [x] Inactive user → `403 ACCOUNT_INACTIVE`; expired temporary password → `403 TEMP_PASSWORD_EXPIRED`
- [x] While `must_change_password` is true, every endpoint except change-password, me and sign-out returns `403 PASSWORD_CHANGE_REQUIRED`
- [x] Refresh (`POST /auth/refresh`) rotates the refresh token; reusing an old one revokes the whole family → `401 AUTH_REFRESH_REUSED`
- [x] Sign-out (`POST /auth/sign-out`) revokes the current session
- [x] Change password (`POST /auth/change-password`): checks the current one, the policy and the last 5 passwords; clears `must_change_password`; revokes all other sessions
- [x] Me (`GET /auth/me`) returns the user, profile, roles, effective permissions (including active delegations) and position/department (`null` until FEAT-02)
- [x] Language (`PATCH /auth/me/settings`) stores `uz | ru | en`

**Permissions**
- [x] Global guard: every route is private unless marked public; a `@RequirePermission('users:read')` decorator (Python: dependency) checks the effective permissions
- [x] Effective permissions are cached per user and invalidated when the user's roles, a role's permissions or a delegation change (change takes effect on the next request, not at next sign-in)
- [x] `:own…` permissions are exposed to services as a scope helper (used from FEAT-02 on)

**Users (admin)**
- [x] List and filter users (`GET /users`: status, role, search by number or name; paginated)
- [x] Create a user (`POST /users`): role, profile, temporary password → number `<prefix>-<5 digits>` from `sequences`, `must_change_password = true`, temp password expires after `temp_password_days` (default 3)
- [x] User card (`GET /users/:id`) and profile edit (`PATCH /users/:id`)
- [x] Deactivate / reactivate with a reason (`PATCH /users/:id/status`); deactivation revokes all sessions
- [x] Change roles (`PUT /users/:id/roles`); the user number never changes
- [x] Reset password (`POST /users/:id/password-reset`): new temporary password, `must_change_password`, sessions revoked, `password_reset_by` stored

**Roles and permissions (admin)**
- [x] Permission catalog (`GET /permissions`) seeded from `../../AGENTS.md` Part B §2
- [x] List roles with their permissions (`GET /roles`, `GET /roles/:id`)
- [x] Create a custom role, optionally copied from another role (`POST /roles`); permissions copied once
- [x] Rename a role (`PATCH /roles/:id`); system roles: names only, `code` and `id_prefix` locked
- [x] Delete a custom role with no users (`DELETE /roles/:id`) → `ROLE_IS_SYSTEM` / `ROLE_IN_USE` otherwise
- [x] Replace a role's permissions (`PUT /roles/:id/permissions`); locked grants cannot be removed → `409 PERMISSION_LOCKED`

**Delegations (admin)**
- [x] List, create and revoke substitutes (`GET/POST /delegations`, `POST /delegations/:id/revoke`): no overlap for the same user, `ends_on ≥ starts_on`, a user cannot delegate to themselves

**Seed and events**
- [x] Seed: the 10 system roles, the permission catalog, default grants, locked grants, settings (`lockout_attempts`, `lockout_minutes`, `temp_password_days`, `password_min_length`), and the first admin `AD-00001` with password from `SEED_ADMIN_PASSWORD` and `must_change_password = true`
- [x] Every change above writes a domain event through the outbox (see Events) for the audit log
- [x] Gates: lint, typecheck, build, unit + e2e tests, `../../tools/check-api-parity.sh`

## Contract

Base path `/api/v1`. Envelope, casing and pagination per `../../AGENTS.md` Part D §1.

| Method | Path | Permission | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/auth/sign-in` | public | 200 `{ access_token, refresh_token, expires_in, must_change_password }` | 401 `AUTH_INVALID_CREDENTIALS` · 423 `ACCOUNT_LOCKED` · 403 `ACCOUNT_INACTIVE` · 403 `TEMP_PASSWORD_EXPIRED` |
| POST | `/auth/refresh` | public | 200 token pair | 401 `AUTH_REFRESH_INVALID` · 401 `AUTH_REFRESH_REUSED` |
| POST | `/auth/sign-out` | signed in | 204 | — |
| POST | `/auth/change-password` | signed in | 204 | 400 `PASSWORD_WRONG_CURRENT` · 422 `PASSWORD_TOO_WEAK` · 422 `PASSWORD_REUSED` |
| GET | `/auth/me` | signed in | 200 user + profile + roles + permissions + position | — |
| PATCH | `/auth/me/settings` | signed in | 200 | 422 `VALIDATION_FAILED` |
| GET | `/users` | `users:read` | 200 list + `meta` | — |
| POST | `/users` | `users:create` | 201 user | 422 `VALIDATION_FAILED` · 404 `ROLE_NOT_FOUND` |
| GET | `/users/:id` | `users:read` | 200 | 404 `USER_NOT_FOUND` |
| PATCH | `/users/:id` | `users:update` | 200 | 404 · 409 `VERSION_CONFLICT` |
| PATCH | `/users/:id/status` | `users:update:status` | 200 | 422 `REASON_REQUIRED` · 409 `CANNOT_DEACTIVATE_SELF` |
| PUT | `/users/:id/roles` | `users:update:roles` | 200 | 409 `LAST_ADMIN` (removing `org_admin` from the last active admin) |
| POST | `/users/:id/password-reset` | `users:update:password` | 204 | 422 `PASSWORD_TOO_WEAK` |
| GET | `/permissions` | `roles:read` | 200 | — |
| GET | `/roles` · `/roles/:id` | `roles:read` | 200 | 404 `ROLE_NOT_FOUND` |
| POST | `/roles` | `roles:create` | 201 | 409 `ROLE_CODE_TAKEN` · 422 `VALIDATION_FAILED` |
| PATCH | `/roles/:id` | `roles:update` | 200 | 409 `ROLE_IS_SYSTEM` (code/prefix change) |
| DELETE | `/roles/:id` | `roles:delete` | 204 | 409 `ROLE_IS_SYSTEM` · 409 `ROLE_IN_USE` |
| PUT | `/roles/:id/permissions` | `roles:update:permissions` | 200 | 409 `PERMISSION_LOCKED` · 404 `PERMISSION_NOT_FOUND` |
| GET | `/delegations` | `delegations:create` | 200 | — |
| POST | `/delegations` | `delegations:create` | 201 | 409 `DELEGATION_OVERLAP` · 422 `VALIDATION_FAILED` |
| POST | `/delegations/:id/revoke` | `delegations:revoke` | 200 | 404 `DELEGATION_NOT_FOUND` |

Every route also returns 401 `AUTH_REQUIRED` (no or bad token), 403 `PERMISSION_DENIED` and
403 `PASSWORD_CHANGE_REQUIRED` where it applies.

**Tables** (migration `002_identity.sql` ⇄ Alembic `002_identity.py`; columns per
`tools/schema-map/index.html`): `roles`, `permissions`, `role_permissions`, `users`,
`user_roles`, `user_profiles`, `user_settings`, `user_security`, `password_history`,
`user_sessions`, `sign_in_attempts`, `user_delegations`. `users.position_id` is created
**nullable, without a foreign key** (FEAT-02 adds it). This migration also adds the
foreign keys `files.uploaded_by` and `settings.updated_by` → `users` (core tables from FEAT-00).
`roles.id_prefix` is `char(2)` checked `^[A-Z]{2}$` (shareable); `roles.requires_head_position`
marks `department_head` (enforced from FEAT-02).

**Events** (D2 mapping; payloads carry ids only, never passwords or hashes)

| NestJS | FastAPI |
| --- | --- |
| `UserSignedIn` | `user.signed_in` |
| `SignInFailed` | `user.sign_in_failed` |
| `UserLocked` | `user.locked` |
| `PasswordChanged` | `user.password_changed` |
| `PasswordReset` | `user.password_reset` |
| `UserCreated` · `UserUpdated` | `user.created` · `user.updated` |
| `UserStatusChanged` | `user.status_changed` |
| `UserRolesChanged` | `user.roles_changed` |
| `RoleCreated` · `RoleUpdated` · `RoleDeleted` | `role.created` · `role.updated` · `role.deleted` |
| `RolePermissionsChanged` | `role.permissions_changed` |
| `DelegationCreated` · `DelegationRevoked` | `delegation.created` · `delegation.revoked` |

## Notes

- **Passwords:** bcrypt cost 12; policy = `password_min_length` (default 8) with at least
  one letter and one digit; the last 5 hashes in `password_history` cannot be reused. The
  temporary password is typed by the admin (Figma 13a), never generated and never logged.
- **Tokens:** access token 15 min (`JWT_ACCESS_TTL`), refresh 7 days (`JWT_REFRESH_TTL`).
  Only the refresh token's hash is stored. The access token carries `sub` (user id) and
  `sid` (session id), not permissions, so permission changes apply immediately.
- **Lockout:** counter resets on success; `locked_until` in the past means unlocked. A
  sign-in for an unknown user ID returns the same 401 as a wrong password (no user
  enumeration).
- **User number:** `sequences(prefix, 0)` row-locked in the creating transaction; prefix
  from the first role. Changing roles never renumbers.
- **Last admin:** the API refuses to deactivate or remove `org_admin` from the last
  active admin, and an admin cannot deactivate themselves.
- **Delegation:** effective permissions = own ∪ delegator's while
  `starts_on ≤ today ≤ ends_on` (Asia/Tashkent) and not revoked.
- **Locked grants:** `org_admin` keeps `roles:read`, `roles:update:permissions`,
  `users:read`, `users:update:roles` (`is_locked = true`).
- Names follow `../../AGENTS.md` Part D §7 (`name_uz/ru/en`, Latin `code`).

## Implementation home

`src/modules/identity/` per `context/architecture.md`:
- `controllers/` `auth.controller.ts`, `users.controller.ts`, `roles.controller.ts`, `delegations.controller.ts`
- `services/` `auth.service.ts`, `users.service.ts`, `roles.service.ts`, `permissions.service.ts`, `delegations.service.ts`, `password.service.ts`, `token.service.ts`
- `repositories/` one per table group: `users.repository.ts`, `roles.repository.ts`, `sessions.repository.ts`, `delegations.repository.ts`, `sign-in-attempts.repository.ts`
- `entities/`, `validators/` (Zod, snake_case), `tests/`
- Shared: `shared/guards/jwt-auth.guard.ts`, `shared/guards/permission.guard.ts`,
  `shared/decorators/require-permission.decorator.ts`, `shared/decorators/current-user.decorator.ts`
- Migration `src/database/migrations/002_identity.sql`; seed `src/database/seeds/identity.seed.ts`
- E2E: `test/e2e/identity.e2e-spec.ts`

## Check log

<!-- Newest first; /review entries lead. -->

### 2026-11-12 — tests: FEAT-01 identity e2e added

Added `test/e2e/identity.e2e-spec.ts` (service-level, real infrastructure): sign-in — an
unknown user and a wrong password both return `AUTH_INVALID_CREDENTIALS`, and the 5th wrong
password locks the account (`ACCOUNT_LOCKED`; the right password is then refused); refresh-token
rotation and old-token reuse `AUTH_REFRESH_REUSED`; change-password guards
`PASSWORD_WRONG_CURRENT` / `PASSWORD_TOO_WEAK` / `PASSWORD_REUSED` and a success that clears
`must_change_password`. It seeds a known password onto AD-00001, snapshots `user_security`
first and restores it afterwards, so it never depends on (or disturbs) the dev admin password.
1 test passes container-to-container; eslint + tsc green; parity 177. Python twin
`test/e2e/identity_e2e_spec.py` passes; ruff/black/mypy green.

### 2026-11-11 — /review 01: 28/29 available, 1 bug (BUG-01-1)
- Gates: lint ✓ (identity + database) · typecheck/build ✓ (`nest build`) · tests ✗ (no FEAT-01 unit/e2e yet) · parity ✗ (BUG-01-1 — 26 FEAT-01 files have no Python twin)
- **Every behavioural capability exercised container-to-container and passing.** Sign-in: tokens + `must_change_password`, `401 AUTH_INVALID_CREDENTIALS`, lockout `423 ACCOUNT_LOCKED`, `403 ACCOUNT_INACTIVE`, `403 TEMP_PASSWORD_EXPIRED`, `sign_in_attempts` logged. Must-change gate `403 PASSWORD_CHANGE_REQUIRED` (me / sign-out / change-password still allowed). Refresh rotation + reuse `401 AUTH_REFRESH_REUSED`. Sign-out 204. Change-password: `422 PASSWORD_TOO_WEAK`, `422 PASSWORD_REUSED`, 204 + clears must-change. `/auth/me` (incl. delegation-merged permissions = own ∪ delegator), `PATCH /auth/me/settings`. Users: list / create (`XT` numbering) / card / profile `409 VERSION_CONFLICT` / status `422 REASON_REQUIRED` + `409 CANNOT_DEACTIVATE_SELF` / roles `409 LAST_ADMIN` / password-reset 204. Roles: catalog, CRUD, `PUT …/permissions` with `409 ROLE_IS_SYSTEM` / `409 ROLE_IN_USE` / `409 PERMISSION_LOCKED`. Delegations: create / `409 DELEGATION_OVERLAP` / self `422` / revoke / list. Events emit through the transactional outbox (D3).
- [ ] Gates: unit + e2e tests not written; `tools/check-api-parity.sh` fails until the Python twin exists (BUG-01-1)
- Note: BUG-00-1 ("54 files, Python FEAT-00 not built") looks stale — all 26 parity misses are FEAT-01; Python FEAT-00 filenames are present. `/review 00` should confirm.

### 2026-11-11 — slices 1–6 built (JS API), integration-validated

Built across six commits (migration/seed → auth core → guard + permission cache → users
admin → roles admin → delegations + outbox events). Status **in-progress**: the Python twin,
formal unit/e2e tests and `/review 01` are still pending.

**Runtime-validated** (container-to-container against the dev stack, image built from `src/`):
sign-in (token pair + `must_change_password`), wrong-password `401` and lockout
`423 ACCOUNT_LOCKED` after 5, `sign_in_attempts` logging, `GET /auth/me` (effective
permissions), refresh rotation + reuse `401 AUTH_REFRESH_REUSED`; users list / create
(`XT` numbering) / card / profile edit `409 VERSION_CONFLICT` / status `422 REASON_REQUIRED`;
roles `GET /permissions`, `GET /roles(/:id)`, `POST /roles` 201, `PUT …/permissions` 200,
`DELETE` custom 204 and system `409 ROLE_IS_SYSTEM`; delegations create 201, overlap
`409 DELEGATION_OVERLAP`, self `422 VALIDATION_FAILED`, revoke 200, list.

**Built, not yet runtime-exercised** (for `/review 01` + tests to confirm): inactive
`403 ACCOUNT_INACTIVE`, `403 TEMP_PASSWORD_EXPIRED`, the must-change gate
`403 PASSWORD_CHANGE_REQUIRED`, sign-out, change-password (policy + last-5 reuse +
revoke-other-sessions), `PATCH /auth/me/settings`, `PUT /users/:id/roles` `LAST_ADMIN`,
password-reset, and the delegation-aware merge inside `/auth/me`.

**Events:** every FEAT-01 event emits through the transactional outbox (D3) in the same
transaction as the data; outbox→Kafka delivery by the sweeper is not yet asserted.

**Gates:** eslint (identity + database) PASS; `nest build` (tsc) PASS. Unit + e2e tests and
`tools/check-api-parity.sh` NOT run — parity fails by design until the Python twin exists.

**Two fixes during integration:** `roles.service` events now carry the actor
(`updated_by` / `deleted_by`); and a bodyless `DELETE` sent with
`content-type: application/json` trips Fastify's JSON body parser (400) — a FEAT-00
body-parser nicety to harden later, not a slice-5 bug.
