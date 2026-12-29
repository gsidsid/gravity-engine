# Flight replay suite

Use this suite to compare the same camera trajectory on two builds. It times renderer submissions, including host and driver waits. The replay controls the craft and lens. It cannot establish display cadence, live physics speed or input latency.

## Prepare the runner

Use Node 24 and a foreground GPU browser. Keep one rendering page per machine. Prepare each checkout with its matching release WASM and web assets. From each repository root, with the sandbox toolchain installed, run

```sh
npm ci --prefix apps/web
GRAVITY_WASM_PROFILE=release tools/wasm.sh
npm run pack --prefix apps/web
```

Run all remaining commands from the study checkout's `apps/web`. Set `BASE_WEB` and `TRIAL_WEB` to the two absolute `apps/web` directories. Use the same fixture builder for both. Choose new output directories each time. The builder leaves existing files in place.

```sh
node_modules/.bin/playwright install chromium
S=scripts/flight-study
node scripts/renderer-fixture.mjs --matrix --root "$BASE_WEB" --out built-A
node scripts/renderer-fixture.mjs --matrix --root "$TRIAL_WEB" --out built-B
```

Keep the browser version, channel, viewport and power conditions fixed. Chromium is the default. Use `--channel chrome` for installed Chrome. Software rendering with `--software` can debug captures but cannot provide eligible timings. Preserve all raw directories, including failed starts.

## Plan a route

```sh
node "$S/suite-grid.mjs" plan core --trial built-B --suite smoke --lanes 2
node "$S/suite-grid.mjs" plan forest --trial built-B --levels 2.71 --select low-at2710-535,low-zoom-535 --rounds 2 --film 1
```

Planning prints page, pose, interval and PNG counts without launching a browser. The positional site list accepts comma-separated names, `core` for forest, dune, spaceport and dustport, or `all` for every site in [suite-plan.mjs](suite-plan.mjs). The separate `--suite` flag chooses coverage.

| Option | What it changes |
|---|---|
| `--suite smoke` | Ground launch and low follow, wide and zoom at 0, 100 and 535 m/s |
| `--suite core` | Default. Adds cockpit, close, far, overhead, reverse, drag, switching, orbit and return, plus selected high flights and Spaceport street views |
| `--suite full` | Adds ship-relative chase, chase zoom, middle distance, holds, braking, high zoom, cockpit and orbital transitions, and Spaceport street zoom and drag |
| `--levels 1.48,2.71,3.54` | Up to 32 distinct navigation levels from 1 to 4.64 with up to three decimals. Each adds a fixed view such as `low-at2710-100` |
| `--select low-follow-100,low-zoom-535` | Filter the planned cases in their original order. All selected IDs must exist at every requested site |
| `--steps 64 --warm 16` | Defaults. Use 8–160 intervals in multiples of eight and 4–160 warm frames. Each case includes pose zero |
| `--width 1280` | 320–3072 pixels wide. Height rounds to 9/16 of width. The default 1280 × 720 stays native. Larger displays can adapt internal resolution |

Follow tracks the route bearing. Chase follows ship attitude. Chase zoom uses the same stops as zoom. Launch and space keep the initial state frozen, including its source velocity. Use the surveyed low cases at 0 m/s for a stationary ship. The two moving speeds represent a normal flight proxy and a fast stress case. Neither is an observed player average or a vehicle limit.

The space mission `raise` uses its own stationary `space-*` views. A level specifies a navigation setting. Check the recorded range, field of view and eye position for its actual effect. Level 2 follows the craft and level 3 reaches 5.8 km. The supplied trajectories cover scripted angles and turns.

Moving cases sample a common surveyed path at 30 poses per scripted second. At rest the simulation clock stays fixed while the camera can still move. Changing the step count changes the distance flown and the rate of a scripted zoom. For more evidence keep the steps fixed and repeat the course.

## Compare two builds

First screen a small selection. Omit `--trial` for a single-build baseline. Set `--trial built-A` against `built-A` to measure false signals from repeat noise. For a candidate, the following pair of recordings uses 16 fresh browser launches and saves 528 screenshots.

