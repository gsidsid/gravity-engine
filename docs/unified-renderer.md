# Flight renderer and motion checks

Run [client setup](../CONTRIBUTING.md), then `./gravity sandbox --open` from the repository root. The sandbox and orbital lab both use [WebGPU](../apps/web/README.md#graphics-requirements). Use fresh production builds on the same adapter for comparisons. The studies below retain the renderer, revisions and hardware used for each original capture.

## What changed at the marsh

The camera was approaching a new local survey. The worker used the distance to that survey's centre to select roots, so the same patch of ground could gain trees or lose reeds in one draw. Water was already present behind the reeds. Reprojected colour also survived over rectangular groups of output pixels at bright edges.

Open the synchronized loops for [water through reeds at 239–240](../evidence/sandbox/unified/waterline-239-240.png) and [trees at 153–154](../evidence/sandbox/unified/trees-153-154.png). Each alternates two held draws at one second per draw for inspection. The labels identify the original and repaired builds. The waterline shows the same 606 × 109 area starting at output pixel (0, 346) in both builds, enlarged 3× without smoothing. All four captures use the original replay poses. The filenames in a fresh recording can differ because the workers finish asynchronously.

These are native pixels from matched draws at the two reported poses. The left image is the final draw using one survey. The right image is the first using its replacement. Select an image for its original size.

| Waterline, frames 239–240 | Previous survey | Next survey |
| --- | --- | --- |
| Original | ![Original bank before](../evidence/sandbox/unified/original-water-before.png) | ![Original bank after](../evidence/sandbox/unified/original-water-after.png) |
| Repaired | ![Repaired bank before](../evidence/sandbox/unified/repaired-water-before.png) | ![Repaired bank after](../evidence/sandbox/unified/repaired-water-after.png) |

| Trees, frames 153–154 | Previous survey | Next survey |
| --- | --- | --- |
| Original | ![Original trees before](../evidence/sandbox/unified/original-trees-before.png) | ![Original trees after](../evidence/sandbox/unified/original-trees-after.png) |
| Repaired | ![Repaired trees before](../evidence/sandbox/unified/repaired-trees-before.png) | ![Repaired trees after](../evidence/sandbox/unified/repaired-trees-after.png) |

* [Standing vegetation](../apps/web/src/sandbox/land/standing.ts) carries existing 384 m stands across overlapping surveys of the same chart. Previously unresolved roots join them in stable seed order. Their per-rank coverage survives interrupted transitions. A jump to another chart starts a new population.
* [Woods](../apps/web/src/sandbox/genesis/woods.ts) keeps the existing trunk and branch texture rows during the replacement. Keeping the positions alone still caused detailed branches to revert to silhouettes.
* [Temporal reconstruction](../apps/web/src/sandbox/light/passes.ts) computes continuous quadratic weights for the mean and variance of its existing nine samples. It rejects nonfinite input and guards the zero-weight case. Turning history off in a diagnostic removed square trails but caused shimmer.
* [The survey comparison](../apps/web/scripts/flight-paths.mjs) checks full-resolution RGB, the worst of 32 by 18 blocks, and new right angles aligned to the internal sampling grid. The corner check uses overlapping groups of four blocks. A straight edge or a stationary window does not by itself add new corners. This is a review signal. It can also flag legitimate newly exposed geometry.

The full output was 2436 × 1370 from a 1504 × 846 scene. The counts below use the larger 650 × 400 measurement regions. The images above are smaller lossless excerpts. A changed pixel has a mean absolute difference across RGB of at least 32 on a 0–255 scale. The corner column gives the highest **new** corner count in a region of the whole image.

| Pose in the original flight | Original `2a3e541d` | Repaired `34b561e2` | Repeat of repair | Peak corners, original / repair / repeat |
| --- | ---: | ---: | ---: | ---: |
| Trees | 9,271 | 115 | 64 | 8 / 2 / 2 |
| Water | 11,748 | 1,165 | 746 | 12 / 1 / 2 |

A separate moving recording changed survey at frames 86, 161 and 238. Worker completion time affects the frame numbers. The bottom-centre reflection still triggered image warnings around the third transition. Repeating that pose with the new centre changed 0.16% of the full image. Rebuilding with the previous centre changed 0.25%. Both runs flagged the reflection during subsequent motion. These results do not establish that every reflection or the amount of vegetation is correct.

## One path from orbit to the ground

The [lighting pipeline](../apps/web/src/sandbox/light/pipeline.ts) draws surface geometry into multiple attachments, uses traced lighting, shadow visibility and reflection probes, then reconstructs the display image. The engine keeps the lighting that supplied local shadow and indirect detail in the berth comparisons. Water, clouds, blowing snow, dust, warning lights and thruster effects are part of the scene. The [expanded cockpit chart](../apps/web/src/sandbox/presentation/index.ts) can present its own full-resolution canvas. The production path never depends on a test fixture.

The [detail rule](../apps/web/src/sandbox/view/detail.ts) uses the vertical field of view and output height. The current engineering scale is **2/3**. A 4-to-2 threshold in that measure corresponds to 6-to-3 output pixels. Internal resolution changes leave that decision alone. This rule governs participating detail chains. It does not guarantee that every requested asset is resident.

[Terrain](../apps/web/src/sandbox/land/tile.ts) adds 4 m and 2 m samples near the camera. The separate contact patch follows the ship. Ground and vegetation use the displayed surface during refinement. The [water patch](../apps/web/src/sandbox/renderer/contactWater.ts) uses the depth bytes of the same visible triangles. [Forecasts](../apps/web/src/sandbox/land/prediction.ts) account for direction and bounded turn rate. Terrain workers can continue across an overlapping survey while the next stands and lighting are assembled. The city skyline uses surveyed building geometry and coverage before detailed districts appear.

First uses of expensive contact, reflection and sandstone operations run during launch. Count that time separately. Deferring work past the first controllable frame can make a loading screen look faster while making the first turn worse.

## Measured flight delivery

[Machine-readable observations](../evidence/sandbox/unified/motion.json) cover 4,999 pictures on `34b561e2`. The host was a Daytona Apple Silicon virtual Mac with Chromium 161 using ANGLE Metal. These were synthetic camera routes in the production renderer. They include diagnostic capture and GPU polling. They are not estimates for a physical M1. The output was 1920 × 1080 and internal scene heights ranged from 720 to 846 pixels.

| Route | Speed (m/s) | Control (s) | Raw FPS | p95 interval (ms) | Worst gap (ms) | GPU median (ms) | Coarse samples | Clear and on time | GPU confirmed in budget |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Badlands | 535 | 13.7 | 38.9 | 45.3 | 140 | 19.0 | 0% | 57.9% | 1.70% |
| Forest | 535 | 14.5 | 30.5 | 65.0 | 125 | 20.0 | 0.04% | 43.1% | 0.10% |
| Marsh | 535 | 8.8 | 33.9 | 55.8 | 150 | 20.3 | 0.87% | 42.9% | 0% |
| Dust C4 | 535 | 27.3 | 30.7 | 54.1 | 116 | 21.4 | 0% | 49.7% | 0% |
| Polar F1 | 535 | 22.4 | 29.1 | 53.0 | 94 | 20.3 | 0% | 40.7% | 0% |
| Capital | 535 | 23.5 | 27.5 | 66.1 | 147 | 22.6 | 0% | 37.2% | 0% |
| Forest | 2,140 | 16.2 | 37.8 | 48.8 | 107 | 19.2 | 27.28% | 0% | 0% |
| Marsh | 2,140 | 12.9 | 40.9 | 46.2 | 99 | 18.1 | 31.83% | 0.09% | 0.09% |

**None of these runs meets the strict target.** Control time ends at the first player-ready frame. A new page can reuse browser caches. Raw FPS counts submissions. The GPU median comes from hardware queries. CPU and GPU intervals can overlap. Coarse samples count tested, visible ground points that missed the requested grid spacing. This measure cannot assess planting density.

The last two columns count elapsed time, including the whole duration of a stall. The first requires a submission interval of at most 33.3 ms with no scene or picture warning. The second also requires an observed GPU completion within 33.3 ms of starting the same update. A late poll or capture can prevent confirmation even if the GPU finished earlier. The browser does not report which frames reached the display. A zero means no interval satisfied every check.

At 535 m/s the Badlands run still had 149 image jump flags, Polar F1 had 39 and the capital had 20 geometry warnings. At four times the test speed, forest and marsh missed the camera's target spacing on 96 and 132 frames. The telemetry-only repeat overlapped another GPU user. Forest submitted 23.3 fps, marsh lost its context and C4 reached the 52 s diagnostic timeout before control. A separate 270-step marsh retry submitted 24.3 fps. Those runs have no image evidence. They cannot isolate the cause of the failures.

## Work removed after the Mac recording

The [paired measurements](../evidence/sandbox/unified/components.json) cover changes through `fc33eb69`. These ran on Linux with Chromium 161 and Node 24. WebGL checks used SwiftShader. The Mac rates above predate all three changes. We have no measurement of the change in delivered FPS on a physical M1.

| Work | Before | After | What stayed the same |
| --- | ---: | ---: | --- |
| Median longest planting slice on the browser's main thread per survey | 12.51 ms | 2.64 ms | All 24 pairs of complete plant and shadow outputs matched |
| Median main thread CPU time per planting survey | 78.75 ms | 39.76 ms | The same two workers handled each survey |
| Canopy cards submitted across ten draws | 4,386,126 | 3,372,865 | All 78,059,520 readback bytes matched across four targets |
| Height uploads across five routes and 3,181 frames | 275,647 | 239,345 | 807,517 complete resident height grids matched |
| Height data sent on those routes | 4,658,434,300 bytes | 3,330,132,224 bytes | Terrain requests and slot assignments matched |

**Planting.** The first [planting worker](../apps/web/src/sandbox/land/sowing.worker.ts) receives the other workers' buffers directly. It reunites roots and combines the shadow images in survey order. The frame thread receives the final result. A failed transfer wakes the scheduler and falls back to the original sliced preparation. The timing comparison alternated builds over six rounds of the marsh opening and three survey changes. The browser exposed eight logical cores. Total time inside the main thread's planting scheduler fell 57% across the pairs. The median paired change in wall time was +0.07 ms and aggregate process CPU rose 1.2%. Offloading the join leaves nearly the same wait for the final survey. A single-lane fallback differed from successful parallel output by one float32 rounding step in one of 1,115,725 opening heights in both builds.

**Reeds.** The [draw list](../apps/web/src/sandbox/genesis/order.ts) skips only ranks outside the shader's visibility range plus a camera travel allowance. A separate test used the linked vertex shader to check 136,203,984 omitted vertices across 39 views and multiple camera offsets. All were clipped. Of the 4,386,126 original cards, 3,482,154 carried a reed range. All 1,013,261 omissions came from this group. The reduced list helped the dense marsh at 535 m/s. The high-speed paths had little CPU benefit.

**Terrain.** A moving [height grid](../apps/web/src/sandbox/land/footings.ts) updates only its affected rows or seam when possible. A spring whose float32 values are unchanged keeps advancing without sending another copy. The replay used recorded camera paths with modeled worker arrivals. Another pass included 18 survey changes and five forced restores. A WebGL probe verified 2,897,834 height reads through the ground vertex shader, including restoration. CPU timing varied across runs.

For an offline replay, call `goTo(world)` from [body.ts](../apps/web/src/sandbox/simulation/body.ts) before reading survey or station coordinates. Initial offline trials set the world in WebAssembly alone and used the legacy Earth radius on the JavaScript side. Those trials were discarded. The reported replays used the game's 1,000,000 m radius and three station anchors.

## Reproduce

Use the repository root and a client with a release worker and prepared ports. Install Chromium for the pinned Playwright if needed. Keep the output directories distinct across builds. These manual checks now use WebGPU. For a single scene, the [startup probe](../apps/web/README.md#flight-checks) records device limits, pipeline counts and shader failures.

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
export GRAVITY_PACKAGE_ROADS=1 GRAVITY_BROWSER=chromium
npm run build --prefix apps/web
(cd apps/web && npx playwright install chromium)
node --test apps/web/tests/flight-paths.test.mjs apps/web/tests/flight-paths-depth.test.mjs
node --test apps/web/tests/reed-range.test.mjs apps/web/tests/vegetation-flight.test.mjs \
  apps/web/src/sandbox/land/{sowing,morph,height-atlas,flight-streaming}.test.mjs
node apps/web/tests/flight-paths-depth.test.mjs --gpu
node apps/web/scripts/renderer-fixture.mjs --stages --out .local/survey-probe
```

For the held test, reuse the recorded centres and waypoints. The launch picture precedes waypoint zero. The recorder waits for real worker results, checks the pose, lens, view and projection matrices, simulation time and sun, then writes each pair as two native PNGs. Instrumented captures never select a player quality mode.

```sh
node apps/web/scripts/renderer-motion.mjs --dist .local/survey-probe \
  --profile sweep --speed 535 --steps 244 --warm 0 --seed 68341 \
  --camera chase --dpr 2 --width 1440 --margin 140 --handoffs \
  --survey-track '[[80,512,-1536],[152,-768,-512],[238,-2944,2432]]' \
  --plates 90 --out .local/held marsh
```

Run the same moving camera without holding any draw. The replay links PNGs by actual recorded frame, even when it differs from the requested waypoint. A fixed-step picture run is for inspection only.

```sh
node apps/web/scripts/renderer-motion.mjs --dist .local/survey-probe \
  --profile sweep --speed 535 --steps 244 --warm 0 --seed 68341 \
  --camera chase --dpr 2 --width 1440 --margin 140 \
  --plates 15,48,90,126,151,152,153,154,163,219,237,238,239,240,242 \
  --out .local/moving marsh
```

Run each timed command independently on a quiet host. These use elapsed time from the first controllable frame. The 535 m/s reference comes from the Kestrel air-control disengagement threshold. The craft may fly faster. The archived Mac batch used an extra watchdog that ended a failed attempt immediately on context loss and used a 52 s minimum timeout. The normal recorder allows more time and records recovery while retaining the failure.

```sh
record_flight() {
  node apps/web/scripts/renderer-motion.mjs --dist .local/survey-probe \
    --profile sweep --seed 68341 --warm 0 --realtime --margin 140 \
    --camera chase --gpu --buffered --strict --width 1920 "$@"
}
record_flight --speed 535 --steps 620 --out .local/terrain badlands marsh forest
record_flight --speed 535 --steps 620 --out .local/ports 'dustport&stand=C4' 'snowport&stand=F1' spaceport
record_flight --speed 2140 --steps 390 --out .local/rush forest marsh
```

Open each output's `index.html` and inspect the affected interval and both neighbours. The preview is 256 × 144. Use the original PNGs for clarity. A strict run exits nonzero if any required interval fails. Keep its `frames.json` and review the missed probes even when the average rate looks good. Change `--seed` and add `--roam 4` for seeded locations, or use `--profile entry`, `--profile cloud` or `--profile orbit` to cross altitude bands. Verify clock time and distance for each path before comparing speeds.

To isolate capture overhead, repeat a real-time pass with `--telemetry` in place of `--buffered --strict`. This omits pixel readback. A strict run needs the pictures to validate delivery. For a zoom reversal add `--zoom ship,distant,ship,close,ship` to both commands and compare actual lens and camera positions as well as the requested stops. Keep the adapter, output size, path, speed and seed fixed.

For low flight, a sweep only sets a minimum clearance and can stay high above the landscape. A contour pass descends from the actual arrival and follows the surveyed surface, including mapped roof obstacles. The requested clearance can differ from actual ground clearance near a building, at launch or when the local survey changes.

```sh
node apps/web/scripts/renderer-motion.mjs --dist .local/survey-probe \
  --profile contour --speed 535 --margin 45 --steps 300 --seed 68341 \
  --width 1280 --camera chase --zoom ship,distant,close,ship \
  --telemetry --realtime --out .local/low forest \
  '?start=air&at=25.8012,36.3046,500&heading=205&time=12:45&weather=15&stand=C4' dune
```

Compare the recorded path, actual clearance, view changes and render sizes before comparing rates. In telemetry mode `summary.canvas` counts distinct game canvas submissions per wall second from the last ready picture, including any wait for the first moving frame. A missing submission invalidates the run. The operating system can present fewer pictures. Check `summary.zoom` for skipped or unfinished stops and use a separate picture run to check image quality.

The telemetry replay also records whole-guest CPU use. `baselineCpuPercent` covers half a second before navigation. `flightCpuPercent` uses only samples inside the moving interval and stays null when no complete sample fits. Treat either as context for a repeat on a busy runner. Multiplying the observed FPS by an idle fraction cannot recover time spent waiting on the GPU or another guest.
