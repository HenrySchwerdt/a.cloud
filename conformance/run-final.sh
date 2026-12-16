#!/usr/bin/env bash
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ROOT="${CONFORMANCE_RUN_DIR:-/private/tmp/claude-501/s/062253498150/scratchpad/run}"
source "$RUN_ROOT/demo-users.env"
L=${SUITE_USER_ALICE%%:*}
P=${SUITE_USER_ALICE#*:}
status=0
"$HERE/run-demo-suite.sh" || status=$?
RIP="$(docker inspect -f '{{index .NetworkSettings.Networks "acloud-demo_backend" "IPAddress"}}' acloud-demo-acloud-1)"
mkdir -p "$HERE/artifacts/litmus-final"
for t in basic copymove props locks http; do
  docker run --rm --network acloud-demo_backend --add-host "acloud.localhost:$RIP" -v "$HERE/artifacts/litmus-final:/out" --entrypoint sh acloud-conformance-tools \
    -c "cd /out && TESTS=$t litmus http://acloud.localhost:8080/remote.php/dav/files/$L/ $L $P; echo EXIT \$?" > "$HERE/artifacts/litmus-final/$t.txt" 2>&1
  echo "== litmus $t"; grep -E "summary|FAIL|WARNING" "$HERE/artifacts/litmus-final/$t.txt" | cut -c1-230
done
exit "$status"
