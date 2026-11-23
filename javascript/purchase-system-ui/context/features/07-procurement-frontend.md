# Feature 07 — Procurement UI (purchases & the 10 stages)

- Feature ID: FEAT-07
- Status: todo
- Depends on: FEAT-07 of the API (registered in `javascript/purchase-system-api/context/api-context.md`); FEAT-01 UI (auth shell, permission-driven menu)
- App: `javascript/purchase-system-ui`
- Copy: `python/purchase-system-ui` (byte-identical except `VITE_API_URL` and dev port)
- Out of scope: raising/answering issues (FEAT-08 UI); dashboard and charts (FEAT-09 UI); the audit-log screen (FEAT-03 UI)

## Goal

Every role sees one purchase through its ten stages: the officer starts it and runs most
steps, each specialist (economist, accountant, lawyer, facility manager) acts on their own
stage, and the CEO/compliance/audit read it. The screen shows the stage timeline with
deadlines, the checkpoints each role may tick, the stage-specific forms, the comment thread
and documents — all driven by the API's permissions, never by hardcoded role checks.

## Screens

Figma `06a`–`06f` (stage list cards per role) and `07a`–`07m` (the per-stage detail panels):
XT `04`/`05`/`06`/`07`/`08`/`09`, IQ `06b`/`07a`, BX `06c`/`07c`/`07f`/`07i`, YR `06d`/`07d`,
XM `06e`/`07h`, KP `06f`, BD `07m` (view-only "Faqat ko'rish").

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

**List & detail**
- [ ] Purchase list (`/purchases`) with filters (stage, status, method, department, overdue, search by number) and pagination from `meta.total_pages`; `purchases:read:own_department` shows only the user's department
- [ ] Start a purchase (`/purchases/new`) from a plan item + method (`e_shop | auction`); hidden unless `purchases:create`
- [ ] Purchase detail (`/purchases/:number`) with a stage timeline (1–10), the current stage highlighted, each stage's deadline and overdue badge, status badge (`active | returned | stopped | completed`)
- [ ] The action panel renders only the controls the signed-in user is permitted (from `/auth/me` permissions); everything else is read-only

**Per-stage panels**
- [ ] Stage 2: reference-price form + reference list (XT); allocation form budget code/max price/financing + Approve/Return with a required comment (IQ); over-budget approval shows the budget warning and forces a comment
- [ ] Stage 3–4: lot available/applied ticks (XT); deposit amount + `deposit_sent` (BX); winner contract price + `winner_determined` (XT), blocked when it exceeds the max price with a prompt to raise a price issue
- [ ] Stage 5: `legal_review` tick (YR); contract upload + resolution date + payment term (XT)
- [ ] Stage 6: payment + `contract_account_closed` (BX)
- [ ] Stage 7–8: delivery due date (XT); power-of-attorney upload + `goods_arrived`, then compliant/non-compliant with a required comment (XM)
- [ ] Stage 9–10: invoice + `invoice_closed` (BX); report status + commission + refund + `purchase_completed` (XT), blocked with the exchange-balance error until it balances or a comment explains it
- [ ] Tick / untick a checkpoint (untick only while the stage is current, reason required); required fields and documents are enforced before a tick

**Cross-cutting**
- [ ] Comment thread (insert-only) and document list with upload
- [ ] Stop (until payment) and repeat-trade (stages 3–5), each with a required reason, shown only with the permission
- [ ] Deadline column and overdue highlighting; a paused deadline (FEAT-08) is shown as paused
- [ ] Optimistic-lock conflict (`409 VERSION_CONFLICT`) surfaces a "reload, someone changed this" message
- [ ] Tokens-only styling, a11y, lint, typecheck, build, tests pass

## API consumed

From the FEAT-07 API (`/api/v1`): `GET /purchases`, `GET /purchases/:number`, `POST /purchases`,
`GET /stage-definitions`, `PATCH /purchases/:id/reference-price`, `PATCH …/allocation`,
`POST …/approve`, `POST …/return`, `PATCH …/contract-price`, `PATCH …/contract`,
`PATCH …/delivery-date`, `PATCH …/goods-status`, `PATCH …/report-status`, `POST …/exchange`,
`POST …/checkpoints`, `DELETE …/checkpoints/:code`, `POST …/complete`, `POST …/stop`,
`POST …/repeat-trade`, `POST …/comments`, `POST …/documents`, `GET /purchases/export`.
The UI invents no endpoints (Part D rule 4).

## Notes

- Locale `uz` default, `ru`/`en`; dates `DD.MM.YYYY`, time `HH:mm`; money shown as
  `1 250 000 so'm` (space thousands, no decimals; tiyin only where the API returns them);
  week starts Monday; Asia/Tashkent.
- Which controls appear is decided by the permissions in `/auth/me`, so a custom role gets
  the right panel automatically; never branch on a role code.
- Checkpoint codes, stage names and status labels come from the API / i18n keys, never
  hardcoded; `_uz/_ru/_en` labels fall back to `uz`.
- The CEO view (`07m`) is strictly read-only; a stop the CEO orders is recorded by XT.

## Implementation home

`src/features/procurement/*` per `context/architecture.md`: `pages/` (list, new, detail),
`components/` (stage-timeline, stage panels per stage, checkpoint-row, comment-thread,
document-list, money-field), `services/` (typed API calls), `hooks/`, `types/` (snake_case
mirrors of the API). Routes added to `src/app/router.tsx` (`/purchases`, `/purchases/:number`).

## Check log

<!-- Written by /review. -->
