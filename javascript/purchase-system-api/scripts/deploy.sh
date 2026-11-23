#!/bin/sh
# Deploy the JS API production stack on the VPS.
# Pulls the given image tag and (re)starts the stack defined by
# docker/compose/docker-compose.prod.yml. Migrations run on boot (entrypoint.sh).
#   scripts/deploy.sh <image-tag>      (tag also read from $TAG; default "latest")
set -eu

TAG="${1:-${TAG:-latest}}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"            # the API root
IMAGE="ghcr.io/parizod-botirova/purchase-system-js-api:${TAG}"
COMPOSE="$HERE/docker/compose/docker-compose.prod.yml"
ENVFILE="$HERE/docker/environments/.env.prod"

API_IMAGE="$IMAGE" docker compose -p purchase-js-prod -f "$COMPOSE" --env-file "$ENVFILE" pull
API_IMAGE="$IMAGE" docker compose -p purchase-js-prod -f "$COMPOSE" --env-file "$ENVFILE" up -d
echo "deployed purchase-js-prod: $IMAGE"
