# Terrain skylight on Apple Silicon

This experiment asks how much a native command queue helps one real terrain operation. It runs independently of the game and adds no runtime renderer or setting.

Use an Apple Silicon Mac with native Node 24, Chrome with hardware acceleration, the macOS SDK and the [client prerequisites](../../CONTRIBUTING.md#setup). The command builds the locked release worker and compiles the small native host with clang. Metal compiles its shader at runtime. No separate offline Metal compiler is required.

```sh
node tools/flight-gpu/run.mjs --check
node tools/flight-gpu/run.mjs --bench
```

Each command uses its own directory under `.local/flight-gpu/`. It prints the location of `result.json`, which contains device names, revision, input, output and worker hashes, pixel comparisons and, for `--bench`, the individual samples and nearest-rank p50 and p95. Each grayscale PNG shows the production reference, browser JavaScript, WebGL 2, WebGPU and Metal from left to right. Run benchmarks on an otherwise idle system. An unsupported system, missing hardware adapter or incorrect image causes a nonzero exit.

## What the test covers

The [landing sites](../../apps/web/src/sandbox/simulation/worlds.ts) come from the globe's standard Badlands and Ice flights. The Rust worker produces a 353 × 353 nonuniform survey at each site and a [65 × 65 tile](../../apps/web/src/sandbox/land/tile.ts) under the initial approach. The tile case asks how well the survey algorithm would scale down. The game already assigns lighting to tiles separately.

[grid()](../../apps/web/src/sandbox/land/field.ts) supplies the reference. It estimates skylight obstruction by sampling eight directions at offsets of 1, 3, 9 and 27 cells. Each slope uses horizontal distance in metres. The tool packs the actual positions once as RGBA32F, then sends identical bytes to every implementation. Only the green channel of the RGBA8 output carries skylight. The other channels expose unwritten pixels.

The extracted JavaScript loop must reproduce every reference byte. For 32-bit shader arithmetic the allowed error is at most one byte per pixel with a mean absolute error no greater than 0.01 on the 0–255 scale. Every destination in a batch must match the first result exactly. No screenshot comparison is needed.

## Reading the timings

All timings are milliseconds per grid. Six warm-up rounds precede 31 measurements per mode. Modes rotate between rounds. The backend order reverses for the second site.

| JSON field  | Included work                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `cpu`       | Browser JavaScript skylight loop on the same positions                                                        |
| `resident`  | Submit one GPU job and wait for completion, with input already on the GPU                                     |
| `uploaded`  | Update the input texture, submit one job and wait for completion                                              |
| `roundTrip` | Update the input texture, submit one job and read all output bytes back to the CPU                            |
| `batch`     | Reuse the input for 12 surveys or 64 tiles, each with its own output. Wait once, then divide by the job count |
| `gpuBatch`  | Device-side interval per job from a batched draw or dispatch, where available                                 |

The survey transfers 1,993,744 input bytes and 498,436 output bytes. The tile transfers 67,600 and 16,900. GPU-only timings exclude these transfers. WebGL uses a fragment draw and a fence, WebGPU a compute pass and queue completion, and Metal a compute encoder and command-buffer completion on shared textures. The readback path uses each API's own synchronization. Browser timers measure a separate instrumented batch via a disjoint timer query or pass timestamps. Metal reports the command buffer's GPU start and end. These clocks have different boundaries and precision. A disjoint or unavailable measurement is omitted.

`setup` includes backend initialization, shader setup and allocation. `first` is the first grid with readback on GPU backends. Driver caches may already be warm. These fields exclude browser or process startup. World synthesis, position packing, tile scheduling, other material channels, scene drawing, frame presentation, power and sustained memory pressure lie outside this test. The batch reuses a single input and gives a throughput estimate for warm data. It cannot predict frame rate, initial loading time or throughput over a route through new terrain.

## M2 observation on 26 December 2026

The benchmark ran on a 16 GB Apple M2, macOS 26.6.2, Chrome 159.0.8154.113 and Node 24.16.0. The base revision was `bc1441eb0a4222bdb4ae5e62671aab7491f6097f` before the soil format update. The release worker SHA-256 was `ae2d40272c8110d7daf5c437428fbaf5b67f4cc2515a65d27691626e8c9df213`. Both globe missions used seed 2026 and tile (−4, 0) at level zero.

The three GPU outputs had identical hashes in all four cases. Across 257,668 pixels, two differed from the production JavaScript reference by one level, one in each survey. Both tiles matched exactly. The extracted JavaScript loop matched every reference byte.

**The host was heavily loaded.** During this run the one-minute load average reached 228 and swap usage exceeded 8 GB. The backend tests ran in sequence. Changing system load can dominate either site or backend differences, especially the Ice Metal rows. Repeat on an idle system before estimating a speedup.

The numbers below are p50 / p95 milliseconds per grid. The CPU column times the JavaScript loop, and the remaining columns show upload, dispatch and readback together.

| Input           |             CPU |        WebGL 2 |        WebGPU |           Metal |
| --------------- | --------------: | -------------: | ------------: | --------------: |
| Badlands survey | 37.855 / 42.190 |  2.305 / 3.735 | 2.510 / 3.830 |   1.162 / 2.323 |
| Badlands tile   |   1.385 / 1.495 |  1.010 / 2.310 | 0.625 / 1.130 |   0.320 / 1.732 |
| Ice survey      | 55.290 / 70.930 | 7.200 / 18.255 | 2.975 / 7.165 | 18.484 / 43.256 |
| Ice tile        |   1.260 / 1.305 |  0.985 / 1.405 | 0.900 / 6.525 |  7.026 / 20.475 |

Here are the other measured intervals for the same run. The final column uses device timers in a separate instrumented batch in the browser, so it can exceed the uninstrumented batch wall time.

| Input           | API     |        Resident |     With upload |          Batch |     GPU batch |
| --------------- | ------- | --------------: | --------------: | -------------: | ------------: |
| Badlands survey | WebGL 2 |   1.445 / 2.180 |   2.160 / 4.000 |  0.498 / 0.792 | 0.397 / 0.741 |
| Badlands survey | WebGPU  |   0.705 / 1.675 |   2.275 / 2.710 |  0.317 / 0.588 | 0.246 / 0.453 |
| Badlands survey | Metal   |   0.604 / 1.311 |   0.930 / 1.469 |  0.326 / 0.472 | 0.260 / 0.436 |
| Badlands tile   | WebGL 2 |   0.965 / 2.175 |   1.010 / 2.780 |  0.102 / 0.172 | 0.107 / 0.234 |
| Badlands tile   | WebGPU  |   0.505 / 1.585 |   0.600 / 1.310 |  0.040 / 0.080 | 0.029 / 0.059 |
| Badlands tile   | Metal   |   0.327 / 1.914 |   0.380 / 1.214 |  0.032 / 0.060 | 0.024 / 0.041 |
| Ice survey      | WebGL 2 |  5.160 / 20.610 |  7.425 / 21.355 |  0.750 / 2.395 | 0.459 / 2.019 |
| Ice survey      | WebGPU  |   1.030 / 4.975 |   2.640 / 4.110 |  0.266 / 1.951 | 0.158 / 1.977 |
| Ice survey      | Metal   | 18.074 / 38.504 | 13.610 / 44.466 | 2.235 / 10.698 | 1.384 / 5.126 |
| Ice tile        | WebGL 2 |   0.925 / 2.760 |   0.975 / 1.960 |  0.109 / 0.162 | 0.160 / 0.344 |
| Ice tile        | WebGPU  |   0.575 / 1.395 |   0.740 / 4.945 |  0.033 / 0.111 | 0.012 / 0.067 |
| Ice tile        | Metal   |  7.800 / 29.354 |  6.983 / 22.385 |  0.182 / 0.636 | 0.025 / 0.184 |

The useful next step is to test batching within the existing flight renderer. Keep positions and lighting on the same GPU context and let the next draw consume the result directly. For example, a Badlands tile took 0.965 ms to submit and wait for in WebGL with resident positions. Waiting once for 64 jobs brought that down to 0.102 ms per tile. New tiles will still cost bandwidth. A separate WebGPU context would add a transfer back to the WebGL renderer. The full survey is infrequent and creating a fresh context just for this job can cost more than the JavaScript loop. This experiment alone does not justify a native rewrite.

## What a Mac port would involve

The flight scene uses Babylon's WebGL engine. Chrome already submits that work through ANGLE's Metal backend on the tested Mac. The [separate browser workbench](../../apps/web/src/presentation/babylon.ts) can initialize WebGPU and its [Earth shaders](../../apps/web/src/earth.ts) include WGSL. Those programs do not implement the flight scene.

At revision `bc1441eb`, 173 sandbox TypeScript files referenced Babylon, 69 contained GLSL `void main` declarations and 11 referenced the WebGL context directly. Those counts overlap. A WebGPU flight client needs replacements for direct context calls, multiple render targets, texture uploads, shader variants and recovery. A native client would also need its own scene ownership, cockpit, input, audio and distribution. The headless Rust simulation and world recipes can stay authoritative. Packaging the same web client in a window would retain its graphics path.

Before funding a port, replay the same flight observations through one representative descent. Keep site, weather, camera, output resolution, exposure and detail coverage fixed. Measure time to the first complete image, steady and worst frame times, input latency, memory pressure, thermal drift and image stability at the same coordinates. Require a sustained improvement in the missed frame or streaming budget at equivalent image quality before replacing the client. A device reporting the Metal ray tracing API alone gives no evidence of fast traversal.
