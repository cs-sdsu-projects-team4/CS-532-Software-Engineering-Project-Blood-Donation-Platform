#!/bin/sh
# Container entrypoint for the API.
#
# - On hosts that inject a PORT (e.g. Render), bind to it. Locally (docker
#   compose) PORT is unset, so the compose-provided HTTP_ADDR is kept as-is.
# - When RUN_MIGRATIONS=true, apply Goose migrations before starting, retrying
#   until the database is reachable. Local dev leaves this unset and runs goose
#   by hand, so behaviour there is unchanged.
set -e

if [ -n "$PORT" ]; then
  export HTTP_ADDR=":$PORT"
fi

if [ "$RUN_MIGRATIONS" = "true" ]; then
  echo "entrypoint: applying database migrations..."
  n=0
  until goose -dir /app/migrations postgres "$DATABASE_URL" up; do
    n=$((n + 1))
    if [ "$n" -ge 10 ]; then
      echo "entrypoint: migrations failed after $n attempts" >&2
      exit 1
    fi
    echo "entrypoint: database not ready, retrying in 3s ($n/10)..."
    sleep 3
  done
fi

exec api