```sh
set -- --trial built-B --headed --select low-follow-100,low-zoom-535 --steps 32 --rounds 2
node "$S/suite.mjs" built-A forest timing "$@"
node "$S/suite-report.mjs" timing
node "$S/suite-board.mjs" timing --out board.html
node "$S/suite-motion.mjs" timing
node "$S/suite.mjs" built-A forest pictures "$@" --film 1
node "$S/suite-qualify.mjs" timing pictures --out review --strict
```

Each round starts fresh browsers in A, B, B, A order. `--reverse` uses B, A, A, B. Adjacent pairs test both launch orders. `--rounds` accepts 1–12. Within one browser, `--passes` accepts 1–8 traversals and reverses case order every other pass. These revisit warm assets and remain separate results. Two passes cannot substitute for two independent rounds.

Run timing and film serially on the same host. Match both builds, scorer revision, browser, schedule, steps and camera paths. Film aligns the temporal phase and reads final RGB. A stride of 1 records every pose. A stride of 8 records every eighth pose plus the endpoint and can miss a brief pop. For a standalone review use `node "$S/suite-film.mjs" pictures` and open `pictures/film/index.html`. Add `--baseline` for A-only film.

For a separate diagnostic capture add `--work` for submissions and samples queries or `--screen` for projected triangle bins too. Combine either with `--film 8` to choose the sampling stride. These runs never supply timings. Subpixel geometry can still matter, and a passing draw query does not establish final visibility.

## Shared machines

The default study has 115 smoke cases, 370 core cases and 572 full cases across 12 starting worlds and missions. A case holds a scripted trajectory and an actual camera. The 100 m/s case is a representative cruise test. The fast stress case uses 535 m/s. No player telemetry establishes a population mean or an absolute atmospheric limit. Retain high and low routes, stops, free rotation, cockpit, orbit, chase and continuous zoom as separate rows. Never pool FPS from different hardware.

Use a single rendering window on each GPU. On a shared machine record load, even if the guest seems idle. Start with the same build in both slots. Run a second, separate campaign for the change. These examples use fresh browsers but share one world across five cases in each browser.

```sh
set -- --headed --suite full --steps 48 --warm 22 \
  --select low-follow-0,low-follow-100,low-zoom-100,low-wide-535,low-zoom-535
node "$S/suite-repeat.mjs" built-A dune reference --trial built-A "$@" --rounds 2 --extra 1
node "$S/suite-repeat.mjs" built-A dune candidate --trial built-B "$@" --rounds 2 --extra 1
```

Read `strategy.json` before looking at results. It identifies the builds, scorer, planned observations, order and permitted extra launches. `repeat.md` and `repeat.json` show both raw and load-matched estimates. The adjacent frame-time index assigns each reference 100, then takes the geometric mean of trial time divided by reference time, with equal weight by order. An index of 80 means 20% less time per frame and 25% more throughput. The denominator is the same hardware, route, case and order block. It cannot predict the frame rate of a different computer. The independent unit is a launch, even when one launch submitted hundreds of frames.

A block always includes both orders. Successive blocks alternate ABBA and BAAB. Only observed load can request another full block. Spare blocks default to one and have a maximum of three. Missing counters, crashes, malformed measurements and incomplete scenery never earn a retry on their own. A failed launch invalidates all affected comparisons. A scene fault in any attempt withholds the case. Every attempt remains available. If the CPU-matched and all-attempt conclusions disagree, treat the result as sensitive to load. The label “within 5% in every pair” describes a finite sample, with at least two matched blocks and no detected tail veto. It cannot prove equivalence.

The optional `--capacity` flag records the following outside or alongside `suite.mjs` and live measurements. `suite-repeat.mjs` always enables it.

