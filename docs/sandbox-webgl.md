# Why a slow forest flight requests so many WebGL draws

These measurements predate the [new fast-flight schedule](sandbox-flight-reflections.md). Use `&flightProbes=classic` on the current hybrid renderer to restore the original timing.

For the follow-up with live WebGL region timings, repeated draw omissions, worker checks and matched gameplay pictures, see [Why slow WebGL flight can get slower](sandbox-performance.md).

For measurements after trimming terrain and testing a different reflection schedule, see [Testing reflection cuts in WebGL 2](sandbox-reflections.md). The baseline here predates those changes.

**Measure the reflection cube first in fast, low flight.** On a low forest replay at a nominal 8 Hz, the reflection system repeatedly treated normal forward travel as a jump. It requested another six views of terrain on 21 of 25 poses. That accounted for **10,677 of 15,131 draw calls** and **39.60 of 85.77 million triangles** across the route. This explains a source of extra work once the game is slow. It cannot establish what first pushed a Mac below 10 FPS or explain poor performance while stationary.

## How a single step changes the work

The [flight loop](../apps/web/src/sandbox/view/scene.ts) supplies at most 125 ms per tick to the pilot. At normal time scale, 535 m/s × 0.125 s = 66.875 m. The [reflection observer](../apps/web/src/sandbox/renderer/probeTravel.ts) requests an immediate refresh after **more than 64 m** unless it predicted the motion. Prediction requires at least 256 m clearance and at least four times the displacement. This safeguard protects nearby reflections after a real jump or turn. At 535 m/s the threshold is about 120 ms per step. At 400 m/s even the capped step covers only 50 m.

[Refreshing](../apps/web/src/sandbox/view/radiance.ts) builds a list of eligible meshes and asks for a new cube. Normally an observation of a large scene can [span three draws](../apps/web/src/sandbox/illumination/probe.ts) with two faces each, keeping the last complete cube visible. A jump bypasses the pending capture and interval checks. At this output width six 128 × 128 faces together cover only 98,304 texels, but each must submit its own terrain geometry. [Reflection LOD](../apps/web/src/sandbox/illumination/probeGrid.ts) already thins eligible interiors and preserves seams.

Three consecutive poses show the threshold. All three were at about 150 m clearance with no scene warnings. Distance is the change along the fitted course. The observer tests its own position in the terrain chart. The [route fitter](../apps/web/scripts/flight-paths.mjs) adjusts altitude and leg duration to maintain speed. Simulated intervals ranged from 117.8 to 153.1 ms. Only the first three exceeded 125 ms. The remaining 21 steps still triggered 18 full refreshes.

| Pose | Travel | Faces requested | Non-cube draws | Cube draws | Non-cube triangles | Cube triangles |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 9 | 64.12 m | 6 | 153 | 509 | 1,707,880 | 1,851,460 |
| 10 | 63.04 m | 0 | 161 | 0 | 1,874,244 | 0 |
| 11 | 64.27 m | 6 | 161 | 514 | 1,772,450 | 1,818,266 |

All 21 course steps over 64 m requested six faces. The three shorter steps and the initial pose requested none. On full-refresh poses the cube alone averaged **508 of 681 draws and 1.886 of 3.712 million triangles**. For attribution, the non-cube counts above come from the very same frames. Switching off the cube may also change what workers finish in time.

Ten poses (15–24) reported under-resolution terrain. Restricting the analysis to the other 15 leaves 13 six-face refreshes. Those 13 averaged 510 cube draws and 2.038 million cube triangles. This effect survives the coverage check.

### Test the trigger independently

A straight-line replay of the production decision function, without Babylon, returns the following counts. These are jump requests after the initial reset. Other events can request a capture in the game. The 4 Hz row assumes the render loop supplies one capped step per update. The [pilot](../apps/web/src/sandbox.tsx) can accumulate up to 200 ms while a worker is busy. [Active steering](../apps/web/src/sandbox/simulation/guidance.ts) can limit a step to 100 ms. A given display FPS does not uniquely determine displacement.

