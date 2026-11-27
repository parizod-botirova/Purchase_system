# Xaridlar tizimi — Internal Purchase Process Specification

**Version:** 1.2 (draft, decisions of 19.11.2026 applied) · **Date:** 19.11.2026
**Figma source:** file `NlYV8VheYkPx9YVOMcecVv`, page "Xaridlar tizimi"

---

## 1. Scope and purpose

The system **does not** carry out the purchase itself. XTEB submits applications and receives contracts (*shartnoma*) from the exchange (*birja*) through a **separate government system**. All of the following happen there, not in our system:

- lots
- winner selection
- deposits
- contracts
- payments

**Our mission:** build a separate system that optimizes the company's **internal** purchase processes. It tracks who does what, when, and with which documents, prices and deadlines, from the annual plan to the closing of each purchase.

E-market and auction appear in the system only as **purchase types**. The purchase type decides where XTEB gets the price reference (DXMAP) and which platform it applies to. The system does not run the auction or the e-market itself.

---

## 2. Planning: the annual plan and unplanned purchases

### 2.1 Annual plan (Reja grafigi)

1. By **15 October** each year, every department sends XTEB a report listing what it needs to buy next year.
2. After collecting the reports from all departments, XTEB builds the **annual plan** (*reja grafigi*) for the next year.
3. Each item in the plan has:
   - **Reja ID** (ID number)
   - **department name** (the owner of the purchase)
   - **planned price** (*Rejadagi narx*)
   - **quarter** (*chorak*) in which it must be bought

### 2.2 Unplanned (urgent) purchases

Unplanned purchases are kept in a separate tab of Reja grafigi: **"Rejaga yangi kiritilgan"** (the name already used in Figma, page 04). They do **not** get a Reja ID. The system creates a separate **purchase ID** for each of them instead. Their "Rejadagi narx" is shown as **"—"**.

If a department needs an urgent purchase that is not in the plan:

1. The department writes a report.
2. XTEB checks it and passes it to the **economists**.
3. The economists check whether:
   - the department earns enough and really needs the purchase, and
   - the company's financial condition allows the expense.
4. If yes, the report goes to the **General Director**.
5. If the General Director approves, the purchase goes ahead even though it was not in the plan.
6. The report returns to XTEB with the General Director's signature/resolution. From here, the process **continues the same way as a planned purchase** (Section 3).

> The logic for planned and unplanned purchases is slightly different up to the moment of the General Director's approval. After that, both follow the same 10-step process.

### 2.3 When a planned purchase starts

A quarter lasts 3 months, and XTEB must buy every item planned for that quarter within it. However, XTEB does not know exactly **when** within the quarter each item is needed. So each department writes a **second report** (the purchase request) at the moment it actually needs the item.

**Example:** On 15 October, the Data Center submits its list for 2027. It includes servers and server shelves for **Q1 2027**. At any point during Q1, the Data Center writes a second report asking to purchase the servers and shelves. That report starts the purchase process.

---

## 3. Purchase process — 10 steps

### Overview

