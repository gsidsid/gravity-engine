# RaySynapse WebGPU sandbox

On a Mac or Linux computer with the [client tools](../CONTRIBUTING.md#setup), pull the current main branch and run one of these commands from the repository root.

| Command | Result |
| --- | --- |
| `./gravity sandbox --webgpu --open` | Open this WebGPU build in the default browser. |
| `./gravity sandbox --desktop` | Start the same build in a dedicated Electron window. |
| `./gravity sandbox --webgpu --port 5190` | Serve the build locally on port 5190 and print its address. |

All three commands build the Rust flight worker and [RaySynapse client](raysynapse.md) in the current checkout. The regular `./gravity sandbox --open` command uses the same WebGPU source. The launcher includes local changes and ignores old preview caches. Use `./gravity sandbox --dev` for hot reload. Inspect the flight canvas `#space` to confirm `data-graphics="webgpu"` and `data-renderer="raysynapse"`.

## What to check in flight

The game shares a WebGPU device with RaySynapse for flight, the cockpit, and orbit. RaySynapse reconstructs the final picture and adjusts exposure. Gravity still runs the simulation, sky, terrain, water, vehicles and weather. The renderer can lower the material resolution during demanding scenes. Dense forests, marshes and busy spaceports can still drop below 60 FPS. See the [implementation notes and comparison commands](raysynapse.md).

For a quick comparison, open [High meadow](http://127.0.0.1:5188/sandbox.html?flight=meadow), [Mountain meadow](http://127.0.0.1:5188/sandbox.html?start=air&at=38.182437,134.500705,450&heading=90&time=09:00&weather=0) or [Estuary](http://127.0.0.1:5188/sandbox.html?flight=marsh). These links use the default port. Look down across the grass as you turn. At the [forest lake](http://127.0.0.1:5188/sandbox.html?start=air&at=49.076256,-13.622513,24&heading=0&time=09:00&weather=0), descend slowly to see the lift jets disturb the surface.

Try [Range 04](http://127.0.0.1:5188/sandbox.html?flight=spaceport), [Copper terminal](http://127.0.0.1:5188/sandbox.html?flight=dustport&stand=C4) or the [service tanker](http://127.0.0.1:5188/sandbox.html?flight=spaceport&follow=tanker). Follow the tanker for at least ten seconds. The cab, rails and wheels should keep their detail as it turns. Flight controls release the tracking camera. Check distant windows, signs and bridge clearances as you fly past. Scroll out from the ship to see the projected arc, even on a suborbital hop.

On a Retina or other high-density display, open **World** with **F2**, choose **Performance** and try **Prefer frame rate**. The smaller image can make flight smoother. Fine lettering may look softer. The default keeps the higher detail.

Use the overhead switches or the chase controls for **Level** (U), **Alt hold** (O), **RCS** (N), **Brake** (B), **Gear** (G) and **Lights** (L). Enter the cockpit with **C**. Look around by dragging, then press **F** to recenter. The overhead panel holds a warning for at least 4.5 seconds unless another warning replaces it. **Clear** means the condition has passed. Select **Silence** or press **Y** to mute the indicated alarms for one real minute, even if they clear and return. A different hazard can still sound. In chase view you can still hear them faintly through the canopy.

For a rolling landing, choose **World → Copper terminal → Airborne → Runway 17**. Hold **K** until touchdown and press **B** to brake once rolling. For a water landing start at **Equatorial ocean → Airborne → Ditching**. Resume at idle with the gear up. See the [flight guide](sandbox.md) for takeoff, landing with empty RCS and signs of damage. A detached engine can keep firing until its local supply runs out. The pieces can strike the ship again.

## First launch

The initial build uses Rust 1.90 with the WebAssembly target, wasm-bindgen CLI 0.2.105, Python 3.11+ and Node 24 with npm. The launcher installs missing client dependencies, builds the release worker, and packages the city and model data into `apps/web/dist`. Allow a few minutes for the first build. On an existing checkout the launcher refreshes the locked web packages if any of the renderer dependencies are missing.

The desktop option also installs its locked Electron runtime on first launch. It uses Chromium’s WebGPU implementation inside a separate application window. On macOS, WebGPU uses Metal. The game still runs its JavaScript, WebAssembly and WGSL code and retains the browser process sandbox. Running in a window does not guarantee higher FPS. If WebGPU is unavailable, check OS graphics support and hardware acceleration. The launcher does not override the driver's safety checks.

## Playing and comparing

The server listens only on the machine running it. For browser play you can start a particular scene at [station](http://127.0.0.1:5188/sandbox.html?flight=station), [forest](http://127.0.0.1:5188/sandbox.html?flight=forest), [Dustport](http://127.0.0.1:5188/sandbox.html?flight=dustport&stand=C4) or [Dune](http://127.0.0.1:5188/sandbox.html?flight=dune) on the default port. Use the same viewport, date, camera moves and flight on both devices. Record the machine model, browser or desktop runtime and revision with any timing observations.

Close the desktop window to stop its server. In browser mode press Control-C in the terminal.

## Comparing with the earlier WebGL renderer

For a separate copy of the previous sandbox, run `git worktree add --detach ../gravity-webgl b8efdd1ddf86547faff60feaaea06315dbb4e716`. From that directory run `./gravity sandbox --port 5190 --open` without the WebGPU flag. This keeps the old dependencies, results and development server separate from your current checkout.
