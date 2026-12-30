# Incremental WebAssembly worker measurements

The [runner](../tools/iteration/wasm.py) exercises a change to the actuator scheduling rule shared by native Rust and the actual browser worker. It runs the existing Bevy timer profile through a dedicated Chrome Web Worker with exact decimal microseconds. The window contains no gameplay, rendered scene, rendering adapter, live server or game database.

## Recorded run on 25 December 2026 UTC

**The three-lane 10× growth check failed.** All six p95 values met the absolute eight-second target. All 600 saves matched their planned outcomes, including 60 detected logic errors and 60 verified repairs. Every timed build regenerated only `gravity_timers` and `gravity_worker`. Each measured lane produced 50 different WASM binaries.

| Concurrent lanes | Unrelated volume | Saves | Median | First verdict p95 | Complete p95 | Maximum | Saves over 8 s |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Small | 50 | 1.449 s | 1.981 s | 1.982 s | 2.083 s | 0 |
| 1 | 1× | 50 | 1.330 s | 1.545 s | 1.546 s | 1.838 s | 0 |
| 1 | 10× | 50 | 1.588 s | 2.058 s | 2.059 s | 2.462 s | 0 |
| 3 | Small | 150 | 2.539 s | 4.501 s | 4.506 s | 5.066 s | 0 |
| 3 | 1× | 150 | 2.522 s | 3.328 s | 3.329 s | 3.582 s | 0 |
| 3 | 10× | 150 | 2.751 s | 6.107 s | **6.112 s** | 8.203 s | 3 |

The measured limits were 2.527 s for one lane and 5.683 s for three. The three-lane 10× p95 exceeded its limit by 0.429 s. All three individual misses occurred together in wave two of that run. Cargo took 6.808–6.857 s in that wave. The concurrent worktrees had independent targets but shared the local Cargo package cache.

The full run lasted 16 min 19 s on a 16 GiB Apple M2 using Rust 1.90.0, wasm-bindgen 0.2.105, Node 24.16.0 and Chrome 159. The two empty-target runs took 47.103 s and 99.437 s through the ordinary browser worker. All six reverse-order comparisons matched. Every lane rejected its delayed reply. The compile, missing-source, schema, feature and downstream diagnostics all detected their faults and recovered.

[Summary and controls](../evidence/iteration/wasm/wasm-matrix-c263145e5e11-psboxlbc/summary.json) · [Raw trials](../evidence/iteration/wasm/wasm-matrix-c263145e5e11-psboxlbc/trials.ndjson.gz) · [Published verdicts](../evidence/iteration/wasm/wasm-matrix-c263145e5e11-psboxlbc/events.ndjson.gz)

```sh
python3 tools/iteration/wasm.py --verify evidence/iteration/wasm/wasm-matrix-c263145e5e11-psboxlbc
```

This archive predates the flight sandbox. The original worker revision reproduced 600 checks and one timing miss. Newer worker sources produce `Measured source has changed` before comparison. Keep the original report for historical reference and measure the current build in a new directory.

## Reproduce locally

Run these commands from the Gravity Engine repository root. The eight-second target applies to the warm edit, including rebuilding the worker and generating bindings.

```sh
PYTHONPATH=tools/iteration python3 -B -m unittest -v wasm.test_matrix
python3 tools/iteration/wasm.py --preview
python3 tools/iteration/wasm.py
python3 tools/iteration/wasm.py --verify evidence/iteration/wasm/RUN_DIRECTORY
```

The first command runs six offline harness tests. It needs Python 3.11 or newer and Node. Live measurements also require the installed wasm32-unknown-unknown Rust target, cached locked dependencies, wasm-bindgen 0.2.105, the web package's Playwright installation and a local Chrome channel. The verifier uses Python only. It checks current source hashes, reconstructs each planned edit and recomputes the verdicts and distributions from both compressed archives. A changed source or missing control invalidates the check.

| Scope | Option |
| --- | --- |
| Six edits, a cancellation and diagnostic cases on a single unpadded worktree | `--preview` |
| One deliberately incorrect source change and an exit status of 1 | `--case 5` |
| The corresponding repair, with the same intended latency | `--case 6` |
| A subset on one or three workers | `--workers 1` or `--workers 3` |
| A subset at one unrelated population | `--factor 0`, `--factor 1` or `--factor 10` |
| Include a clean reversed replay in a subset | `--restart` |
| Place each new report in its own directory below a chosen parent | `--out DIR` |

Full reports go under `evidence/iteration/wasm`. Smaller runs default to `.local/iteration`. The runner checks free space before setup and before each edit. It reserves 512 MiB by default, in addition to an initial allowance for private build trees. Use `--reserve-mib` to retain more. Mutable Cargo output and generated packages live exclusively under a new `.local/iteration/wasm-build-*` directory removed at exit.

## What changes

The fixture uses the first request in [architecture/edits.json](../architecture/edits.json). Its epoch is 9,007,199,254,740,993 µs. The actuator draws ten units per microsecond from an initial supply of 10,000. An external loss removes 5,000 units at offset 20,200 µs. The simulation saves and restores the state at offset 20,499 µs.

A measured edit inserts a checked integer delay into the actual start calculation in [Request::build](../crates/timers/src/lib.rs). A correct 5 µs delay starts the actuator at 20,005 µs and depletes its remaining supply at 20,505 µs. Subtracting the delay by mistake moves the interruption to 20,495 µs, before the saved cut. The next save repairs the expression. Each lane changes the Rust source 50 times, with 40 ordinary passes, five faulty changes and five repairs. Each change must have its own source and WASM digest.

