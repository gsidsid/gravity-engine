#!/bin/bash
# Reproduce one focused group or the full local check. Run from workspace root.
set -e -o pipefail
redact_custody_paths() {
  python3 -c 'import os, re, sys
root = os.getcwd()
for line in sys.stdin:
    sys.stdout.write(re.sub(r"/tmp/gravity\.[a-zA-Z0-9]+", "/tmp/gravity.XXXXXXXX", line.replace(root, ".")))'
}

stamp_custody_check() {
  local module label gates dest
  module="$1"; label="$2"; gates="$3"; dest="$4"; shift 4
  python3 tools/coverage/dashboard.py check --module "$module" --name "$label" --gates "$gates" -- "$@" | redact_custody_paths | tee "evidence/custody/$dest.log"
}

stage="${1:-all}"
case "$stage" in all|exchange|processes|custody|lint) ;; *) echo "expected all, exchange, processes, custody or lint" >&2; exit 2;; esac
if [[ "$stage" == all || "$stage" == exchange ]]; then
stamp_custody_check exchange exchange-market G21 markets nice -n 12 cargo test --release --locked -j 1 -p gravity-exchange --all-targets -- --test-threads=1
stamp_custody_check exchange exchange-pg G21 market-postgres apps/host/disposable.sh nice -n 12 cargo test --release --locked -j 1 -p gravity-exchange --test authority -- --ignored --test-threads=1 --nocapture
nice -n 12 cargo run --release --locked -j 1 -p gravity-exchange --example markets -- examples/markets/route.json > evidence/custody/markets.json
stamp_custody_check exchange exchange-scheduled G21 market-scheduled nice -n 12 cargo test --release --locked -j 1 -p gravity-exchange --no-default-features --lib --example markets -- --test-threads=1
nice -n 12 cargo tree --offline --locked -p gravity-exchange --no-default-features -e normal --prefix none | grep '^gravity-' | redact_custody_paths > evidence/custody/scheduled-tree.log
if grep -q 'gravity-flight' evidence/custody/scheduled-tree.log; then exit 1; fi

fi
if [[ "$stage" == all || "$stage" == processes ]]; then
stamp_custody_check processes conserved-stock G21 processes nice -n 12 cargo test --release --locked -j 1 -p gravity-processes --all-targets -- --test-threads=1 --nocapture
nice -n 12 cargo run --release --locked -j 1 -p gravity-processes --example commerce -- examples/commerce/sort.json > evidence/custody/commerce.json

fi
if [[ "$stage" == all || "$stage" == custody ]]; then
stamp_custody_check custody physical-custody G21,G24 physical nice -n 12 cargo test --release --locked -j 1 -p gravity-custody -- --test-threads=1
stamp_custody_check custody custody-pg G21,G24 postgres apps/host/disposable.sh nice -n 12 cargo test --release --locked -j 1 -p gravity-custody -- --ignored --test-threads=1 --nocapture


fi
if [[ "$stage" == all ]]; then python3 evidence/custody/summarize.py; fi
if [[ "$stage" == all || "$stage" == lint ]]; then
nice -n 12 cargo clippy --release --locked -j 1 -p gravity-exchange -p gravity-processes -p gravity-custody --all-targets --no-deps -- -D warnings
nice -n 12 cargo fmt --check -p gravity-custody -p gravity-processes -p gravity-exchange

fi
