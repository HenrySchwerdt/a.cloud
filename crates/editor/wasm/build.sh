#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="${1:-../../../server/resources/js/generated/editor}"
kind="${2:-document}"
cargo build --release --locked --target wasm32-unknown-unknown -p acloud-editor-wasm --no-default-features --features "$kind"
wasm-bindgen --target web --remove-name-section --remove-producers-section --out-dir "$out/$kind" "${CARGO_TARGET_DIR:-../target}/wasm32-unknown-unknown/release/acloud_editor_wasm.wasm"
cp worker.js worker-handler.js worker-handler.d.ts "$out/$kind/"
