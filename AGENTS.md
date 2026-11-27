# Purchase System (Uzbekistan) — Workspace Guide (AGENTS.md)

> Single source of shared instructions for this workspace and all four apps. The app
> folders point here (`../../AGENTS.md` Part A–D). Contents: Workspace rules · Part A
> Uzbekistan domain · Part B Procurement workflow · Part C Roadmap · Part D Language parity.

Internal procurement system for **one company, Unicon.uz** (single organization, not SaaS):
annual purchase plan → purchases run on the commodity exchange (UZEX e-shop / auction)
through 10 role-owned stages → contract, payment, delivery, closure, with issues,
working-day deadlines and a full audit log. Source design: Figma "Xaridlar tizimi".

**The same product is built twice**, in TypeScript and in Python, with identical
structure, API, database and UI, as a learning exercise. See Part D.

## Layout

```
purchase-system/
├── AGENTS.md                     ← this file — ALL shared rules for every agent and app:
│                                    workspace rules + Part A Uzbekistan domain, Part B procurement
│                                    workflow, Part C roadmap, Part D language parity
├── README.md                     ← human overview + how to start
├── .claude/skills/               ← the two workflow skills, shared by all four apps:
│                                    review (tick what works, find bugs → bugs.md)
│                                    · solve (fix bugs, ask the developer on decisions)
├── tools/                        ← helper scripts only (parity check, codemods, generators);
│                                    outputs go to tools/tmp/ (git-ignored) — see tools/README.md
├── javascript/
│   ├── purchase-system-api/      ← NestJS 12 + TypeScript (nest-monolith-api template)  :8080
│   └── purchase-system-ui/       ← React 19 + Vite (react-js template)                   :5173
└── python/
    ├── purchase-system-api/      ← FastAPI + Python 3.12 (fast-monolith-api template)    :8000
    └── purchase-system-ui/       ← React 19 + Vite — identical copy of the JS UI        :5174
```

Each app has its own `CLAUDE.md`, `AGENTS.md` and `context/` (`features/`, `bugs.md`,
`memory/`, `progress-tracker.md`). The two workflow skills live once at the root in
`.claude/skills/`: `review`, `solve`. There are no task or bug folders.

## Rules

1. **Work inside one app at a time.** Open the session at the workspace root (so the root
   `.claude/skills/` load) or in the app folder, name the app, and follow that app's
   `CLAUDE.md` / `AGENTS.md` reading order (it includes Parts A–D of this file).
2. **Parts A and B of this file win on domain questions.**
3. **Parity is a feature requirement.** Feature `NN` is done only when both APIs expose the
   same contract and the UI works against both (Part D §1).
4. **API first.** A UI slice `NN` starts only after API feature `NN` is in the API's
   `context/api-context.md` registry. The UI never invents endpoints.
5. **Build the UI once** in `javascript/purchase-system-ui`, then copy it to
   `python/purchase-system-ui`. The two may differ only in `VITE_API_URL` and the dev port.
6. **Money is integer tiyin, the VAT rate is data, the timezone is Asia/Tashkent, the
   default locale is `uz`, and every translatable name has `_uz`, `_ru` and `_en` columns.**
   Identifiers follow Part D §7 (`code`, `slug`, `number`; Latin only). No exceptions.
7. **One file per feature, with a capability checklist; one `bugs.md` per app.**
   `/review NN` ticks `[x]` each capability that really works in the code; the agent
   builds the `[ ]` ones when asked and ticks them; `/review NN` writes bugs into
   `context/bugs.md` (and unticks broken capabilities); `/solve` fixes bugs, asks the
   developer on every real decision, and marks them `solved`. Every stage updates the
   checkboxes, the feature and bug statuses, and the progress tracker before it stops.
   Only `00-setup-*` exists so far. The four apps are scaffolded (libraries installed,
   starter files only); no feature code yet.
8. **Helpers live in `tools/`, never in the app folders.** Any helper or one-off script
   (codemods, data generators, parity/check scripts, migration helpers) goes in the root
   `tools/` folder next to `javascript/` and `python/`. Files a script creates when it runs
   go to `tools/tmp/`, and throwaway scripts go to `tools/scratch/`. Both are git-ignored.
   Reusable scripts in `tools/` are committed.
9. **Same file names in both APIs** (Part D §6). Run `./tools/check-api-parity.sh` before
   finishing any backend feature; it must pass.

## Branches & environments

| Branch | Role | Environment | Rules |
| --- | --- | --- | --- |
| `master` | **default** branch — integration / development | dev | agents and the developer commit and push **directly** here; no force-push, no deletion |
| `main` | release branch | **prod** | updated **only** by a PR `master → main`; no direct pushes, no force-push, no deletion |

- **Only these two branches exist** (decided 2026-11-10). Agents never create other branches
  (no `feat/…`, `fix/…`, `claude/…`): every build, fix, review update and doc change is
  committed straight to `master` and pushed with `git push origin master`. If a session starts
  on another branch, switch to `master`, move the work there, and delete the extra branch.
- Before each commit run the app's gates (lint, typecheck, build, tests, parity for APIs);
  never push red work to `master`. Pull first (`git pull --ff-only origin master`); never
  rewrite `master` history.
- Release: a PR `master` → `main`, opened only when the developer asks. Never commit straight
  to `main`. Hotfix: fix on `master`, then release it with that PR.
- Commit messages: `<type>: <description>` (feat, fix, refactor, docs, test, chore, perf, ci).

---

## Part A — Uzbekistan domain

Shared, stack-agnostic rules for doing business in Uzbekistan. Both
`purchase-system-api` and `purchase-system-ui` MUST follow this file. When a
feature spec contradicts it, stop and ask the developer.

> Legal/tax facts below are the developer's working assumptions as of 2026-11.
> Each item marked **VERIFY** must be confirmed with an Uzbek accountant/lawyer
> before go-live — tax rules here change often.

### 1. Locale & language

| Item | Rule |
| --- | --- |
| Locales | `uz` (Uzbek, **Latin** script — default), `ru`, `en`. All three are required in the UI catalogs and in the DB (`name_uz`, `name_ru`, `name_en`) |
| Uzbek Cyrillic (`uz-Cyrl`) | out of scope for MVP; keep i18n keys script-neutral so it can be added |
| Timezone | `Asia/Tashkent` (UTC+5, no DST). Store UTC (`TIMESTAMPTZ`), render in Tashkent time |
| Date format (UI) | `DD.MM.YYYY`, time `HH:mm` (24h) |
| Number format | thousands separator = space, decimal = comma → `1 250 000,50` |
| Week start | Monday |

### 2. Money

