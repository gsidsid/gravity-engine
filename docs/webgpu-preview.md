# RaySynapse WebGPU flight preview

On a Mac or Linux computer with the [client tools](../CONTRIBUTING.md#setup), check out `work/raysynapse-sandbox` and run one of these commands from the repository root.

| Command | Result |
| --- | --- |
| `./gravity sandbox --webgpu --open` | Open this WebGPU build in the default browser. |
| `./gravity sandbox --desktop` | Start the same build in a dedicated Electron window. |
| `./gravity sandbox --webgpu --port 5190` | Serve the build locally on port 5190 and print its address. |

All three commands build the current checkout. The regular `./gravity sandbox --open` entry point also uses [RaySynapse](raysynapse.md). To verify which renderer is running, inspect the `#space` canvas after launch. It should have both `data-graphics="webgpu"` and `data-renderer="raysynapse"`.

The earlier main-branch WebGPU preview used a pinned copy of `work/webgpu-port`. Keep that checkout separate when comparing revisions. A cached preview in `.local/webgpu` will have no effect on this branch.

## What to check in flight

This build uses ground-relative ship speed to limit close models for foliage, loose stones, traffic and buildings. It changes the visible detail in two stages as the ship accelerates, with separate thresholds on the way down. Braking can start preparation ahead of the visible change. Projected size determines which rigid faces on the ship and station can be simplified. Try a slow zoom through both transitions. Flex, damage and lighting should match at the crossover.

Try a low pass over the forest or through Dustport. Hold the camera off to one side through deceleration, then repeat with a close view and a wide view. Watch for buildings changing all at once, a gap around trees or a pause as the vehicle slows. These changes are experimental. Different views can still produce long frames.

## First launch

The initial build uses Git, Rust 1.90 with the WebAssembly target, wasm-bindgen CLI 0.2.105, Python 3.11+ and Node 24 with npm. The launcher installs the locked dependencies, builds the release worker and packages the survey and stock detail assets in `apps/web/dist`. Allow a few minutes for the first build. Uncommitted local changes to this checkout are included.

The desktop option also installs its locked Electron runtime on first launch. It uses Chromium’s WebGPU implementation inside a separate application window. On macOS, WebGPU uses Metal. The game still runs its JavaScript, WebAssembly and WGSL code and retains the browser process sandbox. Running in a window does not guarantee higher FPS. If WebGPU is unavailable, check OS graphics support and hardware acceleration. The launcher does not override the driver's safety checks.

## Playing and comparing

The server listens only on the machine running it. For browser play you can start a particular scene at [station](http://127.0.0.1:5188/sandbox.html?flight=station), [forest](http://127.0.0.1:5188/sandbox.html?flight=forest), [Dustport](http://127.0.0.1:5188/sandbox.html?flight=dustport&stand=C4) or [Dune](http://127.0.0.1:5188/sandbox.html?flight=dune) on the default port. Use the same viewport, date, camera moves and flight on both devices. Record the machine model, browser or desktop runtime and revision with any timing observations.

Close the desktop window to stop its server. In browser mode press Control-C in the terminal. Use `./gravity sandbox --dev` for hot reload. Development assembles stock detail in workers. Use a release build for timing.
