# Should the flight sandbox move to WebGPU?

**Keep WebGL 2 for flight while measuring the slow M1 routes.** At the reported 4–10 FPS, a frame takes 100–250 ms. Reaching the [reduced-detail goal of 30 FPS](../Gravity-Engine-Spec-v1.0.md#chapter-12) requires saving 67–217 ms per frame. Even a free replacement for a single stage could only do that if it accounted for 67–87% of the critical path. No available flight measurement attributes that much time to WebGL submission.

The initial checks used `a0083c1`. The [WebGL workload investigation](sandbox-webgl.md) follows up on `7e7f09b` with terrain, canopy and reflection counts. The M1 rate is a player observation. The checks here use Linux software graphics for correctness. The physical M1 bottleneck and the speed of a WebGPU flight renderer remain unmeasured.

## Try the same flight with less work

After [client setup](../CONTRIBUTING.md#setup), run `./gravity sandbox`. Open a slow flight, copy its address, then append `&flightPixels=921600` and reload. For a matched start try [forest at normal resolution](http://127.0.0.1:5188/sandbox.html?flight=forest) and [forest with the lower cap](http://127.0.0.1:5188/sandbox.html?flight=forest&flightPixels=921600). Use one tab at a time. Remove the parameter to restore the default.

The cap accepts a total of 921,600 to 3,340,000 pixels for the 3D canvas. The CSS viewport, DOM overlay layout and simulation rules are unchanged. The picture and [in-world cockpit displays](../apps/web/src/sandbox/cockpit/computers.ts) can soften. [Distant detail](../apps/web/src/sandbox/view/detail.ts) can disappear earlier because its thresholds depend on output height. This comparison tests the combined effect of those changes.

The table shows the work scheduled after sustained slow frames at 1440 × 810 CSS pixels and device pixel ratio 2 on this branch.

| `flightPixels` | Output | Internal scene | Baseline lighting and postprocess pixels per frame |
| --- | --- | --- | ---: |
| omitted | 2436 × 1370 | 1504 × 846 | 12,077,807 |
| `2073600` | 1920 × 1080 | 1280 × 720 | 7,832,521 |
| `921600` | 1280 × 720 | 1280 × 720 | 4,761,181 |

The [pipeline](../apps/web/src/sandbox/light/pipeline.ts) draws six quarter-area passes (trace, gather and four filters), one internal shading pass, two output passes (resolve and film), six downsample and five upsample passes for glare, and a one-pixel meter. The table sums those 21 target areas, halving and rounding down each glare dimension. The 61% reduction in covered pixels excludes geometry, conditional effects, memory traffic and differences in shader cost. It cannot predict FPS.

Replaying 100, 200 and 250 ms intervals revealed two limits in the [resolution controller](../apps/web/src/sandbox/optics/budget.ts).

* At full Retina output, the first allocation meeting the 60%-per-axis floor is already the initial 1.27 MP tier. Internal resolution stays there even under heavy load. Resolve, glare and film always follow the output.
* At 1080p, the original code reached 720p internally after 31 stable samples at 100 or 200 ms. At 250 ms every interval reset the controller. This branch lets stable slow frames through the trimmed window, bounds their contribution at 240 ms and still resets on gaps over one second. Loading, the normal floors and recovery rules are unchanged.

Slow rendering can also slow flight itself. The [scene loop](../apps/web/src/sandbox/view/scene.ts) passes at most 125 ms per draw into the [pilot update](../apps/web/src/sandbox.tsx). At 4 FPS only 500 ms per second reaches that update before time scaling, even if the worker is idle. The branch leaves this step limit in place.

## Record a moving flight on the M1

Run from the repository root with the installed Chrome channel and hardware acceleration. This uses a release worker and a separate instrumented build. The recorder drives a synthetic camera over real terrain. It does not measure input latency or which submissions reach the display.

```sh
GRAVITY_WASM_PROFILE=release tools/wasm.sh
GRAVITY_PACKAGE_ROADS=1 node apps/web/scripts/renderer-fixture.mjs --timings --out .local/m1-view
GRAVITY_BROWSER=chrome node apps/web/scripts/renderer-motion.mjs \
  --dist .local/m1-view --out .local/m1-ab --realtime --telemetry --timings \
  --camera chase --width 1440 --dpr 2 --steps 900 --speed 535 --seed 68341 \
  forest 'forest&flightPixels=921600' > .local/m1-ab.jsonl
```

The terminal shows a table per flight. Check the adapter in `summary.gpu.renderer` in each `frames.json`. Discard software runs for performance comparisons. Record the Mac model, memory, OS, browser version and power mode. Warm both routes, then repeat in reverse order with a fresh output directory to expose thermal or cache effects. Keep the seed fixed. Check a port such as `'dustport&stand=C4'` separately. Compare to a run without `--timings` to check instrumentation overhead. Use separate [picture runs](unified-renderer.md#reproduce) for visual regressions.

* `summary.delivery` gives raw submission FPS, p50/p95/p99 intervals, worst stall and incomplete frames. Check load time separately in `firstVisibleMs`. Telemetry skips pixel capture, so it cannot certify image quality.
* `summary.timings` lists actual resolutions and stage distributions. The recorder rotates one asynchronous GPU query across the whole update and eight regions. Each region is sampled every ninth draw. Check sample counts. Disjoint, unsupported and outstanding results supply no duration. The percentiles come from different frames and cannot be added.
* Wall time starts after the pilot tick and ends before the final HUD updates. It includes browser and driver stalls and can overlap GPU work. Draw counts are Babylon counter deltas, excluding direct GL calls. If wall time is large with low GPU times, use a browser CPU trace to distinguish traversal, uploads, worker messages and driver waits.

| Where time goes | First experiment |
| --- | --- |
| `update` or gaps outside the measured block | Trace terrain handoffs, pilot and forecast workers, HUD and long main-thread tasks. WebGPU leaves this JavaScript and Rust work in place. |
| `opaque` (scene traversal, uploads and opaque draws) | Compare draw counts with GPU time. Batch or instance repeated geometry. For high CPU submission cost, test WebGPU render bundles on one stable district. |
| `trace` (including weather and shadow updates), `denoise` (including lamp pools), `shade`, `transparent` (including atmosphere) | Isolate the expensive pass with [renderer-cost](../apps/web/scripts/renderer-cost.mjs). Test reduced ray work or fewer filter passes. A WebGPU compute prototype could reuse neighboring samples in workgroup memory. |
| `resolve` or `finish` (glare, exposure, film and final effects) | Compare the two lower caps with the same internal size. Inspect the [nine-sample reconstruction](../apps/web/src/sandbox/light/passes.ts) and glare chain. Check motion trails, text and foliage at the reduced size. |

## Why a backend switch is a substantial port

The [lab](../apps/web/src/presentation/babylon.ts) has a native WGSL path. The [flight scene](../apps/web/src/sandbox/view/scene.ts) creates Babylon's WebGL engine and uses GL fences and context-loss checks. In Chromium 156 with SwiftShader, both Babylon 9.40 engines initialized and reported all four requested texture and buffer capabilities. WebGL reported version 2 and passed [supportsLighting](../apps/web/src/sandbox/presentation/index.ts). WebGPU reported version 1, failed that gate and had no `_gl`. A comparison that silently drops hybrid lighting, particles and wreckage would be invalid.

At the tested revision, 83 TypeScript files under `apps/web/src/sandbox` contain GLSL `void main` declarations and 11 directly reference `._gl`. These file counts overlap. The port needs explicit attachment layouts for the four surface outputs, depth sampling and rebinding, shader conversion, uploads and device recovery. [Ray traversal](../apps/web/src/sandbox/light/trace.ts) walks a tree in a texture. Changing shading languages retains that workload. Keep the Rust worker and simulation authority independent.

The [earlier M2 skylight experiment](../tools/flight-gpu/README.md) saw a Badlands survey round trip of 2.305 ms in WebGL and 2.510 ms in WebGPU. Resident batched GPU time favored WebGPU (0.397 vs 0.246 ms). It was an overloaded machine and an occasional terrain job. The [older virtual Mac recording](unified-renderer.md#measured-flight-delivery) already ran WebGL over ANGLE Metal. Neither measures physical M1 gameplay.

**Decision rule.** Prototype the largest measured cost with identical inputs and GPU-resident outputs. Keep WebGL as the control. Before expanding the port, demonstrate a repeatable gain in whole-route frame intervals at matched resolution, coverage and lighting on the M1. Include p95 stalls, context recovery, memory pressure and a sustained run. If the remaining work alone exceeds 33.3 ms, address that too.

## What ran here

The release worker, production client build (port baking disabled) and 104 focused tests passed, including the orbital sea shader check run with `--gpu`. In Chromium 156 on Linux, the production canvas kept hybrid lighting and the same CSS size at all three output sizes above. An invalid cap restored the default.

At 128 × 72 on SwiftShader, a fixed-step orbit over the forest logged all eight stages on 21 moving frames. The route flagged incomplete lighting. On the original `6deec4f` base the ground-level forest timed out before control after five minutes and again with a ten-minute test timeout. The retry reported settled terrain and ready shadows while launch was still preparing. No ground gameplay timings were collected. A timed-out recording now includes the last canvas state when available.
