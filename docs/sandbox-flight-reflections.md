# Fast flight and the cost of reflections

At 535 m/s, two late frames in a row can trigger two complete reflection captures. Each straight 125 ms simulation step covers 66.875 m. The [travel check](../apps/web/src/sandbox/renderer/probeTravel.ts) treats a step over 64 m as a jump at low altitude. Rendering another six views makes the next frame more likely to run late.

## What the new default does

The [hybrid renderer](../apps/web/src/sandbox/view/scene.ts) now keeps the last complete reflection cube for **one draw** during predictable fast flight over open terrain. The following draw requests all six faces, even if the craft stops. The [scheduler](../apps/web/src/sandbox/renderer/probeCadence.ts) only credits a full observation after [publication](../apps/web/src/sandbox/view/radiance.ts). It cannot chain holds or use an unfinished cube. The cube size, shaders, brightness, main view and terrain detail are unchanged.

- The previous step supplies a velocity for predicting the current one. Both steps must be at most 125 ms in simulation time (with 1 µs tolerance), at most 600 m/s, at least 128 m above ground and at least twice the step distance above ground. Clearance can change by at most 8 m per step.
- The current displacement must exceed 64 m and agree with prediction within 8 m plus 10% of the step distance. Higher flight at or above the greater of 256 m and four step lengths retains the original travel rule.
- A view reset, independent focus change, partial capture, unknown ground, known water or obstruction, port, town, approach, landing, crash or follow camera prevents this hold. The scene must be ready. If Babylon has re-armed the published target because a mesh was unavailable, the next long stride captures at the current eye into the other target. The old response to a true jump still applies.
- Use `&flightProbes=classic` to restore the old timing. The forward renderer keeps that schedule by default. The experimental `&flightProbes=paced` also delays some hover captures. Ordinary hovering keeps its previous timing.

In a straight 120-step scheduler test at 535 m/s and 150 m clearance, 125 ms steps produced 360 face draws versus 720 previously, excluding the initial capture. The tests found no change at 60, 30 or 10 Hz, or when alternating 125 ms and 100 ms steps. **The gain depends on how often successive steps cross the threshold.** It can shrink as the game recovers. The policy does not address the cost of drawing the main view or the cause of the first late frame.

## Controlled flight test

**Revision scope.** The timing and image comparisons below used the branch through `fbb07c8`, before integrating `38948f9` from main. The integrated renderer retains the upstream contact-grid row cuts and live mesh lists during partial captures. A handoff to an inherited terrain grid now prevents a one-draw hold, even on a predictable stride. Repeat the comparison on the current build before applying the gains to a hardware budget.

A 25-pose forest sweep (seed 68341, chase, 535 m/s, nominal 8 Hz) climbed to 150 m clearance. The fitted path varies the actual simulation step. The previous schedule requested 21 full captures. The new default requested 14. Poses 5, 7, 9, 11, 13, 17, 19, 21 and 23 held an image. Poses 10 and 22 added a catch-up where the old rule would have waited. This saves seven captures over the full route.

For timing we repeated the fast stretch in one loaded WebGL 2 scene. The test used Linux Chromium 156, ANGLE OpenGL on Mesa llvmpipe (software), release WebAssembly, 352 × 198 output and a 64-pixel cube. Low resolution emphasizes geometry relative to high-DPI shading. A diagnostic fixture switched the scheduling decision inside the observer, counted actual WebGL draws and ran all passes. No pictures were read in the timed blocks. Each block followed the same terrain coordinates and clearance. We used poses 2–4 for warm-up and measured 5–12. The order was old/new, new/old, new/old, old/new.

A WebGL fence drained the queue after warm-up. Elapsed time ran from the first measured pose update through the fence after the eighth measured draw. This includes any browser scheduling gaps during the block. Timer queries measured WebGL work separately. They can overlap CPU work. Neither metric measures presentation on a display. The scene clock kept advancing, and streaming, shadows and shader readiness could vary between blocks. Four pairs on one route give a limited estimate.