| Wall cadence | Modelled step | Distance | Jumps in 24 steps at 150 m | At 300 m |
| ---: | ---: | ---: | ---: | ---: |
| 30 Hz | 33.3 ms | 17.83 m | 0 | 0 |
| 10 Hz | 100 ms | 53.50 m | 0 | 0 |
| 9 Hz | 111.1 ms | 59.44 m | 0 | 0 |
| 8 Hz | 125 ms | 66.88 m | 24 | 1 |
| 4 Hz | 125 ms | 66.88 m | 24 | 1 |

```sh
node --input-type=module <<'JS'
import { probeTravel } from './apps/web/src/sandbox/renderer/probeTravel.ts'
for (const clearance of [150, 300]) for (const hz of [30, 10, 9, 8, 4]) {
  const step = probeTravel(), dt = Math.min(.125, 1 / hz)
  let jumps = 0
  for (let i = 0; i <= 24; i++) {
    const result = step(i * dt, { x: i * dt * 535, y: clearance, z: 0 }, clearance, i === 0)
    if (i && result.jump) jumps++
  }
  console.log({ clearance, hz, jumps })
}
JS
```

## Where the rest of the work comes from

Even after excluding every cube draw, the replay still averaged **178 draws and 1.847 million triangles** per frame. The main costs need different experiments.

