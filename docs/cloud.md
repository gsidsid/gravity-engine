# Work in the cloud

For agents that each have their own machine and clone. GitHub is what you share: branches and pull requests. A coordinator hands out the tasks.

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
- **Database tests:** `apt-get install postgresql-16`, and put `/usr/lib/postgresql/16/bin` on `PATH`. PostgreSQL does not start as root. If you are root, leave these tests to GitHub.
- **Browser:** Node 24, `npm ci --prefix apps/host`, `npm ci --prefix apps/web` and `cargo install wasm-bindgen-cli --locked --version 0.2.105`. Set `GRAVITY_BROWSER=chromium` to use Playwright's Chromium.

## Check your work

1. While you work, test only what you changed: `cargo test --locked -p PACKAGE`. `./gravity check --affected PATH` lists what depends on it.
2. Before each push, run `tools/ci.sh changed`. It checks format, lints and tests of the packages that differ from `main`, and the types and unit tests of the web app if you changed it. It also runs the tests of `tools/`, and compiles everything if the root `Cargo.toml` or `Cargo.lock` changed. It does not test `examples/`, databases, the browser, or packages that depend on yours. Name another branch to compare with that one: `tools/ci.sh changed origin/work/graphics`.
3. Before you merge a branch that joins several parts, run `npm run smoke` in `apps/web`. It flies the sandbox in a browser: into the cockpit and out, a climb, lost graphics and the start of an automatic landing. It does not wait for the touchdown: `node --test tests/port-operations.test.mjs` flies those to the ground in the flight worker. It fails on any page or shader error. It needs the web app's built engine package and takes about three minutes without a graphics card. `GRAVITY_CHROME` can name a Chromium to use.
4. Push and open a pull request. No checks run on it and none block it, so your own test of what you changed is the only one before the merge. The full checks run on `main` afterwards.

A new package or profile also needs a place in the coverage map and in `tools/validation/suite.py`. `python3 tools/repository.py` names what is missing. After a change to dependencies, run `python3 -m tools.notices --write`.

Many branches share GitHub's machines. Group your commits before you push. A newer run of a branch stops the older one. The checks on `main` always finish, and the newest commit waits behind them.

If your machine cannot run steps 2 and 3, let GitHub do both, and name the branch that yours goes into. Leave out `-f` to compare with `main`:

```sh
gh workflow run short.yml --ref work/TASK -f base=work/graphics
```

### Pictures

The sandbox needs a graphics card, which Linux machines in the cloud usually lack. GitHub can fly it on a Mac and keep the pictures:

```sh
gh workflow run sandbox.yml --ref work/TASK
gh run list --workflow sandbox.yml --branch work/TASK
gh run download RUN_ID --name browser-sandbox
```

Workflows that take pictures use the same few Macs. Start them by hand, or on pushes to branches made for that kind of picture, such as `work/snow-*`. Never let them start on every push.

Run this for every change that players can see, and look at the pictures yourself. Nobody else does it for you. Never quote speed from these machines.

## Get it into main

`main` changes through pull requests. Nobody pushes to it directly or rewrites its history.

1. Say in the pull request what changed, how you checked it, and what is missing or untested.
2. A different agent reads the change, runs its main test and comments with the result. All agents may share one GitHub account, so GitHub cannot tell them apart: sign the comment with the word **Reviewed**, the commit, the command and what you saw. Never use `gh pr comment --edit-last`. It overwrites the newest comment of the account, which may be another agent's. Edit your own by its id: `gh api -X PATCH repos/OWNER/REPO/issues/comments/ID -f body='…'`.
3. After that comment, merge at once with `gh pr merge NUMBER --squash`. If other open pull requests build on your branch, use `--merge` instead of `--squash`, or each of them conflicts with its own history.

If you push again after the review, ask for another look. If `main` moved and your branch conflicts, merge `origin/main` into it. Do not force a push to a branch that somebody else uses.

If you change what a saved state holds, raise its version, such as `CUT_VERSION` in [`gravity-aero`](../crates/aero/src/lib.rs). Take a number that neither `main` nor another open pull request uses. Otherwise two different layouts share one number, and a program could misread an old state instead of refusing it.

If the checks on `main` fail after your merge, fix that before you start something new. A red `main` does not stop other merges, but it hides the next fault.

## Keep out of the repository

It is public. Do not commit keys, private addresses, names or paths of someone's computer, agent names or task IDs, not even in messages. A picture, sound or model needs its source and licence in `tools/supply_chain/assets.json`. Large files, logs and trial output stay in `.local`, which git ignores.

## Report

When you finish, stop or get stuck, send the coordinator:

- branch, commit and pull request
- what works now, in one or two sentences
- the commands you ran and their results, including failures
- limits, and what the next agent should do first
- a picture, if players can see the change

Push before you report. Your machine can disappear, but the branch stays.
