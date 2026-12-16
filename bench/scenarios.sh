#!/usr/bin/env bash
set -euo pipefail

: "${SYSTEM:?}" "${BASE:?}" "${OUT:?}" "${BENCH_USER:?}" "${BENCH_PASSWORD:?}"
connections=${BENCH_CONNECTIONS:-16}
duration=${BENCH_SECONDS:-30}
warmup=${BENCH_WARMUP_SECONDS:-5}
puts=${BENCH_PUTS:-1000}
big_runs=${BENCH_BIG_RUNS:-3}
big_bytes=${BENCH_BIG_BYTES:-1073741824}
big_file=/data/big-$big_bytes.bin
dav=/remote.php/dav/files/$BENCH_USER
jar=$(mktemp)
mkdir -p "$OUT"
printf 'CONNECTIONS=%s\nSECONDS=%s\nWARMUP=%s\nPUTS=%s\nBIG_RUNS=%s\nBIG_BYTES=%s\n' "$connections" "$duration" "$warmup" "$puts" "$big_runs" "$big_bytes" > "$OUT/params.env"

oha_json() {
    local name=$1
    shift
    oha --no-tui --output-format json --disable-compression "$@" > "$OUT/$name.json"
    if ! jq -e '(.statusCodeDistribution | to_entries) as $all | ($all | map(.value) | add // 0) as $sum | $sum > 0 and (($all | map(select(.key | startswith("2")) | .value) | add // 0) >= $sum * 0.99) and (.errorDistribution | keys | all(. == "aborted due to deadline"))' "$OUT/$name.json" > /dev/null; then
        printf '%s: more than 1 percent of the answers are not 2xx, the numbers are worthless: %s\n' "$name" "$(jq -c '[.statusCodeDistribution, .errorDistribution]' "$OUT/$name.json")" >&2
        return 1
    fi
}

oha_warm() {
    oha --no-tui --disable-compression -w -z "${warmup}s" "$@" > /dev/null
}

prepare_data() {
    if [ ! -f /data/small.bin ]; then
        head -c 1024 /dev/zero | openssl enc -aes-128-ctr -K 00000000000000000000000000000000 -iv 00000000000000000000000000000000 > /data/small.bin
    fi
    if [ ! -f "$big_file" ]; then
        head -c "$big_bytes" /dev/zero | openssl enc -aes-128-ctr -K 00000000000000000000000000000001 -iv 00000000000000000000000000000000 > "$big_file"
    fi
}

xsrf() {
    awk '$6 == "XSRF-TOKEN" {print $7}' "$jar" | tail -n 1 | sed -e 's/%3D/=/g' -e 's/%2B/+/g' -e 's/%2F/\//g'
}

inertia_version() {
    curl -fsS -c "$jar" -b "$jar" "$BASE/login" | sed 's/&quot;/"/g' | grep -o '"version":"[^"]*"' | head -n 1 | cut -d'"' -f4
}

acloud_login() {
    version=$(inertia_version)
    curl -fsS -c "$jar" -b "$jar" -o /dev/null -X POST "$BASE/login" \
        -H 'X-Inertia: true' -H 'X-Requested-With: XMLHttpRequest' -H "X-Inertia-Version: $version" \
        -H "X-XSRF-TOKEN: $(xsrf)" -H 'Content-Type: application/json' \
        -d "{\"login\":\"$BENCH_USER\",\"password\":\"$BENCH_PASSWORD\",\"remember\":false}"
}

acloud_page() {
    curl -fsS -c "$jar" -b "$jar" "$BASE$1" -H 'X-Inertia: true' -H 'X-Requested-With: XMLHttpRequest' -H "X-Inertia-Version: $version"
}

acloud_app_password() {
    curl -fsS -c "$jar" -b "$jar" -X POST "$BASE/account/apps" \
        -H 'Accept: application/json' -H 'X-Requested-With: XMLHttpRequest' \
        -H "X-XSRF-TOKEN: $(xsrf)" -H 'Content-Type: application/json' \
        -d '{"name":"bench"}' | jq -r .secret
}

mkcol() {
    local code
    code=$(curl -sS -u "$AUTH" -X MKCOL "$BASE$dav/$1" -o /dev/null -w '%{http_code}')
    case $code in 201 | 405) ;; *) printf 'MKCOL %s answered %s\n' "$1" "$code" >&2; return 1 ;; esac
}

seed() {
    mkcol bench
    mkcol bench/many
    mkcol bench/puts
    curl -fsS -u "$AUTH" -T /data/small.bin "$BASE$dav/bench/small.txt" -o /dev/null
    seq 1 1000 | xargs -P 8 -I{} curl -fsS --retry 8 --retry-all-errors --retry-delay 1 -u "$AUTH" -T /data/small.bin "$BASE$dav/bench/many/file-{}.txt" -o /dev/null
    curl -fsS -u "$AUTH" -T "$big_file" "$BASE$dav/bench/big.bin" -o /dev/null
}

prepare_data
if [ "$SYSTEM" = acloud ]; then
    acloud_login
    AUTH=$BENCH_USER:$(acloud_app_password)
fi
seed

propfind=(-m PROPFIND -H 'Depth: 1' -H 'Content-Type: application/xml' -D /bench/requests/propfind-sync.xml -a "$AUTH")
oha_warm -c "$connections" "${propfind[@]}" "$BASE$dav/bench/many/"
oha_json propfind-depth1-1000-files -w -z "${duration}s" -c "$connections" "${propfind[@]}" "$BASE$dav/bench/many/"

get=(-a "$AUTH")
oha_warm -c "$connections" "${get[@]}" "$BASE$dav/bench/small.txt"
oha_json small-file-get -w -z "${duration}s" -c "$connections" "${get[@]}" "$BASE$dav/bench/small.txt"

put_prefix=$(printf '%s' "$BASE$dav/bench/puts/" | sed 's/[.]/[.]/g')
oha_json small-file-put-1000 -n "$puts" -c "$connections" -m PUT -D /data/small.bin -a "$AUTH" \
    --rand-regex-url "${put_prefix}[a-z0-9]{20}[.]txt"

oha_json big-upload -n "$big_runs" -c 1 -m PUT -D "$big_file" -a "$AUTH" "$BASE$dav/bench/big-upload.bin"
oha_json big-download -n "$big_runs" -c 1 -a "$AUTH" "$BASE$dav/bench/big.bin"

if [ "$SYSTEM" = acloud ]; then
    bench_id=$(acloud_page /files | jq -r '.props.view.entries | map(select(.name == "bench")) | .[0].id')
    many_id=$(acloud_page "/files/folders/$bench_id" | jq -r '.props.view.entries | map(select(.name == "many")) | .[0].id')
    cookie="$(awk '$6 != "" {printf "%s=%s; ", $6, $7}' "$jar")"
    listing=(-H 'X-Inertia: true' -H 'X-Requested-With: XMLHttpRequest' -H "X-Inertia-Version: $version" -H "Cookie: $cookie" -H 'Accept: text/html, application/xhtml+xml')
    url=$BASE/files/folders/$many_id
else
    listing=(-m PROPFIND -H 'Depth: 1' -H 'Content-Type: application/xml' -D /bench/requests/propfind-webui.xml -a "$AUTH")
    url=$BASE$dav/bench/many/
fi
oha_warm -c "$connections" "${listing[@]}" "$url"
oha_json folder-listing-web-ui -w -z "${duration}s" -c "$connections" "${listing[@]}" "$url"
