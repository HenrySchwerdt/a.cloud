#!/usr/bin/env bash
set -euo pipefail

run=${1:?usage: report.sh results/<run>}
scenarios="propfind-depth1-1000-files small-file-get small-file-put-1000 big-upload big-download folder-listing-web-ui"

cat "$run/machine.md"
printf '\n# Results\n\n'
printf 'Latencies are per request. For the big transfers one request is one full file transfer, so the throughput column is bytes over time. Parameters of each system are in its params.env.\n\n'
printf '| scenario | system | p50 | p99 | requests/s | MB/s | success | statuses |\n'
printf '| --- | --- | --- | --- | --- | --- | --- | --- |\n'
for scenario in $scenarios; do
    for dir in "$run"/*/; do
        system=$(basename "$dir")
        file=$dir$scenario.json
        [ -f "$file" ] || continue
        . "$dir/params.env"
        case $scenario in
            small-file-put-1000) payload=1024 ;;
            big-upload) payload=$BIG_BYTES ;;
            *) payload=0 ;;
        esac
        jq -r --arg scenario "$scenario" --arg system "$system" --argjson payload "$payload" '
            def ms: if . == null then "n/a" else (. * 1000 * 100 | round / 100 | tostring) + " ms" end;
            def mbps: (if $payload > 0 then $payload * ((.statusCodeDistribution // {}) | add // 0) / .summary.total else .summary.sizePerSec end) / 1048576 * 100 | round / 100;
            "| \($scenario) | \($system) | \(.latencyPercentiles.p50 | ms) | \(.latencyPercentiles.p99 | ms) | \(.summary.requestsPerSec * 100 | round / 100) | \(mbps) | \((.summary.successRate // 0) * 100)% | \((.statusCodeDistribution // {}) + (.errorDistribution // {}) | tostring) |"
        ' "$file"
    done
done
printf '\n# Versions per system\n\n'
for dir in "$run"/*/; do
    [ -f "$dir/versions.txt" ] && sed 's/^/    /' "$dir/versions.txt" && printf '\n'
done
printf '\n# Idle memory\n\n| system | container | memory |\n| --- | --- | --- |\n'
for dir in "$run"/*/; do
    system=$(basename "$dir")
    [ -f "$dir/idle-memory.jsonl" ] || continue
    jq -r --arg system "$system" '"| \($system) | \(.Name) | \(.MemUsage) |"' "$dir/idle-memory.jsonl"
done