- Base currency: **UZS** (so'm). 1 so'm = 100 tiyin.
- Store all amounts as **integer minor units** (`BIGINT`, tiyin). Never floats.
- Display UZS without decimals by default (`1 250 000 so'm`); tiyin shown only on
  invoices/ESF where required.
- MVP is UZS only (the design shows so'm everywhere). If foreign currency comes later:
  store `currency`, `amount_minor`, `exchange_rate_to_uzs` + `rate_date`, rates from the
  **Central Bank of Uzbekistan** (CBU) daily JSON.
- Rounding: banker's rounding is NOT used — round half up to the nearest tiyin.

### 3. Tax (VERIFY)

- **VAT (QQS / НДС): 12%** standard rate. Store the rate per line (`vat_rate`),
  never hardcode — rates and exemptions change.
- Lines may be `vat_exempt` or `vat_0` (zero-rated); suppliers may be **non-VAT
  payers** (simplified/turnover tax regime) → invoice has no VAT.
- Totals per document: `subtotal`, `vat_amount`, `total` — computed per line then
  summed (line-level rounding).

### 4. Legal identifiers & validation

| Identifier | Meaning | Format |
| --- | --- | --- |
| **STIR / INN** | taxpayer ID of a legal entity or sole proprietor | 9 digits |
| **PINFL / JShShIR** | personal ID number of an individual | 14 digits |
| **MFO** | bank branch code | 5 digits |
| **Bank account (hisob raqami)** | settlement account | 20 digits |
| **OKED / IFUT** | economic activity code | 5 digits |
| **MXIK / IKPU** | national product & service classifier code (required on every ESF line) | 17 digits |
| **Unit code** | measurement unit code linked to MXIK (dona, kg, litr, m, m², …) | from classifier |
| Phone | `+998 XX XXX XX XX` | E.164 `+998` + 9 digits |

Validate formats with Zod in both apps (one shared schema per identifier). Do
not attempt checksum validation unless the developer supplies the algorithm.

### 5. Documents & e-invoicing (VERIFY)

- **ESF (elektron schyot-faktura)** — electronic VAT invoice. Mandatory for B2B
  sales; issued and signed through an authorised operator (**Didox**,
  **Faktura.uz**, Soliq "my.soliq.uz"). The supplier issues; the buyer
  accepts/rejects inside the operator.
- Signatures use **E-IMZO** (national digital signature). MVP: we do NOT sign
  inside our app — we read/accept ESFs via the operator's API and store references.
- **Shartnoma** (contract) and **dalolatnoma** (acceptance act / акт
  выполненных работ) are part of the paper trail; store as attachments + metadata.
- **Ishonchnoma** (power of attorney) may be required to receive goods — capture
  on goods receipt as an optional attachment.

### 6. Payments (out of scope for MVP)

Corporate procurement is paid by **bank transfer** (to MFO + account) from the
buyer's accounting system. The app records `payment_status` on supplier invoices
(manually or via import); it does not move money. Click / Payme / Uzum are
consumer gateways and are NOT used here.

### 7. Data protection (VERIFY)

- Law **"On Personal Data"** (ZRU-547) — personal data of Uzbek citizens must be
  stored on servers physically located in Uzbekistan. Production hosting must be
  in-country (e.g. Uztelecom, local data centres). Cloud services outside UZ (e.g.
  Cloudinary) must not hold personal data in production — use an in-country
  S3-compatible store.
- Store PINFL only when required; mask it in UI (`3**********12`) and logs.

### 8. Integrations catalogue

| Integration | Purpose | MVP? |
| --- | --- | --- |
| UZEX (commodity exchange) | lots, deposits, results (entered by hand in MVP) | later |
| CBU rates API | daily FX rates | later (MVP is UZS only) |
| Didox / Faktura.uz API | ESF + contract exchange | later |
| Soliq / Orginfo STIR lookup | autofill organization name/address by STIR | later |
| Eskiz.uz / Playmobile | SMS alerts | later |
| Telegram bot | deadline and issue alerts | later |
| OneID (id.gov.uz) | government SSO | later |
| 1C export | accounting hand-off (CSV/XML) | later |

### 9. Glossary (uz / ru / en)

| uz | ru | en |
| --- | --- | --- |
| Xarid so'rovi | Заявка на закупку | Purchase request (PR) |
| Tijorat taklifi | Коммерческое предложение | Quotation |
| Narx so'rovi | Запрос цен | Request for quotation (RFQ) |
| Xarid buyurtmasi | Заказ на закупку | Purchase order (PO) |
| Yetkazib beruvchi | Поставщик | Supplier |
| Tovar qabul qilish | Приёмка товара | Goods receipt (GRN) |
| Hisob-faktura | Счёт-фактура | Invoice |
| Shartnoma | Договор | Contract |
| Dalolatnoma | Акт | Acceptance act |
| Byudjet | Бюджет | Budget |
| Xarajat markazi | Центр затрат | Cost centre |
| Tasdiqlash | Согласование | Approval |
| Reja grafigi | План-график | Annual purchase plan |
| Birja (UZEX) | Биржа | Commodity exchange |
| Elektron do'kon / Auksion | Электронный магазин / Аукцион | E-shop / Auction (purchase method) |
| Lot · Garov mablag'i | Лот · Залог | Lot · Deposit |
| Ishonchnoma | Доверенность | Power of attorney |
| Muammo | Проблема | Issue |
| XTEB | ОПЗ (отдел закупок) | Procurement team |
| Ish kalendari | Производственный календарь | Work calendar |

---

## Part B — Procurement workflow

Shared business model for both apps. **Source of truth: `xaridlar-internal-purchase-process.md`
v1.2 (decisions of 19.11.2026)** and the Figma design "Xaridlar tizimi". Where this part and
that document disagree, the document wins and this part must be corrected. Status names here
are the canonical enum values: backend migrations, API payloads and UI badges use exactly these.

**Scope.** The system does **not** run the purchase. Lots, winner selection, deposits, contracts
and payments happen on the exchange (birja) in a separate government system. This system tracks
the company's **internal** work: who does what, when, with which documents, prices and deadlines,
from the annual plan to closing each purchase. `e_shop` and `auction` are only **purchase types**
(they decide where the DXMAP price reference comes from and which platforms are offered).

### 1. Lifecycle

```
Annual plan (Reja grafigi) ──┐
                             ├──▶ Purchase (Xarid) ──▶ 10 steps ──▶ completed
Unplanned request ───────────┘     FEAT-07                 │
 (XT → IQ → BD approval)                                   ├── issues and freezes pause the deadline (FEAT-08)
                                                           └── every action → audit log (FEAT-03)
```

| # | Step (uz) | Owner role | Actions (in this order) | "Joriy qadam" tick (with date) | Deadline |
| --- | --- | --- | --- | --- | --- |
| 1 | Tashabbus | `procurement_officer` | opens the purchase from a plan item or an approved unplanned request; picks the purchase type (`e_shop` / `auction`); attaches the department's **report and specification (TZ), both required before the purchase can be opened** (decision 2026-11-25), then the **DXMAP price reference**, and enters the DXMAP price by hand (both required); clicks next | `lot_available` — *Mos lot mavjud* | norm |
| 2 | Reja va moliya nazorati | `economist` | compares planned vs DXMAP price; sets the **budget code** (budget ID) + max price; **approves** or **rejects** (comment required) | `economist_approved` — *Iqtisodchi tasdiqladi* | norm |
| 3 | Xarid platformasiga ariza | `procurement_officer` | enters the **deposit amount** and the **deposit due date**; clicks "Ariza berildi" (no platform field — decision 2026-11-20) | `lot_applied` — *Lotga ariza berildi* | norm |
| 4 | Garov mablag'ini o'tkazish | `accountant` | transfers the deposit to the exchange account | `deposit_sent` — *Birja hisobida garov mablag'i* | **deposit due date** (step 3) |
| 5a | Shartnoma | `procurement_officer` | records the winner, uploads the contract, enters the contract price, the contract signing date and the payment due date; saves | `winner_determined` — *G'olib aniqlandi* · `contract_uploaded` — *Shartnoma yuklandi* | norm |
| 5b | Shartnoma (parallel) | `lawyer` | checks the contract; comments, or raises an issue if serious; approves | `legal_review` — *Yuridik tekshiruv* | own norm, from the contract upload |
| 6 | Shartnoma to'lovi | `accountant` | transfers the contract payment to the exchange account | `contract_account_closed` — *Shartnoma hisobi yopildi* | **payment due date** (step 5a) |
| 7 | Yetkazish muddatini belgilash | `procurement_officer` | enters the delivery due date (visible to the facility manager) | — (no tick for now) | norm |
| 8 | Yetkazish va qabul | `facility_manager` | uploads the **power of attorney (required, before "goods arrived")**; receives and inspects the goods: *Tovar yetib keldi*, then *Tovar talablarga muvofiq* or *nomuvofiq* (comment required); non-compliant goods are returned and resent | `goods_arrived` — *Xo'jalik mudiri tekshiruvi* · `goods_compliant` — *Predmet talablarga mos* | **delivery due date** (step 7) |
| 9 | Hisob-kitob tasdiqlash | `accountant` | closes the invoice | `invoice_closed` — *Hisob-faktura yopildi* | norm |
| 10 | Jarayon yakunlash | `procurement_officer` | confirms acceptance on the exchange; enters the **commission** and the **returned deposit**; sets the report status | `purchase_completed` — *Xarid yakunlandi* | norm |

Steps, checkpoints and required documents are **seed data** (`stage_definitions`,
`checkpoint_definitions`, `stage_required_documents`), never hardcoded.
Comments on a purchase are insert-only: never edited or deleted. Extra documents are uploaded by the
step's owner during their own step (decision 2026-11-25); other roles only view and download.

**Step rules.**
- A step is done when its checkpoints are ticked and its required fields and documents are
  filled. The next step then starts automatically and gets its deadline. When a step is done,
  "Ish jarayoni → Jarayon bosqichlari" shows it ticked with the completion date.
- **Step 5 runs in parallel with step 6.** When XT finishes 5a (`winner_determined` +
  `contract_uploaded`), **step 6 starts at once** and the purchase is shown at step 6 everywhere
  ("Qaysi bosqichda", dashboard, per-step counts). The lawyer's check (5b) stays an **open task
  of step 5** with its own deadline. The purchase **cannot move to step 7** until both
  `legal_review` and `contract_account_closed` are ticked.
- **Economist rejection.** The economist only approves or rejects (red "Rad etish", comment
  required). A rejected purchase goes **back to step 1** with status `returned`, and
  `lot_available` is revoked. **Only XT** decides what follows: **stop**, **freeze**, or
  **continue** (fix and submit step 1 again).
- **Non-compliant goods** (step 8): only `goods_arrived` is ticked; the comment (date and
  details) is required; the step stays open until the resent goods are accepted, which ticks
  `goods_compliant`. A delivery that had any problem cannot be closed as `fully_closed`.
- **Step 10 amount check.** If `commission + returned deposit ≠ deposit amount`, the system
  shows a **warning** and **requires a comment** explaining the difference (e.g. a penalty taken
  from the deposit). It does **not** block completion. No refund formula is hard-coded.
- **The deposit is not the payment.** They are stored and shown separately.
- The contract price (step 5a) may not exceed the economist's max price: the API refuses it,
  and the user raises a `price` issue instead.
- A plan item can have only one purchase that is not `stopped` (partial unique index);
  stopping a purchase frees its plan item. A purchase starts only from an item of an
  **approved** plan position in a plan year that is not `closed`, or from an **approved
  unplanned request**.
- Purchases carry a `version` (optimistic locking): two people saving at once cannot
  overwrite each other.
- **Repeating a failed trade.** If a trade fails (no offers, the winner refuses to sign), XT
  uses **repeat trade** (reason required) while the purchase is in steps 3–5: it returns to
  step 3 and `trade_attempt` goes up by 1. Checkpoints and money of the failed attempt stay as
  history.
- **Correcting a mistaken tick:** the person who may tick a checkpoint may untick it while its
  step is still current (reason required; the row is kept with `revoked_at`).
- **Stop and freeze (XT only).** Every XT window has **"Xaridni to'xtatish"** (stop, any time,
  reason required, terminal) and **freeze / resume** (reason required). While frozen, the
  deadlines pause and later resume from where they stopped.

### 1a. Planning and unplanned purchases

- By **15 October** (setting) each department sends XTEB its needs for next year; XTEB builds
  the annual plan. Each plan item has a **Reja ID**, the department, the **planned price**
  (*Rejadagi narx*) and the **quarter**.
- A planned purchase starts when the department sends its **second report** (the actual
  request) during the planned quarter; XT then opens step 1.
- **Unplanned (urgent) purchases (decision 2026-11-25)** live in the separate tab **"Rejaga
  yangi kiritilgan"** of Reja grafigi. The economist's check and the General Director's
  resolution happen **outside the system, before** XT enters the need. XT then adds it with the
  same "Pozitsiya qo'shish" form on the **approved** (current) year: it gets an **`RT-` ID**
  (`RT-2026-00004`, items `RT-2026-00004-1`) instead of `RJ-`, is stored **already approved**
  (`added_after_approval = true`, no in-system approval), and XT may open step 1 at once. BD's
  resolution may be attached in the "Xarid boshlash" window (optional field shown only for
  `RT-` items, document kind `resolution`); the system does not enforce it. A collecting year takes annual-plan positions (`RJ-…`, draft until BD approves the
  year); a closed year takes none. The form (Figma "Yangi reja qo'shish") enters **one quarter
  per entry**: what is bought, department, quantity (free text, "60 dona"), quarter, planned
  price. A need spread over several quarters is entered once per quarter.
- **Overdue plan items (decision 2026-11-23; current rule, may change).** When a quarter ends
  and one of its plan items has no purchase (other than a stopped one), the item is **overdue**
  (*Kechikkan*, derived, never stored) and no purchase may be started on it. XT proposes, with a
  reason, one of: **continue** (start late; the item stays in its quarter), **move** (to the
  current or a later, unused quarter of the same year), or **cancel** (the item's amount leaves
  the position, so budgets and plan totals drop; a position with no open item left is
  cancelled). The **General Director** approves (the change is applied) or rejects (comment
  required; XT may propose again). There is no deadline for the decision; on the first day of
  each quarter XT and BD are reminded how many items the ended quarter left overdue. Every
  proposal and decision is kept as history (`plan_item_decisions`).

### 2. Roles and permissions

**Default roles.** Exactly these 8 roles are seeded once, each with its default permissions
from the catalog below, and `is_system = true`: they cannot be deleted and their `code` and
`id_prefix` cannot change. The `org_admin` may still edit their names and permissions (except
locked ones).

**Custom roles.** When something else is needed, the `org_admin` creates a role
(`is_system = false`), usually **copied from a system role** (`copied_from_role_id`; its
permissions are copied once, then edited), and assigns it to users. A prefix may be shared by
several roles because user numbers count per prefix. A user's number is fixed when the account
is created. A custom role can be deleted while no user holds it.

**Role vs position.** A *role* is what a user may do (permissions). A *position* is where the
user sits in the company (§7). Departments do not use the system directly: they send reports
to XTEB, which enters them.

**Accounts are immutable in role (decision 2026-11-20, Figma 13).** A user's role cannot be
changed after creation. When an employee leaves or changes role, the admin **deactivates** the
old account and **creates a new one** (new ID). `users:update:roles` is therefore removed from the
catalog; the locked grants keep `roles:read`, `roles:update:permissions` and `users:read`.

| # | Role code | ID prefix | uz / ru / en | Modules (Figma) |
| --- | --- | --- | --- | --- |
| 1 | `org_admin` | AD | Administrator / Администратор / Administrator | Tizim jurnali (**admin only**) · Foydalanuvchilar · Ish kalendari (12, 13, 14) |
| 2 | `ceo` | BD | Bosh direktor / Генеральный директор / General Director | Bosh sahifa · Reja grafigi (approves plan and unplanned requests) · Ish jarayoni (view only, 07m) · Bo'limlar grafigi (03, 04, 06, 10) |
| 3 | `procurement_officer` | XT | XTEB xodimi / Сотрудник ОПЗ / Procurement officer | Bosh sahifa · Reja grafigi · Ish jarayoni (steps 1, 3, 5a, 7, 10; stop, freeze) · Bo'limlar grafigi · Muammolar (all; answers) (03, 04, 06→07, 10, 08) |
| 4 | `economist` | IQ | Iqtisodchi / Экономист / Economist | Reja grafigi (reviews unplanned requests) · Ish jarayoni (step 2) · Muammolar (own) (04, 06b→07a, 08a/08b) |
| 5 | `lawyer` | YR | Yurist / Юрист / Lawyer | Ish jarayoni (step 5b) · Muammolar (own) (06d→07e, 08a, 08b) |
| 6 | `accountant` | BX | Buxgalter / Бухгалтер / Accountant | Ish jarayoni (steps 4, 6, 9) · Muammolar (own) (06c→07c, 08a, 08b) |
| 7 | `facility_manager` | XM | Xo'jalik mudiri / Завхоз / Facility (warehouse) manager | Ish jarayoni (step 8) · Muammolar (own) (06e→07h, 08a, 08b) |
| 8 | `compliance_officer` | KP | Komplayens / Комплаенс / Compliance officer | Ish jarayoni (**read-only** + Excel export) (06f) |

**Permission grammar.** `<resource>:<action>[:<qualifier>]`: plural snake_case resource,
a verb, and an optional third part that always narrows the permission (a field, a
checkpoint or a scope). Code always checks a permission, never a role name. Roles get
permissions through `role_permissions`, which the `org_admin` edits in the app. A permission
with a `:own…` qualifier also requires the row to belong to the user.

**Delegation.** While a `user_delegations` row is active, the delegate may act with the
delegator's permissions, in addition to their own. Every action records both people
(`user_id` = delegate, `on_behalf_of` = delegator) in the audit log.

**Locked grants** (`role_permissions.is_locked = true`): `org_admin` always keeps
`roles:read`, `roles:update:permissions` and `users:read`.

**Permission catalog (MVP) and default grants.** Role columns: AD BD XT IQ YR BX XM KP.

| Permission | Allows | Default roles |
| --- | --- | --- |
| `users:read` | user list and card (13) | AD 🔒 |
| `users:create` | create a user with a temporary password (13a) | AD |
| `users:update` | edit profile and position | AD |
| `users:update:status` | deactivate / reactivate (reason required) | AD |
| `users:update:password` | reset to a new temporary password | AD |
| `roles:read` | role list and their permissions | AD 🔒 |
| `roles:create` · `roles:update` · `roles:delete` | custom roles; names of system roles | AD |
| `roles:update:permissions` | edit `role_permissions` | AD 🔒 |
| `delegations:create` · `delegations:revoke` | set or end a substitute | AD |
| `organization:update` | company profile | AD |
| `departments:read` | department list | all |
| `departments:create` · `departments:update` | manage departments | AD |
| `positions:read` | positions and position types | all |
| `positions:create` · `positions:update` | positions, `is_head`, position types | AD |
| `calendar:read` | work calendar | all |
| `calendar:update` | holidays and transferred days (14) | AD |
| `stage_deadlines:update` | working-day norm per step | AD |
| `settings:update` | system rules (issue answer days, lockout…) | AD |
| `audit_logs:read` | system log (12) — **admin only** | AD |
| `plan:read` | whole annual plan and the unplanned tab (04, 05) | BD, XT, IQ |
| `plan:create` · `plan:update` | plan positions, quarterly items, unplanned requests (04a) | XT |
| `plan:review` | economist check of an unplanned request (approve / reject with comment) | IQ |
| `plan:approve` | approve or close a plan year; approve unplanned requests | BD |
| `plan_decisions:create` | propose continue / move / cancel for an overdue plan item (§1a) | XT |
| `plan_decisions:decide` | approve or reject that proposal (§1a) | BD |
| `budgets:read` | department budgets (10, 11) | BD, XT, IQ |
| `budgets:update` | optional yearly caps and budget codes | IQ |
| `purchases:read` | all purchases (06, 07) | BD, XT, IQ, YR, BX, XM, KP |
| `purchases:create` | step 1: open a purchase (06a) | XT |
| `purchases:approve` · `purchases:return` | step 2: approve, or reject back to step 1 with a comment | IQ |
| `purchases:update:reference_price` | DXMAP price + reference document (step 1) | XT |
| `purchases:update:allocation` | budget code, max price (step 2) | IQ |
| `purchases:update:application` | deposit amount, deposit due date (step 3) | XT |
| `purchases:update:contract_price` | winner + contract price (step 5a) | XT |
| `purchases:update:payment_term` | contract signing date + payment due date (step 5a) | XT |
| `purchases:update:delivery_date` | delivery due date (step 7) | XT |
| `purchases:update:goods_status` | compliant / non-compliant (step 8) | XM |
| `purchases:update:exchange` | deposit, payment, commission, refund amounts | XT, BX |
| `purchases:update:report_status` | report status at closing (step 10) | XT |
| `purchases:stop` | stop a purchase at any time (reason required) | XT |
| `purchases:freeze` | freeze / resume a purchase (reason required; pauses deadlines) | XT |
| `purchases:repeat_trade` | send a failed trade back to step 3 (steps 3–5, reason required) | XT |
| `purchases:comment` | add a comment | XT, IQ, YR, BX, XM |
| `purchases:export` | Excel export of the list | BD, XT, IQ, YR, BX, XM, KP |
| `documents:upload` | attach files to a purchase | XT, IQ, YR, BX, XM |
| `checkpoints:mark:lot_available` · `…:lot_applied` · `…:winner_determined` · `…:contract_uploaded` · `…:purchase_completed` | tick (and, while current, untick) these | XT |
| `checkpoints:mark:economist_approved` | set by approving step 2 | IQ |
| `checkpoints:mark:deposit_sent` · `…:contract_account_closed` · `…:invoice_closed` | tick these | BX |
| `checkpoints:mark:legal_review` | tick legal review | YR |
| `checkpoints:mark:goods_arrived` · `…:goods_compliant` | tick acceptance | XM |
| `issues:read` | all issues (08) | BD, XT |
| `issues:read:own` | issues I raised (08a) | IQ, YR, BX, XM |
| `issues:create` | "Muammo bildirish" on a step (08b) — every role except XT | IQ, YR, BX, XM |
| `issues:answer` | write the solution (09) | XT |
| `issues:close:own` | mark my issue solved / not solved (09a) | IQ, YR, BX, XM |
| `dashboard:read` | home dashboard (03) | BD, XT |
| `reports:read` | department charts (10, 11) | BD, XT |
| `reports:export` | Excel of reports | BD, XT |

A user's ID is `<prefix>-<5 digits>` (`XT-00012`), issued by the system, unique company-wide.

### 3. Status machines

**Purchase**: `active → returned` (economist rejects; back at step 1) → `active` (XT
continues) · `active | returned ⇄ frozen` (XT freeze / resume; deadlines paused) ·
`active | returned | frozen → stopped` (XT, any time, terminal, reason required, frees the
plan item) · `active → completed`. Repeat trade keeps `active` and returns to step 3.

**Purchase stage**: `pending → current → done`. Steps 5 and 6 may both be `current` (5b
parallel). A step past its due date is *overdue*; derived from `due_on`, never stored.

**Unplanned position** (`RT-…`): created `approved` (approvals happen before entry, §1a).

**Issue**: `new → in_progress → answered → closed`; `answered → in_progress` when the
raiser marks it "not solved" (comment required). The first procurement officer who opens a
`new` issue takes it. Issues cannot be raised on a `stopped` or `completed` purchase.

**Plan year**: `collecting → approved → closed`. **Plan position**: `draft → approved | cancelled`
(an approved position is cancelled when its last open item is cancelled, §1a). **Plan item**:
`open → cancelled` (BD decision, §1a). **Plan item decision**: `proposed → approved | rejected`.

**User**: `active ⇄ inactive` (admin; reason required).

### 4. Deadlines and the work calendar

- Every step's default deadline is **3 business days** (the stage norm, `stage_deadlines`,
  editable by the `org_admin`), counted on the company work calendar (`work_calendar_days`:
  holidays entered once a year by the admin, extra days off, transferred working days; work week
  setting `work_week_days`, default 5). The deadline is shown next to "Muddati" in the
  "Joriy qadam" card.
- **An XT-entered due date replaces the norm for the next step:** step 4 = deposit due date
  (step 3), step 6 = payment due date (step 5a), step 8 = delivery due date (step 7). Until the
  date is entered, the norm estimates the overall deadline.
- Each step counts its days in one **day kind** (`stage_definitions.day_kind`): `working_days`
  (default for every step) or `calendar_days`.
- **Pauses.** An open issue ("Muammo bildirish") freezes the deadline of its step from when it
  is raised until XT answers it; a **freeze** pauses all deadlines of the purchase until resumed.
  After a pause the deadline **resumes from where it stopped** (shifted by the paused working
  days); it is neither restarted nor counted as missed. Overlapping pauses count once.
- **Overall purchase deadline** (the "Deadline" column) = start date + the sum of the step
  norms (or entered dates) + paused working days.
- An issue must be answered within N working days (setting, default 3).
- Plan proposals are due by 15 October for the next year (setting).

### 5. Money on the exchange

All amounts are UZS in tiyin (Part A §2). The purchase window's top card shows **three
prices**:

| # | Name | Source | From |
| --- | --- | --- | --- |
| 1 | **Rejadagi narx** (planned) | the plan item ("—" for unplanned) | step 1 |
| 2 | **Amaldagi narx** (actual market) | the DXMAP price entered by XT | step 1 |
| 3 | **Xarid narxi** (purchase) | the winner's contract price | step 5a |

Exchange movements per trade attempt: `deposit` (amount set at step 3, transferred at step 4),
`payment` (step 6), `commission` and `refund` (returned deposit, step 10). The **"Moliya
ma'lumotlari"** card (created at step 2 approval) shows the financial data.

### 5a. Budget

- A department's yearly **budget = the sum of its approved plan positions** for that year
  (derived), plus approved unplanned requests. The economist may set an optional **cap**.
- **Committed** = for purchases approved at step 2 and not stopped: the contract price once
  known, otherwise the max price. **Spent** = contract prices of purchases whose step 6 is done.
- The step-2 check against the budget is a **warning**: approving over budget requires a
  comment, stored on the allocation and in the audit log.

### 5d. "Ish jarayoni" list columns

Every main list has a **hide table columns** window. Columns: Xarid ID, Xarid nomi, Bo'limi,
Reja ID, Xarid turi, Nima xarid qilinishi kerak, Rejadagi narx, Amaldagi narx, Xarid narxi,
Garov puli, Byudjet kodi, Boshlangan sana, Deadline, Qaysi bosqichda; proposed (off by
default): Chorak, Rejadan tashqari, Platforma, G'olib, Shartnoma sanasi, To'lov muddati,
Yetkazish muddati, Komissiya haqqi, Qaytarilgan garov, Ochiq muammolar soni, Holat, Mas'ul.
Step-state columns (decision 2026-11-27): Iqtisodchi, Xarid platformasiga ariza, Garov summasi,
Shartnoma, Yuridik tekshiruv, Shartnoma hisobi, Yetkazib berish muddati, Tovar yetkazildi, Tovar
talablarga mos, Tovar qaytarildi (`purchase_deliveries.goods_returned`: set at the first
non-compliant mark, never cleared), Hisob-faktura yopildi, Birjaning komissiya haqqi, Birjadan
qaytgan summa. "Xarid tugallandi" is not a separate column: "Jarayon" shows it.

### 5b. Notifications (in-app, MVP)

| Event | Who is notified |
| --- | --- |
| A stage starts, or a step inside it is done and the next step belongs to someone else (e.g. `lot_available` → economist, `deposit_sent` → procurement) | users holding the next step's permission (`:own_department` → only that department) |
| Purchase rejected at step 2, frozen or resumed | procurement officers |
| Invoice closed (step 9) | procurement officers (step 10 starts) |
| Issue raised | procurement officers |
| Issue answered | the raiser |
| Deadline in 1 working day / deadline passed | the current stage's owners (daily job) |
| Overdue plan item: proposal made / decided | the General Director / the proposing XT |
| A quarter ended with overdue plan items | procurement officers and the General Director (first day of the quarter) |

### 5c. Dashboard (Bosh sahifa) figures

Open issues (new / in progress) · issues past their answer deadline · purchases with a
paused deadline and total paused working days · issues solved this month and the
average answer time (working days) · plan by quarter (items completed / in progress / not
started / overdue, current quarter marked) · active purchases by stage, overdue first.

### 6. Document numbering

Per type and year, gapless, generated inside the creating transaction:
`XR-2026-000123` (purchase), `RJ-2027-00021` (plan position), `RT-2026-00004` (unplanned
position, same item suffix), `RJ-2027-00021-1` (plan
item), `MU-2026-00045` (issue). User IDs `XT-00012` have no year.

### 7. Organization structure (single company)

This is an internal system for one company. **No multi-tenancy**: no `organization_id`
on users or business tables, no organization picker at sign-in.

```
organization (1 row, seeded: Unicon.uz)
└── departments            (~60, e.g. "Axborot texnologiyalari bo'limi")
    └── positions          (seats in the department; exactly one has is_head = true)
        └── users          (each user holds one position → that gives the department)
position_types             (shared list: Head, Chief specialist, Specialist…)
```

- The seed creates the single `organization` row (company profile: names uz/ru/en, STIR,
  address). There is no API to create another.
- The `org_admin` creates a department (names, details), then adds its positions, each
  with a position type. A unique partial index allows **one `is_head` position per
  department**.
- **Every user** is assigned to one position (required); their department comes from it
  (not stored twice). This replaces the Figma note that only department heads need a
  department.
- A head position holds at most one active user; other positions may hold several.

---

## Part C — Roadmap

The same `NN` means the same module in all four apps. A feature file is
`<lang>/purchase-system-api/context/features/NN-<module>-module.md` for the backend and
`<lang>/purchase-system-ui/context/features/NN-<module>-frontend.md` for its React + Vite
UI slice. Order per feature: JS API → Python API → UI (built once, copied to the other UI
folder). See Part D. Numbers were reset on 2026-11-09 for the Figma-based product; older
numbers mean nothing.

| NN | Module (`src/modules/<name>`) | Owns | Figma screens | Phase |
| --- | --- | --- | --- | --- |
| 00 | core (setup & shared) | numbering, files, settings, outbox | — | foundation |
| 01 | `identity` | sign-in, roles, permissions, sessions, profiles | 01, 02, 13 | foundation |
| 02 | `organization` | company profile, departments, positions, position types, work calendar (working-day maths) | 10, 13a, 14 | foundation |
| 03 | `audit` | system log | 12 | foundation |
| 04 | `notification` | in-app notifications (not designed yet) | — | MVP |
| 05 | `planning` | annual plan, positions, quarterly items, units | 04, 04a, 05 | MVP |
| 06 | `budget` | budget = approved plan sum, optional caps, budget codes (committed/spent are views in 09) | 10, 11 | MVP |
| 07 | `procurement` | purchases, 10 stages (+ stage deadlines, required documents), checkpoints, stage-2 allocation, contract, exchange money, delivery, closure, comments, documents | 06*, 07* | MVP |
| 08 | `issue` | issues, messages, attachments, deadline pauses; adds `purchase_comments.issue_id` | 08, 09 | MVP |
| 09 | `reporting` | dashboard, department charts, Excel export | 03, 10, 11 | MVP |

The visual map of modules and tables is `tools/schema-map/index.html`.

**Later (not MVP):** two-factor auth, OneID sign-in, E-IMZO signatures, Telegram/SMS
notifications, UZEX API sync, ESF (Didox/Faktura.uz), 1C export.

### Recommended build order

00 → 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09

Cross-module links go forward only: a module may reference tables of earlier modules,
never later ones. Where the data model needs a backward link, the later module adds it:
- FEAT-01 adds the foreign keys from core tables to `users` (`files.uploaded_by`,
  `settings.updated_by`).
- FEAT-01 creates `users.position_id` nullable without a foreign key; FEAT-02 adds the
  foreign key, assigns the seeded admin a position and makes the column `NOT NULL`.
- FEAT-08 adds `purchase_comments.issue_id` and owns `deadline_pauses`.
- Notifications (04) point at purchases and issues by `entity_type` + `entity_id`
  without a foreign key.

### Status

`00-setup-*` has a spec in all four apps; `01-identity-module` and `02-organization-module`
have backend specs in both APIs (all `Status: todo`). Per feature: write the spec → build
the `[ ]` capabilities → `/review NN` → `/solve NN` until `done`, in the JS API, then the
Python API, then the UI.

**2026-11-20 decisions on Figma vs doc:** 8 roles (doc) · no ≥3-references rule (doc) · no platform field
(Figma) · freeze/resume (doc) · economist enters budget code + max price (doc) · power of attorney
required at step 8 (Figma) · roles immutable, deactivate + recreate (Figma) · CEO plan approval kept (doc).
Open: with BR removed, does any user still need a department/position?

**2026-11-20:** Part B rewritten to the process document v1.2 (8 roles, step 1 DXMAP price,
reject → step 1, freeze, step 3 platform + deposit, 5b ∥ 6, step 10 warning). The changes are
unticked capabilities in `07-procurement-module.md` § "v1.2 process changes" (JS API).

---

## Part D — Language parity

> **2026-11-20 — Python paused (developer decision).** This folder is a new standalone project.
> Only the JavaScript apps are built for now; `python/` is not used. Part D parity rules
> (twin files, schema/contract parity, copying the UI to `python/`) are suspended until the
> developer resumes the Python twin.

This workspace builds **the same product twice** so the same backend and frontend can
be learned in two languages:

```
javascript/purchase-system-api   NestJS 12 + TypeScript   (nest-monolith-api template)
python/purchase-system-api       FastAPI + Python 3.12    (fast-monolith-api template)
javascript/purchase-system-ui    React 19 + Vite          (react-js template)
python/purchase-system-ui        React 19 + Vite          (identical copy)
```

### 1. Parity contract (MUST be identical in both)

| Area | Rule |
| --- | --- |
| HTTP surface | Same paths, methods, query params, status codes under `/api/v1` |
| JSON shape | Same envelope `{ success, data, meta? }` / `{ success, error: { code, message, fields? } }`; **snake_case** JSON keys in both (D4) |
| Pagination meta | `{ page, limit, total, total_pages }` in both (D5) |
| Error codes | Same `error.code` strings (e.g. `BUDGET_EXCEEDED`) |
| DB schema | Same tables, columns, types, indexes, enum values — a dump from either should be interchangeable |
| Status enums, roles, numbering | From Part B, verbatim |
| Seeds | Same demo org, users, roles, items |
| Feature numbers | Same `NN` = same feature in all four apps (Part C) |
| Tests | Same scenarios per feature (names may follow language style) |
| UI | The two `purchase-system-ui` folders are byte-identical except `VITE_API_URL` and dev port |

A UI built against one backend must work unchanged against the other. That is the
parity acceptance test, run for every feature before it is `done`.

### 2. Concept map

| Concept | NestJS (TypeScript) | FastAPI (Python) |
| --- | --- | --- |
| Module | `src/modules/<name>/<name>.module.ts` | `src/modules/<name>/<name>_module.py` (APIRouter aggregator) |
| Route handler | `controllers/<x>.controller.ts` (`@Controller`) | `controllers/<x>_controller.py` (`APIRouter`) |
| Business logic | `services/<x>.service.ts` | `services/<x>_service.py` |
| DB access | `repositories/<x>.repository.ts` (raw SQL) | `repositories/<x>_repository.py` (SQLAlchemy) |
| Row shape | `entities/<x>.entity.ts` | `entities/<x>_entity.py` (SQLAlchemy model) |
| Input validation | `validators/<x>.validator.ts` (Zod + `ZodValidationPipe`) | `validators/<x>_validator.py` (Pydantic v2) |
| Auth guard | `shared/guards/jwt-auth.guard.ts` (global `APP_GUARD`) | `shared/guards/jwt_auth_guard.py` (`Depends` function) |
| Current user / org | `shared/decorators/current-user.decorator.ts` (`@CurrentUser()`) | `shared/decorators/current_user_decorator.py` (`Annotated[..., Depends]`) |
| Env config | `src/configs/env.ts` (Zod) | `src/configs/env.py` (pydantic-settings) |
| Migrations | `src/database/migrations/NNN_<slug>.sql` + `migrate.ts` | `src/database/migrations/versions/NNN_<slug>.py` (Alembic) |
| Kafka | `kafkajs` | `aiokafka` |
| Background jobs | Kafka consumers (`subscribers/`) + `croner` | Kafka consumers (`subscribers/`) + scheduler |
| Scheduler | `croner` cron provider | template `scheduler` provider |
| PDF | PDFKit | ReportLab |
| Tests | Vitest + supertest — centralized under `test/`; e2e under `test/e2e/` | pytest + httpx — centralized under `test/`; e2e under `test/e2e/` |
| Lint / types | ESLint + Prettier + `tsc` (TypeScript 6) | ruff + black + mypy |
| Package manager | pnpm | uv |

### 3. Template divergences — DECIDED (2026-11-08)

The two templates were not written as mirrors. These decisions are locked; agents must
not re-litigate them. Each app's `architecture.md` Decisions log points here.

| # | Topic | Decision | Applies to |
| --- | --- | --- | --- |
| D1 | DB access style | **Keep both on purpose**: Nest = raw parameterized SQL (TypeORM `DataSource`), FastAPI = SQLAlchemy 2.0 ORM. The **schema must be identical**. The source of truth is the Nest `.sql` migration, and each one is ported to an Alembic revision in the same feature. The parity check compares `pg_dump --schema-only` of both DBs. | both APIs |
| D2 | Event names | **Keep each template's style** (Nest `PascalCase`, FastAPI `dotted.lowercase`). The mapping table lives in each feature spec's Events section. Events never leave the backend, so the UI is unaffected. | both APIs |
| D3 | Outbox | **Transactional outbox in both.** Nest wires `shared/outbox/*` + `domain_events` in FEAT-00: write the event in the same transaction as the data, and a sweeper publishes to Kafka. No direct `producer.send()` from services. | Nest FEAT-00 |
| D4 | JSON casing | **snake_case on the wire in both**, for requests and responses. Nest: Zod schemas and response types are declared snake_case directly (no global case-conversion interceptor, nothing hidden). TS variable names inside code may be camelCase; DTO/response field names are snake_case. UI `types/` mirror snake_case with no client-side conversion layer. | Nest, UI |
| D5 | Pagination meta | `meta: { page, limit, total, total_pages }` in both APIs. UI reads `total_pages` from the API instead of computing it. | all |
| D6 | Identity scope + env keys | **Revised 2026-11-09 for the Figma design.** One identity contract for both (the `01-identity-*` specs share an identical Scope section): `POST /auth/sign-in` with user ID (`XT-00012`) + password; **no self sign-up**; the `org_admin` creates users with a temporary password; first sign-in forces a change; repeated failures lock the account; deactivate/reactivate with a reason. Roles and permissions per Part B §2. Removed from MVP: Google OAuth, phone/Telegram verification, 2FA. Shared env keys: `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_TTL`, `SESSION_TOKEN_SECRET`. | all |

Additional parity rules that follow from these:

- **Table names** are identical in both (D1). The table list per module is
  `tools/schema-map/index.html`; schema conventions are §7.
- **Error codes** live in one list per API (`shared/constants/errors`) and must match. Add
  new codes to both in the same feature.
- **Path params** are written `:id` in Nest and `{id}` in FastAPI. They are the same
  path on the wire.

### 4. Local ports and Docker infrastructure (run both stacks side by side)

Each API owns its dev infrastructure in its own `docker/` folder (built in FEAT-00), with
its own Compose project name, volumes and host ports, so both stacks run at the same time
and never share data. The project name is **per environment**: `purchase-js-dev` / `purchase-py-dev`
for dev (`docker-compose.images.yml`, `docker-compose.dev.yml`) and `purchase-js-prod` /
`purchase-py-prod` for prod (`docker-compose.prod.yml`), so dev and prod never share containers,
volumes or networks (each compose file sets its own top-level `name:`). Inside Docker, containers use the service name and the container
port (`postgres:5432`); from the host, use `localhost` and the host port below.

| Service | Image | Container port | Host port: JS (`purchase-js-dev`) | Host port: PY (`purchase-py-dev`) |
| --- | --- | --- | --- | --- |
| API | app `Dockerfile` | 8080 / 8000 | 8080 | 8000 |
| UI (Vite, not in Docker) | — | — | 5173 → `VITE_API_URL=http://localhost:8080` | 5174 → `VITE_API_URL=http://localhost:8000` |
| PostgreSQL | `postgres:16-alpine` | 5432 | 5432 (db `purchase_js`) | 5433 (db `purchase_py`) |
| Redis | `redis:7-alpine` (password, AOF on) | 6379 | 6379 | 6380 |
| Kafka (KRaft, single node, no ZooKeeper) | `apache/kafka:3.9.0` | 9092 internal · 9094 host listener | 9094 | 9095 |
| S3 file storage (SeaweedFS) | `chrislusf/seaweedfs` | 9000 (S3 API) | 9000 | 9010 |

Folder (identical in both APIs; only names, ports and the app service differ):

```
docker/
├── compose/
│   ├── docker-compose.images.yml   ← infra only: postgres, redis, kafka, storage
│   └── docker-compose.dev.yml      ← infra + the API with hot reload (mounts src/)
├── environments/
│   └── .env.docker.example         ← in-Docker values (service names); copied to .env.docker
└── images/
    ├── postgres/init/01-init.sql   ← extensions (pgcrypto, btree_gist); the database comes from POSTGRES_DB
    ├── redis/redis.conf            ← requirepass, appendonly yes
    ├── kafka/kafka.env             ← KRaft: INTERNAL :9092, EXTERNAL :9094→host, CONTROLLER :9093; auto-create topics off
    └── seaweedfs/s3.json           ← S3 access key/secret for dev; the API creates its bucket at boot
Dockerfile                          ← multi-stage: development / builder / production
```

Rules: every service has a health check (`pg_isready`, `redis-cli ping`,
`kafka-broker-api-versions`, SeaweedFS `/cluster/healthz`), and the API starts only after
they are healthy; data lives in named volumes (`<project>_pgdata`, `_redisdata`,
`_kafkadata`, `_storagedata`), so `down` keeps data and `down -v` resets it; one named
network per project. No RabbitMQ (dropped 2026-11-09): background work runs as Kafka
consumers and scheduled jobs. Dev file storage is **SeaweedFS** (2026-11-10: MinIO no
longer publishes public Docker images); the code only speaks the S3 API, so production can
use any in-country S3-compatible store.

```bash
docker compose -p purchase-js-dev -f javascript/purchase-system-api/docker/compose/docker-compose.images.yml up -d
```
```bash
docker compose -p purchase-py-dev -f python/purchase-system-api/docker/compose/docker-compose.images.yml up -d
```

### 5. Workflow

Build feature `NN` in the JavaScript API, then in the Python API, then the UI once
(in `javascript/purchase-system-ui`) and copy it to `python/purchase-system-ui`.
Changes in one twin must be mirrored in the same session, or logged in both progress
trackers under Open questions.

### 6. File & folder naming parity (HARD RULE, 2026-11-08)

Both APIs have **the same tree and the same names**. The only differences allowed are
mechanical: TypeScript uses `-` and `.` as separators and `.ts`; Python uses `_` and `.py`.

```
mapping:  <path with - and .>.ts   ⇄   <same path with _>.py
example:  src/modules/purchase-request/services/purchase-request.service.ts
          src/modules/purchase_request/services/purchase_request_service.py
```

| Level | NestJS | FastAPI |
| --- | --- | --- |
| Source root | `src/` | `src/` (importable package `src`; run `uvicorn src.main:app`) |
| Entry | `src/main.ts` | `src/main.py` |
| Root module | `src/app.module.ts` · `app.controller.ts` · `app.service.ts` | `src/app_module.py` · `app_controller.py` · `app_service.py` |
| Top-level dirs | `configs/ database/ events/ modules/ shared/` | identical |
| Module dirs | `controllers/ services/ repositories/ entities/ validators/ subscribers/` | identical |
| Shared dirs | `guards/ filters/ interceptors/ decorators/ providers/ utils/ constants/ errors/ i18n/ outbox/ cache/ types/ validators/` | identical |
| Global tests | `test/main.spec.ts` · `test/app.spec.ts` | `test/main_spec.py` · `test/app_spec.py` |
| Unit/integration tests | `test/<area>/<x>.<role>.spec.ts` | `test/<area>/<x>_<role>_spec.py` |
| E2E tests | `test/e2e/<x>.e2e-spec.ts` | `test/e2e/<x>_e2e_spec.py` |

How each framework fills the same slot:
- `guards/`: Nest `CanActivate` classes ⇄ FastAPI `Depends` functions.
- `filters/`: Nest exception filters ⇄ FastAPI exception handlers.
- `interceptors/`: Nest interceptors ⇄ FastAPI/Starlette middleware.
- `decorators/`: Nest param decorators ⇄ `Annotated[..., Depends(...)]` aliases.

**Allowed language-only files** (no twin needed):
- Python: `__init__.py`, `alembic.ini`, `src/database/migrations/env.py`, `src/database/base_entity.py`
  (SQLAlchemy `DeclarativeBase`), `pyproject.toml`, `uv.lock`.
- NestJS: `shared/pipes/` (Zod pipe — Pydantic validates natively), `shared/constants/tokens.ts`
  (Nest DI tokens), `shared/types/sql.types.ts` (TS type for "runs SQL"; Python uses SQLAlchemy's
  session type), `nest-cli.json`, `tsconfig*.json`, `package.json`, `pnpm-lock.yaml`, `eslint.config.mjs`, `vitest.config*.ts`.

Every new file in one API gets its twin, with the mapped name, **in the same feature**.
A path in an older spec that disagrees with this table is wrong. This table wins.

All tests live under `test/`; never add `*.spec.ts` or `*_spec.py` below `src/`.
Use `test/main*` and `test/app*` only for application-wide bootstrap/root behavior,
group feature tests by area, and keep real HTTP/infrastructure suites in `test/e2e/`.

### 7. Database schema conventions (HARD RULE, 2026-11-09)

Same in both APIs (D1). Tables and columns are `snake_case`, tables plural.

| Kind | Column | Rule | Example |
| --- | --- | --- | --- |
| Primary key | `id` | `uuid` (`bigint identity` only for append-only logs) | — |
| Machine key | `code` | system/seed values the code refers to; `^[a-z][a-z0-9_]*$`; immutable. Permissions: `^[a-z][a-z_]*(:[a-z][a-z_]*){1,2}$` (Part B §2) | `legal_review`, `procurement_officer`, `purchases:stop` |
| URL key | `slug` | records shown in URLs; `^[a-z0-9]+(-[a-z0-9]+)*$`, max 64; unique per table | `axborot-texnologiyalari-bolimi` |
| Business number | `number` | human document IDs from `sequences`, gapless | `XR-2026-000123`, `RJ-2027-00021`, `XT-00012` |
| Translations | `name_uz`, `name_ru`, `name_en` (also `description_*`) | `name_uz` required; `ru`/`en` required for seed data, optional for user data (UI falls back to `uz`) | — |
| Money | `<x>_amount_minor` | `bigint` tiyin (Part A §2) | `planned_amount_minor` |
| Time | `<x>_at` / `<x>_on` | `timestamptz` (UTC) for moments, `date` for calendar days | `created_at`, `due_on` |
| Enums | text + `CHECK` | lowercase snake values from Part B | `active`, `in_progress` |
| Deleting | no `deleted_at` | records are deactivated (`is_active`, `status`) or kept; history lives in the audit log. Hard delete only for unused rows (e.g. a custom role with no users) | — |
| Files | `file_id` → `files` | never store file bytes or URLs in business tables | `poa_file_id` |
| Constraint names | `pk_<table>`, `uq_<table>_<cols>`, `fk_<table>_<col>`, `ck_<table>_<rule>`, `ix_<table>_<cols>` | always named explicitly in both migrations, so the schema dumps match | `ck_sequences_prefix` |

**Slugs and codes are Latin only.** Characters `a–z`, `0–9` and `-` (`_` for codes); no
Cyrillic, no apostrophes, no spaces. A slug is generated from `name_uz` (Uzbek Latin):
lower-case, `oʻ o' o‘ → o`, `gʻ g' g‘ → g`, every other non-`[a-z0-9]` run → `-`, trim
`-`, add `-2`, `-3` on collision. Never generated from `name_ru`. One shared validator per
API (`shared/validators/slug` and `code`), and the same tests in both.

### 8. Environment keys (MVP, identical in both APIs)

Both `configs/env.*` validate exactly these keys at boot and exit on any missing or
invalid value. `.env.example` lists them all with placeholders; real secrets live only in
`.env.local` (git-ignored). Keys for later integrations (Telegram, SMS, ESF, CBU,
Cloudinary, SMTP) are **not** in the MVP list; each is added by the feature that needs it.

| Group | Keys (default) |
| --- | --- |
| App | `NODE_ENV` / `APP_ENV` (`development`), `APP_NAME`, `APP_PORT` (8080 / 8000), `APP_LOG_LEVEL` (`info`), `APP_CORS_ORIGINS`, `API_DOCS_ENABLED` (`true`) |
| Locale | `APP_TIMEZONE` (`Asia/Tashkent`), `APP_DEFAULT_LOCALE` (`uz`) |
| Database | `DATABASE_URL`, `DB_POOL_MIN` (2), `DB_POOL_MAX` (10) |
| Brokers | `REDIS_URL`, `KAFKA_BROKERS`, `KAFKA_CLIENT_ID`, `KAFKA_GROUP_ID` |
| Auth | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_TOKEN_SECRET` (each ≥ 32 chars), `JWT_ACCESS_TTL` (900), `JWT_REFRESH_TTL` (604800) |
| Files | `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_REGION`, `FILE_MAX_MB` (20) — S3-compatible, in-country in production, SeaweedFS in Docker for dev |
| Seed | `SEED_ADMIN_PASSWORD` (≥ 8 chars; used once to create `AD-00001`) |

Only the first key differs by language (`NODE_ENV` in Nest, `APP_ENV` in FastAPI).

### 9. Seeds (identical in both APIs)

- **Base seed** (every environment, idempotent): the `organization` row, the 8 system
  roles, the permission catalog with default and locked grants, settings with defaults,
  position types, units, stage and checkpoint definitions, required documents, stage
  deadline norms, and the admin `AD-00001` (`SEED_ADMIN_PASSWORD`, must change it).
- **Demo seed** (`--demo`, development only, never in production): a few departments with
  positions, one user per role (`<PREFIX>-00001`, password `Demo12345`, no forced change),
  a 2026 plan and a handful of purchases at different stages. Same records, same numbers
  in both APIs, so one UI and one contract test suite work against either.

### 10. Parity checks (tools/)

| Check | Tool | When |
| --- | --- | --- |
| Same file names | `tools/check-api-parity.sh` (exists) | every backend feature |
| Same database schema | `tools/check-schema-parity.sh` (FEAT-00): migrate both into empty databases, diff `pg_dump --schema-only`, ignoring the migration bookkeeping tables (`migrations` / `alembic_version`) | every feature with a migration |
| Same HTTP behaviour | `tools/contract-tests/` (FEAT-00 runner; each feature adds its cases): the same requests against :8080 and :8000, compare status, error code and JSON shape | every feature, before `done` |

### 11. Key constraints (every migration, both APIs)

The map shows columns only; these keys must exist in the migrations, identically named.

| Table | Constraint |
| --- | --- |
| `organization` | at most one row (`CHECK` on a constant key) |
| `roles` | unique `code`; `id_prefix` `CHECK (^[A-Z]{2}$)` |
| `users` | unique `number` |
| `user_sessions` | unique `refresh_token_hash` |
| `user_delegations` | no overlapping active rows per user (`EXCLUDE … daterange`); `ends_on ≥ starts_on`; `delegate_id ≠ user_id` |
| `departments` | unique `slug` |
| `positions` | unique `(department_id) WHERE is_head AND is_active` |
| `position_types`, `units`, `stage_definitions`, `checkpoint_definitions` | unique `code` |
| `plan_positions`, `plan_items`, `purchases`, `issues` | unique `number` |
| `plan_items` | `quarter BETWEEN 1 AND 4` |
| `department_budget_caps` | unique `(department_id, year)` |
| `purchases` | unique `(plan_item_id) WHERE status <> 'stopped'`; exactly one of `plan_item_id` / `unplanned_request_id` |
| `purchase_checkpoints` | unique `(purchase_id, checkpoint_code, trade_attempt) WHERE revoked_at IS NULL` |
| all money columns | `>= 0` |
| all enum columns | `CHECK (col IN (…))` with the Part B values |
