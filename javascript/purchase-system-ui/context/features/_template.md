# Feature NN — <Title>

<!-- Copy this file to NN-<slug>.md (e.g. 11-supplier-module.md). NN is the two-digit
     number from ../../AGENTS.md Part C and is the same in all four apps. Write the Goal
     and the capabilities (all [ ]), then run /review NN. -->

- Feature ID: FEAT-NN
- Status: todo
- Depends on: FEAT-MM | none
- App: `<lang>/purchase-system-<api|ui>`
- Twin: `<other lang>/purchase-system-api` (APIs) · Consumes: FEAT-NN of the API (UIs)
- Out of scope: anything ambiguous you explicitly do NOT want built (and which feature owns it)

## Goal

One or two sentences: who can do what when this feature is done.

## Capabilities

`[x]` = available in this app (checked by `/review`). `[ ]` = not available yet.

- [ ] Capability name (`METHOD /path` or screen route) — what proves it works
- [ ] Another capability — one line each, small enough to build and test on its own

## Contract

The truth both twins must match: endpoints with method, path and status codes; tables and
columns; error codes; events (Nest name ⇄ FastAPI name). UIs: list the API endpoints used,
from the API's `context/api-context.md`. Name the source of truth when it lives elsewhere.

## Notes

Rules and edge cases that remove guesswork: validation, permissions, statuses (Part B),
money and VAT (Part A), what must never happen.

## Implementation home

Where the code lives, per `context/architecture.md` (module folder, files, test files).

## Check log

<!-- Written by /review. Leave empty. -->
