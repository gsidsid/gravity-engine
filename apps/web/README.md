# Gravity Engine browser

Run `./gravity sandbox --open` from the project root to [fly the orbital sandbox](../../docs/sandbox.md). Its live worker, interchangeable modules, checkpoint and burn planner run locally. The lab and optional relay below have their own entry point.

The [headless content compiler and optional presentation toolkit](../../docs/assets.md) are separate from the orbital lab. Start with `npm run assets -- inspect examples/assets/relay.json` in this directory to inspect a GLB and its workshop connectors. `npm run presentation` builds a temporary Playwright fixture with no Rust, database, live simulation or external network dependency.

The **Orbital lab** samples a private Earth orbit in the Rust worker. The **Shared relay** opens a separate, optional connection to the local authority. Its deadlines continue while the orbit is paused, scrubbed or discarded. Neither the camera nor a local edit can change the server's clock.

From the project root, run `./gravity dev`. Open [the lab](http://127.0.0.1:5173/) or [Alpha](http://127.0.0.1:5173/?online=alpha) and [Beta](http://127.0.0.1:5173/?online=beta) in separate tabs. The default lab makes no network calls outside loopback. Click **Shared relay** to connect to a running disposable host. The relay needs the exact local origin and port, plus the host on port 8765.

- Press **Space** or click **Play** to sample the next part of the orbit. Playback loops after one period. Scrub, return to periapsis or click a visible Pe or Ap marker to seek. Changing tabs pauses the private cursor.
- Enter a periapsis altitude from 200 through 5,000 km and eccentricity from 0 through 0.46. **Apply orbit** replaces the private forecast at periapsis. **Export** saves the observed state in SI units and a flat path of consecutive XYZ samples.
- Drag or pinch to rotate or zoom. **F** fits the current view. Click the model to inspect it. **Layers** changes visibility and resolution. The instruments toggle to the right of the wordmark opens telemetry on small screens.
- On the shared panel, claim the relay and run it from Alpha. Drain from Beta during the first second, then watch the interruption. Refill while idle. Reconnect by reloading either tab. The connection uses the host's generated Protocol Buffers bindings. The lab remains usable with no host running.

## Graphics requirements

The flight sandbox, orbital lab and presentation fixture use **WebGPU only**. Open them in a browser with a working WebGPU adapter over HTTPS or on loopback (`localhost` or `127.0.0.1`). Plain HTTP on a LAN address is an insecure context. After startup the [engine](src/gpu/device.ts) sets `data-graphics="webgpu"` on the canvas. If the device cannot start, the lab keeps telemetry available. There is no WebGL fallback or renderer switch.

The sandbox uses [the Gravity fork of RaySynapse](../../docs/raysynapse.md) on the flight device. After a successful launch its canvas also has `data-renderer="raysynapse"`. The flight, orbital lab and presentation renderers use WGSL directly. See [WebGPU flight rendering](../../docs/webgpu.md) for the queue, lighting stages, camera checks and timing protocol. The [device](src/gpu/device.ts) rejects translated shaders and disables compiler downloads, including during restoration. Examples include [Earth](src/earth.ts), [flight camera](src/raysynapse/surface.wgsl.ts) and [ocean mipmaps](src/sandbox/ocean/mipmaps.ts).

## Browser-only setup

The browser needs the Rust worker generated into `src/pkg`. The project build handles that dependency. These commands start in the project root, with Node 24 and the Rust prerequisites from the main guide.

```sh
npm ci --prefix apps/host
npm ci --prefix apps/web
GRAVITY_WASM_PROFILE=release tools/wasm.sh
cd apps/web
npm run dev
```

For the same development server and a freshly built worker in one command, run `./gravity sandbox --dev` at the repository root. Open `/sandbox.html` on the displayed port.

Vite prepares a port's roads, leases and contact geometry on its first visit. Allow tens of seconds after a clean clone or a worker change, longer with debug builds. Preparation runs outside the browser. The terminal reports progress and reloading the page shares an unfinished job. Flights away from a port can start immediately. A later visit reuses the verified files under `apps/web/artifacts/port-packages/`, including after a server restart.

The orbital view adds each approached city to its overview in the same flight. Vite saves that city's surface coverage and rooftop heights in `apps/web/artifacts/port-coverage/`. A visit to one port leaves the others unbuilt.

For a full local release, `npm run build` and `vite build` prepare missing ports in parallel when resources allow, then include their surveyed coverage and skyline textures. Only the approached port downloads its full survey. Keep both `artifacts/` and `src/pkg/` out of Git. For fixture runs, `GRAVITY_PACKAGE_ROADS=0` skips new port bakes. CI and embedded Vite servers default to this fast path and can opt in with `GRAVITY_PACKAGE_ROADS=1`.

Rebuild the flight worker when its Rust sources or dependencies change. Git leaves the generated `src/pkg` in place when you switch branches, so a stale build can report a missing export such as `skin`. Use `GRAVITY_WASM_PROFILE=release tools/wasm.sh` for frame-rate measurements. The multiplayer SDK builds its own worker in `tools/sdk.sh`.

The asset compiler and presentation fixture run without a Rust build. Build the worker before the full `npm test` suite. For the browser checks below, select installed Chrome with `GRAVITY_BROWSER=chrome`. For Playwright's Chromium, run `npx playwright install chromium` in `apps/web` and set `GRAVITY_BROWSER=chromium`. No browser ships with the app.

| Command in apps/web | Evidence |
| --- | --- |
| `npm test` | Schema migration, invalid units and connector diagnostics, reproducible GLB, socket preservation, stale and cancelled responses, bounded seek queue and recovery. |
| `npm run assets -- pack examples/assets/relay.json --out .local/asset-pack` | Immutable, separate public and restricted manifests, hash-pinned GLBs, selective refresh and validated fallbacks. Paths default to the project root. |
| `npm run assets:workshop` | Compile the original, swapped and absent-art drafts in Rust. Compare physical digests, members and connector transforms. |
| `npm run assets:bench` | Save 50 real material edits, publish each result, read the GLB back and verify invalid edits fail. |
| `npm run presentation` | WebGPU initialization and recovery, astronomical rebasing, kernel surface tiles, controls, disposal, inspector and pinned resources. |
| `npm run pack` | Validate content/relay.json, compile an asymmetric glTF with Babylon primitives and glTF Transform, run the Khronos validator, update public/relay.glb and src/assets.json only when changed. An empty restricted manifest stays under artifacts. |
| `npm run scene` | Load and pick the GLB, measure an off-axis connector in metres, reposition it 50 times in an isolated visual draft and recover from forced WebGPU device loss. |
| `npm run capture` | Rebuild Vite from the current worker. Check the pinned model, telemetry, timing, exported branch, actual picking, alternate camera, typed changes, playback, recovery and mobile layout. Writes artifacts/capture.json and orbit, vehicle and mobile PNGs. Rebuild the worker separately after a Rust change, or use `./gravity capture` from the project root. |
| `npm run visual` | Check desktop and mobile screenshots, label positions and overlap. Compare the same WebGPU views before and after device loss. Exercise unavailable adapters and startup failures. Playwright keeps mismatches and traces in `artifacts/playwright` and never updates references automatically. |
| `node scripts/budget.mjs --quick` | Run each orbit and flight camera path once. Omit `--quick` for three runs. The report in `artifacts/budget.json` counts distinct WebGPU canvas images submitted per wall second. It checks animation callbacks separately and tests the V-key maneuver chart with no 3D draws underneath. Display scanout is unmeasured. |
| `node tests/gpu-budget.test.mjs --gpu` | Check flight camera timing, the canvas observer, chart handoff and graphics allocation meter. Use `node scripts/budget.mjs --size` after a build for the separate compressed-size check. |
| `npm run bench` | Isolated Vite copy, 50 CSS edits, computed style and a real layer toggle on each edit. Five deliberately false expectations exercise the failure path. Per-trial results go to artifacts/edits.json. |
| `npm run online` | With a **fresh, disposable** host running and port 5173 free, test Alpha and Beta as independent Chrome sessions. Exercise contention, interruption, reconnect and refill. This test mutates the relay. |

For the online test, in a separate terminal at the project root run `apps/host/disposable.sh cargo run --locked -p gravity-host -- --seed 17`. Stop that command with Ctrl+C afterward. To test timer conformance, run `node tools/kit.mjs verify -- node apps/web/scripts/worker.mjs timer` at the project root. The same runner accepts `probe`, `orbit` and `flight` when the corresponding bindings are built. Set GRAVITY_PKG to an absolute path to use an alternate worker directory.

### Flight checks

The [engine](../../.github/workflows/ci.yml), [short flight](../../.github/workflows/short.yml) and [production sandbox](../../.github/workflows/sandbox.yml) workflows run on manual dispatch. From `apps/web`, use these checks separately.

| Command | Evidence |
| --- | --- |
| `npm run test:webgpu` | Compile native shader variants on the active device. Browser fixtures check layout limits, allocation accounting, vertex uploads, per-draw uniform reuse, mixed seabed charts, forest pixels, streamed stone rows and their painted faces. They run separately from `npm test`. |
| `npm run smoke` | With a built worker, fly a small viewport through cockpit changes, climb, device loss, recovery and the start of landing. |
| `GRAVITY_PREVIEW=1 node scripts/gpu-flight.mjs forest` | After `npm run build`, validate real submissions, shader compilation and device limits. Inspect `artifacts/webgpu/report.json`, `console.txt` and `screen.png`. Add `GRAVITY_LAYOUTS=1` for individual pipelines. |
| `GRAVITY_PREVIEW=1 GRAVITY_BASELINE=1 node scripts/gpu-flight.mjs 'dustport&stand=C4' artifacts/core-dust` | Request a separate device with default WebGPU limits and no optional features. Verify its actual limits, shader interfaces and presentation. Repeat with `forest` to exercise the full 16-slot vertex interface. |

On a GPU-less Linux test runner, set `GRAVITY_BROWSER=chromium` and `GRAVITY_SOFTWARE=1` for trusted local fixtures to request Chromium's SwiftShader WebGPU adapter. Leave `GRAVITY_SOFTWARE` unset for hardware runs. Report the actual adapter. Software runs and the instrumented startup probe establish correctness only. Use the [flight and motion checks](../../docs/unified-renderer.md) on a quiet hardware device for performance comparisons.

Use `node scripts/kestrel.mjs artifacts/kestrel land` to exercise one cockpit task with the local worker. The other cases are `cockpit`, `alarms`, `orbit`, `layout` and `map`. For a production build, run `node scripts/sandbox.mjs` after `npm run build`. Failure screenshots and console errors are collected by default. Set `GRAVITY_TRACE=1` to include a Playwright trace on failure, or `GRAVITY_STRESS=1` to repeat the live planner race twelve times.

## Decisions and bounds

- Babylon.js 9.40.0 manages the WebGPU device, the right-handed scene, picking, camera and glTF loading. React renders controls. A module worker receives typed requests tagged by generation, request and plan revision. It invokes the generated wasm-bindgen adapter and returns an owned Float64Array for the path. A seek keeps one active and one replaceable pending request. A new orbit terminates prior work. A separate host client receives only relay projections.
- Orbital positions use Earth radii as presentation units, with simulation XYZ mapped to render YZX. The desktop and mobile camera share the same samples. The vehicle is enlarged in both views. This is a single-primary map with 512 uniform time intervals, a stylized fixed lighting direction and a static Earth map. It does not certify surface clearance, near-ground navigation, physical-scale vehicle rendering or multiple astronomical frames.
- The desktop and phone references in `tests/baselines/{platform}` use Chromium 161 with WebGPU at device scale 1. The macOS captures use Apple M4 Metal, and the Linux captures use SwiftShader. System text rasterization differs across platforms. Both use a 0.1% pixel allowance at a 0.12 colour threshold. Review actual, expected and difference images before replacing references.
- Reviewable model parameters and geometry replace editor steps for this small fixture. A visual-only edit can change color or panel count without touching the Rust kernel. The GLB node named socket.port-a intentionally contains no mesh. It carries the connector transform, and the validator reports this as an informational empty node.
- Runtime libraries and authoring tools are pinned in package-lock.json. The browser build also uses the host client lockfile. The default bundle has a large Babylon chunk. Measure compressed transfer and warm editing again before increasing the asset catalogue.

## Imagery and notices

The two textures are local copies of NASA Earth Observatory maps. [Blue Marble 2002](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) supplies [the daytime texture](https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/land_ocean_ice_cloud_2048.jpg). [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) supplies [night lights](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg). The visual shader combines both. See the [NASA Earth reuse FAQ](https://science.nasa.gov/earth/faq/) and [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). No endorsement is implied.

The Credits link opens public/credits.txt with attribution and license notices for the imagery, fonts, icons and JavaScript libraries. The spacecraft is generated from this project's own procedural model. Review the full third-party notices, including Rust dependencies, before public distribution.
