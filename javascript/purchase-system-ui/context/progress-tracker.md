# Progress Tracker

Single source of truth for build state. Every stage that changes state updates this file
before finishing. Sessions resume from this file, not from chat history.

---

## Next

> The single next action. Every stage updates this line as its last step.

- **2026-11-20 (Figma pass):** Purchase window rebuilt to Figma (`features/procurement/detail/*`, new `pages/PurchaseDetailPage.tsx`; the old page is kept as `pages/PurchaseDetailPageLegacy.tsx` — to restore, point `/purchases/:number` in `app/router.tsx` at it). List: role column sets + "Ustunlar" picker (`features/procurement/list/*`). Reja grafigi: tabs (Yillik reja / Rejaga yangi kiritilgan), quarter, linked purchase, quarterly sub-items with bought status. Menu follows Figma per role; Hisobotlar → Bo'limlar grafigi (charts kept). API: additive read fields only (detail info, list columns, plan quarters/links, `unplanned` filter). Not yet verified in the browser: per-role menus (Docker stopped mid-check). Pending: plan quantity (needs a schema column), API v1.2 workflow.
- **2026-11-20:** Charts moved to MUI X Charts v9 (`@mui/x-charts`; recharts removed). Dashboard: issues donut, quarter chart (click selects the quarter card), stacked stage chart (click → `/procurement?stage=N`, overdue part adds `overdue=true`); Reports: department budget chart (click → department filter) + utilization gauge. Theme bridge: `shared/components/charts/` (tokens resolved from CSS vars, light/dark). Next: UI for the v1.2 process changes once the API has them.
- Run `/review 00` for this app after FEAT-00 is `done` in both APIs.

---

## Features

Counts mirror the feature files; statuses follow `AGENTS.md` §2 (`todo` · `in-progress` · `done`).

| Feature | Title | Status | Capabilities ([x]/total) | Open bugs | Updated |
| ------- | ----- | ------ | ------------------------ | --------- | ------- |
| FEAT-00 | Setup & scaffold | todo | 0/11 (not checked yet) | 0 | 2026-11-08 |

---

## Session notes

Append-only, newest first. One dated line per significant event.

- 2026-11-26 — **Xarid boshlash: department first**: "Bo'limni tanlang" is required; then that department's startable positions are listed at once (API `startable=true`, up to 100, "N tadan M tasi" hint beyond), grouped Rejadagi (RJ) / Rejadan tashqari (RT), each with quarter, amount and quantity; search narrows the list. The quarter select (split positions only) lists only startable items. Figma differences left as they are (developer decision). Typecheck, lint, build green; checked against the dev API (Kadrlar: 137 approved, 4 startable incl. RT-2026-00001).
- 2026-11-26 — **Xarid boshlash: searchable plan picker**: department filter + search by Reja ID or name (server-side `search`, 300 ms debounce, top 20, shows department, quarter, amount); replaces the select limited to the first 100 positions. A position with one open item selects it automatically (the "Reja bandi" select shows only for older split positions). Typecheck, lint, build green; search checked against the dev API. Figma "Yangi xarid so'rovi" differences reported to the developer (title, radio-card method + BHM note, "Nima xarid qilinishi kerak" textarea, single dropzone, "Tashabbus" button).
- 2026-11-26 — **"Rezolyutsiya (ixtiyoriy)" in Xarid boshlash**: shown only when the chosen position is unplanned (`RT-…`), uploaded on submit with the two required files; doc kind `resolution` labelled uz/ru/en. Typecheck, lint, build green.
- 2026-11-25 — **"Xarid boshlash" asks for the two step-1 files**: "Bo'lim hisoboti" and "Spetsifikatsiya (TZ)" pickers, both required (the start button stays disabled); files are uploaded only on submit, then sent with the start request. uz/ru/en. Typecheck, lint, build green.
- 2026-11-25 — **Purchase window: whose turn it is**: users with no action on the current step see "Hozir N-qadam · <step> — <role> navbatida. Sizning qadamlaringiz: 4, 6, 9" (or "faqat ko'rish" for roles with no steps). The panel rules moved to `detail/turn.ts` (`usePanelPerms`, `panelKeys`, `myStages`, `waitingOn`) so the panels and the notice share one source; fixes the "Faqat ko'rish" badge that never showed (the panels element was always truthy). Extra-document upload stays inside the owner's step panel (developer decision; Part B §1 updated). uz/ru/en. Typecheck, lint, build green.
- 2026-11-25 — **Plan form = Figma "Yangi reja qo'shish"**: fields Nima xarid qilinadi, Bo'limi, Miqdori, Chorak (one quarter per entry), Rejadagi narx (so'm, grouped digits); ru/en name inputs removed (API keeps them optional; editing keeps stored values); submit "Rejaga qo'shish". A position already split over several quarters keeps its quarter and price read-only in the edit form. Quantity shown on the position card. uz/ru/en keys added. Typecheck, lint, build green.
- 2026-11-25 — **"Pozitsiya qo'shish" on approved years**: XT sees the button on collecting and approved years (hidden on closed). The modal subtitle says which: annual plan (`RJ-…`) or unplanned (`RT-…`, enter after economist + BD approval, upload the resolution at step 1). New keys `planning.add_position_hint` / `add_unplanned_hint` (uz/ru/en). Typecheck, lint, build green. Figma field differences (one quarter per entry, quantity, ru/en fields) still open.
- 2026-11-23 — **Overdue plan items (FEAT-05 + dashboard)**: dashboard "Reja grafigi" is a stacked bar per quarter (Yakunlangan / Jarayonda / Boshlanmagan / Kechikkan), current quarter marked, red part → `/planning?overdue=true`; quarter cards list the four counts. Reja grafigi gets a "Kechikkan · N" tab and red list badges; the position card shows item states, XT's proposal form, BD's approve/reject and the decision history (`OverdueDecisionPanel.tsx`). Three new notification kinds route to the tab. uz/ru/en. Typecheck, lint, build green (no UI test suite yet).

