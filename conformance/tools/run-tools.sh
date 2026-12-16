#!/usr/bin/env bash
set -u
HERE="$(cd "$(dirname "$0")/.." && pwd)"
S="${CONFORMANCE_RUN_DIR:-/private/tmp/claude-501/s/062253498150/scratchpad/run}/serve-${ACLOUD_PORT:-18090}"
source "$S/users.env"
L=${SUITE_USER_ALICE%%:*}; P=${SUITE_USER_ALICE#*:}
URL="http://host.docker.internal:${ACLOUD_PORT:-18090}"
RUN=(docker run --rm --add-host host.docker.internal:host-gateway)
mkdir -p "$HERE/artifacts/litmus"
"${RUN[@]}" --entrypoint sh -v "$HERE/tools:/tools:ro" acloud-conformance-tools /tools/rclone-test.sh "$URL" "$L" "$P" 2>&1 | tee "$HERE/artifacts/rclone-ours.txt" | grep -E "FAIL|failures"
for t in basic copymove props locks http; do
  "${RUN[@]}" --entrypoint sh -v "$HERE/artifacts/litmus:/out" acloud-conformance-tools -c "cd /out && TESTS=$t litmus $URL/remote.php/dav/files/$L/ $L $P; echo EXIT \$?" > "$HERE/artifacts/litmus/ours-$t.txt" 2>&1
  echo "== litmus $t"; grep -E "summary|FAIL|WARNING" "$HERE/artifacts/litmus/ours-$t.txt" | cut -c1-230
done
"${RUN[@]}" --entrypoint sh -v "$HERE/tools:/tools:ro" acloud-conformance-tools /tools/cadaver-test.sh "$URL" "$L" "$P" 2>&1 | grep -E "ROUNDTRIP|failed|ERROR"
"${RUN[@]}" -v "$HERE/mobile:/mobile:ro" -v "$HERE/artifacts:/out" --entrypoint python3 acloud-conformance-tools /mobile/replay.py --base-url "$URL" --user "$L" --password "$P" --out /out/ours-mobile 2>&1 | grep -E "FAIL|replay:|^\s+[-~]" | cut -c1-250
