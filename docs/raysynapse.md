# RaySynapse flight renderer

The `work/raysynapse-sandbox` checkout uses WebGPU throughout the flight sandbox. Its simulation is still the Gravity Rust worker. The evaluation starts from the WebGPU port through `8ee5ae559` and includes the committed main artwork through `167f5949e`. It leaves the main checkout, in-progress art and older cached previews alone.

## Play this checkout

Run `./gravity sandbox --open` at the repository root. The [desktop and alternate port options](webgpu-preview.md) use the same client. Use a recent browser with hardware WebGPU enabled. There is no WebGL fallback. The failure screen offers recovery if access to WebGPU, the native module or the device fails. When switching branches inside a previously installed checkout, refresh the web dependencies with `npm ci --prefix apps/web`.

Once a flight is visible, inspect `#space` in DevTools. Its `data-graphics` is `webgpu` and `data-renderer` is `raysynapse`. The canvas dimensions are the display size. `data-render-size` is the material grid used for the current image. A change of the latter during a heavy scene is expected. Use a release build for comparisons. Development builds generate some assets on demand.

## What draws a frame

1. Gravity advances the mission, weather, vehicles, vessel systems and camera. The WebGPU adapter owns the browser device, bounded frame queue and device recovery. A new device gets a new renderer.
2. [RaySynapse](../apps/web/src/raysynapse/index.ts) opens its camera on that device. Its native frame constants supply the actual sample dimensions, jitter and pre-exposure. The planetary view and the native draws use the same projection, even at odd sizes.
3. The [flight material pass](../apps/web/src/sandbox/light/pipeline.ts) uses Babylon's WebGPU scene and resource APIs to encode the existing procedural ground, water, air, vehicles, glass, weather and lights. The custom [surface shader](../apps/web/src/raysynapse/surface.wgsl.ts) writes HDR radiance, depth and motion into the native camera. [Navigation lenses](../apps/web/src/raysynapse/navigation.ts) are RaySynapse stage objects, so a wing, station hull or nearer terrain can occlude them.
4. The [device adapter](../apps/web/src/gpu/device.ts) submits the planetary work before the native draw on the same queue. No frame is copied through the CPU. RaySynapse handles temporal sampling and reconstruction, exposure, bloom, sharpening and presentation. The [SDR finish](../apps/web/src/raysynapse/display.ts) matches the inverse response used by the art. Indicators and near-camera weather draw at display resolution outside the temporal history.

The native base quality setting is intentionally low. Gravity supplies the moving planet, contact shadows, sunlight, reflections and local illumination. A second sky, diffuse grid, shadow page cache and focus blur would consume memory and can double-light the same material. The flight deck and orbit have fixed exposure to preserve dark interiors and the black of space. Daylight uses a bounded histogram response.

## Geometry and visibility

The upstream automatic detail, virtual geometry and shadow-page selectors are designed for packed models. A runtime mesh by itself does not acquire a simplification chain. The sandbox has dynamically generated, deforming and curved-world geometry. This branch uses the following paths.

| Work | Implementation |
| --- | --- |
| Kestrel and station | [Release packing](../apps/web/scripts/releaseDetail.ts) uses RaySynapse's asset preparation code and meshoptimizer. A 0.75 display pixel error budget and hysteresis select detail. Glass, markings, lighting and flexing wings keep their protected faces. The full hull stays available for damage, shadows, picking and refits. |
| Vegetation | The GPU compacts tree and understory lists together in stable order for separate indirect draws. [Projected detail](../apps/web/src/raysynapse/foliage.wgsl.ts) uses measured profiles before distant closed crowns join the seasonal forest surface. Close branches keep the current tree's atlas and merge leaf sprays at small angular sizes. Open forms, reeds and shoreline cover retain their own ranges. |
| Districts | The [depth pyramid](../apps/web/src/raysynapse/occlusion.ts) runs the pinned RaySynapse reduction kernels on the current opaque depth. The adapted box test includes curvature, clipped edges and a depth margin. Equal-depth, uncovered and uncertain samples remain visible. |
| Procedural work | Releases carry the stock species profiles. Workers can return only a crown or only branches. Planting, growth, snow, seasonal colour and damage continue to respond to the world. Water without active local effects uses a prewarmed material variant. Ice, impacts and wakes keep their full paths. |

