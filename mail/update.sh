#!/usr/bin/env bash
set -euo pipefail

TAG="${1:?usage: update.sh <upstream-tag>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${UPSTREAM_REPO:-https://github.com/stalwartlabs/stalwart.git}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/acloud-mail-update.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

git clone --quiet --depth 1 --branch "$TAG" "$REPO" "$WORK/upstream"
COMMIT="$(git -C "$WORK/upstream" rev-parse HEAD)"

mkdir "$WORK/tree"
git -C "$WORK/upstream" archive HEAD | tar -x -C "$WORK/tree"

python3 -I "$HERE/tools/strip.py" "$WORK/tree" "$WORK/upstream" "$WORK/strip.json"

shopt -s nullglob
for patch in "$HERE"/patches/*.patch; do
  patch -p1 --no-backup-if-mismatch --quiet -d "$WORK/tree" < "$patch"
done
find "$WORK/tree" \( -name '*.orig' -o -name '*.rej' \) -delete

python3 -I "$HERE/tools/check_stripped.py" "$WORK/tree"

rm -rf "$HERE/stalwart"
mv "$WORK/tree" "$HERE/stalwart"

python3 -I "$HERE/tools/write_upstream.py" "$HERE/UPSTREAM.toml" "$REPO" "$TAG" "$COMMIT" "$WORK/strip.json" "$HERE/patches"
echo "imported $TAG ($COMMIT) into $HERE/stalwart"
