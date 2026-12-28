# Which forest vertices can leave the draw list?

Run from `apps/web` on a rendering worker with Node 24, web dependencies, Chromium and the release packages. Each run needs a fresh output directory. Use the same probe scripts for both builds.

```sh
node --test tests/branch-layers.test.mjs tests/standing-woods.test.mjs src/sandbox/land/planting.test.mjs
node scripts/renderer-fixture.mjs --root . --out artifacts/forest-build
node scripts/flight-study/forest.mjs artifacts/forest-build artifacts/forest-scan --software --width 320 --steps 24 --sample 4
```

The default routes follow a 640 m corridor on day seven, then change the camera distance repeatedly at its midpoint. Set `--rate` for positions per simulated second, `--speed` for metres per second, `--warm` for the initial settling window and `--sample` for the interval between captured draws. A 120-step route at rate 30 has the same duration as 24 steps at rate 6. Their jumps between frames differ. Inspect `--width 1280` on hardware too. Pixel coverage, the gardener's supply and the active set at one resolution do not predict the workload at another. Omit `--software` for hardware.

## Capture and interpretation

The probe repeats live WebGL2 draws using the game's vertex source, attribute layout, texture bindings and uniforms. It records the four corners per quad using transform feedback with rasterization disabled. It checks the index grouping and reconciles the canopy and limb draws against the recorded flight. It skips launch and frame zero. Read `summary.json` for percentages of submitted indices and `forest.json` for individual draws. Every percentage uses its own row's denominator. The columns overlap.

* **Canopy** draws one card per selected plant. **Branch layers** draws three crossed cards per secondary plant. **Understory** draws two per clump. **Woods** draws the resident limb rings. Their weights vary sharply even within a single approach.
* **clipped** counts quads wholly outside a common clip plane, with a guard for rounding. **collapsed** counts additional quads with paired identical corners. **emptyInstances** counts every index in instances where all quads satisfy one of these tests. **deadSuffix** also includes trailing, individually rejected quads of retained instances. Independent suffix lengths cannot all be removed with a single instanced draw.
* **range** uses the final collapse distance and the horizontal distance of the root. **azimuth** eliminates terrain height between clip planes and expands by the plant's maximum horizontal reach. **either** combines them. **padded** allows eight more metres and an angular margin proportional to distance. **refined** also considers the current shrub and reed fade endpoints and a narrower bound for tree portraits. These diagnostic estimates do not predict the exact runtime selection. A positive **bad** means at least one diagnostic rejected an inconclusive instance and fails the study.
* All root tests apply to cards only. Keep subpixel, edge-on and potentially occluded geometry in the inconclusive set. This study never estimates savings from invisible pixels behind other surfaces.

## Pair the branch pass

```sh
node scripts/flight-study/forest.mjs artifacts/base artifacts/base-check --software --width 320 --steps 8 --sample 2 --modes pictures,zoomPictures
node scripts/flight-study/forest.mjs artifacts/trial artifacts/trial-check --software --width 320 --steps 8 --sample 2 --modes pictures,zoomPictures
node scripts/flight-study/forest-match.mjs artifacts/base-check artifacts/trial-check
```

Photo modes request matched temporal phases. Compare the original branch records and all clip positions in order after excluding wholly empty instances. The check keeps duplicates, hashes the unrounded float bytes and fails on any mismatch, empty sample or invalid route. Async survey changes can cause mismatches. Compare repeated references and inspect the saved routes before attributing a difference. These records do not include every lighting input, fragment result or pixel. Use the separate matched picture review for the screen and a separate uninstrumented pass for speed. Transform feedback and download stall rendering, alter the workers' opportunity to finish and invalidate all timings on this page.

## Screen early exits in limb rings

Add `--limbs` to a scan of the original limb shader. The probe replays each ring again with two proposed exits. **handoff** skips the entire branch calculation when the existing transition collapses the instance. **piece** stops after the limb lookup has already determined that the strip has no shape. Each percentage uses the entire original ring workload. The two counts are disjoint. Any inconsistent decision between the four corners fails. Skipped quads must originally have had four identical clip positions and now be wholly outside the picture. All other corners must match bit for bit, including those outside the camera. This measures opportunities to skip vertex instructions. The number of submitted indices stays fixed.

In a 320 × 180 Linux scan of six samples per route at 24 steps, 53.2% of secondary plant indices on approach and 60.8% during zoom belonged to wholly empty instances. The horizontal tests alone identified 42.5% and 47.3%. Limb rings had 56.4% and 63.1% in empty instances. A CPU distance check using each limb's surveyed height could cut visible geometry when the ground under the stem becomes more precise.

## Same-frame control

For the strongest geometry test, put the reference selector from the comparison revision next to the current one in a temporary runner checkout. The instrumented build feeds both selectors the same worker results. Only the candidate renders the visible frame. A second draw with rasterization disabled changes just the two per-plant vertex inputs. This avoids mistaking two different arrival times for a rendering difference.

```sh
git show 927a7c45:apps/web/src/sandbox/land/branchLayers.ts > src/sandbox/land/branchReference.ts
node scripts/renderer-fixture.mjs --root . --out artifacts/controlled --branchControl
node scripts/flight-study/forest.mjs artifacts/controlled artifacts/paired --software --width 320 --steps 16 --sample 2 --branches --limbs
```

The check requires the full ordered record and all clip positions of every potentially visible card, including duplicates, to have the same digest on both draws. Missing samples, a mode without visible records, an unknown layout, a changed retained corner or a skipped limb that formerly had distinct corners fail the run. Keep the fixture out of the FPS study.

## Runtime boundary

The secondary pass keeps the same stand survey and 429 m collapse threshold. A packed draw list can serve the next view if horizontal displacement stays within eight metres and the combined turn and lens widening stays within 0.025 radians. The current lens encloses off-centre corners. A separate 0.02 radian margin covers subpixel jitter. Unknown projections and tiny surfaces keep all headings. A height correction changes only Y, so a saved root cannot cross a horizontal bound through terrain refinement. A new camera pose outside the envelope rebuilds the list immediately from the same stand snapshot. A new cell refreshes the snapshot too. Check branch upload frequency on the intended hardware alongside the index counts.
