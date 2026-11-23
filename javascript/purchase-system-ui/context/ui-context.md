# UI Context — Design System

Machine-readable design system: tokens, theme, and the living component registry.
`context/ui-rules.md` says how to use these values; this file IS the values. The tokens
below are the real ones defined in `src/styles/globals.css` (Tailwind v4 `@theme` +
`:root` / `.dark` palettes). Lock this before retrofitting any visual value — that is
how features get rebuilt.

## Theme

- Mode: **light + dark** (default `system` via `next-themes`, `class` strategy).
- Personality: clean, professional dashboard. Neutral gray surfaces with a **royal-indigo
  primary** (from the Figma "Xaridlar tizimi" design source) for actions; success/warning/
  destructive status semantics; indigo-led chart ramp.
- Primitives: **shadcn** (`style: base-nova`) over `@base-ui/react`; icons via
  `lucide-react`. Font: **Geist Variable** (`@fontsource-variable/geist`) — the Figma uses
  Inter, a one-line swap (change the fontsource import in `main.tsx` + `--font-sans`).
- Source of truth: `src/styles/globals.css`. Tokens are CSS variables surfaced to
  Tailwind through `@theme inline`; components reference them as Tailwind classes
  (`bg-background`, `text-muted-foreground`, `rounded-md`) — never raw values.

## Tokens

Single source of truth. Defined once in `src/styles/globals.css` and referenced
everywhere by name — components never restate values. Colors are **OKLCH**; the base
palette is achromatic (chroma 0). Light values shown; `.dark` overrides each.

```css
/* :root (light) — see .dark for the dark counterparts */
--background: oklch(1 0 0);            /* page background */
--foreground: oklch(0.145 0 0);        /* primary text */
--card: oklch(1 0 0);
--card-foreground: oklch(0.145 0 0);
--popover: oklch(1 0 0);
--popover-foreground: oklch(0.145 0 0);
--primary: oklch(0.5 0.19 266);        /* royal indigo — primary actions (Figma) */
--primary-foreground: oklch(0.985 0 0);
--secondary: oklch(0.97 0 0);
--secondary-foreground: oklch(0.205 0 0);
--muted: oklch(0.97 0 0);
--muted-foreground: oklch(0.556 0 0);  /* secondary text */
--accent: oklch(0.97 0 0);
--accent-foreground: oklch(0.205 0 0);
--success: oklch(0.62 0.14 150);       /* compliant / success */
--warning: oklch(0.8 0.15 80);         /* warnings */
--destructive: oklch(0.58 0.22 27);    /* errors / destructive */
--border: oklch(0.922 0 0);
--input: oklch(0.922 0 0);
--ring: oklch(0.708 0 0);              /* focus ring */
--chart-1..5: oklch(0.87…0.269 0 0);   /* monochrome data ramp */
--sidebar, --sidebar-foreground, --sidebar-primary, --sidebar-accent, --sidebar-border, --sidebar-ring;

/* Radii — derived from one base */
--radius: 0.625rem;                    /* base (10px) */
--radius-sm: calc(var(--radius) * 0.6);
--radius-md: calc(var(--radius) * 0.8);
--radius-lg: var(--radius);
--radius-xl / 2xl / 3xl / 4xl: calc(var(--radius) * 1.4 … 2.6);

/* Typography */
--font-sans: 'Geist Variable', sans-serif;
--font-heading: var(--font-sans);
```

Note: the semantic colors are **success (green)**, **warning (amber)** and **destructive
(red)** — the Figma design uses them on statuses (e.g. compliant / overdue / errors). The
base palette is neutral gray with a **royal-indigo primary** (Figma design source). Hex
values are OKLCH approximations pending Figma Dev Mode; `src/styles/globals.css` is the
source of truth. The real token set is defined there (`:root` + `.dark`).

### Color usage guide

| Use | Token (Tailwind class) |
| --- | --- |
| Page background | `bg-background` |
| Primary text | `text-foreground` |
| Secondary / muted text | `text-muted-foreground` |
| Surfaces / panels | `bg-card` / `bg-popover` |
| Primary actions, active states | `bg-primary` / `text-primary-foreground` |
| Secondary / subtle actions | `bg-secondary` / `bg-accent` |
| Borders / dividers / inputs | `border-border` / `border-input` |
| Focus ring | `ring-ring` |
| Success / compliant | `bg-success` / `text-success-foreground` |
| Warning | `bg-warning` / `text-warning-foreground` |
| Errors / destructive | `text-destructive` / `bg-destructive` |
| Data viz series | `--chart-1` … `--chart-5` |
| Sidebar chrome | `bg-sidebar`, `text-sidebar-foreground`, … |

## Typography scale

