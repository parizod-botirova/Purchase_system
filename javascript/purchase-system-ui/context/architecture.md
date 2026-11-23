# Architecture Context

HARD CONTRACT: file placement, stack choices, and boundary rules here are
non-negotiable for every build and fix — `/review` files a bug for any violation. This is the **Vite + React SPA**
client for `purchase-system-api` (NestJS on :8080 or FastAPI on :8000); keep it locked.

## Stack

| Layer                 | Technology                                              | Role               |
| --------------------- | ------------------------------------------------------- | ------------------ |
| Build tool / dev server | Vite 8 (`@vitejs/plugin-react`)                       | bundle + HMR       |
| Language              | TypeScript ~6.0 — strict, `moduleResolution: bundler`, `verbatimModuleSyntax`, `noEmit` | all source |
| UI library            | React 19 (`react-dom/client`, StrictMode)              | rendering          |
| Routing               | React Router 7 (`createBrowserRouter` / data router)   | client-side routes |
| Styling               | Tailwind CSS v4 (`@tailwindcss/vite`, CSS-first `@theme`) | tokens + utilities |
| Component primitives   | shadcn (`style: base-nova`) over `@base-ui/react`; `class-variance-authority`, `clsx`, `tailwind-merge` | UI kit |
| Icons                 | `lucide-react` (wrapped in `shared/components/widgets/Icons.tsx`) | iconography |
| Server state          | TanStack Query 5 (`@tanstack/react-query`)             | data fetching/cache |
| Client state          | Zustand 5 (`shared/libs/store.ts` + `createSelectors`) | local/UI/auth state |
| HTTP client           | native `fetch` wrapper (`shared/libs/api.ts`)          | typed API calls    |
| Validation            | Zod 4                                                   | form + input validation |
| Forms                 | controlled React + Zod validators (`features/*/validators`) | form handling |
| i18n                  | `i18next` + `react-i18next` + browser language detector | localization — `uz` (default, Latin) / `ru` / `en`; fallback `uz` |
| Theming               | `next-themes` (class strategy, system default)         | light / dark mode  |
| Fonts                 | `@fontsource-variable/geist` (Geist Variable)          | typography         |
| Toasts                | `sonner`                                                | notifications      |
| Quality               | ESLint 10 (flat config) + Prettier (no git hooks yet) | lint/format |
| Serve (prod)          | `nginx:alpine` static server (`nginx.conf`, SPA fallback) | production hosting |

Package manager: a `pnpm-lock.yaml` is present and is canonical for this template.
Do not introduce a second lockfile.

## Commands

| Action | Command |
| --- | --- |
| Dev server | `pnpm dev` (Vite, HMR) |
| Lint | `pnpm lint` (ESLint) |
| Format | `pnpm format` / check: `pnpm format:check` |
| Typecheck + Build (native gate) | `pnpm build` (`tsc -b` project refs, then `vite build` → static `dist/`) |
| Preview prod build | `pnpm preview` |

The **build is the typecheck gate**: `tsc -b` runs across `tsconfig.app.json` /
`tsconfig.node.json` before Vite emits. The static `dist/` is what nginx serves in
production (Dockerfile builds it, then copies into `nginx:alpine`). Build, `/review` and `/solve`
run exactly these — keep them accurate.

## Folder structure

TypeScript / Vite path alias: `@/*` → `src/*` (one alias only — defined in both
`vite.config.ts` and `tsconfig.app.json`).

