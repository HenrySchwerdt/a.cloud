#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="${1:-../../../server/resources/js/generated/editor}"
cargo build --release --locked --target wasm32-unknown-unknown -p acloud-editor-wasm
wasm-bindgen --target web --remove-name-section --remove-producers-section --out-dir "$out/document" "${CARGO_TARGET_DIR:-../target}/wasm32-unknown-unknown/release/acloud_editor_wasm.wasm"
cp worker.js worker-handler.js worker-handler.d.ts "$out/document/"
