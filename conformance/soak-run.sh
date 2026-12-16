#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ROOT="${CONFORMANCE_RUN_DIR:-/private/tmp/claude-501/s/062253498150/scratchpad/run}"
FRONT="${ACLOUD_PORT:-18100}"
STATE="$RUN_ROOT/cluster-$FRONT"
MINUTES="${MINUTES:-65}"
OUT="$HERE/artifacts/soak"
mkdir -p "$OUT"
if [[ "${ATTACH:-0}" != "1" ]]; then : > "$OUT/memory.txt"; : > "$OUT/events.txt"; fi

stamp() { date +%H:%M:%S; }
memory() { echo "$(stamp) $1 $("$HERE/serve-cluster.sh" rss | tr '\n' ' ')" >> "$OUT/memory.txt"; }

running() { [[ "$(docker inspect -f '{{.State.Running}}' acloud-conformance-soak 2>/dev/null || echo true)" != "false" ]]; }
source "$STATE/users.env" 2>/dev/null || true
if [[ "${ATTACH:-0}" != "1" ]]; then
"$HERE/serve-cluster.sh" stop || true
"$HERE/serve-cluster.sh" start
source "$STATE/users.env"
LOGIN=${SUITE_USER_ALICE%%:*}
PASS=${SUITE_USER_ALICE#*:}
memory start

docker rm -f acloud-conformance-soak >/dev/null 2>&1 || true
docker run -d --name acloud-conformance-soak --add-host host.docker.internal:host-gateway \
  -v "$HERE/desktop/suite:/app/suite:ro" -v "$HERE/tools:/tools:ro" -v "$OUT:/out" \
  --entrypoint python3 acloud-conformance-tools -u /tools/soak.py \
  --base-url "http://host.docker.internal:$FRONT" --user "$LOGIN" --password "$PASS" --minutes "$MINUTES" --out /out/soak.json >/dev/null

fi
start=$SECONDS
if [[ "${ATTACH:-0}" == "1" ]]; then start=$((SECONDS - ${ATTACH_ELAPSED_SECONDS:-0})); fi
kills=0
mid_done=0
while running; do
  elapsed=$(( (SECONDS - start) / 60 ))
  if (( kills == 0 && elapsed >= MINUTES * 30 / 100 )); then
    "$HERE/serve-cluster.sh" kill 1; echo "$(stamp) killed replica 1" >> "$OUT/events.txt"
    sleep 45
    "$HERE/serve-cluster.sh" revive 1; echo "$(stamp) revived replica 1" >> "$OUT/events.txt"
    kills=1
  fi
  if (( mid_done == 0 && elapsed >= MINUTES / 2 )); then memory middle; mid_done=1; fi
  if (( kills == 1 && elapsed >= MINUTES * 65 / 100 )); then
    "$HERE/serve-cluster.sh" kill 1; echo "$(stamp) killed replica 1 again" >> "$OUT/events.txt"
    sleep 45
    "$HERE/serve-cluster.sh" revive 1; echo "$(stamp) revived replica 1 again" >> "$OUT/events.txt"
    kills=2
  fi
  sleep 15
done
memory end
docker logs acloud-conformance-soak > "$OUT/soak-container.log" 2>&1 || true
cp "$STATE/lb-events.log" "$OUT/lb-events.log" 2>/dev/null || true
for i in 1 2; do cp "$STATE/replica$i.log" "$OUT/replica$i.log" 2>/dev/null || true; done
echo "$(stamp) soak finished; stop the cluster with serve-cluster.sh stop when done inspecting" >> "$OUT/events.txt"
