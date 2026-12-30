#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${CARGO_BUILD_TARGET_DIR:-target}}"
bindgen=wasm-bindgen
for tool in .local/wasm-bindgen-0.2.105-*/wasm-bindgen; do
    if [ -x "$tool" ]; then bindgen=$tool; fi
done
[ "$("$bindgen" --version)" = 'wasm-bindgen 0.2.105' ] || { echo 'Need wasm-bindgen-cli 0.2.105' >&2; exit 2; }
profile=${GRAVITY_WASM_PROFILE:-debug}
names=
case "$profile" in
  debug) flag="" ;;
  release)
    flag="--release"
    # Keep the SDK and diagnostic builds independent of flight packaging.
    if [ -z "${1:-}" ]; then
        export CARGO_PROFILE_RELEASE_LTO=fat
        export CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1
        if [ "${GRAVITY_WASM_NAMES:-0}" != 1 ]; then names=--remove-name-section; fi
    fi
    ;;
  *) echo "Unknown WASM profile" >&2; exit 2 ;;
esac
cargo build ${flag:+"$flag"} --locked --target wasm32-unknown-unknown --lib -p gravity-worker --features "${1:-trajectory,contact,surface}"
"$bindgen" --target web ${names:+"$names"} --out-dir "${2:-apps/web/src/pkg}" --out-name gravity "$CARGO_TARGET_DIR/wasm32-unknown-unknown/$profile/gravity_worker.wasm"
