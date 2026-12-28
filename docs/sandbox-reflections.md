# Testing reflection cuts in WebGL 2

This study predates the [fast-flight scheduling change](sandbox-flight-reflections.md). The terrain cuts remain enabled. The current hybrid renderer uses the guarded fast-flight hold by default. Use `&flightProbes=classic` for the timing used in the original cuts study. Only `&flightProbes=paced` also changes hover timing.

## Current implementation

The branch keeps the mountain cuts and uses the [contact row selector](../apps/web/src/sandbox/illumination/contact.ts) from `38948f9` for near-ground reflections. It uses the original index buffer and checks the atlas and active camera before dropping complete rows. The earlier 2,086,080-byte contact buffer described below is no longer allocated.

The [parity check](../apps/web/scripts/probe-parity.mjs) on the integrated code compared 144 mountain views and 16 contact views with their uncut grids. All 160 image pairs matched exactly on Chromium with SwiftShader. This checks geometry in isolation. It does not measure the frame rate.

## Original experiment at `506121a`

A horizontal cube camera can see a point only when its forward distance is at least its sideways distance. A triangle can be rejected when all three vertices lie outside **the same** side plane. Three off-screen corners on different sides can still span visible pixels.

* [Streamed mountains](../apps/web/src/sandbox/illumination/probeGrid.ts) reuse the existing grids for strides 2, 4 and 8. Six conservative cuts per orientation round outward to quarter-tile boundaries. They keep the original vertex order within each triangle, draw order and seam geometry for any triangle that might be visible. The vertical faces use the old ranges.
* The initial near-ground experiment used four index ranges on a nested 256 × 256 grid, leaving eight metres of overlap. The selector checked position layout, topology, observer displacement and the active camera when shore depth could move vertices along a view ray.
* The mountain index buffer grew by 338,040 bytes. Together with the former near-ground buffer, the initial experiment added about 2.31 MiB of GPU index storage per active renderer when both were used.

## Counting the work

The [original forest test](sandbox-webgl.md) used a Kestrel chase camera, seed 68341, 535 m/s, nominal 8 Hz and 24 steps plus the initial pose. Output was 2436 × 1370, internal 1504 × 846, cube faces 128 × 128. These tests ran with the release worker on Linux Chromium 156 with SwiftShader, without packaged port roads. They measure requested geometry. The cloud machine has no M1 GPU.

Comparing total triangle counts between separate launches overstates or understates the effect. For example, two runs with the same path averaged 376 and 297 displayed tiles. Instead, for each trimmed WebGL draw, match the material, index width, byte offset and count to the untrimmed range **at the same stride**. Add the omitted triangles back to obtain the counterfactual for exactly that set of draws. Include poses without reflections. This substitution keeps draw count fixed.

In the first such sweep, **3,124,221 of 82,803,387** submitted triangles were removed (3.77% overall, 8.32% of the reflection work). Mountain tiles accounted for 2,861,385 and the near-ground patch for 262,836. Poses 15–24 had below-target terrain detail. Restricting the estimate to the first 15 poses gave 3.67% overall and 7.68% of reflection work. There were 21 complete refreshes in both the previous and the trimmed versions. Skipping work already outside the frustum primarily saves vertex and primitive processing. It does not remove a shading pass.

## Visual checks

[The WebGL parity check](../apps/web/scripts/probe-parity.mjs) compared 160 pairs of 128 × 128 RGBA8 images. All channels matched exactly. It uses production index data, a synthetic ridge, a diagnostic color shader and depth testing. Across the reference images 159,842 pixels had coverage, including 14,650 on the hanging seam geometry. All 144 mountain cases and 16 near-ground cases cut geometry and touched a cube edge. This checks the cuts in isolation.

A second check used the game’s WebGL 2 terrain programs, bound vertex arrays, face matrices and 128 × 128 reflection targets during the forest flight. Ordinary drawing was suppressed for this diagnostic. For each recognized cut, the check read the actual retained indices, verified their order against the previous grid and drew only the complement inside an `ANY_SAMPLES_PASSED` query. It disabled depth testing so nearer objects could not conceal an error. Separate queries drew retained subsets as positive controls. All queries completed without context loss or WebGL errors.

| 25 poses | Triangles removed | Reduction in cube | Reduction overall | Test draws with visible results, discarded | Test draws with visible results, retained |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moving forest | 2,936,485 | 8.25% | 3.62% | 0 of 2,273 | 112 of 113 |
| Stationary forest | 1,594,887 | 8.83% | 2.26% | 0 of 715 | 57 of 62 |

**None of the 4,531,372 removed triangles reached a sample in these tests.** The stationary test included 22 two-face updates and no detail warnings. The moving test had the same 10 warnings as the count-only repeat. Its first 15 poses saved exactly the same 1,807,149 triangles as in that repeat. The controls need not all be visible because the selector keeps a margin near the seam. In moving flight the single near-ground control also had no coverage. That material had a visible control while stationary.

The attached evidence archive includes the raw query results and a diagnostic Node preload (`coverage.mjs`) for this exact revision. It instruments the test launcher only, reads back GPU state and cannot be used for timing.

