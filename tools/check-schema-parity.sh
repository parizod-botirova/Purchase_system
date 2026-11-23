#!/usr/bin/env bash
# Same database schema in both APIs (AGENTS.md Part D §10, D1).
# Migrates each API into its own empty database, dumps `--schema-only`, removes the
# migration bookkeeping tables, and diffs the two dumps.
#
# Needs: the JS infra stack running (its Postgres container is used for both databases),
#        JS API built (pnpm run build), Python API deps installed (uv sync).
# Usage:  ./tools/check-schema-parity.sh            # compare JS vs Python
#         ./tools/check-schema-parity.sh --js-only  # just dump the JS schema (Python twin not built yet)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/tools/tmp/schema-parity"
PG_CONTAINER="${PG_CONTAINER:-purchase-js-postgres-1}"
PG_URL_HOST="postgresql://postgres:postgres@localhost:5432"
JS_ONLY=false
[[ "${1:-}" == "--js-only" ]] && JS_ONLY=true
mkdir -p "$OUT"

psql_c() { docker exec "$PG_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -qtAc "$1"; }
fresh_db() { psql_c "DROP DATABASE IF EXISTS $1" >/dev/null; psql_c "CREATE DATABASE $1" >/dev/null; }
dump() {
  docker exec "$PG_CONTAINER" pg_dump -U postgres --schema-only --no-owner --no-privileges "$1" \
    | grep -vE '^(--|SET |SELECT pg_catalog|\\restrict|\\unrestrict)' \
    | sed -e '/^$/N;/^\n$/D' \
    | awk -v RS= -v ORS='\n\n' '!/TABLE public\.(migrations|alembic_version)|ON public\.(migrations|alembic_version)|ONLY public\.(migrations|alembic_version)/' \
    > "$2"
}

echo "• JS (NestJS) migrations"
fresh_db parity_js
(cd "$ROOT/javascript/purchase-system-api" && DATABASE_URL="$PG_URL_HOST/parity_js" node dist/database/migrate.js)
dump parity_js "$OUT/js.sql"

if $JS_ONLY; then
  echo "JS schema written to tools/tmp/schema-parity/js.sql (Python twin not compared)"
  exit 0
fi

PY="$ROOT/python/purchase-system-api"
if [[ ! -d "$PY/src/database/migrations/versions" ]]; then
  echo "✗ Python twin has no Alembic migrations yet (python FEAT-00 not built)." >&2
  exit 2
fi
echo "• Python (FastAPI) migrations"
fresh_db parity_py
(cd "$PY" && DATABASE_URL="postgresql+asyncpg://postgres:postgres@localhost:5432/parity_py" uv run alembic upgrade head)
dump parity_py "$OUT/py.sql"

if diff -u "$OUT/js.sql" "$OUT/py.sql" > "$OUT/diff.txt"; then
  echo "Schema parity OK — both migrations produce the same schema."
else
  echo "✗ Schemas differ (tools/tmp/schema-parity/diff.txt):" >&2
  head -60 "$OUT/diff.txt" >&2
  exit 1
fi
