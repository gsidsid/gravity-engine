# Terrain handoffs

On the Linux worker, run these commands from `apps/web` with Node 24, the lockfile dependencies and matching release WASM in `src/pkg`.

```sh
node --test scripts/flight-study/terrain.test.mjs
node scripts/flight-study/terrain.mjs artifacts/terrain-01
node scripts/flight-study/terrain-viewer.mjs artifacts/terrain-01
node --test src/sandbox/land/climate.test.mjs
node scripts/flight-study/terrain-material.mjs artifacts/terrain-01
```

For a faster sweep, append specific flight presets such as `dune alpine` to the second command and choose a fresh directory. The viewer checks the measurements again, emits `terrain-summary.json` and embeds its previews in `index.html`.

## How to read the results

Each view keeps the camera, position in the chart, output dimensions and planetary curvature origin fixed across three forms.

- The reference spans four child tiles at 2, 4, 8 or 16 m spacing. These are genuine worker packets. The ship's 25 cm contact surface is outside this comparison.
- The parent uses the worker's actual elevations, normals and triangulation over the same footprint at twice the spacing.
- The alternative reuses the fine packets with the stride-two reflection index buffer. It preserves every child border vertex. It tests draw work alone and saves no generation, streaming or vertex storage.

The controls use a fixed tile at the site and the greatest relief among its eight neighbours at each level. All three lenses see the same patch from the same position per path. The grazing views face in opposite directions at 1.9 tile widths from the near edge. The elevated approach stresses a parent still waiting for detail. These are controlled camera positions, independent of the runtime selector.

**Edges.** Every output column samples the upper projected triangle envelope before row quantization. The far boundary and the actual ridge can both contribute. Unpaired columns are reported separately. Use the 4× coarser preview only to locate trouble. The mask and depth figures use one perspective-correct sample per 4 × 4 output pixels. Normals use the raw packed attributes. An image of gray diffuse lighting omits the running game's materials.

**Continuity.** The handoff projects the parent triangles onto each child's grid with the production curvature correction. Both face slopes and interpolated parent cover normals are compared. The raw edge height change measures what a stitch or transition must hide. Sibling mismatch counts exactly unequal coincident child elevations. This does not simulate actual transition timing or certify crack-free moving seams.

**Work.** The counters include both sides of opaque terrain, exclude skirts and compare the regular and reversed triangle order within each tile. Reversal is checked for identical final depth. Hardware early rejection, other geometry, atmospheric light, fragment execution, dynamic resolution and frame time are unmeasured. A nearest back-facing sample warns against blanket culling. Shader eligibility uses both child and parent channels. The game may enable just one available specialization per chart.

Use individual worst cases alongside aggregate figures. Reject any general-purpose simplification that displaces a visible ridge. Validate a surviving candidate against matched moving captures and measure the GPU independently.

## First run at revision 400a0cf8

Across 360 controlled views, the stride-two index buffer moved at least one common contour column more than a pixel in 84 views. The worst drift was 28.61 px in alpine terrain. A direct parent swap did so in 135 views and reached 67.53 px in the badlands. The forest samples stayed below one pixel, even though their normals still changed. Height samples agreed across every shared child seam. Keep the stitched transition and the full camera grid.

Dune averaged 1.048 raw layers and 1.015 ideal opaque depth passes per covered sample across these patches. About 2.21% of its nearest samples saw the back of a triangle. Adjacent surfaces can hide some of those pixels in a live scene. Blanket backface culling would need a separate proof. Changing order alone has limited headroom on these isolated dune patches.

The existing material rules accepted 157 of 160 child packets. All 32 dune packets and 29 of 32 badlands packets permitted `WARM_TILE`. All 96 remaining alpine, forest and ice packets permitted `NO_DESERT_TILE`. None permitted both. Prioritize checking actual specialized material activation on the GPU over adding a combined program. Count general and specialized draws and covered samples on the same route, then compare prewarmed variants with the general shader on the same eligible tiles. Preserve full shading on transitioning or unsupported packets and inspect both static and moving captures before enabling a change.

## Dune material trial

`terrain-material.mjs` replays the sampled tile addresses. It measures byte extrema independently of the shader selector and rejects a disagreement with `permits('DUNE_TILE', …)`. The first sweep found 32 eligible dune packets and none among the other four presets. The sample is concentrated near launch and is not a coverage estimate for a journey.

The central survey chooses one alternate shader to prepare. A real tile needs a parent and must pass all the warm checks. Each child and parent cover must also have zero grass, scrub and other plant channels, with at least 116 of 255 blown sand. The remaining limits come from the child alone because those inputs never blend towards parent values. Lava and clay must be at most 4, tree cover at most 3 and the pool byte at most 5. Mixed tiles fall back to the general material. Verify this fallback on a journey out of the dunes, where the original warm specialization might have covered more terrain.