An earlier version took 13.1% less elapsed time on average in this test. In two of its 15 planned holds the draw counter still saw six cube faces. Babylon can re-arm a render-once target for a mesh that was not ready. The [target rotation test](../apps/web/tests/sky-radiance.test.mjs) reproduces the reset. We added the readiness safeguard and repeated the full experiment. The numbers below use the rerun.

| 32 measured frames per schedule | Previous | New | Change |
|---|---:|---:|---:|
| Mean elapsed ms per completed frame | 2,846.9 | 2,503.4 | -12.1% |
| Completed frames per second | 0.351 | 0.399 | 13.7% |
| Mean WebGL query, ms | 2,700.4 | 2,364.5 | -12.4% |
| Median WebGL query, ms | 2,523.9 | 2,199.5 | -12.9% |
| p95 WebGL query, ms | 4,105.2 | 3,900.0 | -5.0% |
| Cube faces across all frames | 168 | 102 | -39.3% |
| Cube draws per frame | 423.4 | 259.4 | -38.7% |
| Total draws per frame | 561.7 | 397.5 | -29.2% |
| Cube triangles per frame | 1,232,734 | 687,250 | -44.2% |
| Non-cube triangles per frame | 1,405,495 | 1,411,429 | 0.4% |
| Total triangles per frame | 2,638,229 | 2,098,679 | -20.5% |

| Pair order | Old, seconds | New, seconds | Time saved |
|---|---:|---:|---:|
| Old then new | 24.37 | 19.50 | 20.0% |
| New then old | 24.68 | 21.20 | 14.1% |
| New then old | 20.52 | 17.16 | 16.4% |
| Old then new | 21.53 | 22.25 | -3.3% |

**The new schedule took 12.1% less elapsed time per frame, equivalent to 13.7% more completed frames per second in this segment.** Three of four pairs improved. All 88 WebGL timer queries completed without disjoint samples, including 24 warm-ups. The change in non-cube geometry was small. Reducing reflection work accounts for the reduction in total submitted triangles.

The previous schedule drew six faces on 28 of 32 measured frames. With the new schedule, 15 holds and four extra catch-ups left 17 six-face frames. The face count and publications matched the requested schedule on every measured draw. There was one extra reset in the last block. The re-armed-target case did not occur naturally in this repeat, so the isolated regression test covers it. The timing difference between the two experiments cannot be attributed to that guard.

Full updates remain expensive. With the new schedule they averaged 2,992 ms of WebGL time versus 1,653 ms for the other frames on this software renderer. Pose and terrain can also affect that split. The modest p95 improvement in the rerun and the p95 regression in the first experiment give little evidence for smoother worst-case motion. **This does not establish an M1 frame rate.** The full route includes slower, more variable steps and the main view still has substantial cost.

## What changed on the ship

To isolate the effect of a one-frame hold, a separate diagnostic rendered both versions from the same opaque surfaces, camera, light and sampling jitter. At each hold the test generated a fresh reference and evaluated lighting with the previous cube and with the fresh one. At an extra catch-up it used the older cube for the reference. The two versions had separate temporal image and lighting histories. This isolates the difference in reflection age. It omits late transparent meshes and precipitation from both versions and cannot test a difference in streaming caused by running faster.

We used negative resolved depth to select the vessel, checked that each pair had identical masks and removed a one-pixel border. Mean error averages absolute RGB channel differences on a 0–255 scale. For each pixel the peak is the largest absolute channel difference. Change error compares frame-to-frame changes at the same interior pixels, so alternating bright and dark errors cannot cancel out.

