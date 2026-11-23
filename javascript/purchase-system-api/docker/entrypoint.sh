#!/bin/sh
# Production entrypoint (NestJS): apply pending migrations, retrying while the
# database warms up, optionally run the base seed, then exec the API as PID 1.
# Dev uses hot reload and does not go through this script.
set -eu

retries="${MIGRATE_RETRIES:-10}"
until node dist/database/migrate.js; do
  retries=$((retries - 1))
  if [ "$retries" -le 0 ]; then
    echo "entrypoint: migrations still failing, giving up" >&2
    exit 1
  fi
  echo "entrypoint: database not ready, retrying in 3s ($retries left)" >&2
  sleep 3
done

if [ "${SEED_ON_BOOT:-false}" = "true" ]; then
  node dist/database/seed.js
fi

exec node dist/main.js
