#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${CARGO_BUILD_TARGET_DIR:-target}}"
apps/host/check-bindings.sh
cargo test --locked -p gravity-host --features flight-contract-test --test flight_wire
apps/host/disposable.sh cargo test --locked -p gravity-host --test online -- --ignored --nocapture
dir="$(mktemp -d /tmp/gravity-backup.XXXXXXXX)"
trap 'if [[ -f "$dir/world.dump" ]]; then unlink "$dir/world.dump"; fi; rmdir "$dir"' EXIT
apps/host/disposable.sh apps/host/archive.sh snapshot "$dir/world.dump" 17
apps/host/disposable.sh apps/host/archive.sh restore "$dir/world.dump" 17
tools/wasm.sh
cargo build --locked -p gravity-host
apps/host/disposable.sh tools/online.sh