| Step | Responsible | Action | Box ticked automatically in "Joriy qadam" (with date) |
|---|---|---|---|
| 1 | XTEB | Opens the purchase in "Tashabbus", picks the purchase type, gets the DXMAP price, uploads documents | Mos lot mavjud |
| 2 | Economist | Compares prices, checks budget, creates the budget ID; approves / rejects | Iqtisodchi tasdiqladi |
| 3 | XTEB | Applies to a platform, enters the deposit amount and the deposit deadline | Lotga ariza berildi |
| 4 | Accountant | Transfers the deposit to the birja account | Birja hisobida garov mablag'i |
| 5a | XTEB | Records the winner, uploads the contract, enters the contract price and payment period | G'olib aniqlandi · Shartnoma yuklandi |
| 5b | Jurist | Checks the contract | Yuridik tekshiruv |
| 6 | Accountant | Transfers the contract payment to the birja account before the due date | Shartnoma hisobi yopildi |
| 7 | XTEB | Enters the delivery due date | — *(no tick box for now)* |
| 8 | Warehouse manager (Xo'jalik mudiri) | Receives and inspects the goods | Xo'jalik mudiri tekshiruvi · Predmet talablarga mos |
| 9 | Accountant | Closes the invoice | Hisob-faktura yopildi |
| 10 | XTEB | Confirms acceptance on the birja; enters the commission and the returned deposit | Xarid yakunlandi |

> **General rule:** when a box is ticked, the system writes the date the step finished next to it, e.g. `Mos lot mavjud (02.09.2026)` (Figma page 07).

---

### Step 1 — XTEB: opening the purchase

1. XTEB opens the **"Tashabbus"** module, enters all required information from the department's report, and opens a new purchase process.
2. XTEB selects the **purchase type**. For now the system offers only two options, **e-market** and **auction**; more may be added later.
3. Based on the purchase type, XTEB gets a **price reference from DXMAP.uz** (the government procurement platform). The reference is used to compare the planned price with the current market price, in order to check that:
   - the planned price was **fair** (transparent, no corruption), and
   - it is still **current** (the market price may have changed since the annual plan was made).
4. XTEB uploads all related documents:
   - the department's report
   - the TZ (technical specification), if there is one
   - the DXMAP price reference
   - any other document related to this purchase
5. XTEB **manually enters** the actual price from DXMAP into its dedicated field. **Both** the reference document and the manually entered price are required.
6. XTEB clicks the button to move the process to the next step.

**On completion:** the system ticks **"Mos lot mavjud"** in the "Joriy qadam" card and writes the completion date next to it.

---

### Step 2 — Economist: price and budget check

1. The economist compares:
   - the planned price from the annual plan
   - the DXMAP price (shown in its field, with the reference document attached)
2. **If everything is correct**, the economist approves.
3. **If the two prices differ a lot**, or the company does not have enough money right now, the economist writes a comment (e.g. *"Not enough money, we need to postpone this purchase"*) and **rejects** the purchase.
4. **The economist can only approve or reject.** A rejected purchase **goes back to Step 1**. XTEB reads the rejection and its comment, and **only XTEB** decides what happens next:
   - **Stop** the purchase
   - **Freeze** (postpone) it
   - **Continue** it once the issue is resolved
5. On approval, the economist **creates a budget ID** and links it to the purchase ID.

**On completion:**
- the system ticks **"Iqtisodchi tasdiqladi"** in the "Joriy qadam" card and writes the date next to it;
- a **"Moliya ma'lumotlari"** (financial information) card is created on the lower-left side of the purchase window and shows all financial data.

---

### Step 3 — XTEB: application to the platform

1. After the economist approves, XTEB applies to a purchase **platform**. Each purchase type covers several platforms; for example, e-market includes **uz-ex**, **xt-xarid** and others. XTEB chooses which one to apply to.
2. XTEB enters the **deposit amount** (*garov summasi*) in its dedicated field, placed **above the comment box**. This tells the accountant exactly how much to deposit.
3. XTEB enters the **deadline** by which the accountant must transfer the deposit to the birja's account.

**On completion:** when XTEB clicks the "Ariza berildi" button, the system ticks **"Lotga ariza berildi"** and writes that date next to it.

---

### Step 4 — Accountant: deposit transfer

The accountant transfers the deposit to the **birja's account**.

**How the birja works:**

- The birja is a **third party** acting as the bridge between buyer (our company) and seller (the e-market supplier).
- The buyer pays a deposit whose size depends on the purchase amount. The deposit:
  - proves the buyer can afford to continue the purchase, and
  - protects against payment problems: if the buyer pays late or has payment issues, the birja takes a **penalty** from the deposit.

> ⚠️ **The deposit is not the payment.** The system must keep the two separate.

**On completion:** the system ticks **"Birja hisobida garov mablag'i"** and writes the date next to it.

---

### Step 5 — Contract (two parts in parallel)

#### 5a — XTEB: winner and contract

1. After the deposit, XTEB continues the purchase on the chosen platform. The application was submitted in Step 3 (e.g. *"10 wardrobes on xt-xarid"*), so by Step 5 several shops have already placed offers.
2. A **winner** is selected, usually the lowest offer.
3. The contract with the winning seller is made **on the birja's platform, not in our system.** The birja acts as guarantor on both sides:
   - **Buyer side:** it confirms the buyer can pay (it takes the deposit before sellers are found) and that payment will not be late or have other problems.
   - **Seller side:** it confirms the seller delivers on time, without defects or other problems.
4. XTEB **downloads the contract** from the birja and **uploads it** to our system. If the General Director's signature or resolution is needed, XTEB gets it first and then uploads the contract.
5. XTEB enters the **purchase price from the contract** in the comment area.
6. XTEB enters the **payment period**:
   - **start:** the contract signing date
   - **end:** the payment due date

   The accountant must transfer the payment within this period. If the accountant misses the due date, **the company is fined**, so this period is critical for the next steps.

**On completion:** when XTEB clicks save, the system ticks **"G'olib aniqlandi"** and **"Shartnoma yuklandi"** and writes the date next to each.

#### 5b — Jurist: legal check

1. The jurist checks the contract.
2. If something needs attention or a second look, the jurist writes a **comment**.
3. If the issue is serious, the jurist opens a **problem chat** ("Muammo bildirish") with XTEB.

**Why this is part of Step 5 and not a separate step:**
After the birja makes a contract, payment usually has to be made within **3–5 business days**. In our system **each step takes 3 business days**. If the jurist had a separate step, then XTEB getting the contract and the General Director's signature/resolution, followed by the jurist's check, would take at least 6 days before the accountant was reached, and the payment would miss its due date.

So XTEB and the jurist share one step. After the contract is uploaded, the jurist takes time to check it **while the accountant transfers the payment to the birja in parallel.**

**How the parallel work is shown (decided 19.11.2026):**
- As soon as XTEB uploads the contract (end of 5a), **Step 6 starts**. The purchase is shown as being **at Step 6** in "Qaysi bosqichda", on Bosh sahifa, and in the per-step counts.
- The jurist's check (5b) stays part of Step 5 and is shown as an **open task of Step 5** with its **own deadline** (3 business days).
- The purchase **cannot move to Step 7** until both the jurist's check (5b) and the payment (Step 6) are done.

> ⚠️ This transfer is **not the final payment to the seller**. The money stays in the birja's account. After the goods arrive and the buyer confirms they have no problems, the birja pays the seller. The birja holds the payment until the seller has delivered everything correctly and without defects.

**On completion:** when the jurist clicks the approval button, the system ticks **"Yuridik tekshiruv"** and writes the date next to it.

---

### Step 6 — Accountant: contract payment

1. Step 6 starts right after XTEB uploads the contract (5a), in parallel with the jurist's check (5b).
2. The accountant checks the payment deadline set by XTEB in Step 5a. **This XTEB-entered due date is the Step 6 deadline** (instead of the default 3 business days).
3. The accountant transfers the money to the birja's account before that deadline.

**On completion:** when the accountant clicks the approval button, the system ticks **"Shartnoma hisobi yopildi"** and writes the date next to it.

---

### Step 7 — XTEB: delivery due date

1. After the accountant's payment, delivery of the goods begins.
2. XTEB enters the **delivery due date** from the contract and saves it. The date must be visible to the **Xo'jalik mudiri** (warehouse manager), who will receive and check the goods.
3. **This delivery due date is the Step 8 deadline** (instead of the default 3 business days).
4. Step 7 has **no tick box** in "Joriy qadam" for now.

---

### Step 8 — Warehouse manager (Xo'jalik mudiri): receipt and inspection

1. When the order arrives, the warehouse manager receives it and checks:
   - all details match what was ordered
   - there are no defects
   - delivery was on time (not past the due date)
2. If there is a problem (defects, or what was delivered does not match the order), the warehouse manager may **return the goods** and ask the seller to resend correct items.
3. The goods are **accepted** when, after inspection, everything is fine. It does not matter whether this is the first delivery or a resend.
4. If the delivery had any problem (a resend, a missed due date, broken items, a mismatch with the order, etc.), the warehouse manager enters the **date and details in the comment area**.

**The "Xo'jalik tekshiruvi" card** (lower-right of the purchase window) has three boxes. These are how the system knows what happened in real life:

| Real-life situation | Boxes the warehouse manager ticks | Boxes the system ticks in "Joriy qadam" |
|---|---|---|
| Delivered with no problem, accepted | **Tovar yetib keldi** + **Tovar talablarga muvofiq** | **Xo'jalik mudiri tekshiruvi** + **Predmet talablarga mos** (both with dates) |
| Delivered with a problem, returned to the seller | **Tovar yetib keldi** + **Tovar talablarga nomuvofiq** | **Xo'jalik mudiri tekshiruvi** only |
| Correct items arrive later and are accepted | **Tovar talablarga muvofiq** | **Predmet talablarga mos** (with date) |

- **"Xo'jalik mudiri tekshiruvi"** means the goods arrived and the receiving department checked them.
- **"Predmet talablarga mos"** means the items match the order, have no defects or problems, and the department has accepted the delivery.

---

### Step 9 — Accountant: closing the invoice

After the goods are accepted without problems, the accountant **closes the invoice** and approves the step.

**On completion:** the system ticks **"Hisob-faktura yopildi"** and writes the date next to it.

---

### Step 10 — XTEB: closing the purchase

1. When the accountant closes the invoice, XTEB is **notified**.
2. On the birja's platform, XTEB confirms that the goods arrived and were accepted.
3. The birja then:
   - pays the seller, and
   - returns the deposit to the company, minus a small **service fee**.
4. XTEB enters two amounts in their fields (important for the accountant's reports):
   - **Commission fee:** the service fee the birja charged (*Birjada ushlab qolinadigan komissiya haqqi*)
   - **Returned amount:** how much of the deposit came back (*Birjadan qaytariladigan summa*)
5. **Amount check:** if *commission fee + returned amount* does not equal the deposit amount, the system shows a **warning** and **requires a comment** explaining the difference (for example, the birja took a penalty from the deposit). It does **not** block saving.
6. XTEB records the **report status** (*Raport holati*): **To'liq yopilgan** / **Kamchiligi bor** / **Yopilmagan** (Figma page 07j). *Kept on the General Director's request; to be re-checked after the demo.*
7. The purchase is closed.

**On completion:** the system ticks **"Xarid yakunlandi"** and writes the date next to it.

---

## 4. Rules that apply to every step

1. **Stopping and freezing a purchase (must-have).** Every XTEB step (window) has a **"Xaridni to'xtatish"** button that stops the purchase at any time, and a **freeze / resume** action. While a purchase is frozen, its deadline pauses and later resumes from where it stopped. **Only XTEB** can stop, freeze or continue a purchase. The economist's red button is **"Rad etish"** (reject), which returns the purchase to Step 1.

2. **Reporting a problem ("Muammo bildirish").** Every user **except XTEB** has a "Muammo bildirish" button for urgent messages to XTEB. It opens a direct chat window with XTEB.
   - While the problem is open, **the deadline of that step is frozen** until XTEB resolves it.
   - After the fix, the deadline **resumes from where it was frozen**. It is neither restarted nor counted as missed.
   - *Example:* the jurist reports a problem on day 2 of Step 5. Step 5 is frozen on day 2. After XTEB's solution, the jurist's deadline continues from day 2.
   - The problem and its solution are always visible to everyone in the **"Ish jarayoni"** window.

3. **Comments are different from problems.** Anyone can add a comment with important information that may help others later. Comments are always visible to everyone in the **"Ish jarayoni"** window.

4. **Document upload.** Every step and every user has a document upload button for any useful or important document related to the purchase.

5. **Stage tracker.** When a step is done, the system ticks that step's square in **"Ish jarayoni" → "Jarayon bosqichlari"** and writes the completion date in brackets.

6. **Deadlines.** When the process moves to the next step, the system counts **3 business days** and shows the deadline next to **"Muddati"** in the "Joriy qadam" card.
   - Weekends and holidays are excluded.
   - The **admin** enters holidays once a year in advance, so the system can skip them (Figma page 14 · Ish kalendari).
   - **3 business days is the default for internal work.** When XTEB enters its own due date, that date becomes the deadline of the next step instead:
     - Step 4: the deposit deadline (Step 3)
     - Step 6: the payment due date (Step 5a)
     - Step 8: the delivery due date (Step 7)

7. **The three prices** are shown in the **top card** of the purchase window:

   | # | Name | Source | When it appears |
   |---|---|---|---|
   | 1 | **Rejadagi narx** (planned price) | Estimate written when the annual plan was made | From Step 1 |
   | 2 | **Amaldagi narx** (actual market price) | DXMAP reference when the purchase is opened | From Step 1 |
   | 3 | **Xarid narxi** (purchase price) | The winning seller's offer, from the contract | From Step 5a, once XTEB enters it |

   The purchase price may differ from both the planned and the market price, because sellers usually offer a lower price to win the lot.

8. **"Ish jarayoni" list — columns and the "hide columns" window.** Every "Ish jarayoni" main list gets a **hide table columns** window, and the list must include every useful column.

   **Already in Figma:**
   - Xarid nomi (purchase name)
   - Bo'limi (department)
   - Reja ID
   - Xarid turi (purchase type)
   - Nima xarid qilinishi kerak (what is to be bought)
   - Rejadagi narx (planned price)
   - Boshlangan sana (start date)
   - Deadline
   - Qaysi bosqichda (current step)

   **Requested additions:**
   - Garov puli (deposit amount)
   - Amaldagi narx (actual market price)
   - Xarid narxi (purchase price)
   - Byudjet kodi (budget ID)

   **Proposed additions (for review):**
   - Xarid ID (purchase ID)
   - Chorak (quarter)
   - Rejadan tashqari (planned / unplanned flag)
   - Platforma (uz-ex, xt-xarid, …)
   - G'olib (winning seller)
   - Shartnoma sanasi (contract date)
   - To'lov muddati (payment due date)
   - Yetkazish muddati (delivery due date)
   - Komissiya haqqi (commission fee)
   - Qaytarilgan garov (returned deposit)
   - Ochiq muammolar soni (open problems count)
   - Holat (status: active / frozen / stopped / completed)
   - Mas'ul (current responsible role)

---

## 5. Users and access

### 5.1 Roles

1. Admin
2. General Director (Bosh direktor)
3. XTEB
4. Economist (Iqtisodchi)
5. Jurist (Yurist)
6. Accountant (Buxgalter)
7. Warehouse manager (Xo'jalik mudiri), who receives the goods
8. Compliance (Komplayens)

### 5.2 Modules per role

| Role | Modules | Figma pages |
|---|---|---|
| **Admin** | Tizim jurnali (system logs; **Admin only**) · Foydalanuvchilar (users: create, edit, delete, deactivate, etc.) · Ish kalendari (holidays) | 12 · 13 · 14 |
| **General Director** | Bosh sahifa · Reja grafigi · Ish jarayoni · Bo'limlar grafigi | 03 · as 04 · as 06 → 07m · 10 |
| **XTEB** | Bosh sahifa · Reja grafigi · Ish jarayoni · Bo'limlar grafigi · Muammolar | as 03 · 04 · 06 → 07 · as 10 · 08 |
| **Economist** | Reja grafigi · Ish jarayoni · Muammolar | as 04 · 06b → 07a · as 08a/08b |
| **Jurist** | Ish jarayoni · Muammolar | 06d → 07e · 08a, 08b |
| **Accountant** | Ish jarayoni · Muammolar | 06c → 07c · as 08a, 08b |
| **Warehouse manager** | Ish jarayoni · Muammolar | 06e → 07h · as 08a, 08b |
| **Compliance** | Ish jarayoni (**read-only**; can download the list with the Excel export button) | 06f → as 07 |

### 5.3 Module descriptions

- **Bosh sahifa** (main page): interactive dashboards and reports, including:
  - number of purchases planned per quarter
  - the 10 steps with the number of purchases currently at each step
  - the purchase list
- **Reja grafigi:** the annual plan plus unplanned (urgent) purchases.
- **Ish jarayoni:** the list of purchases in progress with full information. Clicking a purchase opens its full window with the current step.
- **Bo'limlar grafigi:** each department with its annual purchase budget and how much has been spent so far.
- **Muammolar:**
  - **XTEB:** the list of all problems reported by any user taking part in a purchase, so XTEB can track them.
  - **Other roles:** the list of problems they have sent, and whether each has been solved. Depending on the solution, they continue the process.

---

## 6. Decisions log (19.11.2026)

| # | Topic | Decision |
|---|---|---|
| 1 | Parallel Step 5b + Step 6 | Purchase is shown at Step 6; jurist check is an open Step 5 task with its own deadline; Step 7 needs both done |
| 2 | Economist rejection | Economist only approves or rejects; rejected purchase returns to Step 1; only XTEB stops, freezes or continues |
| 3 | Deadlines | 3 business days by default; an XTEB-entered due date (deposit, payment, delivery) replaces it for the next step |
| 4 | Tick boxes | Step 2 gets "Iqtisodchi tasdiqladi"; Step 7 has none for now |
| 5 | Unplanned purchases | Separate tab "Rejaga yangi kiritilgan"; separate purchase ID, no Reja ID |
| 6 | Tizim jurnali | Admin only |
| 7 | Compliance | Read-only; Excel export of the Ish jarayoni list is enough |
| 8 | Step 10 amounts | Mismatch with deposit gives a warning + required comment, no block |
| 9 | Raport holati (Step 10) | Kept for now (General Director's idea); re-check after the demo |
| 10 | Ish kalendari (page 14) | Added to the Admin modules |
| 11 | Step names | Step 3 = "Xarid platformasiga ariza"; Step 4 = "Garov mablag'ini o'tkazish" (was "Birja savdosi", then "Birja garov mablag'i"); Step 6 = "Shartnoma to'lovi" (was "Birja orqali to'lov"); renamed 27.11.2026 so the deposit (returned) and the contract payment are not confused |
| 12 | Freeze | XTEB gets a separate freeze / resume action; while frozen, the deadline pauses (same as "Muammo bildirish") |
| 13 | Planned price of unplanned purchases | "Rejadagi narx" shows "—" |
| 14 | Economist button (07a) | The economist's button is the red "Rad etish" (reject), not a stop button |

### Official step names (Jarayon bosqichlari)

| # | Name |
|---|---|
| 1 | Tashabbus |
| 2 | Reja va moliya nazorati |
| 3 | Xarid platformasiga ariza |
| 4 | Garov mablag'ini o'tkazish |
| 5 | Shartnoma |
| 6 | Shartnoma to'lovi |
| 7 | Yetkazish muddatini belgilash |
| 8 | Yetkazish va qabul |
| 9 | Hisob-kitob tasdiqlash |
| 10 | Jarayon yakunlash |

### "Joriy qadam" tick boxes, in order

1. Mos lot mavjud (Step 1)
2. Iqtisodchi tasdiqladi (Step 2)
3. Lotga ariza berildi (Step 3)
4. Birja hisobida garov mablag'i (Step 4)
5. G'olib aniqlandi (Step 5a)
6. Shartnoma yuklandi (Step 5a)
7. Yuridik tekshiruv (Step 5b)
8. Shartnoma hisobi yopildi (Step 6)
9. Xo'jalik mudiri tekshiruvi (Step 8)
10. Predmet talablarga mos (Step 8)
11. Hisob-faktura yopildi (Step 9)
12. Xarid yakunlandi (Step 10)