- Before a launch and once after all game pages close, seven fixed-work samples estimate available CPU time, scheduling and work outside the probe. The postflight check runs with the empty browser still open, ahead of the separate graphics test. This prevents a second user waiting for the browser to exit from distorting the reading. Before the browser opens, up to five bounded delays allow competing work to finish. A busy final sample still launches. The wait belongs to the harness and is separate from game startup.
- The replay draws a sample near the last warm frame and just after the final submission when the preceding observation is at least 140 ms old. The measured sweep never waits for a probe. CPU estimates weight samples by overlap. The pressure check also bounds the full range of CPU work that could fall within a partial interval, including unobserved time. An ambiguous range alone cannot qualify a launch or request another block. Retain both the original raw times and the reason for withholding.
- While Chrome runs, the observer queries aggregate Chromium process CPU time at approximately 600 ms intervals and reconciles it with system ticks and Node CPU time. CPU ms per frame can exceed wall time on multiple cores. The graphics process column measures its CPU use. CPU outside the harness includes operating-system work. Disappearing processes, large clock errors, uncertain ownership and late polls prevent attribution. A new service's cumulative CPU time bounds its possible contribution. The limits are 10% of capacity in any interval and 2% in the measured window. Both ends of this range must satisfy the paired load rule. Single-frame attribution from these samples is inappropriate.
- After closing the game page, a separate page checks a fixed CPU workload and three GPU workloads in the same browser. These diagnostics include driver waits. Another VM can compete for the same physical GPU without being visible in the guest's CPU accounting. No correction here can identify or cancel that competition.
- The pressure check requires load below 35%, differences between adjacent launches of at most ten percentage points before, during and after play, at most fifteen points of change between preflight and postflight, a CPU scheduling ratio of at least 0.9 and at most 1.5× variation in each probe rate across four starts. These are conservative diagnostic cutoffs, selected using exploratory controls. Keep raw pairs and the reasons for every exclusion.

For an optional calibration, run `suite.mjs` with `--capacity --rounds 3` using the same build in both slots. Keep the exact same schedule for the candidate. Then run `node "$S/suite-workload.mjs" timing --control calibration --out load-check`. Each entire control block is held out in turn. A predictor must lower median absolute log error by more than 20%, avoid worsening any held-out block mean or the maximum and avoid degrading any pair by more than a factor of 1.02. Extrapolation to an unobserved candidate load is forbidden. A modeled index is diagnostic only. Never divide FPS by CPU availability, or use the fitted value to overturn a raw outcome.

## Shared machines and clocks

On a Mac, run `node "$S/guest-attribution.mjs" setup.json --seconds 5` between setup steps to identify competing work. It groups CPU seconds by process category and records host ticks. It discards executable paths and process identifiers. For a pilot launch, `node "$S/idle-window.mjs" before.json 15` waits up to fifteen four-second observations for two consecutive windows below 12% total CPU occupancy. Use a new path before each launch. Always retain the observations and run even after expiry. Admission is separate from qualification.

The v4 CPU monitor for camera sweeps and native flights samples Chromium's monotonic timer three times before and three times after the measured sequence. Each read is bracketed by Node's monotonic clock. The six possible offset intervals must overlap and leave at most 8 ms of uncertainty across the entire interval. The CPU bounds include the remaining uncertainty at both ends. Wall-clock steps stay in the evidence. Neither timer is rescaled. A broken monotonic clock, changed page, absent evidence or lost GPU process withholds CPU qualification. Earlier measurements retain their original clock rules. Cold launches still use the original pressure protocol.

## Native pilot and controls

Keep this separate from the matched renderer path. One recording session has four independent launches on one machine. Generate a fresh UUID per block. It helps guard accidental mixing. It cannot prove that a VM had exclusive hardware.

```sh
session=$(node -e 'console.log(require("node:crypto").randomUUID())')
mkdir pilot
for run in 1-A 2-B 3-B 4-A
do
  node "$S/native-entry.mjs" "built-${run#*-}" forest "pilot/$run" \
    --headed --session "$session" --capacity --timeout 440000 || echo "Check $run"
done
set -- pilot/1-A pilot/2-B pilot/3-B pilot/4-A
node "$S/suite-live.mjs" pilot/measure.json "$@"
node "$S/suite-workload.mjs" --live "$@" --out pilot/pressure
```

