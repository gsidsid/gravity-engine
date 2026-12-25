# Gravity Engine desk

Run `./gravity desk --open` at the project root. Python 3.11 or later is enough for a live view. The desk listens on loopback, reuses an existing instance for this workspace and can use a separate port for another checkout. Ctrl+C stops a server started in that terminal. It does not start a game server.

- **Modules** discovers packages in `crates/*` and `apps/*` on each refresh. Select a tile to see the source path, revision, recent checks, users and dependencies. New packages initially appear in Other. Update the groups in `desk.js` and the package links in `coverage_map.json` to place them.
- **Work packages** reads acceptance text and dependencies from `work/packages.json`. G01 through G26 span seven gates. Each badge uses checks explicitly tagged to that package, while the smaller boxes show the current state of linked modules in the same order as the detail pane. Follow the dependency links in either direction. The review prompt is a reminder of what to verify.
- **[Checks](http://127.0.0.1:8794/#verification)** shows the [repeatable verification plan](../../docs/verification.md). Filter by module or result, then select a check to see its latest receipt, underlying command and exact rerun command. Copying never runs a check. A new checkout starts with pending checks until local evidence is recorded.
- **Requirements** is an editable private tree. Select **New requirement**, type a title and press Enter to add a sibling or Ctrl/⌘ + Enter for a child. The plus beside a row adds a child there. Move a whole branch with the four controls under the notes. Link any number of relevant packages or modules, up to 64 per entry. A selection in either coverage view offers **Add requirement** with that link already set.
- **Tasks** lets contributors pick up a scoped assignment or hand it off for independent review. See the [shared board guide](../../docs/tasks.md). Private tasks are available only on the live desk and through the CLI.

## Keep notes private

The live server saves to `.local/requirements/tree.json` and preserves the previous 96 versions in `.local/requirements/history/`. An edit in another session can produce a conflict. Export the unsaved draft to JSON before reloading the other version. Import replaces the current tree after confirmation. Undo is in-memory and also restores removed branches. The server validates unique IDs, 4,096 nodes, 32 levels, 240 characters per title, 32,768 per note and a 4 MiB request limit.

For read-only access, run `./gravity requirements --json` or filter with `./gravity requirements --status active --link flight`. Keep exports out of evidence. The snapshot generator never reads the requirements store.

A portable `evidence/progress/index.html` includes the last generated coverage data. Open it directly for offline inspection. Its tree uses browser storage associated with that file and browser. Export the JSON before moving the file, then import it into the live desk. Browser privacy settings can disable this storage. For the persistent shared tree, use the loopback desk.

## Record evidence

The plan uses the runner's verdict for each latest named receipt. An updated command, scope or source requires a rerun. A failed or empty test suite counts as failed. A different focused check can still provide useful module evidence. Work package approval is a separate review.

A check is a specific local command against a named source scope. Use a distinct name for each test suite, target and meaningful feature combination.

```sh
python3 tools/coverage/dashboard.py check --module composition --name plugins --gates G04,G06 -- cargo test --locked --release -p gravity-composition --test plugins
python3 tools/coverage/dashboard.py check --module store --name store-postgres --gates G18 -- apps/host/disposable.sh cargo test --locked --release -p gravity-store --test store -- --ignored
python3 tools/coverage/dashboard.py check --module web --name client-web --gates G16,G17 -- npm test --prefix apps/web
python3 tools/coverage/dashboard.py inventory
```

The wrapper runs the command from the project root and streams output. It saves test counts, elapsed time, module stamps, exit code and hashes of the command and combined output in `evidence/progress/checks/`. The raw command and logs are excluded. A source change during a check invalidates it. Use commas for multiple modules and link a package only if the recorded check exercises that contract. Multi-module counts are totals for the command.

New receipts count the standard Rust test summary, Node's TAP and spec summaries (including through npm), and Python `unittest` summaries. Cancelled Node tests, Python errors and unexpected successes count as failures. Skipped tests, TODOs and expected failures count as ignored. Python reports cases run and individual subtest failures separately, so the number of passed cases is a conservative estimate when a case has multiple failing subtests.

A recognized run with no passed or failed tests is `empty` and returns a nonzero exit code. This includes skipped-only suites. Multiple groups count together, so an empty Rust doctest group can accompany passing unit tests. Cargo test commands require a matching test even when no summary appears. Other commands without a recognized summary use their exit code. A zero count on those checks or on older receipts provides no test total. Re-run a suite to record its counts.

| Badge | Interpretation |
| --- | --- |
| Current | At least one latest named check passed against the current source closure. |
| Failed | A latest named command failed on current inputs or reported an empty test run. This takes priority over a different passing check. |
| Recheck | Receipts exist, but none matches the current source or the inputs changed mid-run. |
| Prior files | Linked local evidence exists without a directly scoped receipt. |
| Source only | A substantive source file exists but the desk has no linked check. |
| No source | No substantial implementation file was discovered for the selection. |

These counts measure evidence coverage. They do not estimate line coverage, feature completeness or release acceptance. Inspect the actual receipts. Older runs remain on disk, with up to 2,048 recent receipts scanned and 500 exposed in the browser. The revision covers recognized source files, local dependency closure, configured example paths, Cargo resolver inputs and reachable lock entries. Toolchain, machine, external data and commands are separate variables. A module with optional dependencies may need rechecking even when the changed feature was disabled.

### When a check becomes stale

Each owner keeps all of its test sources in its own revision. A conventional Cargo library can omit independently compiled `tests/*.rs` and `tests/*/main.rs` from the stamp supplied to dependents. A test edit in such a library requires another check of that package. Changes to library code, manifests, fixtures or reachable lock entries continue to affect downstream revisions. A check naming several modules still needs every named owner to match.

The inventory shows `source` for the owner, `dependency_source` for consumers, and `standalone_tests` for the number of omitted files. Build scripts, indirect imports, custom targets and uncertain layouts retain broader inputs. A failed scan prevents a current result. The dashboard reads the files directly without running Cargo. The separate `./gravity check --affected` command remains a conservative package-level impact preview.

Literal Rust includes, path attributes and explicit target paths are tracked inside the workspace. Register dynamic external fixtures and tools in `EXTRAS` in `coverage_sources.py`. Keep authoring inputs and profiles there when adding a new module. The scan does not execute arbitrary build scripts to discover their runtime reads. Use a narrowly named check for each feature set and tool invocation.

The versioned fingerprint changed with this scope rule. Prior receipts retain their original contents. Rerun checks against the new scope to establish current evidence.

## Optional load history

Extended soaks were skipped by request. They are outside the verification plan. When prior samples exist, **Optional load history** beside Modules or Work packages shows three 30-minute trials, a four-hour reconnect run and an 8.5-hour soak. Select a row for timing and replay details. Hover over its build ID for the full source digest. Rows can come from different frozen builds. Compare the IDs before combining any results.

- **Progress** uses measured simulation ticks at 60 Hz. It excludes warm-up (30 seconds by default), the two-second drain and any additional wall time spent on clock holds. An active sample describes just the latest interval. The complete measurement window and the later replay have separate states.
- **Replayed** counts reconciled summaries for the planned duration. The desk checks the measured step count, replay and database ticks, command and event counts, deliveries, empty queue and durable commit settings. A replay can miss the timing targets.
- **p99 targets** require simulation under 12 ms and committed lag under 100 ms over the full window. Expand the ticks and build row to see each margin and the peak lag. Missing samples or conflicting flags leave the target result unknown. A p99 result alone does not establish uninterrupted real-time progress or bounded resource use.
- **Opt-in holds** pause simulation while wall time advances. During a run, the count and elapsed hold time cover observed records. A final pacing summary supplies the total. Only an explicit, consistent zero-hold summary earns the uninterrupted label. Older summaries can lack this measurement.
- **Safety stops** lists interrupted attempts separately. A timestamp is the start time in UTC. A last sample gives only a lower bound on progress when the stop tick is unknown. Select a stopped row or expand the list and follow an evidence link. The short stall recovery test has its own disclosure. Neither stopped attempts nor the recovery check change the five-run total.

The adapter reads only the five benchmark locations `.local/live-{1,2,3}`, `.local/churn`, `.local/overnight` and their matching launch logs. A fresh local attempt takes precedence over a packaged summary. For portable evidence, use `evidence/world/NAME.json` or `evidence/world/NAME/summary.json` and `evidence/world/stall-recovery.json`. Keep credentials, raw paths and logs private.

Preserve sanitized stopped attempts as `evidence/world/paused-3.json`, `paused-3b.json`, `paused-churn.json`, `paused-churn-b.json` and so on. The desk accepts the trial number, `churn` or `overnight` with an optional single lowercase letter and optional hyphen. Records need `status` set to `paused` and a timezone-qualified `started`. Optional fields include a SHA-256 `source`, `stop_tick`, `last_full_sample.tick` or a final `samples` entry, and `pacing.holds` and `pacing.held_s`. The same start instant is counted once per trial. Public load summaries and pause files are limited to 512 KiB each. The live reader takes up to 4,096 trailing records from a stream up to 8 MiB. Exported progress contains selected numbers and identifiers, never raw runtime messages.

## Refresh and verify

Progress refreshes every 30 seconds while the live page is visible. The refresh button requests an immediate update. Open diagnostics remain expanded across updates. After changing a Python adapter, restart the desk from its owning terminal and reload the page. Static copies need regeneration to pick up new results or code.

```sh
python3 tools/coverage/dashboard.py
node tools/coverage/preview.mjs
python3 tools/coverage/test_coverage.py
python3 tools/coverage/test_coverage.py --workspace
python3 tools/coverage/test_coverage.py --browser
python3 tools/coverage/verify.py
```

The first two commands publish the local HTML, JSON and screenshots. Browser checks use Chrome and the existing `apps/web` npm dependencies. The `test_coverage.py` commands use temporary fixtures or read-only workspace inputs without writing evidence. The workspace variant simulates a new spatial test and a library edit in memory and compares affected revisions. The browser variant tests the load panel on a disposable desk and an offline snapshot at five widths, including a reconciled replay with a timing miss, an interrupted trial and a page refresh. The last command regenerates the report and exercises a disposable requirements tree, conflict handling, file import and export, mobile width and offline persistence. Its `example-tree.png` contains synthetic examples created only during the test.