```
src/
├── main.tsx                  ← bootstrap: createRoot → <Providers><RouterProvider/></Providers>
├── middleware.ts             ← inert placeholder (SPAs have no server middleware; see file)
├── app/
│   ├── router.tsx            ← createBrowserRouter; mounts every layout + page
│   ├── HomePage.tsx          ← public landing
│   └── DashboardPage.tsx     ← dashboard index
├── layout/                   ← shell chrome: public/auth/dashboard layouts, headers, sidebar, footer
├── features/<name>/          ← one folder per backend domain module (see Feature shape)
├── shared/
│   ├── components/
│   │   ├── ui/               ← shadcn primitives (button, card, table, dialog, …) — do not hand-edit
│   │   ├── widgets/          ← app-specific shared widgets (Icons, Pager, ThemeToggle, …)
│   │   └── provider/         ← Providers.tsx + query/theme/i18n providers
│   ├── hooks/                ← cross-feature hooks (useMobile, usePagination, usePermission, …)
│   ├── i18n/                 ← i18next setup + messages/{uz,ru,en}.json + routing
│   └── libs/                 ← api.ts (HTTP client), store.ts (zustand), utils.ts (cn), validators.ts
└── styles/
    └── globals.css           ← Tailwind v4 entry + @theme tokens + :root / .dark palettes

Dockerfile                    ← multi-stage: build (pnpm build) → nginx:alpine serve
nginx.conf                    ← SPA fallback (try_files … /index.html) + asset caching
docker/compose/               ← docker-compose.{dev,staging,production}.yml (compose-only)
scripts/                      ← deploy.sh, health.sh
```

### Feature shape (every `features/<name>/`)

```
api/          ← thin functions over shared/libs/api (one file per backend resource)
queries/      ← TanStack Query hooks + a typed query-key factory (useX / useCreateX)
types/        ← TS interfaces mirroring backend models + DTOs
components/    ← presentational feature components (render-only)
pages/        ← route entry components (orchestrate: hooks → compose components)
validators/   ← Zod schemas for this feature's forms (optional)
services/     ← non-React orchestration (e.g. token persistence) (optional)
store/        ← zustand slice for feature-local state (optional)
```

Every file a build or fix creates must fit this tree. New top-level folders require
developer approval first.

## Boundary rules (HARD)

1. **Pages orchestrate, components render.** A page composes feature components and
   wires data hooks; it holds no inline section JSX and no API/`fetch` calls.
2. **Components are presentational** — they take typed props and render. No data
   fetching, no business logic, no direct API calls inside components.
3. **All HTTP goes through `shared/libs/api.ts`.** Feature `api/` modules call `api.*`;
   nothing else calls `fetch`. Queries/mutations live in `queries/`, never in JSX.
4. **Tokens only.** Every color, font size, radius, and spacing value comes from a
   token (`styles/globals.css` / `context/ui-context.md`). No hardcoded hex/px.
5. **Typed end to end.** API responses are typed via feature `types/`; no `any`, no
   raw `unknown` leaking into components.
6. **Never mutate state** — return new objects/arrays (immutability everywhere; this
   is what lets React + Query diff correctly).
7. Cross-feature reuse goes through `shared/` — features do not import each other's
   internals.

## Cross-cutting invariants

- **Single API client**: `shared/libs/api.ts` adds `VITE_API_URL` origin + `/api/v1`
  paths, attaches the in-memory bearer token, unwraps the envelope, and throws a typed
  `ApiError(status, code, message, fields?)` on failure.
- **Auth token**: held in memory (`setAccessToken`) + persisted in `localStorage`
  (access/refresh) by `features/identity/services/auth.service.ts`; hydrated on startup
  via `loadSession()`.
- **Route guards** are UX-only: dashboard routes check `isAuthenticated()` and redirect
  to `/sign-in`. The backend is the source of truth for authz.
- **Providers** are composed once in `shared/components/provider/Providers.tsx`
  (i18n → theme → query → toaster) and mounted in `main.tsx`.
- **Response envelope** (mirrors backend, `shared/libs/api.ts`):
  - success: `{ success: true, data, meta? }`
  - error: `{ success: false, error: { code, message, fields? } }`
  - paginated: `data` is the items array, `meta: { page, limit, total, total_pages }`; all keys snake_case (parity D4/D5)
- All user-facing strings resolve through `react-i18next` (`shared/i18n`).

## Decisions log

Locked decisions agents must not re-litigate.

- **Vite static SPA over SSR** — built to `dist/`, served by `nginx:alpine` with SPA
  fallback. SSR is the `next-js` template's job, not this one.
- **TanStack Query for server state, Zustand for client state** — never store server
  data in Zustand or refetch by hand; query keys + invalidation own the cache.
- **Single typed `fetch` client** — no Axios; one envelope-aware wrapper, one alias.
- **shadcn (base-nova) + Tailwind v4 tokens** — primitives live in `shared/components/ui`
  and are generated, not hand-authored; visual values come from `@theme`.
