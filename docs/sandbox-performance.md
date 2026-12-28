# Why slow WebGL flight can get slower

These measurements predate the [new fast-flight schedule](sandbox-flight-reflections.md). Use `&flightProbes=classic` on the current hybrid renderer to restore the original timing.

A low pass over the forest can enter a feedback loop. A long frame moves the camera far enough to trigger a complete reflection refresh. That refresh can nearly double the rendering work and make the next frame late as well. Low flight also has an expensive primary view even when there is no refresh. Switching graphics APIs alone would keep both sources of work.

Start with a frame budget. The reported 4–10 FPS means 100–250 ms per frame. At 30 FPS the budget is 33.3 ms. Even halving a 150 ms frame only gets to 13.3 FPS. Identify what starts a slowdown separately from what sustains it. The tests below establish a mechanism and real WebGL work. **The initial cause on the reported M1 remains unmeasured.**

## What the engine is doing

- [The flight loop](../apps/web/src/sandbox/view/scene.ts) limits the normal input step to 125 ms. At 535 m/s it takes 119.6 ms to move 64 m. Near the ground [the probe](../apps/web/src/sandbox/renderer/probeTravel.ts) cannot rely on its high-altitude prediction. A 125 ms stride can therefore cause an immediate six-face capture. Ten Hz gives 53.5 m per straight step, so this also explains why the jump rule alone cannot explain the entire reported range. A slower craft or stationary hangar needs a separate check.
- In [the same simulated low flight](sandbox-webgl.md), a 25-position, 8 Hz course triggered 21 full refreshes. A stationary course requested two faces at 22 positions. All of these are **simulated** steps. The browser is allowed to take as long as it needs to draw each pose.
- [The output budget](../apps/web/src/sandbox/optics/budget.ts) caps the canvas around 3.34 million pixels and enforces an internal floor of 60% per axis in discrete steps. At 2436 × 1370 the lowest step is already 1504 × 846, the starting step. A sustained slowdown therefore cannot reduce the internal grid further at this output. Reconstruction and glare are still tied to output size.
- Summing the 21 baseline lighting and postprocess target areas gives 12.08 million pixels here, versus 7.83 million at the [older Mac recording's](../evidence/sandbox/unified/motion.json) common 1920 × 1080 output and 1280 × 720 internal size. The [resolve, glare and film shader code](../apps/web/src/sandbox/light/passes.ts) represents approximately 107 million versus 66 million source-level texture reads for finite values before optional history reads. Compilers, caches and other work affect the hardware cost. These are neither measured bandwidth nor timing.
- [The flight predictor](../apps/web/src/sandbox.tsx) can request another atmospheric forecast 350 ms from the previous dispatch when active. It checks that the predictor is free. Slow forecasts can occupy a worker almost continuously without building up a queue. They can compete for CPU time, memory and power. They run separately from the render loop.

## Measured on the forest route

Reference revision `506121a`, release worker, production timing fixture, road packages disabled, forest seed 68341, Kestrel chase camera, 535 m/s, 24 steps at 8 Hz plus launch. The real scene rendered on Chromium 156, ANGLE OpenGL, Mesa llvmpipe. **This is a CPU software renderer at 352 × 198.** It makes per-vertex work expensive and the screen passes unusually cheap. Do not project these percentages or absolute times onto Apple silicon.

One run with rotating whole-stage queries averaged 3.42 million triangles on six-face frames, of which 1.90 million went to the cube. The detailed run below averaged 3.17 million on those frames, with 1.59 million in the cube. Streaming and asynchronous visibility change work between runs even with identical camera paths.

The detailed run completed 350 query intervals. Of 25 positions, 19 of 21 full captures and all four zero-face frames had complete results. No disjoint events or skipped queries occurred. The last two positions still had outstanding queries. The recorder now holds the finished scene briefly to poll pending results outside the measured route. The shares below divide sums over the same 19 complete captures. They do not add medians.

| WebGL interval | Share of the six-face time |
| --- | ---: |
| Reflection cube | 49.4% |
| Primary canopy, including reeds | 24.5% |
| Primary terrain, including contact | 15.7% |
| Main Kestrel alloy and ceramic material | 3.5% |
| Other work combined | 6.9% |

Intervals follow submission order. A region starts at a stage marker or immediately before its first draw and includes intervening state changes, uploads or clears until the next boundary. Fragment overdraw, vertex work and framebuffer cost are mixed. For instance the cube interval can contain setup of the main target. On the four zero-face poses, the primary canopy and terrain together consumed 72.7% of the intervals. That small sample has different poses and cannot serve as a matched control.

## Controlled omissions

After the candidate picture sequence, a diagnostic preloader repeated the first six fitted positions 13 times in the same loaded scene. Each block drew the first two positions normally, then measured positions 2–5. The experiment disabled one class of draws for four positions and reversed the order on the second round. Three ordinary control blocks bracketed the two rounds. This used whole-frame GPU queries with no pixel readback. Each percentage is averaged over ratios to the two bracketing controls at that same position. Lower means less time. A complete control is 100%.

| Draws suppressed | Samples | First order | Reverse order | Combined |
| --- | ---: | ---: | ---: | ---: |
| Reflection cube | 8 | 66.1% | 53.5% | 59.8% |
| Main canopy | 8 | 72.6% | 84.8% | 78.7% |
| Primary terrain | 8 | 81.8% | 80.7% | 81.3% |
| Kestrel hull | 8 | 91.5% | 103.2% | 97.3% |
| All draws | 8 | 1.9% | 3.1% | 2.5% |

Reflections had the largest effect in both orders. Skipping the hull changed direction between rounds, so it is a low priority for the forest. Skipping the canopy removed just **one instanced draw** per pose. That draw was more expensive here than the eleven hull draws together. Draw count alone misses this.

All 40 intervention frames requested six faces. Time continued across loops, so the sky, textures, temporal state and tile streaming could change. Control block means fell about 11% over the experiment. The reset to the first position is excluded from measurement. Each condition has only two blocks. Treat the results as a ranking in this scene. The effects cannot be added or converted to Mac FPS. Even omitting all draws retains other GL operations.

### Other scenes

- Orbit at 200 km, same viewport and speed. Across 13 positions the median was 40 draws and 192,364 triangles. A single cube contained just 72 triangles. Kestrel alloy and ceramic alone averaged 177,116 triangles but 14.2% of the sum of all measured intervals. A separate omission run confirmed 143 hull calls were suppressed. Different timing instrumentation and simultaneous background work rule out using its wall time as a speed comparison.
- Dustport C4, 1440 × 810 CSS at 2×. The draw-suppressed run covered 25 positions with median 1,160 draw requests and 6,032,480 triangles. No positions had scene warnings. The procedural planner supplied the roads. Even the five positions without cube draws averaged 5.68 million triangles.
- The opaque [Terminal • shell and glazing](../apps/web/src/sandbox/port/sheets.ts) material averaged **4.74 million triangles, 131,884 instances and 763 draws** per position, 77.8% of triangles and 66.5% of draws over the whole port route. This is a shared material, so the count does not identify the cost of glass alone. Compare `--gpu` with `--gpu --omit terminal` on `'dustport&stand=C4'`. If confirmed on hardware, break down [instance batches](../apps/web/src/sandbox/port/raise.ts) by mesh and distance before changing any geometry. The port measurement establishes workload only.

## Why counts change between trials

The [canopy order code](../apps/web/src/sandbox/genesis/order.ts) can draw whole stands when a more precise worker list is unavailable. Replaying the two selection algorithms offline reproduced the recorded instance counts on all 25 positions of the earlier Retina-sized forest control. When both the held and live reflection captures matched the same algorithm, counts agreed on all 13 such poses. Across the other 12 poses the net difference was 755,726 extra cards, exactly the previously unexplained 60,458 extra main-view triangles per pose after rounding. Worker readiness was inferred from counts. This is a reason to measure actual instance lists in a flight and avoid crediting every change in workload to the switch under test.

In the Retina control the mean was about 311,887 cards per frame, including 118,234 trees and 164,936 reeds. The revised [canopy vertex program](../apps/web/src/sandbox/genesis/farview.ts) shares the planted position already needed by each vertex. It also avoids reading replacement slots for species that never use them. At four vertices per tree this removes about 1.89 million repeated root evaluations per frame on that path, plus about 682,000 unnecessary plot lookups. These are source-level opportunities. A driver may already fold expressions or execute both sides of a branch.

## Other changes and checks

- The [terrain shader path](../apps/web/src/sandbox/land/groundPath.ts) reuses short, unique Babylon effect keys for identical vertex and fragment sources. Defines and engine options remain in the key. Rewriting a copied shader drops the tokens. All 13 tested source and option variants matched the prior shaders. A modeled 497-draw handoff in Babylon NullEngine took a median 13.94 → 3.81 ms for the first readiness checks in 20 alternating rounds. A warm revisit took 0.18 → 0.17 ms. This targets handoff CPU spikes.
- The [worker](../apps/web/src/sandbox/simulation/forecastInput.ts) serializes immutable airframe parts once. [Descent](../apps/worker/src/descent.rs) shares identical air and ground observations within an evaluation. The five separate airframe probes, endpoint checks, integration, contacts and forecast frequency are unchanged.

Two prebuilt release workers were replayed in Node v24.22.3, alternating the order and excluding warm-up. All 1,442 descent results within a forest plan matched byte for byte. The two complete worker implementations agreed on all 327 replies for resets, pilot inputs and forecasts across forest, marsh and orbit cases. In the initial contended run the full forecast got slower on average despite faster descent. The following isolated rerun paused the other tests.

| Mean thread CPU for one operation | Reference | Candidate |
| --- | ---: | ---: |
| Descent payloads for one forecast, 6 pairs | 906 ms | 759 ms |
| Complete 12 s forecast, 6 pairs | 1465 ms | 1188 ms |
| 125 ms pilot tick, 96 pairs | 17.8 ms | 15.3 ms |

The forecast still costs substantially more than the 350 ms dispatch interval on this host. These numbers do not measure main-thread blocking or M1 throughput.

## What the pictures establish

All 25 pairs of lossless images matched in fitted path, simulation time, camera, projection, sun and image dimensions. Mean absolute RGB difference was 1.08 levels out of 255. An average 0.22% of pixels differed by more than 16 levels in any channel. The largest mean difference was 2.06 at position 0. The central half-width and half-height averaged 1.48 levels. The mean difference of the frame-to-frame RGB changes was 1.44 levels.

The two histories started after 29 and 36 lighting frames with different jitter. Both runs flagged the same 12 positions for terrain below the requested detail level. Launch shows the forest, but the course climbs from 19 to 150 m clearance and much of the rest is hazy. The launch-to-climb change triggered a picture warning in both runs. Inspection found no major visual regression at this size. The evidence cannot certify fine detail, full-resolution movement or all biomes.

A separate WebGL 2 transform feedback comparison tested the assembled canopy vertex programs on Mesa llvmpipe and SwiftShader. It used synthetic textures with 65 kind codes, different plot states, two terrain extents and cameras, three layers and woodland on and off. Each driver returned bit-identical original and revised values for 64 components across 24,960 test vertices, including intentionally clipped cases. The assembled fragment program was byte-identical. The earlier [reflection parity evidence](sandbox-reflections.md) is a separate check. No density, view-distance, resolution or reflection-cadence reduction is enabled by these new changes.

## Verification

The production fixture built, TypeScript passed and 127 focused web tests and 21 native Rust tests passed. The PNGs and worker comparison use the runtime changes through `88dc932`. Replaying the recorded Dustport non-cube material rows against the new terminal filter isolated all 19,071 opaque terminal requests out of 23,854 non-cube requests, retaining the transparent ones. This last test checks classification only.

## Repeating on hardware

Follow [setup](../CONTRIBUTING.md#setup), then from the project root run the following with installed Chrome and a release worker. The evidence archive also includes a shell driver for the full control sequence.

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
export GRAVITY_BROWSER=chrome GRAVITY_PACKAGE_ROADS=0
node apps/web/scripts/renderer-fixture.mjs --timings --out .local/flight-dist
flight_test() {
  name=$1
  site=$2
  shift 2
  node apps/web/scripts/renderer-motion.mjs --dist .local/flight-dist \
    --out ".local/flight-$name" --telemetry --workload --camera chase \
    --width 1440 --dpr 2 --steps 24 --rate 8 --speed 535 "$@" "$site"
}
flight_test regions 'forest&flightProbes=classic' --pass-times
flight_test control 'forest&flightProbes=classic' --gpu
flight_test hold 'forest&flightProbes=classic' --gpu --freeze-probe
flight_test trees 'forest&flightProbes=classic' --gpu --omit canopy
flight_test ground 'forest&flightProbes=classic' --gpu --omit terrain
flight_test hull 'forest&flightProbes=classic' --gpu --omit hull
flight_test pixels 'forest&flightProbes=classic&flightPixels=921600' --gpu
flight_test scheduled forest --gpu
flight_test repeat 'forest&flightProbes=classic' --gpu
```

Run with the actual problem launch parameters as well. For a city use the production road packages. The fixture is Chromium with Metal requested on macOS. Safari needs a separate capture. Record the renderer, browser, power mode, display, view and speed. Reject software fallbacks. The detailed timer requires `EXT_disjoint_timer_query_webgl2`. On browsers without it, compare the ordinary controls' submission intervals. Use `--timings` in an additional run to split time between frame submissions into update, draw and gap time. None of these telemetry-only intervals measure display presentation. Check the [buffered visual run](sandbox-webgpu.md) for delivery.

`--pass-times` issues extra queries. Keep it separate from the whole-frame comparison. `--omit` skips matching draw calls during the route only and still counts requested draws. It leaves clears, uploads and CPU preparation, unlike `--freeze-probe` which removes reflection updates. Suppression changes later visibility and lighting. These intentionally incomplete images belong only to diagnostics. For a rendering change, [compare lossless plates](sandbox-reflections.md) and check movement and near-ground transitions at normal resolution. Use longer runs, alternate order and repeat each pair at least three times before accepting an improvement.

## What to prioritize

1. Compare classic and scheduled reflections on the affected Mac. Check both full-refresh cost and the number of refreshes, then inspect fast flight in motion. The frozen-cube diagnostic is only for isolating costs.
2. If close flight remains slow, compare primary canopy and terrain separately, including a stationary pass. Track fallback card counts and tile handoffs. Concentrate on eliminating invisible draw work before thinning vegetation.
3. If the smaller output wins with similar geometry counts, time resolve, glare and lighting at multiple internal and output sizes. Keep the high-quality output as the reference. If hardware GPU time is low during stutters, profile worker occupancy, scene updates and resource uploads.
4. Consider WebGPU for a measured problem such as GPU-side visibility or submission overhead. Translating all the same draws, vertices and pixels leaves most of this workload intact.
