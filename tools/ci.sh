#!/usr/bin/env bash
# Same entry points in a clean checkout and on GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")/.."

tool_tests() {
  python3 -m unittest tools.test_repository tools.test_tasks tools.test_desk \
    tools.test_target_paths tools.profile_audit.test_profiles tools.validation.test_suite \
    tools.debrief.test_debrief tools.validation_index.test_index \
    tools.supply_chain.test_supply_chain tools.notices.test_notices \
    tools.scaffold.test_scaffold
}

core_checks() {
  python3 tools/repository.py
  python3 -m tools.profile_audit
  tool_tests
  python3 tools/coverage/test_coverage.py
  PYTHONPATH=tools/iteration python3 -m unittest wasm.test_matrix
  node --test tests/*.test.mjs examples/orbital/{reference/flight,acceptance/contract}.test.mjs
  cargo fmt --all -- --check
  cargo clippy --locked --workspace --all-features --all-targets -- -D warnings
  cargo test --locked --workspace --all-features --no-fail-fast -- --test-threads=1
  cargo test --locked --workspace --all-features --examples
  cargo build --locked -p gravity-timers --bins
  node --test tests/engine.mjs
}

# The type check of the web app also reads the online kit, which needs its own build.
kit() { tools/wasm.sh predictive,foresight apps/host/sdk/pkg; }

client_checks() {
  apps/host/check-bindings.sh
  GRAVITY_WASM_PROFILE=release tools/wasm.sh
  python3 -m tools.notices --wasm apps/web/src/pkg/gravity_bg.wasm
  npm test --prefix apps/web
  cargo build --locked --release -p gravity-aero --bin gravity-surface
  GRAVITY_SURFACE="${CARGO_TARGET_DIR:-target}/release/gravity-surface" \
    node --test apps/web/scripts/*-checks.mjs $(find apps/web/src -name '*.test.mjs')
  cargo build --locked --release -p gravity-exchange --example markets
  GRAVITY_REQUIRE_RUNNER=1 python3 -m unittest discover -s examples/market-study
  python3 -m unittest tools.test_session
  # Small programs must stay free of the physics engine, SQL and the server.
  python3 gravity profiles
  GRAVITY_WASM_PROFILE=release kit
  npm run build --prefix apps/web
  node apps/web/scripts/budget.mjs --size
  python3 tools/coverage/test_coverage.py --browser
  python3 tools/coverage/verify_tasks.py
  git diff --exit-code -- apps/web/public/relay.glb apps/web/src/assets.json
}

# Needs a graphics card: software drawing is far too slow for its time limits.
sandbox_checks() {
  GRAVITY_WASM_PROFILE=release tools/wasm.sh
  GRAVITY_WASM_PROFILE=release kit
  npm run build --prefix apps/web
  node apps/web/scripts/sandbox.mjs
}

online_checks() {
  python3 tools/validation/suite.py --tier database --run --fresh
  python3 tools/validation/suite.py --tier long --run --fresh
  # Some web tests fly the worker itself.
  GRAVITY_WASM_PROFILE=release tools/wasm.sh
  python3 tools/validation/suite.py --tier client --run --fresh
  # Compile both profiles outside the world drill's process timeout.
  for feature in physical workshop; do
    cargo build --locked --release -p gravity-universe --features "$feature" --bin gravity-universe
  done
  python3 tools/test_world.py
}

# A short check of what differs from another branch. It does not test packages
# that depend on the changed ones, examples, databases, or anything in a browser.
changed_checks() {
  local files packages="" name
  files="$(git diff --name-only "$(git merge-base "$1" HEAD)")"
  python3 tools/repository.py
  for name in $(grep -E '^(crates|apps)/[^/]+/' <<<"$files" | cut -d/ -f1,2 | sort -u); do
    if [[ -f "$name/Cargo.toml" ]]; then packages="$packages -p gravity-${name#*/}"; fi
  done
  if grep -q '^tools/' <<<"$files"; then tool_tests; fi
  cargo fmt --all -- --check
  if grep -qE '^Cargo\.(toml|lock)$' <<<"$files"; then
    cargo check --locked --workspace --all-features --all-targets
  fi
  if [[ -n "$packages" ]]; then
    # shellcheck disable=SC2086
    cargo clippy --locked --all-features --all-targets $packages -- -D warnings
    # shellcheck disable=SC2086
    cargo test --locked --all-features --no-fail-fast $packages -- --test-threads=1
  fi
  if grep -q '^apps/web/' <<<"$files"; then
    tools/wasm.sh
    kit
    (cd apps/web && node scripts/pack.mjs && node_modules/.bin/tsc --noEmit)
    node --test $(find apps/web/src -name '*.test.mjs')
  fi
}

case "${1:-all}" in
  all) core_checks; client_checks; sandbox_checks; online_checks ;;
  core) core_checks ;;
  client) client_checks ;;
  sandbox) sandbox_checks ;;
  online) online_checks ;;
  changed) changed_checks "${2:-origin/main}" ;;
  *) echo "usage: tools/ci.sh [core|client|sandbox|online|changed [BRANCH]]" >&2; exit 2 ;;
esac
