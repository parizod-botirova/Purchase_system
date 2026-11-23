# tools/

Helper scripts for the workspace: parity checks, codemods, data generators, one-off
migration helpers. **Helpers live here, never inside the app folders**
(`javascript/*`, `python/*`), so the four apps contain only product code.

| Script | What it does |
| --- | --- |
| `check-api-parity.sh` | Checks that both APIs have the same `src/` + `test/` tree (`AGENTS.md` Part D §6). |
| `check-schema-parity.sh` | *(FEAT-00)* Migrates both APIs into empty databases and diffs `pg_dump --schema-only` (`AGENTS.md` Part D §10). |
| `contract-tests/` | *(FEAT-00 runner, cases added per feature)* Sends the same HTTP requests to :8080 and :8000 and compares status, error code and JSON shape. |
| `schema-map/index.html` | Visual map of modules and tables; update it whenever a migration adds or changes a table. |

## Rules

- **Kept in git:** reusable scripts (`*.sh`, `*.py`, `*.mjs`) in this folder, plus this README.
- **Never in git** (see root `.gitignore`):
  - `tools/tmp/` holds anything a script creates while it runs (outputs, reports, dumps, logs).
  - `tools/scratch/` holds throwaway one-off scripts you don't want to keep.
- Scripts must write their output to `tools/tmp/`, never into an app folder.
- Run from anywhere: `./tools/<script>`. Scripts resolve the repo root themselves.