Stock Kestrel parts, baked ambient visibility and wheel bindings arrive in a separate binary archive. A workshop change can still build its geometry procedurally. A slow or invalid archive also uses that path. This saves startup work. Steady-state draw savings come from the separate, source-checked index sets.

The forest worker requests a separate, lossless archive for the common leaf and needle textures while it draws close-up tiles. The current 29 layers compress from 7.60 MB to 1.88 MB with per-channel differences and gzip. The worker checks the payload before decompression and draws those layers locally if the archive is unavailable, corrupt or still pending 200 ms after the tiles finish. A station launch skips the transfer. The final 61-layer texture has the same dimensions, memory cost and texels on both paths.

The generic packed-model cluster streamer and per-shadow-page LOD are not enabled for arbitrary procedural meshes. A generated tree has no matching authored cluster hierarchy. The flight surface also contains materials outside the native shadow-page system. At a 45 m test distance with a 780 pixel focal length, the upstream cluster selection retained 96,999 of 99,180 Kestrel chassis triangles. The whole-draw flight selector can use 60,498 triangles at that distance. Its distant level uses 31,375. Articulated landing gear retains its own open, coarse and retracted ranges.

The branch worker, resident draw list and both shaders use the same projected height. Narrow conifers finish exchanging individual sprays for their measured crown at 66 detail pixels. Round crowns keep their sprays down to 22. Both retain the near handover at 92–118 m. Zooming in requests any missing branches and keeps the measured crown visible until its replacement is ready.

On adapters with `shader-f16`, the dense plant shaders use narrow interstage values for selected lighting and material fields. Position, derivatives, masks, seeds and branch transitions retain their existing precision. The shader tests compare coverage and lighting on the same adapter with these transfers enabled and disabled.

## Meadow and inland water

The [meadow shader](../apps/web/src/sandbox/land/meadow.wgsl.ts) uses a global position for grass colour, fine shading and the surface normals. Broad swaths follow soil depth, frost and drying. Fine structure fades with the area each pixel covers. The [survey origin](../apps/web/src/sandbox/land/meadow.ts) carries both the tile number and the offset within it so a new local coordinate frame can sample the same ground. **High meadow** and **Mountain meadow** show open country and steep slopes on this planet.

Estuary's inlets occupy flooded terrain triangles. They receive the [inland water material](../apps/web/src/sandbox/land/inland.wgsl.ts) directly. Three bands of surface waves use a prevailing direction, so a gust changes the roughness without turning the whole surface. Depth changes the light from the bed and the colour near the banks. The [water frame](../apps/web/src/sandbox/land/poolFrame.ts) carries wave phase across surveys. The transient exhaust wake starts over when the local patch is replaced. The underlying contact surface follows the surveyed waterline. A shallow flooded bank can still have solid ground underneath the aircraft. Offshore water uses the separate [ocean spectrum](../apps/web/src/sandbox/ocean/cascades.ts) and the swells shared with the landing solver.

## Motion and frame stability

When the camera follows a service vehicle or shuttle, its course sets the speed for terrain and vehicle detail. During a camera transfer, the course blends with the Kestrel's at the same rate as the view. Orbiting the camera or slowing down the offscreen ship leaves the tracked vehicle's detail alone. Flight dynamics, terrain warnings and survey prediction still use the ship's own state.

On approach, [one worker per scene](../apps/web/src/sandbox/port/apronWork.ts) prepares the nearest detailed vehicles and service equipment. Both landing sites share a 24 MiB limit for prepared models awaiting upload. At most one model moves to the GPU per frame. The normal road model keeps drawing at the current wheel position and steering angle until the replacement can draw. If the worker fails, the renderer builds one requested model locally per frame. This fallback can still produce a slow frame.