| Matched lighting | Poses | Interior pixels | Mean error | Change error | p99 peak | Max peak |
|---|---:|---:|---:|---:|---:|---:|
| 352 × 198, 64 px faces, haze | 23 | 72,204 | 0.065 | 0.080 | 1 | 14 |
| Haze, held frames only | 9 | 28,260 | 0.075 | 0.088 | 1 | 14 |
| 1152 × 648, 128 px faces, clear | 25 | 837,515 | 0.029 | 0.038 | 1 | 16 |
| Clear, held frames only | 9 | 301,499 | 0.034 | 0.045 | 1 | 16 |

The 352 × 198 run used the final code. The larger test used `forest&weather=0&time=16:30` with the same one-draw policy **before the readiness safeguard**. It tests the visual effect of reuse, including the same nine held poses. The first three matched pairs in both sequences had zero interior difference.

- In clear weather, the strongest local brightness change was +1.29 levels on pose 9. The largest difference in how a highlight changed between successive frames was 1.35 levels, also at pose 9. These are signed luma averages over 5 × 5 windows containing at least 19 matched interior pixels. The frame with the highest mean error was pose 12 at 0.068 per channel.
- We also read the half-resolution, filtered reflection buffer before shading. Over 75,051 ship samples on the nine clear-weather holds, summed absolute linear RGB differences were 0.070% of the reference signal. This measures one lighting component. Individual highlights can change more.
- A separate comparison used **complete gameplay images** on 25 matched poses at 352 × 198 from independent launches of the previous revision and the final code. Camera, fitted path, projection and tile counts matched. The two launches had different temporal jitter. Mean absolute RGB error across the frame was 1.02 levels, with 1.77 on a hand-marked hull region. Both runs flagged the same 12 under-resolution poses and the same unexplained change at pose 1, before any hold. Neither logged a graphics error.

These results support a small visible difference on this course. They cannot guarantee imperceptibility. A held cube can be nearly 67 m behind at the tested speed and a single draw can last hundreds of milliseconds. The synthetic replay retains launch water and obstruction flags. It does not validate a live crossing. The open forest gives much less parallax than a close reflective structure.

## Repeat on the affected Mac

After [setup](../CONTRIBUTING.md#setup), use a release worker and one browser at a time. The route below requests Chrome with ANGLE Metal on macOS. Verify the actual renderer and reject software fallbacks. Keep the display, browser, power mode and camera fixed. Use the actual incident launch parameters for a second series.

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
export GRAVITY_BROWSER=chrome GRAVITY_PACKAGE_ROADS=0
mkdir -p .local
out=$(mktemp -d .local/flight-reflections.XXXXXX)
node apps/web/scripts/renderer-fixture.mjs --timings --out "$out/dist"
run_reflections() {
  label=$1
  site=$2
  shift 2
  node apps/web/scripts/renderer-motion.mjs --dist "$out/dist" --out "$out/$label" \
    --width 1440 --dpr 2 --camera chase --speed 535 --steps 24 --rate 8 --seed 68341 "$@" "$site"
}
old='forest&flightProbes=classic'
for i in 1 2 3 4; do
  case "$i" in
    1|4) order='classic fast' ;;
    2|3) order='fast classic' ;;
  esac
  for mode in $order; do
    site=forest
    if [ "$mode" = classic ]; then site=$old; fi
    run_reflections "$mode-$i" "$site" --telemetry --gpu --workload
  done
done
poses=0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24
run_reflections before "$old" --plates "$poses" --no-depth --noFilm
run_reflections after forest --plates "$poses" --no-depth --noFilm
node apps/web/scripts/renderer-plate-diff.mjs "$out/before"/*/frames.json "$out/after"/*/frames.json
```

These stock commands use fresh launches and independent picture histories. Compare completed WebGL queries, face counts, median and p95 submission intervals, scene warnings and matched images. GPU timings require the disjoint timer extension. Frame submission does not guarantee display presentation. Also inspect real-time flight at native resolution and replay turns, low approaches, water crossings and high-contrast highlights. A fixed course cannot measure how often a real pilot enters or leaves the slow-frame loop.