Font: **Geist Variable** (`font-sans`, also used for headings). Sizes via Tailwind's
text scale; weights via `font-medium` / `font-semibold` / `font-bold`.

| Style | Tailwind | Use |
| --- | --- | --- |
| Heading 1 | `text-2xl font-bold` | page titles |
| Heading 2 | `text-lg font-semibold` | section titles |
| Body | `text-sm` (default) | default text |
| Caption | `text-xs text-muted-foreground` | metadata, hints, labels |

## Spacing & radii

- Spacing: Tailwind default scale (`gap-2`/`gap-3`/`gap-6`, `space-y-6` for page
  sections, `p-4`/`p-6` for cards). Observed defaults: section stacks `space-y-6`,
  intra-section `space-y-2`/`space-y-3`, control gaps `gap-2`.
- Radii: use the `--radius-*` tokens (`rounded-md` / `rounded-lg`); never literal px.
- Icon sizing via Tailwind (`size-4` for inline controls).

## Component registry (living document)

Updated by every build or `/solve` fix that adds a component; checked before every new
component; audited by `/review`. One entry per component.

shadcn primitives already live under `src/shared/components/ui/*` (button, card, table,
dialog, input, badge, tabs, sidebar, sonner, …) — reuse them; do not re-create. Register
**feature** components (`src/features/<name>/components/*`) and shared **widgets**
(`src/shared/components/widgets/*`) here.

```markdown
### ComponentName
- Path: `src/features/<feature>/components/ComponentName.tsx`
- Purpose: one line
- Variants/props: the public API surface
- Used by: pages/features using it
```

**Primitives** — `src/shared/components/ui/*` (token-styled, reuse before authoring):
`button` (variants: default/secondary/outline/ghost/destructive/link · sizes: default/sm/lg/icon),
`input`, `label`, `card` (Card/Header/Title/Description/Content/Footer), `badge`
(default/secondary/success/warning/destructive/outline), `dialog` (`Dialog` — portal modal,
props `open`/`onClose`/`title`/`description`/`footer`/`className`; Escape + overlay close,
scroll lock, autofocus), `table` (Table/Header/Body/Row/Head/Cell), `select` (styled native
`<select>`), `checkbox`, `field` (`Field` — label + control + error text).

**Widgets** — `src/shared/components/widgets/*`:

### Menu / MenuItem
- Path: `src/shared/components/widgets/Menu.tsx`
- Purpose: minimal accessible dropdown (outside-click / Escape close)
- Props: `trigger`, `children: (close) => ReactNode`, `align`, `label`
- Used by: AppHeader (user menu), LanguageSwitch

### Spinner / PageSpinner
- Path: `src/shared/components/widgets/Spinner.tsx`
- Purpose: inline + full-page loading
- Used by: buttons (loading state), DashboardLayout gate

### ThemeToggle · LanguageSwitch · Icons
- Paths: `widgets/ThemeToggle.tsx`, `widgets/LanguageSwitch.tsx`, `widgets/Icons.tsx`
- Purpose: light/dark toggle; uz/ru/en switch (persists via `PATCH /auth/me/settings` when signed in); lucide icon barrel
- Used by: AppHeader, AuthLayout, ProfilePage

### Pagination
- Path: `src/shared/components/widgets/Pagination.tsx`
- Purpose: prev/next page control with `page / totalPages` label (hidden when ≤ 1 page)
- Props: `page`, `totalPages`, `onPage(page)`
- Used by: UsersPage

**Layout** — `src/layout/*`: `AuthLayout`, `DashboardLayout` (auth + must-change guard),
`AppSidebar` (permission-driven 8-section nav), `AppHeader`.

**Identity feature** — `src/features/identity/components/*`: `SignInForm`,
`ChangePasswordForm` (presentational; take `onSubmit`/`isLoading`/`errorMessage`).

Identity admin (users / roles / delegations), `src/features/identity/components/<area>/*`:

### users/UsersTable · UserRowActions · UserCreateDialog · UserEditDialog · PositionSelect
- Purpose: users admin — paginated table; per-row menu (edit, roles, status, reset) gated by permission; create dialog (role + department→position cascade + profile + temp password); edit dialog (optimistic `version`, maps `VERSION_CONFLICT`); `PositionSelect` reads FEAT-02 `/departments` + `/departments/:slug`.
- Used by: `pages/UsersPage`

### roles/RoleFormDialog · RolePermissionsDialog
- Purpose: roles admin — create/edit role (system roles name-only); permissions editor grouped by module (`GET /permissions`, `PUT /roles/:id/permissions`).
- Used by: `pages/RolesPage`

### delegations/DelegationFormDialog
- Purpose: create a delegation (user/delegate selects, date range, reason; maps `DELEGATION_OVERLAP`, self/date-order).
- Used by: `pages/DelegationsPage`

