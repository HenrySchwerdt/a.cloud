#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ROOT="${CONFORMANCE_RUN_DIR:-/private/tmp/claude-501/s/062253498150/scratchpad/run}"
FRONT="${ACLOUD_PORT:-18100}"
STATE="$RUN_ROOT/cluster-$FRONT"
IMAGE="${DESKTOP_IMAGE:-acloud-conformance-desktop-v35w}"
TARGET_NAME="${TARGET_NAME:-cluster-v35}"
SUITE_SCENARIOS="$(IFS=,; echo "$*")"
export SUITE_SCENARIOS

"$HERE/serve-cluster.sh" stop || true
"$HERE/serve-cluster.sh" start
source "$STATE/users.env"
export SUITE_USER_ALICE SUITE_USER_BOB SUITE_USER_CAROL
status=0
docker run --rm --name acloud-conformance-cluster-run --add-host host.docker.internal:host-gateway \
  -e SUITE_USER_ALICE -e SUITE_USER_BOB -e SUITE_USER_CAROL -e SUITE_SCENARIOS \
  -v "$HERE/artifacts:/out" -v "$HERE/desktop/suite:/app/suite:ro" "$IMAGE" \
  --target "$TARGET_NAME" --base-url "http://host.docker.internal:$FRONT" --provision env 2>&1 | tee "$HERE/artifacts/$TARGET_NAME.log" || status=$?
cp "$STATE/lb-events.log" "$HERE/artifacts/$TARGET_NAME-lb-events.log" 2>/dev/null || true
"$HERE/serve-cluster.sh" stop
exit "$status"
