# Project Overview — purchase-system-ui

Every agent reads this before any feature work. Also read the shared domain files
`../../AGENTS.md` Part A (Uzbekistan domain) and `../../AGENTS.md` Part B (Procurement workflow) (workspace root)
before any feature work.

## What we are building

The **React 19 + Vite + TypeScript single-page app** for the purchase-system: a
internal procurement system of one company, Unicon.uz. It uses
`purchase-system-api` (`/api/v1`). It is a React Router 7 SPA, served by nginx in
production, localized with i18next (`uz` default, `ru`, `en`) and built feature-first.
**The same UI exists in `javascript/` and `python/`.** Both copies must stay identical,
and only `VITE_API_URL` points at a different backend (see `../../AGENTS.md` Part D (Language parity)).
Each module (plan, purchases, budgets, issues, reports, users, calendar, audit log) is its
own slice, numbered the same as its backend feature. Source design: Figma "Xaridlar tizimi".

## Goals

1. Each role sees its own work first: the purchase list shows the columns that role
   acts on, and the purchase card shows only that role's action panel.
2. Late work is visible at a glance: stage stepper with overdue state, deadlines in
   working days, overdue purchases first.
3. Local correctness: `1 250 000 so'm`, `DD.MM.YYYY`, Uzbek-first copy with ru and en.

## Platforms

| Surface | Tech | Who uses it |
| --- | --- | --- |
| Web app | React 19 + Vite SPA, React Router 7 | all company staff |
| Auth area | `AuthLayout` (`/sign-in`, `/change-password`) | unauthenticated users, first sign-in |
| App | `DashboardLayout` (`/`, `/plan`, `/purchases`, `/purchases/:number`, `/departments`, `/departments/:slug`, `/issues`, `/users`, `/calendar`, `/audit-log`) | signed-in users by permission |
| Backend | REST API at `VITE_API_URL` (`/api/v1`) | this client |

Desktop-first (1440 px designs). Must stay usable on a phone for reading a purchase and
answering an issue.

## Core flows

1. Sign in with user ID + password → change the temporary password on first
   sign-in → home (dashboard for the CEO, purchase list for others).
2. Plan: add positions to next year's plan, split them into quarterly items.
3. Purchase: start from a plan item (method e-shop or auction, documents) → each role
   ticks its checkpoints and uses its action panel → comments and documents build up.
4. Issues: raise from a purchase card → procurement answers → the raiser marks solved / not solved.
5. Admin: create departments and their positions (one head each); create users in a
   position (temporary password), deactivate, reset password; edit the work calendar;
   read the audit log.

## Roles

Canonical list in `../../AGENTS.md` Part B (Procurement workflow) §2. Navigation and actions are
gated by permission, never by role name strings in components.

## Key constraints

- The backend envelope is the contract: `{ success, data, meta? }` /
  `{ success, error: { code, message, fields? } }`. Branch on `error.code`.
- Money comes from the API in minor units. Format only through a shared `formatMoney`
  helper; never do arithmetic in components (totals come from the API).
- Status labels/badges use the canonical enum values from `../../AGENTS.md` Part B (Procurement workflow).
- Names come from the API in three languages (`name_uz/ru/en`); show the active locale, fall back to `uz`.
- All visual values come from design tokens (`context/ui-context.md`). All strings go
  through `react-i18next`, and `shared/i18n/messages/{uz,ru,en}.json` stay in sync.
- Single company: no organization picker or header; the user's department comes from their position.

## Removed from template

The analytics (DAU/MAU), payments (Stripe), message-compose, sign-up and public landing
slices are dropped. FEAT-09 reporting replaces analytics.

## In scope (MVP)

Modules 00–09 in `../../AGENTS.md` Part C (Roadmap).

## Out of scope (MVP)

- The backend (`../purchase-system-api`), SSR/SEO, a public landing page, a native mobile
  app, a supplier portal, E-IMZO signing in the browser.