API/query/validator layer per area: `api/{users,roles,delegations,organization}.api.ts`,
`queries/{users,roles,delegations}.queries.ts`, `validators/{users,roles,delegations}.validators.ts`.
Error codes map to messages via `shared/libs/apiError.ts` (`api_errors.<CODE>` i18n keys).

**Organization feature** — `src/features/organization/*` (FEAT-02), mirrors the identity
feature layout (`api`/`queries`/`validators`/`types`/`components`/`pages`):

### organization/OrganizationForm
- Purpose: company profile view + edit (names uz/ru/en, legal name, STIR 9-digit, address); `organization:update` gated; keyed inner form (no reset effect).
- Used by: `pages/OrganizationPage`

### departments/DepartmentsTable · DepartmentFormDialog · DepartmentCardDialog · PositionFormDialog
- Purpose: departments admin — paginated table (slug + status badge); create/edit (slug server-generated, immutable); the card dialog lists positions + holders and adds a position (`POST /departments/:id/positions`, maps `DEPARTMENT_HEAD_EXISTS`).
- Used by: `pages/DepartmentsPage`

### positions/PositionTypeDialog
- Purpose: create/edit a position type (`code` immutable on edit; maps `CODE_TAKEN`).
- Used by: `pages/PositionTypesPage`

### calendar/CalendarDayDialog · WorkingDaysCalc
- Purpose: add/edit a calendar exception day (holiday/day_off/working_day + uz/ru/en names); working-days calculator (`GET /calendar/working-days`).
- Used by: `pages/CalendarPage`

Pages `OrganizationPage` · `DepartmentsPage` · `PositionTypesPage` · `CalendarPage`
(routes `/organization` `/departments` `/position-types` `/calendar`; sidebar nav
permission-gated). API/query/validator layer: `organization/{api,queries,validators}`.
Icons added to the barrel: `Briefcase`, `Calendar`, `CalendarDays`, `Settings`.

### audit/AuditTable · AuditDetailDialog
- Purpose: audit-log table (when / actor + on_behalf_of / humanized action / entity badge, row opens detail) and the detail dialog (resolved actor + full JSON payload). Read-only.
- Used by: `pages/AuditLogPage`

Page `AuditLogPage` (route `/audit`; sidebar nav `audit_logs:read`-gated, `ScrollText` icon
already in the barrel). API/query layer `audit/{api,queries}`. Event humanizer
`audit/libs/eventLabel` maps BOTH JS PascalCase (`UserSignedIn`) and PY dotted
(`user.signed_in`) names to one localized `audit.events.*` label — keeps the screen
identical against either API (D2).

### notification/NotificationBell · NotificationItem · NotificationsPage
- Purpose: header bell + unread badge (polls `/notifications/unread-count` every 60s) with a
  recent-items dropdown + "mark all read"; `NotificationItem` renders one row (localized text
  from `kind`+`params`, relative time, unread dot); `NotificationsPage` (route `/notifications`)
  is the full paginated list with an all/unread filter. Own-scoped, no permission gate.
- Used by: `AppHeader` (bell), `pages/NotificationsPage`

Message renderer `notification/libs/renderNotification` maps the 6 server kinds
(`step_assigned`/`purchase_returned`/`issue_raised`/`issue_answered`/`deadline_soon`/
`deadline_passed`) to localized `notification.kinds.*` templates with `params` interpolation
(no server-rendered text); unknown kinds fall back. `timeAgo` (`shared/libs/format`) added for
relative time. Entity links stay non-clickable until the FEAT-07/08 routes exist.

