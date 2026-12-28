# Gravel generation during flight and zoom

The surface requests a 192 × 192 RGBA map of small stones when the camera is within 300 m of the terrain. Each texel covers 3 m. The centre moves in 16-texel increments along each axis, and each terrain window can have one request outstanding. The whole map covers 576 m. A 48 m horizontal move repeats 33,792 of 36,864 texels.

## What can be shared

* `view/gravelMaps.ts` keeps 16 complete maps in each terrain crew, at most 2.25 MiB of retained pixel arrays plus bookkeeping. Cache hits complete after the current call stack. Each caller gets its own bytes. Requests for the same full serialized world and integer centre share one job across survey IDs. A worker has at most one gravel job in flight. Its own reply handler checks both coordinates and the original destination before delivering to the subscribers.
* A new paving recipe clears the crew's retained maps. Pending jobs can deliver to their original destinations, but cannot enter the new cache. Disposal releases the maps and cancels unsent callbacks. A different seed, day, station, chart or world produces another key.
* The Rust drawing worker keeps the previous 36 KiB coverage field for each immutable world that generated a map. A fresh terrain recipe replaces the Rust drawing survey, including its station caches. Shifted maps reuse overlapping alpha values at identical integer world texels. Every colour is recomputed. Soil is sampled in groups of eight and the lava choice depends on the new pixel index.
* The largest valid port centre is ±43,592. With an additional 191 texels, subtracting a centre at the other limit gives at most 87,375. The input guard rejects invalid coordinates before this signed 32-bit arithmetic. The lookup clips both axes independently before indexing.
* The disk shelf still assumes one reproducible terrain recipe for each world in a release. Its reader snapshots keys at worker creation. The dedicated writer can commit a new map without adding the name to an already-running reader's snapshot. For experiments changing terrain cuts under an identical key, start with a fresh browser context.

## Capture

Use an isolated runner with Node 24, the web dependencies, Chromium and the release packages. Run from `apps/web`. Keep a copy of the old `src/pkg` including its bindings before rebuilding the candidate. Use a fresh output directory for each fixture and run.

```sh
node --test scripts/flight-study/urban-queues.test.mjs tests/gravel-maps.test.mjs src/sandbox/view/crew.test.mjs src/sandbox/view/flight-crew.test.mjs
cargo test --release --locked -p gravity-worker --features trajectory,contact,surface --lib gravel_
cargo test --release --locked -p gravity-worker --features trajectory,contact,surface --lib drawing_survey_follows_stations_and_replaces_their_cuts
node scripts/renderer-fixture.mjs --root . --out artifacts/gravel-fixture
node scripts/flight-study/profile.mjs artifacts/gravel-fixture dune artifacts/gravel-zoom --queues --modes timed,zoom --width 480 --steps 24 --rate 6 --warm 8 --timeout 900
node scripts/flight-study/profile.mjs artifacts/gravel-fixture dune artifacts/gravel-fast --queues --modes timed --width 480 --steps 24 --speed 320 --rate 12 --warm 8 --timeout 900
```

Add `--software` to the profile commands on a Linux runner using SwiftShader. Both routes cover 640 m. The first follows a 160 m/s pass with a stationary zoom reversal. The second doubles the speed to exercise the survey lookahead. Check `timed.json` and `zoom.json` for route errors, insufficient clearance, camera height and survey changes. Route times describe these specific hosts and workloads.

## Replay

Use the candidate scripts on the reference build's recorded worker requests. A candidate trace omits the hits handled before posting to the worker. Those hits cannot be reconstructed from that trace alone.

```sh
node scripts/flight-study/urban-queues.mjs artifacts/gravel-zoom/queues.json
node scripts/flight-study/urban-queue-cost.mjs artifacts/gravel-zoom/queues.json artifacts/port-packages 3
node scripts/flight-study/urban-gravel.mjs artifacts/gravel-zoom/queues.json artifacts/gravel-fast/queues.json
node scripts/flight-study/urban-gravel-worker.mjs artifacts/pkg-before-gravel --climates
node scripts/flight-study/urban-gravel-worker.mjs artifacts/pkg-before-gravel artifacts/gravel-zoom/queues.json artifacts/gravel-fast/queues.json
```

* `urban-queues` observes worker messages, including startup and warm frames. It identifies a repeated post in the same window, a simultaneous request from another window, or an earlier window's completed request. It also distinguishes workshop cancellations before and after a reply. Drawing and paving orders exclude the dedicated startup library. Elapsed post-to-reply time can include queued work, browser storage and main-thread stalls.
* `urban-queue-cost` reports full generator time for keys seen in the log. It cannot determine whether an earlier disk hit or a worker cancellation avoided part or all of that work. The trace does not measure disk activity.
* `urban-gravel` runs both legs with the current WASM. It replays request and completion order using the actual crew cache, validating every delivered pixel against fresh generation. Use complete traces of a single wilderness chart without a paving recipe. To isolate complete-map retention, run this with the old WASM first.
* `urban-gravel-worker` compares two distinct WASM builds. The climate cases include signed offsets, diagonal shifts, a one-texel corner overlap, disjoint and repeated windows, three packaged ports, and rejection checks for open ocean and invalid coordinates. `changedRGB` counts colour changes within the overlap despite identical coverage. A zero count does not establish that copying colour is safe in other locations.
* The worker replay reports serial generator milliseconds for every request in the old build (`oldMs`), the subset left after crew retention using old code (`retainedMs`), and the same subset with overlap reuse (`newMs`). Each observed worker gets independent WASM state. Traces without worker IDs model a single worker and cannot establish actual overlap. New scheduling can change worker assignment and which positions are requested. Compare fresh browser runs as well.

## Interpretation

On a Linux dune capture, 17 of 32 original gravel requests repeated earlier positions during zoom. Fixed-order replay with complete-map reuse reduced generator work from 15.84 to 7.30 seconds and matched all 32 outputs. The faster pass matched 19 outputs and reduced serial work from 9.25 to 5.85 seconds. These are CPU measurements from a recorded submission sequence. The workers run concurrently with display and simulation. The figures cannot be subtracted from render time or converted to frame-rate gains.
