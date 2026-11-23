---
name: solve
description: Fix bugs recorded in bugs.md. Use when the developer runs /solve BUG-NN-x | NN | all [app] or asks to fix/solve a bug found by /review. Diagnoses each open bug, asks the developer whenever the fix needs a decision, fixes it with a regression test, runs the gates, marks the bug solved and re-ticks the feature capability.
argument-hint: BUG-NN-x | NN | all [js-api|py-api|js-ui|py-ui]
---

# /solve <BUG-NN-x | NN | all> [app]

Fixes bugs from `<app>/context/bugs.md`, one at a time, and keeps every status in step.
**Decisions belong to the developer** (`<app>/AGENTS.md` §6): this skill never picks between
real options on its own.

## 1. Resolve the target

- `BUG-NN-x`: that bug. `NN`: every `open` bug of FEAT-NN. `all`: every `open` bug in the
  app, `critical` first, then `important`, then `minor`.
- `app` as in `/review` (or the session's app folder; ask at the root).
- Skip bugs that are `solved`, `wont-fix` or `needs-decision` (unless the developer has
  just answered that decision). Nothing open: say so and stop.

## 2. For each bug, in order

**a. Reproduce.** Read the bug block, the feature file and the code at `Where`. Reproduce
it with a failing test (preferred) or a command. If it doesn't reproduce, ask the developer
whether to mark it `wont-fix` or keep it open, and move on.

**b. Diagnose.** Find the root cause, not the symptom. Is it an isolated bug, a wrong
foundation, or a spec that is wrong or unclear?

**c. Decide: alone or with the developer.** Ask the developer first (AskUserQuestion: the
options, their trade-offs, your recommendation) when the fix would:
- change behaviour the spec describes, or the spec is the cause;
- change the API contract, the DB schema, an error code, or an event;
- break or require a change in the twin (parity) or the UI copy;
- touch security, auth, permission scopes, money or tax;
- have more than one reasonable fix, or need more than the files near `Where`.

While waiting, set `Status: needs-decision` and continue with the next bug. When the
developer answers, write `Decision: <question> → <answer> (<date>)` on the bug, set it back
to `open`, and fix it. A plain one-way fix inside the feature's own code needs no question.

**d. Fix.** Smallest change that removes the root cause. Keep the failing test from step a
as the regression test. An API fix that changes shared behaviour is applied to the twin in
the same run (root `AGENTS.md` Part D §5), or logged in both trackers' Open questions.

**e. Verify.** Run the gates (`<app>/AGENTS.md` §5): lint, typecheck, build, all tests, and
`./tools/check-api-parity.sh` for APIs. Failing after one corrective attempt: stop, report
the diagnosis, leave the bug `open`. No third identical attempt.

**f. Update statuses right away, bug by bug** (re-read each file before writing):
- `bugs.md`: `Status: solved`, a `Fix:` line (what changed, which test proves it, date);
  recount the summary table.
- Feature file: re-tick `[x]` the capability the bug unticked, if it has no other open
  bug; add a Check log entry `### <date> — /solve: BUG-NN-x solved`; recompute `Status`.
- `progress-tracker.md`: the FEAT-NN row (status, `[x]/total`, open bugs, date) and one
  Session notes line.
- `context/memory/patterns.md` or `decisions.md`: only if the fix taught something new.

## 3. Finish

Set `## Next` in `progress-tracker.md`: `Run /review NN to confirm` after fixes, or
`Answer the decision on BUG-NN-x` if any is `needs-decision`.

Report per bug: solved / needs-decision (with the question) / not reproduced / stuck (with
the diagnosis). Then stop.
