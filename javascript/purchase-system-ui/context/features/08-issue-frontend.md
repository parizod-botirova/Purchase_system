# Feature 08 — Issues (frontend)

- Feature ID: FEAT-08
- Status: todo
- Depends on: FEAT-08 of the API
- App: `javascript/purchase-system-ui`
- Consumes: FEAT-08 of the API (`../purchase-system-api/context/api-context.md`)
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL`, dev port)
- Out of scope: the purchase stage screens (FEAT-07); the audit log (FEAT-03); dashboard
  issue counts (FEAT-09)

## Goal

A user working a purchase can raise an issue on the current stage without leaving the
purchase, follow the problem → solution → feedback thread, and close it solved or not
solved. A procurement officer sees the queue of open issues, takes one, and answers it. The
paused deadline is visible so nobody is blamed for waiting.

## Screens

- **08 — Issues** (`/issues`): the issue queue (list + filters), and the raise-issue form
  (opened from a purchase).
- **09 — Answer issue** (`/issues/:number`): the thread, the procurement answer box, and the
  raiser's solved / not-solved actions.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Issue list (`/issues`): columns number, purchase, stage, type, status badge,
      `response_due_on` with an **overdue** marker, raised-by; filters status / type / mine;
      paginated; empty + error states
- [ ] Role-scoped list: `issues:read` shows all; `issues:read:own` shows only mine (the API
      enforces it — the UI just hides the toggle it may not use)
- [ ] Raise an issue (from a purchase stage): type select, problem message, optional file
      attach → `POST /purchases/:purchaseId/issues`; success toast + redirect to the issue
- [ ] Issue detail (`/issues/:number`): the problem → solution → feedback thread with authors
      and Tashkent timestamps, attachments, the status badge and the paused-deadline note
- [ ] Procurement **take** (`issues:answer`): a `new` issue shows a Take button → `pick`;
      after taking, the answer box appears
- [ ] Procurement **answer**: solution message → `answer`; the issue moves to `answered`
- [ ] Raiser **close** (`issues:close:own`): Solved → `close {resolved:true}`; Not solved →
      requires a feedback comment → `close {resolved:false}` (back to in_progress)
- [ ] Buttons are shown only when the signed-in user's permissions and role allow the action
      (take/answer for XT, close for the raiser); a denied action never renders
- [ ] Status badges use the Part B enum values (`new`, `in_progress`, `answered`, `closed`)
      with uz/ru/en labels

## API consumed

From the FEAT-08 API (never invent endpoints — Part D rule 4):
`GET /issues`, `GET /issues/:id`, `GET /purchases/:purchaseId/issues`,
`POST /purchases/:purchaseId/issues`, `POST /issues/:id/pick`, `POST /issues/:id/answer`,
`POST /issues/:id/close`, `POST /issues/:id/messages`. Attachments via the FEAT-00 file
upload. The `{ success, data, meta }` envelope and `total_pages` come from the API.

## Notes

- Locale uz (default) / ru / en through `t(...)`; dates `DD.MM.YYYY`, time `HH:mm`
  (Asia/Tashkent); status and type labels are i18n keys, never hardcoded.
- The queue is for XT (answers) and read-roles; `issues:read:own` users (BR, IQ, BX, YR, XM)
  land on their own issues only. Raising is available from a purchase for BR, IQ, BX, YR, XM.
- "Not solved" **must** carry a comment — the form blocks submit until it is filled (the API
  also returns `COMMENT_REQUIRED`).
- Optimistic UI is not used for transitions; re-fetch after `pick` / `answer` / `close` so
  the badge and buttons reflect the server (permissions and status gate what renders).
- Money, if shown on a `price` issue, is tiyin formatted per Part A §2 (`1 250 000 so'm`).

## Implementation home

`src/features/issue/` per `context/architecture.md`:
- `pages/` `issues-list.page.tsx`, `issue-detail.page.tsx`
- `components/` `issue-filters`, `issue-status-badge`, `raise-issue-dialog`, `issue-thread`,
  `answer-box`, `close-issue-actions`
- `services/issue.service.ts` (typed client calls), `types/issue.ts` (snake_case mirror)
- Routes added under the dashboard layout (`/issues`, `/issues/:number`)

## Check log

<!-- Written by /review. -->