- 2026-11-10 — UI filename contract standardized: custom React components/pages/layouts/providers use PascalCase; hooks and non-component modules use camelCase; generated shadcn primitives remain lowercase.
- 2026-11-09 — Single-company decision: one seeded organization, departments → positions (`is_head`), no `organization_id` on business tables. Modules 00–09 and the permission catalog are in `../../AGENTS.md`.
- 2026-11-08 — Workflow skills (`review`, `solve`; `parse-feature` was merged into `review` the same day) at the workspace root; features carry a capability checklist; bugs live in `context/bugs.md`; no task or bug folders.
- 2026-11-08 — Parity decisions D1–D6 locked (see `../../AGENTS.md` Part D (Language parity) §3).

## Open questions

Unresolved ambiguities any agent has surfaced. Cleared by the developer.

- VERIFY items in `../../AGENTS.md` Part A (Uzbekistan domain) (VAT, ESF, data residency) need confirmation from a local accountant/lawyer.
- Parity with the twin app `python/purchase-system-ui` — divergences D1–D6 DECIDED 2026-11-08 (`../../AGENTS.md` Part D (Language parity) §3); keep new divergences out or log them here.

- 2026-11-27 — Steps 4 and 6 renamed (developer decision): 4 "Garov mablag'ini o'tkazish" / Перечисление залога / Deposit transfer; 6 "Shartnoma to'lovi" / Оплата по договору / Contract payment. Both are the accountant's transfers to the exchange; the names now say which money moves. Seed + migration 015 (seed skips existing rows), UI stage_names uz/ru/en, process doc and AGENTS.md updated. Codes `exchange_trade` / `exchange_payment` and tick labels unchanged.

- 2026-11-27 — Ish jarayoni "Ustunlar": 6 new columns (Xarid platformasiga ariza, Shartnoma yuklandi, Tovar yetkazildi, Tovar qaytarildi, Birjaning komissiya haqqi, Birjadan qaytgan summa) and 8 existing columns relabelled to the developer's names ("Qabul sanasi" was wrong: it is the delivery due date). Migration 016 adds `purchase_deliveries.goods_returned` (set at the first non-compliant mark, never cleared; backfilled only where goods are still non-compliant). The list API returns `goods_returned`, `commission_minor`, `refund_minor` (current trade attempt). Excel export unchanged (fixed server-side columns). "Xarid tugallandi" skipped ("Jarayon" covers it).

- 2026-11-27 — List columns "Shartnoma hisobi" and "Hisob-faktura yopildi" show "Yopildi" (new key plist.closed) instead of "To'landi".
- 2026-11-27 — The `app` and `identity` e2e failures are fixed (test-only; no app code changed). app: the probe token used a made-up session id the guard correctly refuses; new helper `liveSession()` creates a role-less user with a live session. identity: after refresh reuse ended the sign-in, the test looked for a live session that did not exist (it passed earlier only on leftover sessions); it now signs in again, also asserts the rotated token is dead, uses a unique new password per run, removes the password history it added, and has a 30 s timeout (~15 hashes). Full sweep green: every e2e file one by one + 33 unit tests.
