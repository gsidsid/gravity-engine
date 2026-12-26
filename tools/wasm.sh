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
case "$profile" in
  debug) flag="" ;;
  release) flag="--release" ;;
  *) echo "Unknown WASM profile" >&2; exit 2 ;;
esac
cargo build ${flag:+"$flag"} --locked --target wasm32-unknown-unknown --lib -p gravity-worker --features "${1:-trajectory,contact,surface}"
out=${2:-apps/web/src/pkg}
# Every player downloads the web worker. Keep Rust stack names in debug
# builds and the SDK, but omit the optional name table in the web release.
set -- --target web --out-dir "$out" --out-name gravity
if [ "$profile" = release ] && [ "$out" = apps/web/src/pkg ]; then
    set -- "$@" --remove-name-section
fi
"$bindgen" "$@" "$CARGO_TARGET_DIR/wasm32-unknown-unknown/$profile/gravity_worker.wasm"