The tiled candidate keeps the sand seeds, ripples, near grain, ground shading from scattered stones, shore and yard effects. It removes paths for exposed rock, vegetation clumps, clay, volcanic material, forest crowns and pools. To isolate the tile change, disable the optional sand contact material in both builds and set the local `dune` selector in `land/index.ts` to false in the reference build. Keep the old warm alternate enabled, verify the two shaders actually bind, lock internal resolution and compare both warmed GPU time and matched pictures across the same route.

## Material and draw order studies

On the same Linux worker with Chromium installed by Playwright, choose a new directory for each run.

```sh
node scripts/flight-study/terrain-shader.mjs artifacts/dune-overview --noise
node scripts/flight-study/terrain-shader.mjs artifacts/dune-1080 --noise --crop
node scripts/flight-study/terrain-shader.mjs artifacts/dune-depth --prepass
node scripts/flight-study/terrain-review.mjs artifacts/dune-overview artifacts/dune-1080 artifacts/dune-depth
```

Vite loads the production land and deferred light shader modules. The script applies the same WebGL2 syntax conversion as `scripts/shaders.mjs`. It draws the real indexed lattice with release WASM heights, cover fields, parent data, survey addressing, mineral skin and a solar shadow map. It bypasses gameplay and the Babylon render loop. The four attachments use the production formats. The comparison reads every channel including alpha, before temporal filtering or tone mapping. A changed sample exits with code 2 after saving `shader.json`. Broken controls fail separately.

The default uses two tiles, four camera poses and three lighting conditions. It compares the warm shader against a repeat and the Dune specialization. The optional noise probe changes the four lattice hashes in the warm shader alone. The flooded control deliberately forces Dune on a rejected packet and must produce a visible disagreement. The 120 × 80 overview includes the projected tile boundary. With `--crop` the same framebuffer samples the centre of a 1920 × 1080 viewport. Projection, derivatives and the detail lens then use the full view. The low sun case exercises the reflection colour output.

`--contact` draws sixteen 2 m tiles and one nested 257 × 257 contact patch. It uses the general contact shader, the real height lookup, the inset map, the contact water table, the production overlap and the two-unit polygon offset. The CPU uses 8 m level-zero tiles for normals along the rim, as in `tiles.height`. Camera poses stress the rim, the view from the ship, rotation, landing, retraction and zoom. The patch stays centred at one launch location. The lens moves independently over this controlled geometry.

Each order is drawn normally and again with only the colour cleared between layers. The second run retains the first depth and reveals which samples of the second surface survived. The reconstructed result must equal the direct draw. Counting covered samples once per layer gives an estimate of the work subject to depth rejection. This excludes overdraw within each layer. A pixel surviving both ways is a depth tie. Direct attachment comparisons detect visible order changes. The omission control must detect missing contact detail.

`--prepass` includes the order study and adds two candidates. The first draws contact with colour writes disabled and then repeats the original tile and contact draws. Babylon uses LEQUAL in this path. The final opaque winner at each sample has depth less than or equal to every contact fragment. It still passes when the same contact depth is present early. All tied fragments keep their original order. This requires identical rasterization, polygon offset, depth writes and coverage, with no blending or other side effects. The second draws contact first, then uses strict LESS for tiles. A coplanar earlier solid in the rim view tests whether the second candidate rejects a tile that used to win. Only the first candidate controls the exit code in this mode. With `--contact` alone, any difference under simple reversal exits 2.

`--rings` extends the prepass study by comparing three smaller depth draws. Each uses original triangles only, from the outermost 12, 28 or 48 cell rows and columns of the patch. The inner square stays out of the prepass. Its half width is 80, 48 or 28 m respectively. Both colour draws always keep the full mesh. The study checks that enlarging the ring never increases the surviving tile coverage, and fails on any changed output. Compare the additional triangles with savings by pose. A camera low over the inner square can see little benefit from a rim.

`terrain-review.mjs` checks the stored counts and controls and writes a standalone `index.html` in each run directory. Each PNG shows reflection, packed normals, base colour and material properties side by side. Read the table for small changes and differences in alpha.

## First material results

Across 24 matched overview views and their 1080p centre crops, 395,997 covered samples agreed exactly across all four targets for the warm repeat, Dune specialization and alternate noise calculation on warm. The forced flooded comparison changed all 24 overview views. This checks the two changes individually.

Across 12 contact views, 83,553 samples saw terrain. Simple reversal reduced the two-layer count from 149,802 to 83,692. Contact hid 66,239 tile samples and tiles hid 129 contact samples. All ten depth ties changed the result, spanning six views and reaching a 179-step difference in a packed normal channel. That first run used 2 m heights for the CPU rim blend. The current probe uses 8 m. Preserve the original tie winner. A full prepass adds another 131,072 contact triangles. Measure actual GPU time before enabling it.

