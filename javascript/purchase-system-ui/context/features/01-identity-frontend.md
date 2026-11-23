# Feature 01 — Identity & access UI

- Feature ID: FEAT-01
- Status: in-progress
- Depends on: FEAT-01 of the API (registered in `javascript/purchase-system-api/context/api-context.md`); FEAT-00 UI (API client, router, auth plumbing)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Out of scope: departments/positions/calendar admin (FEAT-02 UI); any business screen (FEAT-05+)

## Goal

An employee signs in with their user ID (`XT-00012`) and password, is forced to change the
temporary password the admin gave them, and then sees exactly the menu and screens their
permissions allow. The admin manages users, roles, role permissions and substitutes from
the UI, and can never lock themselves out of role management.

## Screens

Figma `01` (sign-in), `02` (forced password change), `13` (users admin list + card + create),
plus roles / role-permissions, delegations, and the profile + language screens.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Sign-in & session**
- [x] Sign-in (`/sign-in`) with user ID + password; stores the token pair; a wrong password shows `AUTH_INVALID_CREDENTIALS`, a locked account shows `ACCOUNT_LOCKED` with the unlock time, an inactive account shows `ACCOUNT_INACTIVE`
- [x] Forced password change (`/change-password`): when `must_change_password` is true the app routes here and blocks every other screen until the password is changed (policy + reuse errors shown inline)
- [x] Session persistence + silent refresh; a `401/403` from any call clears the session and returns to `/sign-in`
- [x] Sign-out revokes the session; the language switch (`uz/ru/en`) persists via `PATCH /auth/me/settings`
- [x] The sidebar/menu renders only entries the user's effective permissions allow (from `/auth/me`)

**Users admin (13)**
- [ ] User list with filters (status, role, search) + pagination; create a user (role, profile, temporary password) → shows the generated number
- [ ] User card: profile, roles, status; edit profile (optimistic `version`, conflict shows reload)
- [ ] Deactivate / reactivate with a required reason; change roles; reset password to a new temporary one — each hidden unless the matching permission is present; `LAST_ADMIN` and `CANNOT_DEACTIVATE_SELF` errors shown clearly

**Roles & permissions (admin)**
- [ ] Role list with their permissions; create a custom role (optionally copied from another); rename (system roles: names only)
- [ ] Permission editor (`PUT /roles/:id/permissions`): grouped catalog with checkboxes; locked grants are shown but cannot be unchecked (`PERMISSION_LOCKED`); delete a custom role with no users (`ROLE_IS_SYSTEM`/`ROLE_IN_USE` shown)

**Delegations (admin)**
- [ ] List, create and revoke substitutes; date-range + self-delegation validation surfaced; `DELEGATION_OVERLAP` shown on a clashing range

**Profile**
- [x] Profile + settings page shows the signed-in user, roles and effective permissions (read-only), and the language switch

## API consumed

From the FEAT-01 API (`/api/v1`): `POST /auth/sign-in`, `POST /auth/refresh`, `POST /auth/sign-out`,
`POST /auth/change-password`, `GET /auth/me`, `PATCH /auth/me/settings`; `GET/POST /users`,
`GET/PATCH /users/:id`, `PATCH /users/:id/status`, `PUT /users/:id/roles`, `POST /users/:id/password-reset`;
`GET /permissions`, `GET /roles`, `GET /roles/:id`, `POST /roles`, `PATCH /roles/:id`,
`DELETE /roles/:id`, `PUT /roles/:id/permissions`; `GET/POST /delegations`, `POST /delegations/:id/revoke`.
The UI invents no endpoints (Part D rule 4).

## Notes

- Locale `uz` default, `ru`/`en`; dates `DD.MM.YYYY HH:mm`; Asia/Tashkent; all copy through `t(...)`.
- The must-change gate mirrors the API gate (`PASSWORD_CHANGE_REQUIRED`): the UI must not
  let a must-change user reach any other screen.
- Menu visibility is driven by `/auth/me` permissions, not role codes, so custom roles work.
- PINFL and other sensitive ids are masked in the UI (Part A §7).
- Guards here are UX-only; the backend stays the authorization source of truth.

## Implementation home

`src/features/identity/*` per `context/architecture.md`: `pages/` (sign-in, change-password,
users, user-card, roles, delegations, profile), `components/` (permission-editor, role-form,
user-form, delegation-form), `services/` (`auth.service.ts` already scaffolded in FEAT-00,
plus users/roles/delegations services), `hooks/` (`useAuth`, `usePermissions`), `types/`
(snake_case mirrors). Routes in `src/app/router.tsx`.

## Check log

<!-- Written by /review. Entry below predates a formal /review run. -->

### 2026-11-11 — UI foundation + auth built (build + lint green)

Set the whole SPA architecture: design tokens (`globals.css` — royal-indigo primary + success/
warning/destructive, light + dark, Geist font), shadcn-style primitives (`button`, `input`,
`label`, `card`, `badge`), `AppProviders` (theme → query → toaster; i18n side-effect),
`createBrowserRouter`, the single envelope-aware `api.ts` (bearer + silent refresh on 401),
auth service (token persistence + refresh wiring), i18n (uz/ru/en) + format utils,
`DashboardLayout` (auth + must-change guard) with a permission-driven 8-section sidebar and a
top bar (user menu, language switch, theme, notifications placeholder).

**Built + ticked** (`pnpm build` + `pnpm lint` green): sign-in (+ error states), forced
must-change gate, session persistence + silent refresh + 401→sign-out, sign-out + language
switch, permission-driven menu, profile page. **Not built** (left `[ ]`): users admin, roles &
permissions, delegations screens — the next UI slice.

Gates: `pnpm build` (tsc + vite) PASS · `pnpm lint` PASS. **Runtime not yet verified in the
browser against the live API** — the build is static-green only; a browser pass against the
FEAT-01 API is pending. Not copied to `python/purchase-system-ui` yet.