These checks support using the cuts for the tested views. They do not certify final gameplay frames. The original 640 × 360 forest run timed out after 30 minutes while preparing lighting on SwiftShader. We stopped the trimmed capture when there was no reference sequence to compare. No gameplay plates were available. There is no measurement of perceived motion, persistent reflections or M1 frame time. With only a few percent of geometry saved and the same number of views, these cuts alone are unlikely to turn 4–10 FPS into 30 FPS.

## Optional pacing

[The pacing experiment](../apps/web/src/sandbox/renderer/probeCadence.ts) allows a single hold after a fresh six-face update during predictable flight. It requires a positive step of at most 125 ms, speed up to 600 m/s, clearance of at least 128 m and twice the step distance, little altitude change and a velocity prediction close to the next eye. The next draw refreshes all six faces, even if the craft slows. At a hover within two metres of the capture eye, the ordinary quarter-second interval starts when the last pair finishes. The [scene gates](../apps/web/src/sandbox/view/scene.ts) exclude landings, crashes, follow mode, ports, towns and reported water or obstruction. The synthetic flight retains launch water and obstruction flags and cannot test a crossing.

The paced forest replay requested 14 full cubes rather than 21. It omitted nine scheduled refreshes and forced catch-up updates on poses 10 and 22. Mean cube draw requests fell from 427 to 286 per pose. While stationary, the same option reduced two-face updates from 22 to 14 across the same 25 poses. Streamed tile counts varied, so use the update counts to judge scheduling. This is a timing change with a visual risk. At 535 m/s a 125 ms step moves almost 67 m. A one-draw hold can cause a visible highlight jump, especially when a real frame already lasts 100–250 ms. Use `&flightProbes=classic` to reproduce the original scheduling.

## Reproduce the checks on a Mac

Follow [setup](../CONTRIBUTING.md#setup). Use identical Chrome, power mode, screen size, camera and release worker. Run one browser at a time. The [WebGL guide](sandbox-webgl.md) explains the flight counters, scene warnings, timer support and disjoint samples.

First save a fixture at the previous profiling revision `1cc4595`. Use a separate prepared checkout or build the old fixture before switching branches. Keep the output in the same repository under `.local/before`. For the historical comparison, build `506121a` to `.local/after`. To check current behavior instead, use the integrated branch and account for all intervening changes. The launcher selects ANGLE Metal on macOS.

```sh
export GRAVITY_BROWSER=chrome GRAVITY_PACKAGE_ROADS=0
GRAVITY_WASM_PROFILE=release tools/wasm.sh
# At 1cc4595
node apps/web/scripts/renderer-fixture.mjs --timings --out .local/before
# On the updated performance branch
node apps/web/scripts/renderer-fixture.mjs --timings --out .local/after
node apps/web/scripts/probe-parity.mjs

reflection_trial() {
  out=$1
  build=$2
  site=$3
  shift 3
  node apps/web/scripts/renderer-motion.mjs --dist ".local/$build" \
    --out ".local/$out" --camera chase --width 1440 --dpr 2 \
    --speed 535 --rate 8 --steps 24 --seed 68341 "$@" "$site"
}
reflection_trial control before forest --telemetry --workload --timings
reflection_trial trimmed after 'forest&flightProbes=classic' --telemetry --workload --timings
reflection_trial paced after 'forest&flightProbes=paced' --telemetry --workload --timings
```

For a matched stationary test, repeat with `--profile hold` and fresh output names. Use `--telemetry --count-only` alone for request counts with drawing suppressed. Confirm that the face masks differ between trimmed and paced. The 12-step sweep bends more sharply than the 24-step one and can miss the pacing case. For speed, alternate the build order after warming both and use at least three pairs. Compare median and p95 submission intervals and available GPU samples over longer routes. Count the expensive refresh frames separately. If a timer is unsupported, report it as unavailable.

### Inspect the moving picture

```sh
plates=0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24
reflection_trial ref before forest --plates "$plates" --no-depth --noFilm
reflection_trial repeat before forest --plates "$plates" --no-depth --noFilm
reflection_trial cuts after 'forest&flightProbes=classic' --plates "$plates" --no-depth --noFilm
reflection_trial cadence after 'forest&flightProbes=paced' --plates "$plates" --no-depth --noFilm
for run in repeat cuts cadence; do
  node apps/web/scripts/renderer-plate-diff.mjs .local/ref/*/frames.json ".local/$run"/*/frames.json
done
```

The [comparison](../apps/web/scripts/renderer-plate-diff.mjs) requires the same fitted path, camera matrices, sun and resolution. It reports absolute RGB differences on a 0–255 scale, the fraction of pixels with a channel differing by over 16, the central half-width by half-height region and consecutive-frame change error. The latter compares the candidate RGB step with the reference RGB step at the same pixel. Check warnings, tile counts and start/end jitter. Repeated baseline captures establish how much variability comes from temporal sampling and asynchronous terrain. The numbers alone cannot certify perception. Inspect native-size pairs and loop the sequence at the target rate, especially shiny fuselage edges on holds and the next refresh. Include cockpit, shoreline, landing, turn and lighting transitions before enabling pacing more widely. Picture capture stalls rendering, so keep these runs out of the timing sample.
