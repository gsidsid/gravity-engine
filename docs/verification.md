# Checking a changing engine

Start from the [live desk](http://127.0.0.1:8794/#packages) or ask the local runner for its plan. This is a set of repeatable focused checks. Its status records what the local checkout has reproduced. It cannot grant specification acceptance or prove deployed capacity.

```sh
python3 tools/validation/suite.py
python3 tools/validation/suite.py --module flight --json
python3 tools/validation/suite.py --name native-flight --run
python3 tools/validation/suite.py --module berthing --run
python3 tools/validation/suite.py --tier database --run --stop
python3 tools/validation/suite.py --tier client --run --fresh
```

With no filters, `--run` runs missing checks across all four groups. Repeating a filter adds more choices for that field. Different fields must all match. For example, `--module cosmos --tier native` selects one Cargo package and excludes the database exercise. Unknown selectors and empty intersections fail. An unmapped module is always reported so new packages cannot silently disappear.

- **Native** runs one all-feature test package at a time with two Cargo jobs, one test thread and the workspace lockfile. The command prints ignored counts. PostgreSQL cases have separate recipes.
- **Database** creates a new private local PostgreSQL cluster for each integration executable using [disposable.sh](../apps/host/disposable.sh). Installs the schema and invokes the ignored tests, including writer replacement, replay and custody where those are implemented. Tests of the multiplayer server, the hosted world and the transport use optimized builds because they enforce real-time deadlines. The wrapper discards inherited connection settings. No live world is opened. So that a busy machine can pause them, most live tests that are not about pauses set `GRAVITY_TEST_STALL_MS=5000` or the same limit in code. The hosted world and the upgrade drill recover from short pauses instead. Without the setting the limit is 500 ms, and a public server refuses the setting.
- **Long** runs tests that would take minutes without optimization. They need no database.
- **Client** runs web unit tests, the integrated lab exercise and a native plus browser client check. The last builds the worker and server, verifies bindings, and runs a two-client test with its own database. Install both npm dependency sets, Chrome, the WebAssembly target, matching bindings generator and PostgreSQL before requesting that recipe. Run from a separate checkout if another contributor is changing generated bindings.

## Interrupted work

Before starting, the runner prints every selected check and those still pending. It streams actual test output, names the next checks, and prints an ending summary. Run the same command again after an interruption. One check can finish even if another fails. Use `--stop` to break after the first error.

The runner uses the latest [dashboard receipt](../tools/coverage/README.md) with the recipe's name. It checks the exact command hash, module scope, gate tags, source and dependency revisions, execution status and test count. A late change invalidates that check again at the end. A failed, zero-test or stale result cannot be hidden by an earlier pass. A deliberately different command needs its own name. Keep a private log under `.local` if you need the full output. The shared desk saves only summaries and digests.

```sh
python3 tools/validation/suite.py --json --require-current
python3 tools/validation/suite.py --run --fresh
python3 -m unittest tools.validation.test_suite
```

`--require-current` makes a read-only plan return nonzero with pending checks. `--fresh` repeats commands even if their receipts match. Cargo may reuse compiled artifacts. Use [CI](../CONTRIBUTING.md) to check a fresh candidate. Extended capacity measurements are independent of these checks.

## Adding a module

The [module generator](new-module.md) makes these registrations for you. For a manual registration, add the package under `crates` or `apps`, register the relevant external sources in [the revision map](../tools/coverage/coverage_sources.py) and add a named recipe to [suite.py](../tools/validation/suite.py). Use an explicit executable and `--ignored` only for the separated service checks. Cargo reports ignored tests as a pass, so a test in the last command above fails when a file with `#[ignore]` tests has no database or long recipe. If the package has no test target, supply a real rejecting probe. A successful compiler invocation by itself does not exercise the engine behavior. Link only the work packages this probe exercises. Run the recipe, then repeat the plan to check the new receipt.