### Planning (FEAT-05)
- `features/planning/pages/PlanPage.tsx` — annual-plan screen: plan-year selector + create/approve/close, positions table + department/status/search filters, add/edit/cancel/approve.
- `features/planning/components/PlanPositionsTable.tsx` — positions table (RJ number, department, subject, estimated so'm, status badge).
- `features/planning/components/PlanPositionFormDialog.tsx` — create/edit a position (department, subject uz/ru/en, estimate + four quarterly amounts) with a live quarter-sum check that mirrors `QUARTERS_SUM_MISMATCH`; editing fetches the full position by id.
- `features/planning/components/PlanPositionCardDialog.tsx` — position detail + quarterly items + cancel (reason) / approve-late actions.

### Budget (FEAT-06)
- `features/budget/pages/BudgetsPage.tsx` — department-budgets screen: year selector + table of departments (allocated vs cap, utilization, code, over-cap) with detail + cap/code editing (`budgets:update`).
- `features/budget/components/BudgetsTable.tsx` — per-department row (allocated, cap, utilization bar, code, over-cap badge).
- `features/budget/components/UtilizationBar.tsx` — allocated/cap progress bar (destructive when over cap; muted dash when no cap).
- `features/budget/components/BudgetDetailDialog.tsx` — a department's approved-position breakdown (`GET /budgets/:department_id`).
- `features/budget/components/CapCodeDialog.tsx` — set/clear the yearly cap (so'm→tiyin) and budget code (`budgets:update`).
- Data layer `features/planning/{api,queries,types}` consumes FEAT-05; money captured in so'm, posted as integer tiyin.

### Procurement (FEAT-07)
- `features/procurement/pages/PurchasesPage.tsx` — purchase list: filters (stage/status/method/department/search/overdue), start-a-purchase, navigate to detail.
- `features/procurement/pages/PurchaseDetailPage.tsx` — the `/purchases/:number` detail: timeline + current-stage actions + checkpoints + summary + exchange + documents + comments + stop/repeat; the version-aware `mutate` helper (maps `VERSION_CONFLICT`).
- `features/procurement/components/PurchasesTable.tsx` — list rows (XR, subject, stage, status, deadline/overdue).
- `features/procurement/components/StartPurchaseDialog.tsx` — pick approved plan position → quarterly item → method.
- `features/procurement/components/PurchaseTimeline.tsx` — 10-stage vertical timeline (done/current/pending + due dates).
- `features/procurement/components/StageActions.tsx` — per-stage, permission-gated action panels (reference/allocation/approve/return, contract-price, contract, delivery, goods, closure/complete, exchange). Exports `Mutate`.
- `features/procurement/components/CheckpointList.tsx` — active checkpoints + a mark control for the current trade attempt.
- `features/procurement/components/CommentThread.tsx` — insert-only comments + add.
- `features/procurement/components/DocumentList.tsx` — attached documents + attach-by-file-id (real file upload pending the files endpoint).
- Data layer `features/procurement/{api,queries,types}` consumes the 22-route FEAT-07 contract; every mutation sends `version`; money in so'm→tiyin.

### Issue (FEAT-08)
- `features/issue/pages/IssuesPage.tsx` — issues queue (Muammolar): status/type/mine filters, table, detail dialog.
- `features/issue/components/IssuesTable.tsx` — issue rows (number, type, purchase, status badge, created).
- `features/issue/components/IssueDetailDialog.tsx` — the thread (problem/solution/feedback/comment) + status-driven, permission-gated actions (pick · answer · close-solved · not-solved→reopen · add-message).
- `features/issue/components/RaiseIssueDialog.tsx` — raise an issue on a purchase (type + problem); mounted from `PurchaseDetailPage` (`issues:create`).
- Data layer `features/issue/{api,queries,types}` consumes the FEAT-08 contract (raise/pick/answer/close/messages).

### Reporting (FEAT-09)
- `features/reporting/pages/DashboardPage.tsx` — home dashboard (route `/`, replaces the old placeholder): `dashboard:read`-gated §5c KPI tiles (open issues, issues past answer deadline, paused purchases + paused working days, issues solved this month, avg answer working days) + purchases-by-stage and plan-by-quarter bar lists. Without `dashboard:read` it shows a plain welcome card.
- `features/reporting/pages/ReportsPage.tsx` — department charts (route `/reports`, `reports:read`): plan-year selector, department-spend table (planned/cap/committed/spent, over-cap badge), purchases-by-stage bars, and Excel export buttons (`purchases:export` / `reports:export`).
- `features/reporting/components/StatTile.tsx` — one KPI tile (label + number, `emphasis` turns it destructive).
- `features/reporting/components/BarList.tsx` — horizontal token-styled bars (`bg-primary`, `bg-destructive` when highlighted) scaled to max; label + value are text.
- `features/reporting/components/DepartmentSpendTable.tsx` — per-department planned/cap/committed/spent (tiyin→so'm), over-cap badge, locale-resolved name.
- Data layer `features/reporting/{api,queries,types}` consumes the FEAT-09 contract (`GET /dashboard`, `GET /reports/department-spend?year`, `GET /reports/purchases-by-stage`, `POST /exports/purchases`, `POST /exports/reports`, `GET /exports`).
- Export download gap: `POST /exports/*` return `{ file_id }` (202) and the UI toasts "export ready", but there is no file-download endpoint yet (blocked on FEAT-00 files download) — the buttons queue the export without fetching the file.

## Invariants

1. No visual value outside this file / `globals.css`.
2. New tokens are added here (and in `globals.css`) first, then used — never
   inline-then-backfill.
3. The registry never goes stale: building a component and not registering it is a
   `/review` bug.
4. Reuse `shared/components/ui` primitives before authoring a new component; compose with
   `cn()` (`shared/libs/utils`).
