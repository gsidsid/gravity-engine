# Work in the cloud

For agents that each have their own machine and clone. Coordinate through GitHub branches and optional pull requests. A coordinator hands out the tasks.

## Start

```sh
git fetch origin
git switch -c work/TASK origin/main     # or: git switch work/TASK
git config user.name  "$(git log -1 --format=%an origin/main)"
git config user.email "$(git log -1 --format=%ae origin/main)"
```

`TASK` is the ID or short name in your brief. Start from another branch only if the brief names one. Read [AGENTS.md](../AGENTS.md), then the guide and the code that you will change.

**Do not use `./gravity tasks`.** A fresh clone has an empty board of its own, so nobody would see what you write there.

## Set up only what you need

Rust alone is enough for most engine work. On Ubuntu 24.04:

```sh
rustup toolchain install 1.90.0 --profile minimal --component rustfmt,clippy --target wasm32-unknown-unknown
export RUSTUP_TOOLCHAIN=1.90.0
cargo fetch --locked
```

- **Protocol and transport:** `apt-get install protobuf-compiler`.
- **Database tests:** `apt-get install postgresql-16`, and put `/usr/lib/postgresql/16/bin` on `PATH`. PostgreSQL does not start as root. Use a non-root account for database tests.
- **Browser** checks use Node 24, `npm ci --prefix apps/host`, `npm ci --prefix apps/web` and `cargo install wasm-bindgen-cli --locked --version 0.2.105`. On Linux, run `apps/web/node_modules/.bin/playwright install --with-deps chromium` and set `GRAVITY_BROWSER=chromium`. The [renderer requires WebGPU](../apps/web/README.md#graphics-requirements).

## Check your work

1. While you work, test only what you changed: `cargo test --locked -p PACKAGE`. `./gravity check --affected PATH` lists what depends on it.
2. Choose the smallest checks that cover your change and its consumers. For broader changes, `tools/ci.sh changed` compares your branch with `origin/main`. To compare against a different branch, run `tools/ci.sh changed origin/work/graphics`.
3. Before merging a branch that joins several parts, build the worker with `GRAVITY_WASM_PROFILE=release tools/wasm.sh`, then run `npm run smoke --prefix apps/web`. It checks cockpit changes, climb, WebGPU device loss and recovery, and the start of automatic landing. For touchdown, run `node --test apps/web/tests/port-operations.test.mjs` in the flight worker. On GPU-less Linux, set `GRAVITY_SOFTWARE=1` for the smoke run or the smaller `npm run test:webgpu --prefix apps/web` fixtures. These use SwiftShader for functional checks. `GRAVITY_CHROME` selects a browser executable for smoke independently of that setting.
4. Record what ran, the results, and what you could not check. A push or pull request does not start a GitHub Actions run.

A new package or profile also needs a place in the coverage map and in `tools/validation/suite.py`. `python3 tools/repository.py` names what is missing. After a change to dependencies, run `python3 -m tools.notices --write`.

### Occasional GitHub Actions runs

All repository workflows start by manual dispatch only. Keep automatic triggers off, including pushes, pull requests, branch patterns and schedules. Bring older branches up to date before pushing them, since GitHub reads push triggers from the branch being pushed.

Use your development machine or sandbox for routine checks. When you need a GitHub runner, choose the smallest relevant workflow. Check `gh run list --branch work/TASK` first. Another run on the same branch can interrupt a teammate. Keep one run per task and cancel only your own.

Manual dispatch requires a workflow file on the default branch. You can select a branch with `--ref`. A short check defaults to comparing with `main`. This example compares with `work/graphics`.

```sh
gh workflow run short.yml --ref work/TASK -f base=work/graphics
```

The full checks in `ci.yml` take about an hour. Reserve them for an occasional explicit request. Do not start them on a daily cadence or after every merge.

### Pictures

The full production sandbox check needs hardware WebGPU to meet its time limits. The manual Mac workflow saves the pictures for inspection.

```sh
gh workflow run sandbox.yml --ref work/TASK
gh run list --workflow sandbox.yml --branch work/TASK
gh run download RUN_ID --name browser-sandbox
```

Mac runners are shared and billable. Start picture workflows only for a specific review. Inspect the pictures yourself and measure performance on representative hardware.

## Get it into main

Contributors with write access may push directly to `main` without a pull request or required status checks. GitHub blocks force pushes and deletion of `main`.

```sh
git fetch origin main
git log --oneline origin/main..HEAD
git diff --stat origin/main...HEAD
git push origin HEAD:main
```

If another change landed first, integrate it and recheck the affected work before retrying the fast-forward push. Never overwrite somebody else's commits.

When a pull request is useful for review or coordination, use the following process.

1. Say in the pull request what changed, how you checked it, and what is missing or untested.
2. A different agent reads the change, runs its main test and comments with the result. All agents may share one GitHub account, so GitHub cannot tell them apart: sign the comment with the word **Reviewed**, the commit, the command and what you saw. Never use `gh pr comment --edit-last`. It overwrites the newest comment of the account, which may be another agent's. Edit your own by its id: `gh api -X PATCH repos/OWNER/REPO/issues/comments/ID -f body='…'`.
3. After that comment, merge at once with `gh pr merge NUMBER --squash`. If other open pull requests build on your branch, use `--merge` instead of `--squash`, or each of them conflicts with its own history.

If you push again after the review, ask for another look. If `main` moved and your branch conflicts, merge `origin/main` into it. Do not force a push to a branch that somebody else uses.

If you change what a saved state holds, raise its version, such as `CUT_VERSION` in [`gravity-aero`](../crates/aero/src/lib.rs). Take a number that neither `main` nor another open pull request uses. Otherwise two different layouts share one number, and a program could misread an old state instead of refusing it.

If you discover a regression after landing a change, fix it before starting something new.

## Keep out of the repository

It is public. Do not commit keys, private addresses, names or paths of someone's computer, agent names or task IDs, not even in messages. A picture, sound or model needs its source and licence in `tools/supply_chain/assets.json`. Large files, logs and trial output stay in `.local`, which git ignores.

## Report

When you finish, stop or get stuck, send the coordinator:

- branch, commit and optional pull request
- what works now, in one or two sentences
- the commands you ran and their results, including failures
- limits, and what the next agent should do first
- a picture, if players can see the change

Push before you report. Your machine can disappear, but the branch stays.
