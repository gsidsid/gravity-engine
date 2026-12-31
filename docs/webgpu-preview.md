# RaySynapse WebGPU flight preview

On a Mac or Linux computer with the [client tools](../CONTRIBUTING.md#setup), pull the current main branch and run one of these commands from the repository root.

| Command | Result |
| --- | --- |
| `./gravity sandbox --webgpu --open` | Open this WebGPU build in the default browser. |
| `./gravity sandbox --desktop` | Start the same build in a dedicated Electron window. |
| `./gravity sandbox --webgpu --port 5190` | Serve the build locally on port 5190 and print its address. |

The preview uses the [RaySynapse renderer revision](https://github.com/gsidsid/gravity-engine/commit/d67cdf317d43ee005e01d0f3ad5b87252b87626d) on [work/raysynapse-sandbox](https://github.com/gsidsid/gravity-engine/tree/work/raysynapse-sandbox). The revision is pinned so two devices running the same version of main can compare identical code. The command prints that revision at startup. The regular `./gravity sandbox` command is unchanged. The preview has no WebGL path.

## What to check in flight

The game shares a WebGPU device with RaySynapse for flight, the cockpit, and orbit. RaySynapse reconstructs the final picture and adjusts exposure. Gravity still runs the simulation, sky, terrain, water, vehicles and weather. The renderer can lower the material resolution during demanding scenes. Dense forests, marshes and busy spaceports can still drop below 60 FPS. See the [implementation notes and comparison commands](https://github.com/gsidsid/gravity-engine/blob/d67cdf317d43ee005e01d0f3ad5b87252b87626d/docs/raysynapse.md).

Try the [marsh](http://127.0.0.1:5188/sandbox.html?flight=marsh), [alpine flight](http://127.0.0.1:5188/sandbox.html?flight=alpine) and [service tanker](http://127.0.0.1:5188/sandbox.html?flight=spaceport&follow=tanker). Flight controls release the tanker camera. Check distant trees against the skyline, terminal signs as you approach, and drive lights during a turn. The flight canvas reports `data-renderer="raysynapse"` in the browser inspector.

This build uses ground-relative ship speed to limit close models for foliage, loose stones, traffic and buildings. It changes the visible detail in two stages as the ship accelerates, with separate thresholds on the way down. Braking can start preparation ahead of the visible change. The active vehicle and terrain surface keep their own detail rules.

Try a low pass over the forest or through Dustport. Hold the camera off to one side through deceleration, then repeat with a close view and a wide view. Watch for buildings changing all at once, a gap around trees or a pause as the vehicle slows. These changes are experimental. Different views can still produce long frames.

## First launch

The initial build uses Git, Rust 1.90 with the WebAssembly target, wasm-bindgen CLI 0.2.105, Python 3.11+ and Node 24 with npm. The launcher reads the pinned commit locally if present. Otherwise it fetches that one revision from the official public repository into a temporary directory. It installs the locked dependencies, builds the release worker and packages the city data there. Allow a few minutes on the first run. It keeps only the built client in `.local/webgpu/<revision>/dist`. You can use a checkout with other changes in progress. Those changes will not go into the preview.

The desktop option also installs its locked Electron runtime on first launch. It uses Chromium’s WebGPU implementation inside a separate application window. On macOS, WebGPU uses Metal. The game still runs its JavaScript, WebAssembly and WGSL code and retains the browser process sandbox. Running in a window does not guarantee higher FPS. If WebGPU is unavailable, check OS graphics support and hardware acceleration. The launcher does not override the driver's safety checks.

## Playing and comparing

The server listens only on the machine running it. For browser play you can start a particular scene at [station](http://127.0.0.1:5188/sandbox.html?flight=station), [forest](http://127.0.0.1:5188/sandbox.html?flight=forest), [Dustport](http://127.0.0.1:5188/sandbox.html?flight=dustport&stand=C4) or [Dune](http://127.0.0.1:5188/sandbox.html?flight=dune) on the default port. Use the same viewport, date, camera moves and flight on both devices. Record the machine model, browser or desktop runtime and revision with any timing observations.

Close the desktop window to stop its server. In browser mode press Control-C in the terminal. For hot reload, check out the WebGPU source in a separate worktree and use `./gravity sandbox --dev` there.