These are isolated SwiftShader comparisons. The harness leaves optional vegetation and loose stone maps empty. In a game frame the player, buildings, shadows, clouds, full lighting and temporal reconstruction also affect the result. Report the measured differences separately from actual GPU timing.

## Moving contact uploads

```sh
node --test src/sandbox/land/detail.test.mjs
node scripts/flight-study/terrain-updates.mjs artifacts/packets-01.json dune forest alpine ice badlands
```

Each preset gets one launch survey, all the level-zero tiles needed for contact normals and ten release WASM detail packets. The first packet allocates the mesh. The following nine travel 8, 24 and 44 m along one or both axes. These positions sample the three clearance bands. The study fixes the chart and assumes fully loaded terrain. The ship can move more between updates in real flight.

The reference refines the surface, then writes the raw heights as the ledger used to do. The candidate refines directly for the ledger. Each packet must agree byte for byte across nine attributes, collision heights and topology. A synthetic packet changes all four eligible attributes at one interior point. Both introducing and removing that change must request fresh uploads. The binder test counts dynamic updates through Babylon NullEngine. Repeated timings alternate reference and candidate after warmup, excluding binding, validation, generation and transfer.

The original nine Float32 buffers submit 8,454,272 bytes per update. On the first active run the Dune course kept grass, mineral, earth and burnt unchanged on every step. Forest kept mineral and burnt. The other three kept burnt. This saves 50%, 25% and 12.5% respectively. The CPU already reuses those arrays. Savings concern submitted bytes and calls. The moving path also reuses axis scratch space and skips redundant writes to Y. For mixed coverage it keeps the normal interpolation loop.

Shared samples on consecutive packets have a separate meaning. Per three steps, 166,275 of 198,147 world positions at 8 m, 113,827 at 24 m and 80,707 at 44 m had exactly matching raw packet data. The normal at the same world point can change with grid spacing and rim blending. Never infer equal upload buffers from overlap. Worker sample reuse remains a separate experiment. These tests give no GPU bandwidth or frame-time measurements.

## Contact shading on Dune

```sh
node --test scripts/flight-study/terrain-contact-climate.test.mjs tests/renderer-reflections.test.mjs
node scripts/flight-study/terrain-shader.mjs artifacts/contact-field --contact-material
node scripts/flight-study/terrain-shader.mjs artifacts/contact-crop --contact-material --crop
node scripts/flight-study/terrain-review.mjs artifacts/contact-field artifacts/contact-crop
```

The near surface has its own float attributes. Test the final 257 × 257 values after rim blending. A current whole-field certificate from `contactWindow` permits checking one tuple of a constant field. State and climate always need a complete check on eligible packets. The packet course above admitted ten of ten Dune packets and none at the other four sites. The Dune check took about 0.31 ms per examined packet in the Linux probe.

Both shaders retain the live contact water lookup. Replacing the nine water pages must affect the picture and the two materials must still agree. A separate control plants an invalid patch, verifies rejection and deliberately draws it both ways to expose the missing vegetation. Every pose needs nonempty coverage. The two centre crops that otherwise missed the patch aim at registered vertices near the cockpit sight line and the rim. Each matched pair uses the same matrix.

Twelve poses under three lights covered 199,410 samples in the overview and 334,875 in the 1080p crops. The general and sand shaders agreed in all four attachments on both ordinary and flooded inputs. The forced planted mismatch appeared in all 36 crops. The overview medians were 97 and 28.7 ms on SwiftShader. Those draws include synchronous readback and exclude two initial pairs. The study records shader linking and the first draw separately. It uses one parked patch and empty scattered-object maps. It cannot predict a hardware frame rate or launch cost.

The extra program is reserved for initial uncut Dune launches selecting the tiled sand variant. Keep general contact ready throughout. The optional material requires successful main and reflected launch draws and a fresh cover proof on every new packet. Reused charts, missed warmups and context invalidation fall back. For whole-flight comparisons, disable only creation of the optional `sand` material in the reference. Check that the trial draws `CONTACT_GROUND` with `DUNE_TILE` on real landing geometry, excluding the launch triangle. Measure startup and warm flight separately.

## Reflection faces

```sh
node --test tests/contact-rows.test.mjs tests/illumination.test.mjs tests/probe-tiles.test.mjs src/sandbox/land/footing.test.mjs
node scripts/flight-study/terrain-shader.mjs artifacts/dune-faces --faces
node scripts/flight-study/terrain-review.mjs artifacts/dune-faces
```

