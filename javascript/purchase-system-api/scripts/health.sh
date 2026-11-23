#!/bin/sh
# Show the JS API production stack status and readiness body.
#   scripts/health.sh
set -eu

HERE="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE="$HERE/docker/compose/docker-compose.prod.yml"
ENVFILE="$HERE/docker/environments/.env.prod"

docker compose -p purchase-js-prod -f "$COMPOSE" --env-file "$ENVFILE" ps
echo "--- /health/ready ---"
curl -fsS "http://localhost:${API_PORT:-8080}/health/ready" || echo "(not reachable)"
echo
