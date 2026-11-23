#!/bin/sh
# Smoke test the JS API: wait until /health/ready returns 200, else fail.
#   scripts/smoke.sh [url]   (default http://localhost:8080/health/ready)
set -eu

URL="${1:-http://localhost:${API_PORT:-8080}/health/ready}"
for i in $(seq 1 30); do
  if curl -fsS "$URL" >/dev/null 2>&1; then
    echo "OK: $URL healthy"
    exit 0
  fi
  sleep 3
done
echo "FAIL: $URL not healthy after 90s" >&2
exit 1
