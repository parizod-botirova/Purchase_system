# Feature 04 — Notifications (frontend)

- Feature ID: FEAT-04
- Status: todo
- Depends on: FEAT-04 of the API (must be in `context/api-context.md`); FEAT-01 UI (auth shell)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Consumes: FEAT-04 of the API
- Out of scope: email/SMS/Telegram/push; producing notifications (the backend does);
  real-time websockets (MVP polls); inventing endpoints not in the API's FEAT-04 contract

## Goal

Every signed-in user has a bell in the header with an unread badge; opening it shows their
recent notifications, each linking to the thing it is about, and they can mark one or all as
read. A full page lists the whole history. Text is uz/ru/en, rendered from the notification
`kind` + `params`, so a language switch re-renders old items.

## Screens

No Figma (not designed yet — Part C row 04). A header **bell widget** with dropdown in the
dashboard shell, plus a full **notifications page** at `/notifications`.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**Bell widget (header)**
- [ ] Bell with an unread badge driven by `GET /notifications/unread-count`, polled on an interval (default 60s) and refetched on window focus; the badge caps at `99+`
- [ ] Dropdown lists the most recent notifications (`GET /notifications?limit=`), unread ones visually distinct, with relative time (`2 soat oldin` / `2 часа назад` / `2h ago`)
- [ ] Each item renders its uz/ru/en text from `kind` + `params` (no server-rendered text) and links to its entity (`entity_type` + `entity_id` → the right route) when one exists
- [ ] "Mark all read" in the dropdown header (`POST /notifications/read-all`) clears the badge optimistically, reconciled with the server
- [ ] Empty state ("no notifications"), loading, and error states

**Notifications page (`/notifications`)**
- [ ] Full paginated list with an all / unread filter (`GET /notifications?unread=`), newest first, server pagination (`meta.total_pages`)
- [ ] Mark a single item read on click / explicit action (`PATCH /notifications/:id/read`); idempotent, optimistic
- [ ] Clicking an item marks it read and navigates to its entity when present

**Cross-cutting**
- [ ] Available to every signed-in user (own-scoped); no permission gate
- [ ] Tokens-only styling, responsive (dropdown on desktop, full-screen sheet on mobile), a11y (focus trap, aria-live on the badge), every string via `t(...)` uz/ru/en
- [ ] A `401` clears the session (shell behaviour); a transient error never crashes the bell

## API consumed

From the API's FEAT-04 contract (`context/api-context.md`): `GET /notifications`
(`unread`, `page`, `limit`), `GET /notifications/unread-count`,
`PATCH /notifications/:id/read`, `POST /notifications/read-all`. No endpoint is invented
(`../../AGENTS.md` Part D rule 4).

## Notes

- **Text rendering** — the server stores `kind` + `params` only; the UI holds one i18n entry
  per `kind` (e.g. `issue_raised`, `purchase_returned`, `deadline_soon`, `deadline_passed`,
  `step_assigned`, `issue_answered`) and interpolates `params`. A locale switch re-renders old
  rows (Part A §1). Numbers use space thousands / comma decimal; times Asia/Tashkent `HH:mm`.
- **Entity links** — map `entity_type` (`purchase`, `issue`, …) + `entity_id` to the route
  (`/purchases/:number`, `/issues?focus=`…); if the target feature's route does not exist yet,
  the item is non-clickable rather than a dead link.
- **Polling, not sockets** — MVP polls `unread-count`; the API's `NotificationCreated` event is
  the seam for a future real-time channel. Keep the poll interval a single constant.
- **Own-scoped** — the user only ever sees their own notifications; there is no admin view here.

## Implementation home

`src/features/notification/`: `components/` (`notification-bell.tsx` for the header,
`notification-item.tsx`, dropdown, badge), `pages/notifications.tsx`,
`services/notification.service.ts`, `hooks/` (TanStack Query incl. the polling query),
`types/` (snake_case mirror), the bell mounted in the dashboard header, route for
`/notifications`, i18n keys (one per `kind`) in `shared/i18n/messages/{uz,ru,en}.json`.

## Check log

<!-- Written by /review. -->