The browser sends the complete observation back to the runner. The [independent integral timer](../tools/timer.mjs) receives the intended shifted command. A separate closed-form check reconstructs the exact timestamp, ordered events, mode and remaining balance. A deliberate failure counts as a successful detection only when the worker returns the precise erroneous observation and the independent assertion rejects it. A compiler failure or an arbitrary wrong answer cannot satisfy a measured edit.

## Execution and controls

- **Cold and unchanged runs.** Copy the workspace's manifests, lock and Rust sources. Build the default worker library in an empty target. Generate web bindings and run the [ordinary standalone browser command](../apps/web/scripts/worker.mjs) against the private package. Then confirm that the identical build recompiles no units.
- **Fixed dependency set.** Clone the workspace and target for each lane. On macOS the clone uses copy-on-write. Each lane has a private target, worktree, port, browser context and output. Each group shares a single Chrome process. Compile offline with one Cargo job and one Rayon thread per lane at nice increment 12. Separate the first job on each copy from the warm measurements.
- **Unrelated growth.** Generate and index the [volume fixture](../tools/iteration/volume.py) before warm-up. At 1× each worktree contains 10,000 additional definitions, 1,000 indexed asset references, 100 test groups and a separate 5,000-object dormant world. At 10× each count is ten times larger. The report separates generation and indexing time.
- **Warm edits.** Start the timer before writing the source. Run Cargo, link the worker, regenerate JS and WASM, and run one conformance case in a fresh module Web Worker. Lanes synchronize only at the start of each save group. Each group of three must overlap in wall time. Rotating the block order preserves every failure/repair pair.
- **Freshness.** Check the tool and source identity, Cargo graph, explicit Rust dependencies, request bytes, worker generation, request ID, generated JS and WASM digests. Only the timer and worker units may rebuild. Repeat source and generated-package checks after receiving the observation. Publish the first verdict, write the private receipt, then time completion after cleanup.
- **Faults.** After each group, hold an actual computed worker reply. Cancel it, install a newer build, then release the old reply through the normal acceptance check. Separately introduce a Rust type error, rename the worker library, omit a required request field, change the runtime checkpoint version, switch the serde_json/raw_value feature and restore each one. A fresh Node test demonstrates a legacy consumer failing when the local rule passes, then recovering with the old rule.
- **Fresh replay.** Remove all disposable targets. Start a clean build on the faulty revision in a new worktree and repeat the ordinary browser case. Start new browser and worker processes and replay six saved changes in reverse order. Their revisions, observations and verdicts must match the first run.

The warm distributions include all 50 measured saves per lane. A group of three contributes 150 samples. The target is p95 ≤ 8,000 ms. At the same worker count, each padded p95 must also be ≤ 1.25 × the small p95 + 50 ms. A single slow sample remains in the archive and in the miss count. Setup and dedicated fault probes stay outside these distributions.

## Reading the evidence

The summary contains the tested machine configuration, tool versions, selected source digests, first invocation, unchanged builds, indexed volumes, timing stages, individual lanes, diagnostics and replay. The two gzip archives preserve every trial and published verdict. The event stream includes first verdict latency. Total time includes reporting and package cleanup.

File metrics cover the harness's explicit inputs, dep-info, known Cargo artifacts, generated files and a private receipt. Some categories overlap, including the linked artifact and Cargo output. The Python controller rejects direct reads of the padded catalog during a timed wave. Rust dep-info must name exactly the worker, runtime and timer sources. These checks do not trace every OS or compiler filesystem access. Memory counts cover the highest child-process RSS reported by the platform timer, a Node RSS sample and the worker's WASM memory. They exclude aggregate Chrome and GPU allocations. A single lane still shares the host with other processes. The measured closure is the timer worker. Larger optional features require separate measurements.

## How to distinguish volume from timing drift

The 10× three-lane run came first among the parallel runs. Within those same worktrees, the median went from 5.220 s in waves 1–8 to 2.116 s in waves 43–50. Cargo p95 went from 6.841 s to 1.813 s. Cargo printed 71 and 72 lock notices respectively. The notices establish that waits occurred. They do not measure the length of each wait. The data cannot distinguish host contention, tool warm-up and source order as causes of the change. All samples remain in the result above.

For a second independent comparison, prepare all nine worktrees and their indexes before measuring. Keep three compilers active at most. Use the same 50-edit plan per lane across sizes. Divide it into the following six blocks. Each letter runs the stated number of saves per lane in three concurrent worktrees. A is the small checkout, B is 1×, and C is 10×.

| Saves per lane | Count | Size order |
| --- | ---: | --- |
| 1–8 | 8 | A → B → C |
| 9–16 | 8 | B → C → A |
| 17–24 | 8 | C → A → B |
| 25–33 | 9 | A → C → B |
| 34–42 | 9 | C → B → A |
| 43–50 | 8 | B → A → C |

Each size occupies each position for 16 or 17 saves per lane. Each ordered pair of sizes appears twice inside the blocks. The cut points leave every fault paired with its repair. Keep each block's first save, all over-budget cases and each late rejection. Report all 450 saves using the same absolute and growth thresholds. Compare the same save across sizes within each block as a secondary timing diagnostic. Because all three lanes in a wave can stall together, treat a wave as a group when estimating variability. This is a proposed follow-up. The recorded matrix ran each size continuously.
