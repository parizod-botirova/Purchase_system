# AGENTS.md — Agent Contract

The full operating contract for every agent working in this app. `CLAUDE.md` is the
summary; this file is the law. When they disagree, this file wins. Workspace-wide rules
and the domain (Parts A–D) live in `../../AGENTS.md` and win on domain questions.

## 1. Directory layout

```
<app>/
├── CLAUDE.md                       ← bootstrap + reading order
├── AGENTS.md                       ← this contract
└── context/
    ├── project-overview.md         ← what we're building (developer-owned)
    ├── architecture.md             ← stack + folder structure + boundaries (HARD CONTRACT)
    ├── project-standards.md        ← code standards for all code
    ├── ui-rules.md / ui-context.md     ← UI rules + design system (inert for backend-only)
    ├── api-rules.md / api-context.md   ← backend constraints + API surface/registry
    ├── progress-tracker.md         ← feature + bug summary, `## Next` resume line
    ├── features/                   ← one file per feature, with its capability checklist
    │   ├── _template.md
    │   └── 00-setup-*.md
    ├── bugs.md                     ← every bug for this app: found by /review, solved by /solve
    └── memory/                     ← patterns.md, decisions.md (cross-session knowledge)
```

The two workflow skills live once at the workspace root in `../../.claude/skills/`:
`review` and `solve`. There are no task files and no bug folders.

Application code lives wherever `context/architecture.md` says. Agents never invent
folder structure.

## 2. The workflow

```
           ┌────────────────── features/NN-<slug>.md ───────────────────┐
developer  │ Goal · Capabilities [ ]/[x] · Contract · Notes · Home       │
writes  →  └────────────────────────────────────────────────────────────┘
                 │ build (on request)                                ▲ re-tick
                 ▼ ticks what it adds                                │
           /review NN ── ticks what works, files bugs ──▶ bugs.md ── /solve ──▶ fixed + verified
                 (unticks missing/broken capabilities)       (asks the developer on decisions)
```

| Stage | Trigger | Reads | Writes |
| --- | --- | --- | --- |
| **Build** | developer asks: "build FEAT-NN" or one capability | feature file + context files | code + tests; ticks each capability once it passes the gates |
| **Review** | `/review NN` (also after you write code yourself) | feature file + the code | ticks `[x]` every capability that works, `[ ]` what is missing or broken; new bugs in `bugs.md`; sets `Status`; adds the `## Check log` |
| **Solve** | `/solve BUG-NN-x` · `/solve NN` · `/solve all` | `bugs.md` + the code | the fix + a regression test; bug `Status` → `solved`; re-ticks the capability |

Every stage ends by updating the feature `Status`, `context/progress-tracker.md` and its
`## Next` line, then stops. No stage starts the next one by itself.

### Feature status (derived, never guessed)

| Status | Meaning |
| --- | --- |
| `todo` | no capability ticked |
| `in-progress` | some ticked, or all ticked with open bugs |
| `done` | every capability ticked and no open bug for this feature |

### Bug status

`open` → `needs-decision` (waiting on the developer) → `open` → `solved` · or `wont-fix`
(the developer accepts the behaviour). Only `/solve` sets `solved`; only the developer
decides `wont-fix`.

## 3. File formats

### context/features/NN-<slug>.md

```markdown
# Feature NN — <Title>

- Feature ID: FEAT-NN
- Status: todo | in-progress | done
- Depends on: FEAT-MM | none
- App: `<lang>/purchase-system-<api|ui>`
- Twin: `<other lang>/…` (APIs) · Consumes: FEAT-NN of the API (UIs)
- Out of scope: …

## Goal
## Capabilities
`[x]` = available in this app (checked by /review). `[ ]` = not available yet.
- [ ] Capability — the endpoint/screen/behaviour that proves it
## Contract              (endpoints, tables, error codes, events: the twin's must match)
## Notes                 (rules and edge cases that remove guesswork)
## Implementation home   (where the code lives, per architecture.md)
## Check log             (written by /review: date, count, evidence per [x], bugs)
```

`NN` is a two-digit number that is the same in all four apps (`../../AGENTS.md` Part C).
`00` is setup. A capability is ticked only with evidence: a file path and a passing test
or command. "The file exists" is not enough.

### context/bugs.md

A summary table, then one block per bug, newest first:

```markdown
| Bug | Feature | Severity | Status |
| --- | --- | --- | --- |
| BUG-02-1 | FEAT-02 | critical | open |

### BUG-02-1 — <short title>
- Feature: FEAT-02 · Capability: <capability text>
- Severity: critical | important | minor
- Status: open | needs-decision | solved | wont-fix
- Found: YYYY-MM-DD by /review
- Where: `path/to/file:line`
- Expected: …
- Actual: …
- Decision: (only when the developer chose something: question → answer, date)
- Fix: (written by /solve: what changed, which test proves it, date)
```

Bug IDs are `BUG-<feature NN>-<n>`, never reused. The summary table is recounted from the
blocks on every write.

## 4. Write ownership

| File / section | Writer |
| --- | --- |
| Feature header, Goal, Capability wording, Contract, Notes, Home | developer. Agents propose edits, never apply them silently |
| Capability checkboxes, `Status`, `## Check log` | parse, build, review, solve, as in §2 |
| `context/bugs.md` | `/review` (new bugs); `/solve` (Status, Decision, Fix); developer (`wont-fix`) |
| `context/progress-tracker.md` | every stage that changes state; it always ends by updating `## Next` |
| `context/memory/patterns.md`, `decisions.md` | after a build or a solve, new knowledge only (dedupe first) |
| `architecture.md`, `*-rules.md`, `project-*.md`, non-registry parts of `*-context.md` | developer; agents only with explicit approval |
| Registries (endpoints in `api-context.md`, components in `ui-context.md`) | build and solve, for what they add or change |

## 5. Verification gates (blocking for build, review and solve)

1. Lint: zero errors
2. Typecheck: zero errors; every suppression has a written reason
3. Native build: the real build command exits 0 (typecheck alone is not enough)
4. Tests: all old and new tests pass
5. Capabilities: each `[x]` is proven by code + a test or command, not assumed
6. Standards: placement per `context/architecture.md`; tokens-only UI; validated,
   enveloped, auth-guarded APIs; no unlinked TODO/FIXME
7. Parity (APIs only): `../../tools/check-api-parity.sh` passes

## 6. Decisions belong to the developer

Agents never decide alone when a choice changes behaviour, the API contract, the DB
schema, parity with the twin, security, money/tax handling, or a spec's meaning, or when
there is more than one reasonable fix. Ask the developer with the options and a
recommendation, record the answer (bug `Decision:` line or the feature's Notes), then act.

## 7. Context discipline

Before implementing or making any architectural decision, read in order:
`context/project-overview.md` → `context/architecture.md` → `context/project-standards.md` →
`context/progress-tracker.md`, plus `context/ui-rules.md` + `context/ui-context.md` for UI work
and `context/api-rules.md` + `context/api-context.md` for backend work. Never implement from
the prompt alone.

1. If implementation shows a context file is wrong or incomplete, stop, state the mismatch
   and the proposed doc change, and continue only after the developer approves it.
2. Code never drifts from docs silently. Either the code matches the context files, or the
   context files change first.
3. Same problem after one corrective attempt: stop and diagnose (isolated bug, polluted
   session, or wrong foundation) before trying again.

## 8. Interaction style

- Stop at stage boundaries; the developer starts the next stage.
- Report failures plainly, with output.
- Unknowns are marked TBD and surfaced, never invented.
- When file state and tracker state disagree, ask. The developer may have edited by hand,
  and that is legitimate.