Eight controlled probe positions each produce six 64 × 64 views of the Dune contact patch. Babylon supplies the right-handed cube matrices. SwiftShader draws the isolated patch with a real parked tile ledger. Every variant keeps the original triangle order. The comparison covers the reflection output and three diagnostic RGBA8 targets, including alpha. Removing contact must change the reflection. Empty sky faces are expected.

| Draw range | Submitted triangles | Views with changed samples |
| --- | ---: | ---: |
| Full patch | 6,029,312 | Reference |
| Rows using horizontal bounds | 4,739,072 | 0 / 48 |
| Rows including current heights | 3,230,208 | 0 / 48 |
| Horizontal rows with a 12 m X wedge | 4,340,660 | 0 / 48 |
| Horizontal rows with a 28 m X wedge | 4,381,928 | 0 / 48 |

Triangle counts include the 46 views admitted by the usual sphere test. Height bounds saved 46% of those submissions. The X wedge alternatives require extra index buffers and were tested separately from height bounds. They remain experimental. For a positive X face, the padding required is one metre plus the absolute Z offset minus the X offset. Reverse the X sign on the negative face. An earlier sign error changed several views and was rejected.

The live clip changes only the contact submesh range for the duration of one face. For a 90° face each retained point needs forward depth at least as large as either side coordinate in magnitude. Keep a whole row whenever its box can satisfy that test, with a metre of overlap. There is no new index buffer. An excavated or replaced topology keeps the full draw.

The vertex shader blends raw Y and a triangle from the current height atlas. Both fit inside the union of their height intervals. The lower bound also includes the largest curvature drop on the patch. The atlas lookup follows the same signed labels, fine pages and slot codes as the shader, including positive-side boundary vertices. Every slot upload or release invalidates its cached extrema. Missing, incomplete or conflicting coverage disables height clipping. Shoreline patches require a bound placing the entire grid below the camera-relative displacement threshold, otherwise they keep the full draw.

The probe fixture holds the underlying terrain still. Separate tests vary slot ownership, in-place height updates, shore distance, camera offset, indices and face restoration. This measures contact work on the reflection pass alone. It gives no timing or guarantee about the moving, fully lit game.

## Sharing constant tile fields

**Study only.** Keep the production terrain streams unchanged. A smaller upload raised median submission time in the first software WebGL2 trial.

```sh
node --test tests/tile-streams.test.mjs
node scripts/flight-study/tile-streams.mjs artifacts/terrain-01 artifacts/streams.json --webgl
```

Use a terrain study directory containing `terrain.json` and a fresh output filename. Omit `--webgl` for a CPU screen with Babylon NullEngine alone. With the flag, Chromium requests Metal on macOS and SwiftShader on Linux. Confirm the reported renderer before interpreting a hardware trial. The command requires the matching release WASM and Playwright browser.

For every studied address, bake the actual four child packets and their fade columns from the parent. The baseline submits eight near fields and four parent fields in two buffers. The experimental binder in `tests/tile-streams.ts` checks every four-byte tuple, including the skirt. At most four distinct constant columns share immutable buffers. Each view keeps its own signed normalization. The remaining fields use one buffer per group. A 143,392-byte scratch area avoids permanently duplicating the worker packet for gapped near columns. Early children can borrow their exact matching near attributes. The timed sweep uses already available parents.

Before timing, compare every byte and attribute layout, then simulate context restoration in NullEngine. Separate tests cover late parents, signed views, a changed final skirt byte, cut grids and release of the last borrower. The browser reads back the actual WebGL buffers and checks a diagnostic point for every vertex. A point mixes the twelve fields and cannot identify a mismatch in isolation. The byte comparison is required.

Chromium submits eight tiles per batch. It alternates the order over eight measured sweeps after two warmups. Each sweep covers 32 tiles per site. The longer interval includes diagnostic draws, VAO setup and a synchronous pixel readback. Both timings exclude generation, coarsening, disposal and unrelated frame work. Submitted bytes are counted once per sweep. They exclude the shared position lattice, indices and atlas.

| SwiftShader trial | Submitted MB per sweep | Median submission ms | Median with draw and readback ms | p95 with draw and readback ms |
| --- | ---: | ---: | ---: | ---: |
| Dune baseline | 6.88 | 0.2 | 6.6 | 10.1 |
| Dune shared | 3.26 | 0.5 | 7.0 | 8.3 |
| Forest baseline | 6.88 | 0.2 | 10.2 | 17.7 |
| Forest shared | 4.75 | 0.5 | 11.9 | 15.7 |

The p95 estimates come from only 32 batches per mode and site. Repeat on the target GPU and check whole-flight frame pacing before considering this change. Preserve the existing residency reservation and LOD schedule in any integration. Sharing reduces transfer volume but adds a CPU scan, compaction and buffer management.