The [street worker](../apps/web/src/sandbox/view/streetModels.worker.ts) measures lights, bounds and windows from the final vertices of detailed terminal buildings. It sends the exact room positions and seeds with the pane buffers. It also reports buildings with no windows, so the first draw can skip that search even for a large apron.

The [street loader](../apps/web/src/sandbox/urban/batches.ts) checks its 2.1 ms budget between buffer uploads, including the two window attributes. An individual WebGPU call can still take longer. The existing building stays visible until a complete replacement can enter the next placement survey. Turning away during upload releases the unfinished geometry. A later approach can order it again. The 128 MiB budget for unused close-up models includes both pane buffers.

Camera cuts invalidate history. Ordinary rotation, continuous zoom, a changing sun and travel across a planetary coordinate frame can reuse it. Sky, cloud fronts, terrain and individual vessels have different previous positions. Near grass can exchange samples with porous soil in calm, nearly motionless views. This softens the grass slightly.

When the simulation and camera are both still at native resolution, a pixel can alternate between bark, needles, another tree, a hillside or clear sky. Even a close grass blade can exchange places with the ground in the sampling pattern. The renderer records the actual last depth. A predicted depth below `-2` asks the native resolver to check that sample at the same pixel. The SDK's `-2` marker keeps its original meaning. Crown support expires after twelve consecutive background samples, on a change of view or when an unrelated material covers that pixel. The four-byte foliage buffer shares its age and sky flag with the original depth key. Keeping its mantissa intact avoids a second rounding step when writing the half-float attachment. Water, moving views, clouds and unmarked surfaces keep their own rejection rules.

