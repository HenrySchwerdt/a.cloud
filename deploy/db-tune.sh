#!/bin/sh
set -eu

if [ "${1:-postgres}" != "postgres" ] && [ "${1#-}" = "${1:-}" ]; then
    exec docker-entrypoint.sh "$@"
fi
[ "${1:-}" = "postgres" ] && shift

limit_bytes() {
    for file in /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes; do
        if [ -r "$file" ]; then
            value=$(cat "$file")
            case "$value" in
                ''|max|*[!0-9]*) ;;
                *) if [ "$value" -lt 1099511627776 ]; then echo "$value"; return; fi ;;
            esac
        fi
    done
    awk '/^MemTotal:/ { print $2 * 1024 }' /proc/meminfo
}

memory_mb=${PG_MEMORY_MB:-$(( $(limit_bytes) / 1048576 ))}
connections=${PG_MAX_CONNECTIONS:-100}

clamp() {
    value=$1; low=$2; high=$3
    [ "$value" -lt "$low" ] && value=$low
    [ "$value" -gt "$high" ] && value=$high
    echo "$value"
}

shared_buffers=$(clamp $(( memory_mb / 4 )) 32 16384)
effective_cache=$(clamp $(( memory_mb * 3 / 4 )) 64 65536)
maintenance=$(clamp $(( memory_mb / 16 )) 32 2048)
work_mem=$(clamp $(( (memory_mb - shared_buffers) / (connections * 3) )) 4 64)

echo "a.cloud database: ${memory_mb} MB memory, ${connections} connections" >&2

exec docker-entrypoint.sh postgres \
    -c max_connections="$connections" \
    -c shared_buffers="${PG_SHARED_BUFFERS:-${shared_buffers}MB}" \
    -c effective_cache_size="${PG_EFFECTIVE_CACHE_SIZE:-${effective_cache}MB}" \
    -c maintenance_work_mem="${PG_MAINTENANCE_WORK_MEM:-${maintenance}MB}" \
    -c work_mem="${PG_WORK_MEM:-${work_mem}MB}" \
    -c wal_compression="${PG_WAL_COMPRESSION:-on}" \
    -c max_wal_size="${PG_MAX_WAL_SIZE:-2GB}" \
    -c checkpoint_completion_target="${PG_CHECKPOINT_COMPLETION_TARGET:-0.9}" \
    -c random_page_cost="${PG_RANDOM_PAGE_COST:-1.1}" \
    -c effective_io_concurrency="${PG_EFFECTIVE_IO_CONCURRENCY:-200}" \
    -c jit="${PG_JIT:-off}" \
    -c log_min_duration_statement="${PG_LOG_MIN_DURATION_STATEMENT:-1000}" \
    "$@"
