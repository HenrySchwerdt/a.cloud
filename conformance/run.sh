#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
PROJECT=acloud-conformance
TARGET="${1:?usage: run.sh control|ours [scenario-prefix...]}"
shift || true
SUITE_SCENARIOS="$(IFS=,; echo "$*")"
export SUITE_SCENARIOS
cd "$HERE"
mkdir -p artifacts
export COMPOSE_PROJECT_NAME="$PROJECT"

case "$TARGET" in
control)
  export NC_ADMIN_PASSWORD="${NC_ADMIN_PASSWORD:-$(openssl rand -hex 12)}"
  status=0
  docker compose -p "$PROJECT" --profile control build desktop-control
  docker compose -p "$PROJECT" --profile control up -d nextcloud
  for _ in $(seq 1 180); do
    health="$(docker inspect -f '{{.State.Health.Status}}' "$PROJECT-nextcloud-1" 2>/dev/null || true)"
    [[ "$health" == "healthy" ]] && break
    sleep 5
  done
  docker compose -p "$PROJECT" --profile control exec -T -u www-data nextcloud php occ config:system:set skeletondirectory --value="" >/dev/null
  [[ "$health" == "healthy" ]] || { echo "nextcloud did not become healthy" >&2; exit 3; }
  docker compose -p "$PROJECT" --profile control run --rm desktop-control 2>&1 | tee artifacts/control.log || status=$?
  docker compose -p "$PROJECT" --profile control run --rm replay-control 2>&1 | tee artifacts/control-mobile.log || status=$?
  docker compose -p "$PROJECT" --profile control down -v --remove-orphans
  exit "$status"
  ;;
ours)
  exec "$HERE/run-ours.sh" "$@"
  ;;
*)
  echo "unknown target $TARGET" >&2
  exit 2
  ;;
esac