| Work per frame, averaged over the 25 poses | Why it is there | What to measure |
| --- | --- | --- |
| 825,298 main-view terrain tile triangles across 118.4 draws | A full [64 × 64 grid](../apps/web/src/sandbox/land/tile.ts) and its skirt have 8,704 triangles. The [ground shader](../apps/web/src/sandbox/land/ground.ts) builds soil, rock, climate and plant detail. One of its procedural loops has up to 12 scales with footprint-dependent exits. | Keep the grids and depth, simplify their material, compare opaque GPU time. |
| 623,774 canopy triangles in **one** draw | [Tree cards](../apps/web/src/sandbox/land/stands.ts) share geometry. An average of 311,887 instances still need vertex work and foliage coverage tests. | Change only the [detail setting](../apps/web/src/sandbox/view/detail.ts) with fixture `--sharpness 0.333333`. Check density, silhouettes and popping. |
| 219,964 triangles for Kestrel alloy and ceramic | The chase camera still sees a detailed ship. | Check projected size and switch distant parts to simpler meshes if a matched view benefits. |
| 12.08 million target pixels across 21 baseline lighting and postprocess draws | At 2436 × 1370 output the internal floor is already 1504 × 846. Resolve, glare and film follow output size. | Try [the lower output cap](sandbox-webgpu.md#try-the-same-flight-with-less-work). Those target areas shrink to 4.76 million pixels. The cap also changes visible detail. |

The main contact patch adds another 31,457 triangles per frame on average. The reflection load is mostly terrain. Mountain tiles alone averaged 421.2 cube draws across **all** poses. At poses 1, 5 and 12 the contact patch added 786,432 cube triangles apiece, six copies of 131,072. Check whether conservative patch bounds can reject whole directions and whether a coarser reflected patch can preserve seams. Retain the main contact surface for landing.

### What changed in controlled runs

Each row covers 25 poses. Draws and triangles are arithmetic means per pose. The last two columns count poses. The three moving runs had identical fitted paths, focus points and camera positions. Worker completion can vary.

| Trial | Draws | Triangles | All six faces | Scene warnings |
| --- | ---: | ---: | ---: | ---: |
| Forest chase | 605 | 3,430,843 | 21 | 10 |
| Chase at 720p | 607 | 3,334,346 | 21 | 10 |
| Chase with cube held | 177 | 1,769,164 | 0 | 10 |
| Stationary at launch | 402 | 2,811,283 | 0 | 0 |

The smaller canvas reduced baseline full-screen target area by 61%, yet the geometry count fell only **2.8%**. All reflection decisions and warning positions matched. This comparison makes the output cap a useful pixel-cost test even when it changes very little of the geometry.

Holding the last complete cube for the entire route cut mean draw requests **70.8%** and requested triangles **48.4%**. The warning positions were unchanged. The control's within-frame split gives the cleaner estimate of work attributable directly to the cube, **46.2% of triangles**. The held run also had 77,831 fewer non-cube triangles per pose, mostly canopy (60,458). Asynchronous streaming makes this a sensitivity test. A proportional FPS improvement cannot be inferred.

**Even stationary flight can stay expensive.** With the craft held at the launch point and time advancing for three seconds, there were no full refreshes. After the first three poses, every remaining pose requested a pair of faces (22 of 25). At 125 ms steps a three-draw cycle spans enough time to start another observation on the very next draw. The cube averaged 722,444 triangles per frame over this run. The rest of the scene still requested 2.09 million triangles. This is the launch view, at lower altitude than most of the chase, so it tests the schedule and cannot isolate the cost of motion.

### Other suspects

* In the [archived Mac VM recording](../evidence/sandbox/unified/motion.json) at revision `34b561e2`, 3,667 of 3,971 frames across six 535 m/s runs were already at 1280 × 720 internally. GPU p95 was 24.6–28.0 ms while submission intervals reached 45.3–66.1 ms at p95. This recording includes capture and uses an earlier build. The two distributions cannot be subtracted. Check CPU work, queueing and gaps separately.
* Earlier [M1 terrain tests](https://github.com/gsidsid/gravity-engine/pull/316) found that changing a contact cutout saved tens of milliseconds in two views. Those changes already landed. [Later measurements](https://github.com/gsidsid/gravity-engine/pull/331) also found a ledge regression. Recheck terrain on each target scene.
* [Ocean updates](../apps/web/src/sandbox/ocean/cascades.ts) do more transforms per displayed frame when simulation steps skip 16 Hz wave samples. In an isolated warm Node 24 Linux x64 check, three visible ocean layers averaged 4.34 ms of thread CPU per step at 30 Hz, 11.23 at 10 Hz and 14.11 at 8 Hz. This used four alternating rounds of 48 samples, wind (15, −4), excluding texture uploads. The opening forest survey has zero of 353² knots at or below sea level plus two metres. The [shoreline check](../apps/web/src/sandbox/ocean/inView.ts) excludes sustained wave work there after rehearsal. Test this separately over open water.

## Repeat on the M1

Use the [project setup](../CONTRIBUTING.md#setup), a release worker, the same Chrome channel and one foreground run at a time. The fixture launches its own local preview. Keep the power mode, browser, display, camera and world fixed. The commands below use fixed waypoints so a faster condition cannot change the path by itself. They do not throttle the browser to 8 FPS.

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
export GRAVITY_PACKAGE_ROADS=0 GRAVITY_BROWSER=chrome
node apps/web/scripts/renderer-fixture.mjs --timings --out .local/webgl-normal
node apps/web/scripts/renderer-fixture.mjs --timings --flat-ground --out .local/webgl-flat

forest_trial() {
  name=$1
  fixture=$2
  site=$3
  shift 3
  node apps/web/scripts/renderer-motion.mjs --dist ".local/webgl-$fixture" \
    --out ".local/trial-$name" --telemetry --camera chase --width 1440 --dpr 2 \
    --speed 535 --rate 8 --steps 24 --seed 68341 "$@" "$site" \
    > ".local/trial-$name.jsonl"
}

forest_trial control normal forest --workload --timings
forest_trial held normal forest --workload --timings --freeze-probe
forest_trial flat flat forest --workload --timings
forest_trial cap normal 'forest&flightPixels=921600' --workload --timings
forest_trial counts normal forest --count-only
forest_trial held-counts normal forest --count-only --freeze-probe
forest_trial cap-counts normal 'forest&flightPixels=921600' --count-only
forest_trial stationary normal forest --count-only --profile hold
```

* **Control vs held** isolates ongoing observation updates. The fixture keeps the last completed cube, so reflections can go stale. Check `summary.frozenFrames` and that `summary.workload.byFaces` reports zero faces. Compare paired pose intervals and opaque time. If holding the cube recovers substantial time, test a bounded update rate for predictable low flight. Preserve immediate updates after real jumps and camera changes and near obstacles. Also test an interval measured from completion of the previous cycle while stationary. Inspect reflection lag and seams during turns before shipping.
* **Control vs flat** keeps vertex deformation, terrain cutouts, depth and reflected materials while replacing the primary terrain shading. It also changes inputs to later lighting passes. Check `summary.flatGround`, opaque time and whole-frame intervals. Reduced GPU time with similar geometry points toward shading cost. Neither diagnostic is a player setting.
* **Control vs cap** measures the practical gain from a smaller canvas and reduced output-dependent detail. Check foliage counts, terrain grid warnings, active size and lighting. **Stationary control** can use `--profile hold` on the same setup. If it is still slow while cube refreshes are infrequent, prioritize main-view shading, geometry and time outside the renderer.

Run each condition once to warm up, then alternate the order across at least three pairs with fresh names. The 25-pose test checks the workload threshold. With one query every ninth frame per region it is too short to estimate a GPU tail. For timing, use longer runs such as 270 steps, check for changed coverage and use the [real-time flight](sandbox-webgpu.md#record-a-moving-flight-on-the-m1) to check delivery. Also compare without counters and queries to estimate observer overhead. Record a separate picture run for quality.

### Read the measurements

* Check `summary.gpu.renderer`, timer support, missing and disjoint samples. Reject software renderers for speed claims. In `frames.json`, `work.groups` counts WebGL requests by stage, cube attachment and mesh material. `view` includes all non-cube work, including offscreen passes. `(no mesh)` covers direct draws. The legacy frame-level `draws` counter accumulates across frames. Use `work.draws` for per-frame totals.
* Compare `summary.delivery` with `summary.timings`. The latter pairs the longest submission interval with time before the current update and time from that update through submission. The gap includes the previous HUD and recorder, browser scheduling, the pilot tick and possible queue backpressure. The wall block can also include driver stalls. Neither is exclusive CPU time. A high `finish` wall time can include [after-render scenery assembly](../apps/web/src/sandbox/view/reveal.ts). Use Chrome Performance to inspect long main-thread tasks and worker replies.
* GPU samples rotate across the frame and eight stages. They can overlap CPU activity. Never add their percentiles. At 4–10 FPS the observed interval is 100–250 ms. A sustained 30 FPS requires 33.3 ms or less. Judge the intervention on end-to-end intervals, p95 stalls and coverage together.

## Measurement limits

The counts above used base `7e7f09b`, Linux Chromium 156, SwiftShader, a release worker, a separate production fixture with road packaging disabled, the default opening forest survey (alpine, world seed 2026), and the count-only commands above. Chromium used software WebGL with accelerated 2D canvas and GPU rasterization disabled. [Count-only mode](../apps/web/scripts/flight-workload.mjs) intercepts draw calls from launch, including instancing, and suppresses raster draws. It keeps scheduling, workers, shaders, bindings and most uploads active. It changes GPU backpressure and potentially worker readiness. Counts include repeated, clipped and hidden primitives before rasterization. They are neither visible triangle counts nor estimates of time saved.

A 21-pose orbit at 128 × 72 exercised live WebGL forwarding and all timing stages. The GL call count matched the Babylon per-frame deltas on all 21 poses. The count-only repeat had the same mean per-material mesh work and two fewer opaque non-mesh draws per pose on average. Both flagged incomplete lighting. A separate 30 Hz forest attempt timed out with only 22 of 46 poses recorded. It is excluded from the comparisons. A nine-pose count-only run exercised the flat shader and reflection hold together. It verified fixture operation only.

The cloud machine has no physical M1. The experiment identifies requested work, a trigger, and how to remove it in a diagnostic. The effect on M1 frame time and image quality remains open.
