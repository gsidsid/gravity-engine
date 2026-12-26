#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Both Cargo builds, the WebAssembly step and the browser probe share this root.
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${CARGO_BUILD_TARGET_DIR:-target}}"
mkdir -p .local
apps/host/check-bindings.sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh predictive,foresight apps/host/sdk/pkg
# The bundle must carry the notices of the crates inside it.
python3 -m tools.notices --sdk-wasm apps/host/sdk/pkg/gravity_bg.wasm
cp apps/host/sdk/rust-notices.txt apps/host/sdk/pkg/
apps/host/node_modules/.bin/tsc --target es2022 --moduleResolution bundler --module esnext --strict --skipLibCheck --noEmit apps/host/sdk/*.ts apps/host/tests/sdk/*.ts
node --test apps/host/tests/sdk/clock.test.mjs apps/host/tests/sdk/ended.test.mjs
node apps/web/scripts/regions.mjs
cargo build --release --locked -p gravity-worker --features predictive --bin gravity-predict
cargo build --release --locked -p gravity-universe --features workshop --bin gravity-universe
apps/host/disposable.sh node apps/web/scripts/sdk.mjs
