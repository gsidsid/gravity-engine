# Develop and verify

Start with [one module](docs/README.md) and [one small change](docs/extension.md). For shared work, use the [coordinator board](docs/tasks.md). Keep builds, credentials and trial output under ignored paths.

## Setup

Use a non-root account on macOS or Linux. The headless quickstart needs Python 3.11+, Rust 1.90 and a native linker. Full builds also use Node 24 (see [.nvmrc](.nvmrc)), npm, Protobuf `protoc`, Chrome, PostgreSQL 16 server and client tools. Put the PostgreSQL binaries on `PATH`, including `initdb`, `pg_ctl`, `pg_dump` and `pg_restore`.

```sh
rustup toolchain install 1.90.0 --profile minimal --component rustfmt,clippy --target wasm32-unknown-unknown
export RUSTUP_TOOLCHAIN=1.90.0
cargo fetch --locked
cargo install --locked wasm-bindgen-cli --version 0.2.105
npm ci --prefix apps/host
npm ci --prefix apps/web
./gravity doctor
./gravity sandbox
```

Fetch the locked Rust dependencies on a fresh checkout. The licence check runs offline. The sandbox builds its own worker. For a client-only production bundle run `GRAVITY_WASM_PROFILE=release tools/wasm.sh` **before** `npm run build --prefix apps/web`. The [browser guide](apps/web/README.md) covers the separate lab and relay.

## Check a change

```sh
./gravity check --affected crates/flight/src/lib.rs
./gravity check -p flight --target-test continuity
python3 tools/repository.py
```

The repository audit uses Git to exclude private files. In an extracted source ZIP, run `git init` first.

The first command previews impact. Run the affected consumers and inspect the test count. Use `CARGO_TARGET_DIR` for a private cache when several agents share a machine.

| Command | Coverage |
| --- | --- |
| `tools/ci.sh core` | Module inventory, profile links, formatting, Clippy, Rust workspace, CLI and reference comparisons |
| `tools/ci.sh client` | Protocol bindings, WebAssembly, licence notices, mission cases, market study, small engine profiles, browser bundle and desk |
| `tools/ci.sh sandbox` | Flight sandbox in a real browser with GPU acceleration |
| `tools/ci.sh online` | Private databases, long replays, recovery and two browser pilots with the release host |
| `tools/ci.sh` | All four in sequence |
| `tools/ci.sh changed` | A short check of only the packages and pages that differ from `origin/main`, or from a branch you name |

The online checks create disposable clusters and need port 5173. Run them without competing builds. The [verification plan](docs/verification.md) records checks per module and lets you resume interrupted work.

## Handoff

Contributors with write access can push directly to `main`. Pull requests and status checks are optional. Keep [GitHub Actions](docs/cloud.md#occasional-github-actions-runs) manual and use them only when a hosted run is needed. Routine pushes, pull requests and schedules should never launch jobs.

Review `git status --short` and `git diff --check`. Commit sources, fixtures, migrations, generated TypeScript protocol bindings and lockfiles together. A clean working tree can produce a source ZIP with `python3 tools/package.py`. This uses the local commit. Publishing and hosting are separate steps.
