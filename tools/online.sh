#!/bin/bash
set -euo pipefail
target_dir="${CARGO_TARGET_DIR:-${CARGO_BUILD_TARGET_DIR:-target}}"
"$target_dir/debug/gravity-host" --seed 17 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
for i in {1..100}; do
    kill -0 "$pid"
    if curl -s -o /dev/null http://127.0.0.1:8765/; then
        kill -0 "$pid"
        cd apps/web
        node scripts/online.mjs
        exit
    fi
    sleep 0.1
done
echo "Timed out waiting for the local relay" >&2
exit 1
