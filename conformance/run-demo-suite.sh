#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ROOT="${CONFORMANCE_RUN_DIR:-/private/tmp/claude-501/s/062253498150/scratchpad/run}"
IMAGE="${DESKTOP_IMAGE:-acloud-conformance-desktop-v35w}"
TARGET_NAME="${TARGET_NAME:-demo-v35}"
SUITE_SCENARIOS="$(IFS=,; echo "$*")"
export SUITE_SCENARIOS
source "$RUN_ROOT/demo-users.env"
export SUITE_USER_ALICE SUITE_USER_BOB SUITE_USER_CAROL
TIP="$(docker inspect -f '{{index .NetworkSettings.Networks "acloud-demo-edge" "IPAddress"}}' acloud-demo-traefik-1)"
status=0
docker run --rm --name acloud-conformance-demo-run --network acloud-demo-edge --add-host "acloud.localhost:$TIP" \
  -e SUITE_UPSTREAM_TLS=1 -e SUITE_USER_ALICE -e SUITE_USER_BOB -e SUITE_USER_CAROL -e SUITE_SCENARIOS \
  -v "$HERE/artifacts:/out" -v "$HERE/desktop/suite:/app/suite:ro" "$IMAGE" \
  --target "$TARGET_NAME" --base-url "https://acloud.localhost:8443" --provision env 2>&1 | tee "$HERE/artifacts/$TARGET_NAME.log" || status=$?
docker run --rm --network acloud-demo-edge --add-host "acloud.localhost:$TIP" \
  -v "$HERE/mobile:/mobile:ro" -v "$HERE/artifacts:/out" --entrypoint python3 acloud-conformance-tools /mobile/replay.py \
  --base-url https://acloud.localhost:8443 --user "${SUITE_USER_ALICE%%:*}" --password "${SUITE_USER_ALICE#*:}" --out /out/demo-mobile 2>&1 | tee "$HERE/artifacts/demo-mobile.log" || status=$?
exit "$status"
