#!/usr/bin/env bash
# Verifies AGENTS.md Part D §6: both APIs have the same src/ and test/ tree.
# Mapping: TypeScript path with - and . separators + .ts  ⇄  Python path with _ + .py
# Allowed language-only files (§6) are excluded on each side.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JS="$ROOT/javascript/purchase-system-api"
PY="$ROOT/python/purchase-system-api"

ts_tree() {
  (cd "$JS" && find src test -type f -name '*.ts' -not -path 'src/shared/pipes/*' -not -path 'src/shared/constants/tokens.ts' -not -path 'src/shared/types/sql.types.ts' \
    | sed -E 's/\.ts$//; s/[-.]/_/g' | sort)
}
py_tree() {
  (cd "$PY" && find src test -type f -name '*.py' -not -name '__init__.py' \
    -not -path '*/__pycache__/*' -not -path 'src/database/migrations/*' \
    -not -name 'base_entity.py' | sed -E 's/\.py$//' | sort)
}

if diff <(ts_tree) <(py_tree) >/dev/null; then
  echo "API parity OK — $(ts_tree | wc -l | tr -d ' ') twin files match."
else
  echo "API parity FAILED ( < only in javascript   > only in python ):"
  diff <(ts_tree) <(py_tree) || true
  exit 1
fi
