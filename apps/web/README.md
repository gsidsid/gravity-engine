# Gravity Engine browser

Run `./gravity sandbox --open` from the project root to [fly the orbital sandbox](../../docs/sandbox.md). Its live worker, interchangeable modules, checkpoint and burn planner run locally. The lab and optional relay below have their own entry point.

The [headless content compiler and optional presentation toolkit](../../docs/assets.md) are separate from the orbital lab. Start with `npm run assets -- inspect examples/assets/relay.json` in this directory to inspect a GLB and its workshop connectors. `npm run presentation` builds a temporary Playwright fixture with no Rust, database, live simulation or external network dependency.

The **Orbital lab** samples a private Earth orbit in the Rust worker. The **Shared relay** opens a separate, optional connection to the local authority. Its deadlines continue while the orbit is paused, scrubbed or discarded. Neither the camera nor a local edit can change the server's clock.

From the project root, run `./gravity dev`. Open [the lab](http://127.0.0.1:5173/) or [Alpha](http://127.0.0.1:5173/?online=alpha) and [Beta](http://127.0.0.1:5173/?online=beta) in separate tabs. The default lab makes no network calls outside loopback. Click **Shared relay** to connect to a running disposable host. The relay needs the exact local origin and port, plus the host on port 8765.

- Press **Space** or click **Play** to sample the next part of the orbit. Playback loops after one period. Scrub, return to periapsis or click a visible Pe or Ap marker to seek. Changing tabs pauses the private cursor.
- Enter a periapsis altitude from 200 through 5,000 km and eccentricity from 0 through 0.46. **Apply orbit** replaces the private forecast at periapsis. **Export** saves the observed state in SI units and a flat path of consecutive XYZ samples.
- Drag or pinch to rotate or zoom. **F** fits the current view. Click the model to inspect it. **Layers** changes visibility and resolution. The instruments toggle to the right of the wordmark opens telemetry on small screens.
- On the shared panel, claim the relay and run it from Alpha. Drain from Beta during the first second, then watch the interruption. Refill while idle. Reconnect by reloading either tab. The connection uses the host's generated Protocol Buffers bindings. The lab remains usable with no host running.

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

The asset pack, local module tests and compatibility scene work independently of a Rust build. The Playwright scripts use the installed Google Chrome channel. No browser binaries ship with this app.

| Command in apps/web | Evidence |
| --- | --- |
| `npm test` | Schema migration, invalid units and connector diagnostics, reproducible GLB, socket preservation, stale and cancelled responses, bounded seek queue and recovery. |
| `npm run assets -- pack examples/assets/relay.json --out .local/asset-pack` | Immutable, separate public and restricted manifests, hash-pinned GLBs, selective refresh and validated fallbacks. Paths default to the project root. |
| `npm run assets:workshop` | Compile the original, swapped and absent-art drafts in Rust. Compare physical digests, members and connector transforms. |
| `npm run assets:bench` | Save 50 real material edits, publish each result, read the GLB back and verify invalid edits fail. |
| `npm run presentation` | Local WebGL 2 and optional WebGPU, astronomical rebasing, kernel surface tiles, controls, disposal, recovery, inspector and pinned resource tests. |
| `npm run pack` | Validate content/relay.json, compile an asymmetric glTF with Babylon primitives and glTF Transform, run the Khronos validator, update public/relay.glb and src/assets.json only when changed. An empty restricted manifest stays under artifacts. |
| `npm run scene` | Load and pick the GLB, measure an off-axis connector in metres, reposition it 50 times in an isolated visual draft and recover a forced WebGL context loss. |
| `npm run capture` | Rebuild Vite from the current worker. Check the pinned model, telemetry, timing, exported branch, actual picking, alternate camera, typed changes, playback, recovery and mobile layout. Writes artifacts/capture.json and orbit, vehicle and mobile PNGs. Rebuild the worker separately after a Rust change, or use `./gravity capture` from the project root. |
| `npm run visual` | Compare desktop and mobile screenshots with manually inspected initial references in tests/baselines. Verify label positions, reject overlap and retain mismatch images and traces in artifacts/playwright. No automatic baseline updates. Compare WebGPU with WebGL 2 in both views and test fallback after three startup faults. The comparison skips browsers without an adapter. |
| `npm run bench` | Isolated Vite copy, 50 CSS edits, computed style and a real layer toggle on each edit. Five deliberately false expectations exercise the failure path. Per-trial results go to artifacts/edits.json. |
| `npm run online` | With a **fresh, disposable** host running and port 5173 free, test Alpha and Beta as independent Chrome sessions. Exercise contention, interruption, reconnect and refill. This test mutates the relay. |

For the online test, in a separate terminal at the project root run `apps/host/disposable.sh cargo run --locked -p gravity-host -- --seed 17`. Stop that command with Ctrl+C afterward. To test timer conformance, run `node tools/kit.mjs verify -- node apps/web/scripts/worker.mjs timer` at the project root. The same runner accepts `probe`, `orbit` and `flight` when the corresponding bindings are built. Set GRAVITY_PKG to an absolute path to use an alternate worker directory.

### Flight checks

A push confined to the flight UI, its pilot guide and client tests runs the client suite. The production sandbox workflow also runs for web changes. Shared changes and manual engine runs include the native and online suites. Each suite can supersede an older run of the same type on the same branch.

Use `node scripts/kestrel.mjs artifacts/kestrel land` to exercise one cockpit task with the local worker. The other cases are `cockpit`, `alarms`, `orbit`, `layout` and `map`. For a production build, run `node scripts/sandbox.mjs` after `npm run build`. Failure screenshots and console errors are collected by default. Set `GRAVITY_TRACE=1` to include a Playwright trace on failure, or `GRAVITY_STRESS=1` to repeat the live planner race twelve times.

## Decisions and bounds

- Babylon.js 9.40.0 owns WebGL 2, the right-handed scene, picking, camera and glTF loading. React renders controls. A module worker receives typed requests tagged by generation, request and plan revision. It invokes the generated wasm-bindgen adapter and returns an owned Float64Array for the path. A seek keeps one active and one replaceable pending request. A new orbit terminates prior work. A separate host client receives only relay projections.
- Orbital positions use Earth radii as presentation units, with simulation XYZ mapped to render YZX. The desktop and mobile camera share the same samples. The vehicle is enlarged in both views. This is a single-primary map with 512 uniform time intervals, a stylized fixed lighting direction and a static Earth map. It does not certify surface clearance, near-ground navigation, physical-scale vehicle rendering or multiple astronomical frames.
- The lab defaults to WebGL 2. Try `?graphics=webgpu` and inspect `data-graphics` on the canvas to see which backend started. If WebGPU fails to start, the lab uses WebGL 2. Keep the planet, rim and star shaders in both GLSL and WGSL in `src/earth.ts` in sync. The flight sandbox uses WebGL 2.
- The two screenshot references use Chrome 159.0.8154.113 on macOS, Apple M2 Metal, device scale 1. Pixel comparisons allow 0.1% of pixels at a 0.12 color threshold for small GPU and text raster differences. There are no masks. Review actual, expected and difference images before replacing references. These references apply to this WebGL 2 lab only. The separate [presentation checks](../../docs/assets.md) cover WebGPU initialization and picking on the recorded hardware. They do not establish cross-browser rendering parity, sustained frame budgets or support for unrestricted asset formats.
- Reviewable model parameters and geometry replace editor steps for this small fixture. A visual-only edit can change color or panel count without touching the Rust kernel. The GLB node named socket.port-a intentionally contains no mesh. It carries the connector transform, and the validator reports this as an informational empty node.
- Runtime libraries and authoring tools are pinned in package-lock.json. The browser build also uses the host client lockfile. The default bundle has a large Babylon chunk. Measure compressed transfer and warm editing again before increasing the asset catalogue.

## Imagery and notices

The two textures are local copies of NASA Earth Observatory maps. [Blue Marble 2002](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) supplies [the daytime texture](https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/land_ocean_ice_cloud_2048.jpg). [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) supplies [night lights](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg). The visual shader combines both. See the [NASA Earth reuse FAQ](https://science.nasa.gov/earth/faq/) and [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). No endorsement is implied.

The Credits link opens public/credits.txt with attribution and license notices for the imagery, fonts, icons and JavaScript libraries. The spacecraft is generated from this project's own procedural model. Review the full third-party notices, including Rust dependencies, before public distribution.
