# Agentic Features — Build Kit

Feature-based, supervised build workflow. The developer writes one file per feature with a
capability checklist; agents check what exists, build what's missing, find bugs and solve
them. The developer stays in control between every stage and makes every real decision.

## Session start (mandatory reading order)

1. `CLAUDE.md` — this file
2. `AGENTS.md` — the full agent contract (workflow, statuses, file formats, ownership, gates)
3. `context/progress-tracker.md` — current feature and bug state, and the `## Next` line
4. `context/project-overview.md` and `context/architecture.md` — what we're building and how
5. `../../AGENTS.md` — workspace rules + Part A Uzbekistan domain, Part B procurement workflow,
   Part C roadmap, Part D language parity (they win on domain questions)
6. `context/memory/patterns.md` + `context/memory/decisions.md` — knowledge from earlier work

Read context files on demand per task type: `context/ui-rules.md` + `context/ui-context.md` for UI
work, `context/api-rules.md` + `context/api-context.md` for backend work, `context/project-standards.md`
for all code.

## The pipeline

| Command | What it does |
| --- | --- |
| *"build FEAT-NN"* | (no skill) Builds the unticked capabilities, ticks each one when its gates pass |
| `/review NN` | Checks every capability of FEAT-NN (ticks `[x]` only what really works) and writes each bug into `context/bugs.md` |
| `/solve BUG-NN-x` · `NN` · `all` | Fixes open bugs one by one, asks the developer on decisions, marks them `solved` |

The two skills live once at the workspace root (`../../.claude/skills/`).

## Hard rules

- No stage auto-advances into the next. Each is started by the developer and ends with a
  report.
- After every change: update the capability checkbox, the feature `Status`, the bug
  `Status`, and `context/progress-tracker.md`. The next session resumes from files, not chat.
- Decisions that change behaviour, contract, schema, parity, security or money are the
  developer's. Ask with options and a recommendation; never choose alone.
- Manual edits by the developer are a feature, not an error. If files contradict tracked
  state, surface the drift and ask. Never silently overwrite.
- If the same problem persists after one corrective attempt, stop and diagnose before
  touching code again.
