# WebGPU flight rendering

The orbital lab, presentation views and flight sandbox use the same [device setup](../apps/web/src/gpu/device.ts). Serve the app on HTTPS or loopback. A browser must expose `navigator.gpu` and return an adapter and device. The adapter represents the GPU capabilities available to the browser. The TypeScript subclass owns Babylon integration, resource ranges and native shader enforcement. Application stages are WGSL. A missing device leaves the orbital lab in telemetry mode and exposes the sandbox launch error.

## Follow a frame

1. The [flight loop](../apps/web/src/gpu/flight.ts) admits a browser frame. The [queue](../apps/web/src/gpu/frameQueue.ts) limits work in flight to two frames, wakes a held request when work retires and avoids drawing to a hidden tab. No per-draw GPU wait is required.
2. The [scene](../apps/web/src/sandbox/view/scene.ts) resolves the lens, chart and current camera. Flight prediction can put arriving terrain and vegetation earlier in a worker queue. The view still determines the visible region. [Grass forecasting](../apps/web/src/sandbox/renderer/grassFlight.ts) rejects a camera cut or orbit as evidence of ship motion. [Reflection updates](../apps/web/src/sandbox/renderer/probeTravel.ts) distinguish predictable travel from a discontinuity.
3. [World fields](../apps/web/src/gpu/fields.ts) accept the latest pending update and run before the views that consume them. [Commands](../apps/web/src/gpu/commands.ts) keep operations that read freshly rendered data on the graphics encoder. Each submitted range retains its values until safe to reuse, including a flush between two views. [Draw streams](../apps/web/src/gpu/draw.ts) keep eligible instance data resident.
4. The [pipeline](../apps/web/src/sandbox/light/pipeline.ts) renders the surface attachments and resolves occlusion, weather, light and the camera image. The production [visibility pass](../apps/web/src/sandbox/light/visibility.ts) uses the current depth, surveyed sunlight, local contacts and roof information. The sky probe provides environmental light. Full stochastic path tracing is available only to development and test fixtures. The shipped lighting path avoids paying for full ray traversal and its denoising chain in every view.
5. [Temporal reconstruction](../apps/web/src/sandbox/light/temporal.wgsl.ts) and [bloom](../apps/web/src/sandbox/light/bloom.ts) produce the output. The [internal resolution budget](../apps/web/src/sandbox/optics/budget.ts) uses trimmed intervals during sustained play and distinct thresholds for reducing and restoring size. The output size, overlays and picking remain tied to the canvas. At 1280 × 720 and below, the budget keeps the full scene size.

Device loss invalidates device-owned work. The flight owner restarts its renderer. Presentation recovery reacquires a device. A live shader or compute error fails preparation and offers retry. Never reuse GPU objects, submission state or a temporal history across device replacement. Test failure before launch, during asset loading and after the player changes the camera.

## Measure a change

After [client setup](../CONTRIBUTING.md), run these commands from `apps/web` in a fresh directory per revision. Use a release WebAssembly worker on both sides. The Chromium channel below requires the matching Playwright browser.

```sh
export GRAVITY_BROWSER=chromium GRAVITY_PACKAGE_ROADS=1
npm run build
npm run test:webgpu
out="$(mktemp -d)"
node scripts/renderer-fixture.mjs --root . --native --out "$out/fixed"
node scripts/frame-suite.mjs --dist dist --fixture "$out/fixed" \
  --suite full --only low-forest,low-dustport,low-dune,live-dustport \
  --out "$out/timing"
```

The engine always uses native WebGPU. In these measurements **`--native` means fixed native pixel dimensions**. Omit it on a separate build to measure adaptive internal resolution. Keep the two results separate. The `live-` entries start the production application. Motion entries replay camera and ship poses at wall-clock speed. Add `--baseline <prior-directory>/report.json` to the second invocation to check compatible jobs. For the broad sweep remove `--only` and partition with `--shards 12 --shard 0` through `--shard 11`. Keep one timing run per machine. Record the host, browser, adapter, build and baseline CPU use for every job.

For Linux correctness checks on a trusted isolated machine without a GPU, set `GRAVITY_SOFTWARE=1` explicitly. Keep those results out of hardware timing tables. For camera recovery, screenshot and interaction coverage, run `npm run visual` on a hardware adapter with the matching platform references.

### Check what the pilot saw

```sh
node scripts/renderer-fixture.mjs --root . --native --cover --terrain-error --out "$out/depth"
node scripts/frame-suite.mjs --dist dist --fixture "$out/depth" \
  --suite full --visual --pace-visual \
  --only low-forest,low-dustport,low-dune,reverse-meadow --out "$out/poses"
```

The visual route preserves every pose. Pacing prevents a fast recorder from advancing the camera ahead of the simulation timeline. Check `visualTiming` for late frames. Omit `--pace-visual` for a separate loading stress test. Never infer FPS from either recording. The [terrain check](../apps/web/scripts/terrain-error.mjs) compares the submitted surface with a finer worker survey after the flight. A coarse spacing warning alone does not measure a visible error. A small projected displacement alone cannot rule out changes in lighting, silhouettes, coverage or material detail.

Use [motion diagnostics](../apps/web/scripts/renderer-motion.mjs) on separate runs. A `--work` fixture and `--profile-frame work` collect main-thread spans. The GPU profiler requires timestamp support on the actual device. Where timestamps are unavailable, use repeated paired changes with an unchanged scene seed, camera, resolution and build inputs. Vary execution order. The [canvas observer](../apps/web/scripts/gpu-observer.mjs) counts submitted images. Request callbacks, worker throughput and swap-chain submissions are distinct measurements. Only the compositor can establish actual presentation.

Check the slowest camera leg, 95th percentile, startup and interrupted routes alongside aggregate rates. Keep flags and failed controls visible. The [earlier motion studies](unified-renderer.md) retain the versions on which they ran.