In the external ship view the camera applies a two-millisecond shutter to moving surfaces. Reduced motion disables this pass, as does `?motionBlur=0`. Cockpit instruments and HUD text remain outside the shutter. All passes use the same WebGPU device. The [pmndrs composer](https://github.com/pmndrs/postprocessing/blob/main/src/core/EffectComposer.js) expects a Three.js WebGL renderer, so this fork uses RaySynapse's existing native bloom and temporal resolve.

The [resolve cache](../apps/web/src/raysynapse/resolve.ts) reads the actual camera upload each frame. It compiles separate native and reduced-resolution versions of the physical resolve in the background so the GPU can skip the unused sampling path. Both versions keep the original pipeline layout and attachments. The general shader draws during compilation and stays available if a driver rejects a variant or the camera uses defocus or a long exposure.

Sustained frame pressure can switch the material grid to RaySynapse's 67% reconstruction path. Larger displays can step down to 50% after another two slow measurement windows. By default both grids need at least 360,000 pixels and a short dimension of 400 pixels. A 1280×720 display can use 858×483. A 1919×1079 display can use either 1286×723 or 960×540. The renderer filters out isolated stalls and requires healthy frame intervals and queue headroom to increase resolution.

**World → Performance → Prefer frame rate** lowers the output limit from 3.34 to 1.45 million pixels and allows reconstruction from 230,400 pixels with a short dimension of at least 360. This makes a 640×360 input available at 1280×720. On a 1440×900 window with a device pixel ratio of two, the output changes from 2311×1444 to 1523×951. The choice takes effect on return to flight. It starts a new timing sample and clears camera history. The output lens remains fixed as the material grid adapts, so a timing spike cannot change model detail. Canvas aspect and control coordinates stay the same. Fine moving details can soften with a smaller input. Reconstruction cannot remove all geometry, CPU or simulation costs.

## Run the checks

The following commands start at the repository root after the first successful release launch. The GPU suites need one real WebGPU browser. Close other GPU-intensive work before collecting timing.

```sh
python3 -m unittest tools.test_sandbox
cd apps/web
npm run typecheck
npm test
export GRAVITY_BROWSER=chrome
npm run test:webgpu
npm run test:raysynapse:release
npm run test:raysynapse:transitions -- --dist dist --out ../../.local/raysynapse-transitions
npm run test:raysynapse -- --smoke
```

For a paired flight run, supply a release directory from the WebGPU port built with the same simulation and the same city packaging settings. The runner requires identical simulation Wasm and flight worker entry code, ignoring only the eight-character build hashes in JavaScript import paths. It records the original SHA-256 hashes and paths and flags differences in shared dependencies. Both builds run unmodified and alternate order. Omitting both comparison options measures only this checkout.

```sh
npm run test:raysynapse -- --baseline ../../.local/control-latest \
  --width 1280 --height 720 --dpr 1 --seconds 8 --warm 3 --repeat 2 \
  --checks --stability --out ../../.local/evaluation
```

To compare both display preferences on the same release, use `--baseline dist` and `--prefer-frame-rate`. Only candidate flights enable the switch. Each launch uses a fresh browser context. For a Retina check try `--width 1440 --height 900 --dpr 2`.

When comparing two complete versions of the game, replace `--baseline ../../.local/control-latest` with `--previous-release ../../.local/old-dist`. This explicitly allows a change to the flight simulation. The report flags that comparison and lists the changed worker components. Input, trajectories and scene contents may diverge. Treat these figures as a measure of the whole game. Use matching simulations to attribute a gain to a renderer change.

Open the printed directory's `index.html` to compare HUD-free stills. The companion `report.json` includes the actual frame intervals, processing grid sizes, launch state, input response, errors and browser build. The runner counts distinct submitted canvas images. Browser animation callbacks alone do not count. A submission time does not measure display scanout. One percent low is the reciprocal of the average of the slowest one percent of frame intervals. At 60 FPS the budget is 16.67 ms. Review p95 and the counts over 25 and 50 ms alongside the mean.

Most scenes use trusted thrust and turn inputs. The tanker camera follows a service vehicle while the simulation runs because manual thrust exits the tracking view. The separate recovery checks deliberately lose a device and exercise the unsupported-device and missing-module screens outside the timing window. For an individual case use `--scenes forest,marsh,spaceport`. Optional `--min-fps` and `--max-p95` gates apply to each candidate trial.

Steady frames can hide slow simulation updates. `input.pilot` measures every positive-duration pilot request sent while thrust was held, including replies received after release. The first, p95 and worst times include message delivery in both directions. `worstAtMs` gives the start of the slowest request relative to the thrust keydown. Check an eight-second `forest` flight for both cold launch and low turns through the trees.

The optional `--stability` check reads up to 15 consecutive canvas images at the same paused launch pose. It starts after 80 settling frames and releases all the readback buffers before the timing warmup. It measures adjacent luma changes and short reversals, counting a spike when a pixel is at least 12/255 brighter or darker than both neighbours. The images include changing effects such as snow, lights and blowing foliage. This is a way to find problem views for review. The metric alone cannot separate aliasing, legitimate animation and blur. The JSON includes sample dimensions, stride, observed material grids and the distribution tails.

The separate transition run follows submitted images through launch, thrust and turn, cockpit, chase, orbit, returning to the ship, resizing, changing the pixel density alone and a night departure from Dustport. It checks the visible output and active viewport, detects stale and uniform pictures, and saves sample sheets. The extra readback work makes this run unsuitable for FPS timing.

## Maintaining the fork

The [browser fork](../apps/web/scripts/raysynapse.ts) is a set of checked Vite transforms against [RaySynapse v0.1.0-alpha.14](https://github.com/georgevibing/raysynapse/tree/db56dccc9d8d514c978564f415812d5e25173c87). It uses the released native WebAssembly and shader packs. The installed package stays untouched. Production contains no patch to browser WebGPU prototypes. The measurement runner installs observers on its own test page.

For a version upgrade, review the pinned source, generated JavaScript hashes, WebGPU command layout, native frame offsets, motion and depth encoding, shaders and asset formats together. An unknown generated module or an ambiguous shader hook must fail the build or initialization. Update the lockfile and hashes only after reviewing the changed interface. Check the upstream and third-party notices in `dist/raysynapse-notices.txt`, run both GPU suites and compare representative release flights before adopting an upgrade.
