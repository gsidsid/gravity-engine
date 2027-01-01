# Flight renderer and motion checks

For current architecture and validation, see [WebGPU flight rendering](webgpu.md). Run [client setup](../CONTRIBUTING.md), then `./gravity sandbox --open` from the repository root. The sandbox and orbital lab both use [WebGPU](../apps/web/README.md#graphics-requirements). Use fresh production builds on the same adapter for comparisons. The studies below retain the renderer, revisions and hardware used for each original capture.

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
* [Temporal reconstruction](../apps/web/src/sandbox/light/temporal.wgsl.ts) computes continuous quadratic weights for the mean and variance of its existing nine samples. It rejects nonfinite input and guards the zero-weight case. Turning history off in a diagnostic removed square trails but caused shimmer.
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

## Inspect the flight you are running

This section describes the production sandbox at `1b2380111` and its diagnostic report at `c9b220fba`. Open **World** with **F2**. Check the revision, build type, renderer, output and scene dimensions in **Flight performance**. A Chrome tab is a supported way to play. On the Apple virtual Macs the browser used ANGLE over Metal. The browser path still has WebGL 2 limits. These results cannot establish a speedup from a native rewrite.

Choose a place, initial state, local time and weather in World. To repeat the stationary storm meadow, open `/sandbox.html?start=landed&at=-10.5883,-99.8597,0&heading=255&weather=98&time=12:45`. For the rainy coast use `/sandbox.html?start=air&at=-0.8,1.88,133&heading=278&time=12:45&weather=92`. Start recording at control. Include the first turn, the return to the same pose and any stalls. Keep navigation time to control as a separate number.

The [flight report](../apps/web/src/sandbox/renderer/cadence.ts) looks back about ten seconds, up to 480 intervals. It computes the following shares on request, so a 250 ms stall costs a full quarter second of flight time.

* **Time on budget** counts elapsed time in intervals where both the submission interval and draw loop took at most 1/30 s.
* **On budget and ready** also requires no pending scenery and, when the local camera grid is active, coverage and the requested near detail.

Submissions can outnumber frames the monitor shows. Neither statistic can see a flickering branch, an incorrect shadow or a late distant building when coverage checks pass. Check the adjacent images and the terrain records as well.

## What the flight camera needs from antialiasing

The sandbox uses **temporal supersampling**. It shifts the camera by a fraction of an internal pixel across 32 phases. A separate motion transform follows the ship, ground and other tracked bodies. The renderer uses depth and material to decide which prior samples still describe the same surface. The cabin, distant ridges and foreground grass can move very differently in the same frame.

At 2311 × 1444 output, 1426 × 892 scene pixels have to supply 3.34 million display pixels. A single pass over the present image can smooth a visible staircase. It cannot recover a missed grass blade or a distant antenna between those samples. The image test used the renderer in `fb3e3566e` with the `08808ae60` diagnostic scripts to pair the vegetation phase. The test used the same field of view, lens motion, weather, vegetation phase, lighting and output. Spatial methods ran without projection jitter. The reference renders at twice the output width **and** height, then averages each 2 × 2 block in linear light. Procedural shading, billboards and coverage masks still vary in that reference. Use it for comparisons and check for variation in the reference itself.

| 544 × 244 crop | Temporal spike rate | FXAA spike rate | Temporal fast-motion error | FXAA fast-motion error |
| --- | ---: | ---: | ---: | ---: |
| Calm meadow | 0.03353% | 3.46565% | 31.764 | 32.082 |
| Ridge through the windscreen | 0.03182% | 0.5809% | 9.832 | 10.296 |
| Storm meadow | 0.36556% | 2.26103% | 19.448 | 19.281 |
| Rain at sea | 0.56533% | 0.56373% | 1.301 | 1.030 |

The spike measure counts one-frame excursions across 30 triples at the first fixed pose. Each change exceeds 16 luma units, the outside frames differ by less than 16, and the middle sample differs by more than 24 from their average. Weather still moves in both storm runs. Motion error is the mean absolute difference in the change in luma relative to the supersample, on a 0–255 scale. FXAA did better in the fast wet turn. The storm meadow also swung slightly in its favour in fast motion, with far more spikes at rest. The cockpit and calm grass paid a high price for giving up the repeated samples.

**Cost on the guest.** Two rounds in reversed order tracked the actual resolve draw on 104 consecutive frames per arm at each of five sites. Across the 1,040 matched frames, median GPU time was 3.805 ms for the earlier temporal pass and 0.235 ms for FXAA. The median paired saving was 3.575 ms. We kept the coarse near-zero readings. The Apple host was shared during this study, so use these as paired draw comparisons. These queries exclude terrain creation, shading, reflections, clouds, bloom and presentation. This saving alone cannot explain a 222 ms frame. A 4.5 fps observation on a physical M1 remains unverified here.

**Other choices.** SMAA 1× also works on present-frame edges. MSAA addresses geometric coverage, with extra storage and resolve requirements across the scene's material and depth attachments. Neither by itself addresses weather, procedural highlights, stochastic plant coverage or history crossing a silhouette. Those two methods have not been timed in this build. Always-on 2× linear supersampling would shade over ten times the source pixels of the measured temporal path. Use it as a reference.

### Changes to the production filter

The [resolve](../apps/web/src/sandbox/light/temporal.wgsl.ts) takes nine colour and depth samples. It issues independent reads together and excludes invalid half-float pixels from both colour and depth. Once the reprojected history has earned trust, it uses a narrower combination of those same samples. Camera speed, swaying foliage, sky, water and invalid history limit that change. Noise and false disocclusions made the cheaper sparse filters unacceptable on grass.

The [measurement file](../evidence/sandbox/unified/continuity.json) separates the earlier FXAA experiment from the integrated test. The latter used `1b2380111` for both sides. The control substituted only `light/passes.ts` from `fb3e3566e`. Nine routes each had 140 consecutive samples for the control, revision and supersample. Two initial attempts lost a graphics context before the first waypoint. Both failures were retained separately and both routes ran again in full.

| View | Contrast aligned with the reference, original → revised | Mean luma error, original → revised |
| --- | ---: | ---: |
| Still grass | 0.158 → 0.190 | 16.82 → 16.85 |
| Alpine ridge from the cockpit | 0.354 → 0.411 | 7.26 → 7.19 |
| Polar F1 snow | 0.451 → 0.533 | 4.64 → 4.43 |
| Dust C4 pavement | 0.422 → 0.478 | 6.10 → 5.88 |
| Reeds over water | 0.329 → 0.359 | 5.81 → 6.01 |

These comparisons use 32-frame averages at a fixed pose. The contrast is the projection of image gradients onto the reference gradients, normalised so the reference is 1. It helps distinguish higher contrast from added noise. Higher contrast can still accompany a larger brightness error, as on the reeds. In moving weather we omit this static score. The storm meadow's spike count remained 0.36436%. Water in rain changed from 0.56556% to 0.56563%. This revision helps clarity, with little change in either source of flicker.

## Motion outside the resolve pass

* **Clouds.** Keep cloud density and transmission fixed. Smooth fine changes in light close to the camera only when immersed in a continuous bank. On the same 241 poses the largest step in mean preview luma went from 11.24 to 2.76 at 535 m/s and from 17.12 to 7.76 at 2,140 m/s. The 481 × 270 raw transmission checksums matched at every pose. Worker survey IDs differed at 15 and 24 poses. Restricting to intervals with matching surveys on both ends gave 9.78 to 1.88 and 17.12 to 7.76. A residual change in light is still visible. These tests isolate local bank lighting. Both faster recordings still raised 85 geometry warnings. The number of unexplained changes fell from nine to zero.
* **Camera.** Crossing an opposing bearing could reverse the chase horizon by 159°. Keeping a continuous orientation reduced the largest adjacent rotations to 0.91° in yaw and 0.68° in a roll. The pilot exit now moves around the pressure hull. Of 63 steep drag poses, 15 entered the hull before the change and none afterwards. The camera adjusts the sightline during the detour. A fast exit still passes the stern quickly.
* **Terrain.** At speed, the forecast follows a bounded turn. When starting from rest, it also looks at the ground under the eye and the likely departure. Across three 2,140 m/s marsh passes the number of probes below requested detail went from 5,693–5,858 to 1,975–2,157. Both rainy coast passes went from 691–710 to 117–118. Some early turns still lost detail. Ground spacing is a diagnostic. In a flat marsh the difference can be far below a pixel. In steep terrain, simulation at 70% worker throughput still found worse relief on some routes. The ship contact surface and detail limits stayed fixed.
* **Occlusion.** The flight probe separates physical depth from cloud coverage. First check the geometry before cloud composition and then check the displayed frame. A change in opacity can hide perfectly resident terrain. Thin vegetation remains a difficult case even when the underlying land matches.

### Replay the antialiasing and cloud checks

From a prepared `apps/web` directory, build separate diagnostic bundles. Run these commands manually. They require the diagnostic fixtures. The regular sandbox has no player switch for them. To replay a revision pair, build one temporal fixture from each checkout under distinct `test-original` and `test-revised` directories, then select `ARMS=original,revised,ssaa` with a separate output directory. The earlier control used the historic filter on the same source tree to isolate that change.

```sh
export GRAVITY_BROWSER=chromium GRAVITY_PACKAGE_ROADS=1
export WIDTH=1280 DPR=1
trial="$(mktemp -d)"
for method in temporal fxaa linear ssaa
do
  node scripts/renderer-fixture.mjs --root . --sample "$method" --out "$trial/test-$method"
done
ARMS=temporal,fxaa,linear,ssaa node scripts/flight-aliasing.mjs "$trial" "$trial/pictures" \
  meadow pilot wind sea reeds copper snow forest ridge
ARMS=temporal,fxaa COST=1 node scripts/flight-aliasing.mjs "$trial" "$trial/costA" meadow pilot wind sea copper
ARMS=fxaa,temporal COST=1 node scripts/flight-aliasing.mjs "$trial" "$trial/costB" copper sea wind pilot meadow
node scripts/renderer-fixture.mjs --root . --cloudSamples --cover --out "$trial/bank"
node scripts/renderer-motion.mjs --bank --dist "$trial/bank" --out "$trial/fast" \
  --width 1440 --dpr 2 --warm 0 --seed 68341 --rate 30 --margin 140 --speed 2140 \
  --profile sweep --steps 240 --camera chase '?start=air&at=-16.905920,154.863015,3643&day=70'
```

RaySynapse sampling fixtures hold the camera at the display resolution and start a fresh shot on a fixed 60 Hz renderer clock. `temporal` uses the native jittered history. The three spatial controls use the SDK's single-frame view with jitter off. `linear` samples the pixel centre, `fxaa` uses Babylon's WGSL filter and `ssaa` averages a 2 × 2 block of material colours in linear light. Only the SSAA material targets double in each dimension. Forward lamps, the weather maps, film and HUD keep their own resolutions. The SSAA pictures provide a spatial reference for the scene, with no claim to supersample every overlay or predict adaptive gameplay performance.

On RaySynapse, `COST=1` times the native camera pass through the end of the resolve because the spatial filter runs inside that camera pass. This interval includes native forward objects. It excludes the earlier material rendering, including the extra cost of drawing the larger SSAA targets. Older checkouts time only the separate resolve dispatch. Check the `scope` in `times.json` before comparing results. Readbacks affect timing. Keep timing and picture runs separate on an otherwise idle GPU.

For the slower cloud run use `--speed 535`, change the starting altitude to `4165` and use a separate output folder. Inspect `frames.json` for clouds or `controls.json` for antialiasing, together with both neighbours of flagged frames. The [AA recorder](../apps/web/scripts/flight-aliasing.mjs) rejects missing coverage and unmatched controls, apart from near-zero horizontal view translation below 10⁻¹² m. The animated routes advance time every frame. The recorder checks all 32 sample positions on temporal runs and verifies that spatial views never accumulate native history.

## Earlier measured flight delivery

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
