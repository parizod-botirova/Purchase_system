# Purchase System — Uzbekistan

Internal procurement system for one company, Unicon.uz: an annual purchase plan, and
purchases run on the commodity exchange (UZEX) through 10 role-owned stages, with issues,
working-day deadlines and an audit log. UZS, in Uzbek (Latin), Russian and English.
Source design: Figma "Xaridlar tizimi"; module and table map: `tools/schema-map/index.html`.

It is built **twice, in TypeScript and in Python, with the same structure**, to learn
backend and frontend in both languages.

| Folder | Stack | Template source | Port |
| --- | --- | --- | --- |
| `AGENTS.md` | shared rules for all agents + Uzbekistan domain, workflow, roadmap, parity (Parts A–D) | written for this project | — |
| `javascript/purchase-system-api/` | NestJS 12 + Fastify, TypeScript, PostgreSQL, Redis, Kafka, S3 storage (SeaweedFS in dev) | `agentic-backend-templates/nest-monolith-api` | 8080 |
| `javascript/purchase-system-ui/` | React 19 + Vite, React Router 7, TanStack Query, Tailwind v4, i18next | `agentic-frontend-templates/react-js` | 5173 |
| `python/purchase-system-api/` | FastAPI, Python 3.12, async SQLAlchemy, PostgreSQL, Redis, Kafka, S3 storage (SeaweedFS in dev) | `agentic-backend-templates/fast-monolith-api` | 8000 |
| `python/purchase-system-ui/` | same React + Vite app (identical copy) | `agentic-frontend-templates/react-js` | 5174 |

## For AI agents

All shared agent rules and domain docs live in one file, `AGENTS.md` (Parts A–D). Each app folder
also has its own `CLAUDE.md` + `AGENTS.md` + `context/` for app-level work.

## Current state

The four apps are scaffolded (libraries installed, starter files only). The only feature
spec is `00-setup-*` in each app, `Status: todo`. Every later feature is written
when it is next, from `context/features/_template.md`.

## How to start

1. Read `AGENTS.md` Part D (Language parity) §3. The six template divergences (D1–D6) are
   decided and locked.
2. Resolve the **VERIFY** items in `AGENTS.md` Part A (Uzbekistan domain) with an accountant.
3. Per feature, in `javascript/purchase-system-api`, then `python/purchase-system-api`, then
   `javascript/purchase-system-ui` (copied to `python/purchase-system-ui`):
   - write `context/features/NN-<slug>.md` from `_template.md` (Goal + capability checklist)
   - ask the agent to build feature NN: it builds the `[ ]` capabilities and ticks them
   - `/review NN <app>`: ticks `[x]` each capability that works, writes bugs into `context/bugs.md`
   - `/solve NN <app>`: fixes them, asks you on decisions, marks them `solved`
4. Start with FEAT-00 (setup), then follow the order in `AGENTS.md` Part C (Roadmap).

## Workflow skills

Two skills, once, in `.claude/skills/` at the root: `review`, `solve`.
`<app>` is `js-api`, `py-api`, `js-ui` or `py-ui`; leave it out when the session is opened
inside an app folder. A feature is `done` when every capability is `[x]` and it has no open bug.

The step-by-step flow is in **How to start** above. Each app's `AGENTS.md` describes its `context/` folder (overview, architecture, rules,
registries, `features/`, `bugs.md`, `progress-tracker.md`, `memory/`).

## Branches

- `master` — default branch, **dev** environment. All work is committed directly here; no other branches.
- `main` — **prod** environment. Changes arrive only through a pull request `master → main`.
