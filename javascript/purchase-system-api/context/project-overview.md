# Project Overview — purchase-system-api

Every agent reads this before any feature work. Also read the shared domain files
`../../AGENTS.md` Part A (Uzbekistan domain) and `../../AGENTS.md` Part B (Procurement workflow) (workspace root)
before any feature work.

## What we are building

The backend for a **internal procurement system of one company, Unicon.uz**. It is a NestJS + TypeScript modular monolith on PostgreSQL, Redis and Kafka
(+ S3 storage for files), built from the `nest-monolith-api` template.
It is the **TypeScript twin** of `python/purchase-system-api` (FastAPI): same domain, same
endpoints, same envelope, same DB schema — see `../../AGENTS.md` Part D (Language parity). It covers the **annual purchase plan**, **purchases run on the commodity exchange**
(UZEX e-shop or auction) through 10 role-owned stages, budgets and the economist's
allocation, contract and delivery tracking, **issues** that pause deadlines, a
**working-day calendar**, and a full audit log. Source design: Figma "Xaridlar tizimi"
Single organization (seeded), no multi-tenancy: organization → departments → positions
→ users. Amounts are UZS in tiyin.

## Goals

1. One auditable trail per purchase, from the plan line to closure, replacing Excel,
   chats and paper sign-offs.
2. Everyone sees what is late: each stage has a working-day deadline, issues pause it,
   and the dashboard shows overdue purchases first.
3. Correct local rules from day one: UZS in tiyin, uz/ru/en, Asia/Tashkent, data stored
   in-country.

## Platforms

| Surface | Tech | Who uses it |
| --- | --- | --- |
| HTTP API | NestJS on Fastify (`/api/v1`) | `purchase-system-ui`, integrations |
| Realtime | WebSocket (`ws`, JWT handshake) | in-app notification push |
| API docs | Swagger (`/api/docs`) | developers |

## Core flows

1. Departments submit the **annual plan** by 15 October; each position is split into
   quarterly items (`RJ-2027-00021-1`).
2. A department head starts a **purchase** from a plan item (stage 1); the economist
   approves or returns it and allocates the budget (stage 2).
3. The procurement team applies to a lot, the accountant sends the deposit, and the
   winner is recorded (stages 3–4).
4. The lawyer reviews the contract, procurement uploads it, the accountant pays through
   the exchange (stages 5–6).
5. Procurement sets the delivery date; the facility manager accepts the goods (stages 7–8).
6. The accountant closes the invoice; procurement closes the purchase with the report
   status, commission and refund (stages 9–10).
7. Any role can raise an **issue** on a stage; procurement answers within N working days;
   the purchase deadline pauses until the raiser closes it.

## Roles

Canonical list in `../../AGENTS.md` Part B (Procurement workflow) §2: `department_head`,
`procurement_officer`, `economist`, `accountant`, `lawyer`, `facility_manager`,
`compliance_officer`, `internal_auditor`, `ceo`, `org_admin` (10 system roles; custom
roles may be added). Rights are permissions (`resource:action[:qualifier]`) granted
through `role_permissions`, which the `org_admin` manages. Roles are separate from
positions (where a user sits in a department).

## Key constraints

- Money: `BIGINT` minor units (tiyin), UZS only in MVP; never floats.
- Schema conventions (`code`, `slug`, `number`, `name_uz/ru/en`): `../../AGENTS.md` Part D §7.
- Deadlines count working days from the company's work calendar.
- Personal data is hosted in Uzbekistan in production (ZRU-547). Cloudinary is dev-only;
  production uses in-country S3-compatible storage.
- Comments, checkpoints and the audit log are append-only; corrections are new records.
- Gapless document numbering per type and year.
- Locales `uz` (default), `ru`, `en`; timezone `Asia/Tashkent`.
- Secrets ≥ 32 chars; env validated at boot (Zod).

## Removed from template

- `analytic` module (DAU/MAU rollups): replaced by FEAT-09 reporting.
- `payment` module (Stripe): payments go through the exchange and the company's bank;
  the app only records them.
- `message` module (email/SMS delivery): not needed in MVP (no email/SMS flows).

## In scope (MVP)

Modules 00–09 in `../../AGENTS.md` Part C (Roadmap).

## Out of scope (MVP)

- Moving money, UZEX API sync (data is entered by hand), E-IMZO signing, OneID sign-in,
  two-factor auth, Telegram/SMS alerts, ESF, 1C export, supplier portal.
- Frontend (lives in `../purchase-system-ui`, React + Vite). `context/ui-*.md` are inert here.
