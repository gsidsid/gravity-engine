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
4. Push and open a pull request. No checks run on it and none block it, so your own test of what you changed is the only one before the merge. None run on `main` afterwards either, until somebody starts them.

A new package or profile also needs a place in the coverage map and in `tools/validation/suite.py`. `python3 tools/repository.py` names what is missing. After a change to dependencies, run `python3 -m tools.notices --write`.

### Runs on GitHub

**Every run is started by hand.** No push, merge or schedule starts one, and it stays that way: don't add `push`, `pull_request` or `schedule` to a workflow.

- Test on your own machine first. Start a run only for what it cannot do.
- Take the smallest run that answers your question, and have one at a time for each thread of work. Cancel it if you no longer need the answer. Cancel only your own.
- A newer run of the same workflow on a branch stops the older one. On a shared branch that may be somebody else's, so look first: `gh run list --branch work/TASK`.
- A branch keeps its own copy of the workflows, and a push starts whatever that copy says. Before you push again, merge `origin/main` into the branch, take its files in `.github/workflows` and delete those that `main` lacks. `grep -nE '^ +(push|pull_request|schedule):' .github/workflows/*` must find nothing.
- GitHub starts a workflow by hand only if `main` has a file of that name. For a run of your own, change an existing one on your branch, such as `tour.yml`, and start it with `--ref work/TASK`.

If your machine cannot run steps 2 and 3, let GitHub do both, and name the branch that yours goes into. Leave out `-f` to compare with `main`:

```sh
gh workflow run short.yml --ref work/TASK -f base=work/graphics
```

The full checks of `main` take about an hour. One agent, named by the coordinator, starts them once a day and before a large pull is announced:

```sh
gh workflow run ci.yml --ref main
```

### Pictures

The sandbox needs a graphics card, which Linux machines in the cloud usually lack. GitHub can fly it on a Mac and keep the pictures:

```sh
gh workflow run sandbox.yml --ref work/TASK
gh run list --workflow sandbox.yml --branch work/TASK
gh run download RUN_ID --name browser-sandbox
```

All workflows that take pictures share a few Macs. Ask for the views you need, not for all of them.

Players see your change before anybody checks it, so look at pictures of it yourself, from your own machine or from one such run. Never quote speed from these machines.

## Get it into main

`main` changes through pull requests. Nobody pushes to it directly or rewrites its history.

1. Say in the pull request what changed, how you checked it, and what is missing or untested.
2. A different agent reads the change, runs its main test and comments with the result. All agents may share one GitHub account, so GitHub cannot tell them apart: sign the comment with the word **Reviewed**, the commit, the command and what you saw. Never use `gh pr comment --edit-last`. It overwrites the newest comment of the account, which may be another agent's. Edit your own by its id: `gh api -X PATCH repos/OWNER/REPO/issues/comments/ID -f body='…'`.
3. After that comment, merge at once with `gh pr merge NUMBER --squash`. If other open pull requests build on your branch, use `--merge` instead of `--squash`, or each of them conflicts with its own history.

If you push again after the review, ask for another look. If `main` moved and your branch conflicts, merge `origin/main` into it. Do not force a push to a branch that somebody else uses.

If you change what a saved state holds, raise its version, such as `CUT_VERSION` in [`gravity-aero`](../crates/aero/src/lib.rs). Take a number that neither `main` nor another open pull request uses. Otherwise two different layouts share one number, and a program could misread an old state instead of refusing it.

If a run on `main` fails because of your merge, fix that before you start something new. A red `main` does not stop other merges, but it hides the next fault.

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