For city flight use `city` with `--crosswind`. To measure a live departure, substitute `wall-route.mjs` with `dune` or `city` and `--modes live --seconds 12 --warm 27`. Use a new folder and session for each. Check browser focus, actual camera response, moving updates per second, distance, simulation speed, p95 and missed intervals. The onset of play follows warm-up. Read launch milestones separately. Compare paths at shared simulation time and keep the common duration. A build moving twice as far in a fixed wall window also requests different scenery. Use paired replay to isolate rendering. Keep foreground evidence, the raw input files, device identity and the build hashes with all failures.

## Read the results

- `score.json` and `score.md` preserve launch, warm-up and per-case metrics. The board accepts several score files or folders. Check p95, worst interval, fraction of elapsed time beyond the 30 Hz allowance and readiness recovery alongside average FPS.
- `motion.md` and `motion.json` split matched timings by increasing, decreasing or steady apparent scale using the actual projection and range. They report excess milliseconds per scripted second and the slowest 250 ms of scripted travel. Steady scale can include a turn. Keep first crossings and revisits separate.
- A timing signal needs consistent direction, a mean change of at least 1 ms and a ratio beyond both 1.05× and the worst repeat spread. Spread over 1.20× makes the comparison inconclusive. A faster mean with a tail regression can be `mixed`. Identical build content produces a `control` signal only. These are screening rules.
- `review/report.md`, `review/summary.json` and `review/film/index.html` combine fresh scores and registered images. Inspect the worst spatial and temporal crops. The film screen compares full frames, overlapping 8 × 8 and 16 × 16 patches and local edges against repeats. A clear result covers only the recorded views.
- Qualification needs distinct builds, at least two rounds, a faster timing screen, full matched film, ready scenery and no unresolved warnings or tail vetoes. More intervals over 100 ms, a severe hitch, higher p95 or over five percentage points more late time can veto a win.
- Screenshot readbacks give workers extra time. Review can trigger on a single pose if the same build differs between timing and film by at least half the larger count and at least 64 branches or 8,192 cards. A fourfold change in local ground spacing also triggers review. These counters alone cannot establish a visual change.

## Split across machines

```sh
node "$S/suite-grid.mjs" run built-A core lane1 --trial built-B --headed --suite smoke --lane 1/2
node "$S/suite-grid.mjs" run built-A core lane2 --trial built-B --headed --suite smoke --lane 2/2
node "$S/suite-grid.mjs" report lane1 lane2 --out combined
```

Give each runner one indexed lane and the same plan and build contents. Planning uses `--lanes N`, recording uses `--lane I/N`. By default a group holds one world. Optional `--size 6` limits the number of cases before passes per group while keeping each camera's speed sweep intact. Use zero or at least three. Choose at most 64 lanes and no more lanes than groups.

Open `combined/index.html` or `coverage.md`. A missing group or failed launch invalidates its comparison. Separate per-build availability shows clean launches, context losses and absolute targets only where all required repeats completed. Keep hosts separate. The 30 and 60 Hz screens require every tested repeat to meet the respective p95 budget and have no interval above 100 ms. For qualification use matching group folders containing `manifest.json` from separate timing and film lanes.

## Automation

| Command | Nonzero exit conditions beyond usage or file errors |
|---|---|
| `suite-repeat.mjs` | Missing or incomplete recordings, fewer matched blocks than requested or withheld cases |
| `suite-workload.mjs` | Missing launch observations, stale or invalid data or withheld cases. Check pressure status independently |
| `suite.mjs`, `suite-grid.mjs run` | Recording failure. Grid runs also check for invalid scores |
| `suite-report.mjs`, `suite-grid.mjs report` | Invalid cases. `--strict` also rejects review, slower and mixed cases. Strict grid reports additionally reject a changed scorer |
| `suite-motion.mjs` | No eligible matched cases or an invalid withheld case |
| `suite-film.mjs` | Invalid or changed images. Review still requires inspection |
| `suite-qualify.mjs` | Errors, invalid evidence, visual changes or regression risk. `--strict` requires every case to qualify. Use `--inspect` separately for historical inventories |

A successful score command can include inconclusive comparisons or miss both frame targets. Check `coverage.json` for absolute targets. Validate live responsiveness separately with `node "$S/suite-live.mjs" live.json A1 B1 B2 A2` on four compatible native-entry or live recordings in launch order. Read the JSON result even when the command succeeds.
