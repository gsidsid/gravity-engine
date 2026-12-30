# Browser edit measurements

Run from the project root after `npm ci --prefix apps/web`. Use the pinned Node version and installed Chrome channel. This probe needs no native build, host, WebAssembly, database service or public network. The actual GLB and the browser client modules come from the worktree.

```sh
node tools/iteration/browser.mjs --preview
node tools/iteration/browser.mjs
node tools/iteration/browser/verify.mjs evidence/iteration/browser/RUN_DIRECTORY
```

The preview uses eight edits per path and one unpadded worktree under `.local/iteration/browser`. The full run writes a unique folder under `evidence/iteration/browser`. `--out DIR` changes the parent. `--workers 1|3` and `--factor 0|1|10` select subsets. `--restart` adds a clean restart to a subset. The verifier requires a full matrix, recomputes the source fingerprint and checks the two compressed event and trial archives against the edited source expressions, observed values, pixel digests and timing limits.

## What changes

Both checks write TypeScript to disk and use Vite's ordinary module updates. The trial starts before the write. The first verdict includes the watch, transform, browser computation, reply and direct source hash check. Completion includes a private verdict file plus verification that exactly one module was transformed and served, with no directory scans under the worktree and no GLB fetch, mesh creation, geometry creation or shader compilation during the measurement.

- **Instrument.** A new immutable observation at a fixed microsecond instant feeds a registered DOM instrument. The edit changes a millikelvin calibration. A bad edit reverses the calibration sign. The next edit repairs the expression. The result is read back from the laid-out output element.
- **Camera.** A fresh Babylon ArcRotateCamera applies an edited radius to a cached, digest-pinned relay model. A bad edit adds two metres. Each trial clears and renders, picks the stable entity ID and reads all 384 × 256 RGBA pixels through the flight WebGPU device, normalizing channel order on BGRA canvases. The pixel SHA-256 must match an independently selected reference radius rendered during setup on the same display stack. All radii must have distinct images. A failure must produce the exact predicted incorrect image. The following edit must produce the correct one.

Each lane has a separate Node/Vite process, port, browser context, private source tree, output and mutable cache. The workers share one browser process and the installed immutable dependency tree. Each lane caps Rayon and Go workers at one and uses two libuv threads. After a warm-up barrier, lanes edit concurrently. Lanes alternate the first path, and the runner rotates and reverses blocks while preserving each fault/repair pair. Setup includes a single type check, actual GLB build, fresh Vite dependency optimization and per-lane reference renders. Timings record those separately from the warm trials.

The [shared volume generator](../volume.py) prepares the full generated population inside each Vite root before startup. The 1× case has 10,000 definitions, 1,000 asset references, 100 independent test groups and a separate 5,000-object dormant world. The 10× case scales every count tenfold. Index creation, files and bytes are recorded per lane. No request asks the browser to open this unrelated data.

After each cell the harness holds a real browser response, supersedes it, releases it and verifies rejection. It also changes and repairs a transitive calibration dependency while the immediate parent stays byte-identical. Finally a fresh browser, Vite process and cache repeat 16 edits in reversed path order. Matching source hashes must produce matching values, verdicts and images.

## Interpreting the result

The full matrix has 1,200 timed edits, including 120 introduced failures and 120 repairs. Each window of 50 edits on a path has 40 ordinary passes, five introduced failures and five repairs. A predicted failure is successful only when the independent assertion detects the incorrect output. Any other answer fails the run. The 16 restart comparisons and post-measurement fault probes are excluded from the main percentiles.

A cell combines all measured lane samples for each path. The goal is 2,000 ms p95 for an instrument and 3,000 ms p95 for a camera edit. Each padded p95 must also be at most 1.25 times the matching unpadded p95 plus 50 ms. Inspect each lane separately for contention. The summary records system load, free memory, process CPU, RSS and periodic browser heap samples. A single lane means no competing lane from this benchmark. Other work on the host may still be active.

The file meter observes Node readFile, writeFileSync, directory and selected metadata calls under the private worktree. It also counts Vite transforms and HTTP body bytes. Scope excludes kernel-level I/O, FSEvents internals, WebSocket headers, npm package reads outside the tree and driver memory. GPU readback byte counts are separate. The result is specific to this test closure, real asset, browser and graphics backend. A larger actual dependency closure, the full game and other machines require separate measurement.
