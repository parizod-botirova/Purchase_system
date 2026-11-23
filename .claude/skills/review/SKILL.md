---
name: review
description: Check a feature against the code and record every bug in bugs.md. Use when the developer runs /review NN [app] or asks to review, check or parse feature NN. Runs the gates, checks every capability in <app>/context/features/NN-*.md (ticks [x] what exists and works, unticks what is missing or broken), checks the project standards and twin parity, writes new bugs into <app>/context/bugs.md, sets the feature Status and writes the Check log. Never writes or fixes application code.
argument-hint: NN [js-api|py-api|js-ui|py-ui]
---

# /review NN [app]

Answers two questions for one feature: **which capabilities work right now, and what is
wrong?** It ticks `[x]` each capability that has working, tested code, unticks the rest,
and writes every problem into `<app>/context/bugs.md`. It writes no application code and
fixes nothing: fixing is `/solve`, and the developer chooses what gets solved.

Run it whenever code appeared: after the agent builds, after you write code yourself, or
to see where a feature stands (with nothing built it reports `0/N`, no bugs).

## 1. Resolve the target

- `NN`: two digits (`0` → `00`). Required; ask if missing.
- `app`: `js-api` → `javascript/purchase-system-api`, `py-api` → `python/purchase-system-api`,
  `js-ui` → `javascript/purchase-system-ui`, `py-ui` → `python/purchase-system-ui`.
  If omitted, use the app folder the session is in. At the workspace root with none, ask.
- Feature file: exactly one match of `<app>/context/features/NN-*.md` (never
  `_template.md`). None or several: stop and report.

## 2. Check the spec itself first

Stop and report (change nothing) if:
- the header lacks `Feature ID`, `Status`, `Depends on` or `App`, or `App` is not this app;
- `## Goal` or `## Capabilities` is missing, empty, or still template text.

Warn, but continue, if:
- a `Depends on: FEAT-MM` feature is not `done` in `<app>/context/progress-tracker.md`;
- the spec conflicts with the context files or the root `AGENTS.md` (money not in tiyin,
  hardcoded VAT, wrong status enum, camelCase JSON, a path that breaks Part D §6, an
  endpoint the API registry doesn't have for a UI). Conflicts are questions for the
  developer; never edit the spec to resolve them.

## 3. Read

`<app>/AGENTS.md` (§2–§5), the whole feature file (`## Contract`, `## Notes`,
`## Implementation home`), `architecture.md` (where code lives, the commands),
`project-standards.md`, the matching `*-rules.md` + `*-context.md`, the root `AGENTS.md`
sections the feature touches, and `bugs.md` (to continue numbering and avoid duplicates).

## 4. Check in three layers

**1. Gates.** Run them and quote failures. Commands come from `architecture.md`:
- JS API: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:e2e`
- Python API: `uv run ruff check .`, `uv run black --check .`, `uv run mypy src`, `uv run pytest`
- UI: `pnpm lint`, `pnpm build`, `pnpm test` (if configured)
- APIs also: `./tools/check-api-parity.sh` from the workspace root.

Install dependencies first if they are missing. A failing gate is a `critical` bug.

**2. Capabilities — every line, `[ ]` and `[x]`.** Look for evidence in the app, following
`Implementation home` and `architecture.md`, and exercise it (run the specific test, call
the endpoint, render the screen):

| Result | Rule |
| --- | --- |
| `[x]` | the code exists **and** is proven: a test that covers it passes, or a command/request shows it working (route registered and responding, migration applied, build output present) — and no `critical`/`important` problem was found in it |
| `[ ]` missing | nothing found, a stub/placeholder, `TODO`/`NotImplemented` — not a bug, just not built |
| `[ ]` broken | the code exists but its proof fails, or it misbehaves: wrong behaviour, a missing edge case from `## Notes`, missing validation or error handling — **file a bug** |

- Never tick on file names alone.
- Never untick a developer's `[x]` without saying why in the Check log.
- A capability with an `open` bug in `bugs.md` stays `[ ]`; name the bug.

**3. Standards and domain.** Placement per `architecture.md`; input validation; envelope
`{ success, data, meta? }` and snake_case JSON; auth guard and permission checks (`:own…` scopes);
money as integer tiyin; VAT rate as data; Asia/Tashkent; status enums exactly as root
`AGENTS.md` Part B; error codes in `shared/constants/errors` and in the twin. UIs:
tokens-only styling, uz/ru/en keys identical, a11y basics. APIs: compare with the twin's
same feature (paths, status codes, error codes, JSON shape, tables); a mismatch is a bug.

## 5. Write bugs

Re-read `bugs.md` right before writing. For each new finding, add a block at the top of
the bug blocks (format: `<app>/AGENTS.md` §3), `Status: open`, `Found: <today> by /review`.

- ID `BUG-NN-<n>`: next number after the highest existing `BUG-NN-*`; never reuse.
- Already filed and still present: don't duplicate it; mention it in the report.
- Filed as `solved` but back again: set it to `open` and add a `Reopened: <date>` line.
- Severity: `critical` = gate fails, data loss, security or data leak across departments, wrong money;
  `important` = a capability misbehaves, or a parity break; `minor` = standards or style.
- A missing (not built) capability is **not** a bug.
- Recount the summary table from the blocks.

## 6. Write the feature file

Re-read the feature file right before writing. Change only:
- the checkbox of each capability line (the wording stays byte-for-byte);
- the `Status:` header line, derived from `AGENTS.md` §2: none ticked → `todo`; some, or
  all with open bugs → `in-progress`; all ticked and no open bug → `done`;
- the `## Check log` section (add it at the end if missing), newest entry first:

```markdown
### YYYY-MM-DD — /review: 4/10 available, 2 bugs
- [x] Sign-in — `src/modules/identity/controllers/auth.controller.ts`, test `auth.controller.spec.ts` passes
- [ ] Logout — not built (route not registered)
- [ ] Refresh — broken: BUG-02-3 (old refresh token still accepted)
- Gates: lint ✓ typecheck ✓ build ✓ test ✗ (1 failing) · parity ✓
- Warnings: depends on FEAT-00 (in-progress)
```

Keep only the 5 newest entries.

## 7. Update the tracker and stop

In `<app>/context/progress-tracker.md` (re-read before writing): the FEAT-NN row (add it if
missing) with status, `[x]/total`, open bugs and today's date; one Session notes line; and
`## Next`: `Run /solve NN` when bugs are open, otherwise `Build the [ ] capabilities of
FEAT-NN`, or `FEAT-NN is done` when everything is `[x]` with no open bug.

Report: the gates line, `x/total available`, the not-built list, the bug list with
severities, warnings and parity gaps. Then stop. Do not build, do not fix.
