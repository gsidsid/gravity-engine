# Flight sandbox

Run `./gravity sandbox --open` after [client setup](../CONTRIBUTING.md). The first run builds Rust to WebAssembly and bundles the client. The [flight deck](http://127.0.0.1:5188/sandbox.html) runs locally in a WebGL 2 browser. Use `--dev` for hot reload.

![Kestrel approaching Meridian](../evidence/sandbox/flight.jpg)

## Place the ship

**World** opens first. Drag the globe to turn it. Click a marker, select a destination, click anywhere on the map or enter latitude and longitude in **Coordinates and season**. All twelve bookmarks use the home planet. The routes share its terrain, oceans, city plans and physics.

- **Landed** puts Kestrel on its gear. At a city, choose the stand. In open country the flight computer checks for a dry, clear patch within 400 m. It rejects water and unsafe sites. Select **Lift off** to depart. In a serviced berth the doors open and the platform returns before the engines lift the ship.
- **Airborne** starts paused with zero ground speed. Height is the distance from the ship centre to the ground, water or occupied deck, from 10 m to 20 km. Gear clearance on the instrument is smaller. Heading is in degrees clockwise from north. For city starts it is under **Coordinates and season**.
- **Orbit** starts paused in an eastbound circular orbit, 125 to 500 km directly above the selected point.

Choose **Local time** at the destination. The preview shows the sun's elevation and the illuminated side of the globe. A full rotation takes eight simulation hours, displayed as 24 local hours. The selected sun keeps moving with the planet during flight. **Day of season** counts rotations from northern midsummer. A year lasts about 156 rotations. At high latitudes the sun can stay up or down for the whole day. For a daylight visit to Frost terminal try day 78.

**Natural** uses the weather generated at that location. Drag **Weather** to set intensity between 0 and 100. Clear conditions remove precipitation and gusts. Extreme weather can bring snow in polar air, dust in warm dry country or rain over the ocean. The controls affect air, visibility and surface conditions. They leave the geography in place.

During flight press **F2** or select **World** to jump. **Use ship position** selects the point below you. **Esc** returns to your flight. A jump starts a fresh flight at the location, with the chosen time, weather and a fresh fuel load. To keep a flight, save a checkpoint first. Copy the address bar to repeat the starting placement on another machine.

### Repeat a playtest

For a slow high-DPI flight, append `&flightPixels=921600` to a saved flight URL and reload. This caps the 3D picture at the pixel count of 720p. It can soften distant detail and cockpit readouts. Remove the parameter to restore the normal limit. See [WebGL workload and M1 tests](sandbox-webgl.md) for the low-flight reflection threshold and [WebGPU evaluation](sandbox-webgpu.md) for the resolution tradeoffs.

During predictable fast flight over open ground, [hybrid reflections](sandbox-flight-reflections.md) can reuse the last complete cube for one draw. Append `&flightProbes=classic` to restore the previous timing for comparison. The separate `&flightProbes=paced` experiment also changes hover timing. The [terrain cuts](sandbox-reflections.md) apply to all three schedules.

| Start | Location |
| --- | --- |
| [Rainy island approach](http://127.0.0.1:5188/sandbox.html?start=air&at=-0.8,1.88,133&heading=278&time=09:00) | The natural coast, 133 m above the waves facing west. The first shore is about 1.4 km away. |
| [Copper C4 at midnight](http://127.0.0.1:5188/sandbox.html?start=landed&at=25.8012,36.3046,0&stand=C4&time=00:00&weather=0) | A clear night in the capital berth. |
| [Frost terminal in snow](http://127.0.0.1:5188/sandbox.html?start=air&at=-71.1587,-144.3314,370&day=78&time=12:00&weather=90) | Southern summer, locally noon, 370 m above P1. |
| [Forest from orbit](http://127.0.0.1:5188/sandbox.html?start=orbit&at=49.0764,-13.6179,200000&time=17:00) | Circular orbit at 200 km. Address heights are always in metres. |

## Fly Kestrel

Drag to look around. Scroll in for the cockpit and then the path planner. Scroll out for the ship and then the orbit map. Sound starts after your first input.

| Keys | Action |
| --- | --- |
| F2 · Esc | Open World · return to flight |
| W / S · A / D · Q / E | Pitch down / up, yaw left / right, roll left / right |
| Shift / Ctrl · Z / X | Raise / lower throttle, set full / cut |
| Space | Hold for main thrust along the nose |
| T · R | Toggle rotational damping · steer toward the cyan marker of a loaded burn |
| V | Open or close the [path planner](maneuvers.md) |
| M · 3 · 4 · 1 | Orbit · Shipyard · Thermal lab · Flight |
| P · comma / period | Pause · slower / faster |
| C · F · H · Esc | Change camera · recenter · hide instruments · close |

The gold wings are fixed to your nose. The green circle marks your velocity, the crossed circle its opposite. Pink points to Meridian. A chevron at the rim means the direction is behind you. The globe is also a stick. Drag on it to steer, which resumes a paused flight.

## Landing and saving

Kestrel has wings, elevons and rudders sized from its hull in the shipyard. Above about 60 m/s the stick moves the surfaces. Jets take over when the air thins, the ship slows or it flies tail first. With **T** off the surfaces follow the stick directly. Raise the nose too far and the wings stall. Cancel sideways drift before touchdown. Aim for under 5 m/s total speed and within 15° of level.

The three ports have solid buildings. Collision boxes can be slightly larger than the visible structure. Small fixtures, moving cranes and cargo traffic are scenery. Up to nine cargo craft fly over each port. Their routes depend on the site plan and the simulation clock.

**Save checkpoint** in the **⋯** menu keeps one browser-local return point, including a safe landing. Restoring pauses the flight and retains attitude, propellants, temperatures, time and weather.

### Earlier flight exercises

The old gallery has been retired. For specific exercises, the [Meridian approach](http://127.0.0.1:5188/sandbox.html?flight=station) and [re-entry](http://127.0.0.1:5188/sandbox.html?flight=entry) still open their original trajectories on the home globe. Press **V** during approach to edit the [path](maneuvers.md#plot-a-path). During entry, keep the shield facing the flow and compare pressure and heating in **Thermal lab**.

Earlier recordings and compatibility tests can still address the legacy landing range, standalone water test (`flight=ocean&globe=0`) and old seeded small planets. Normal **World** launches always use the home globe. A plain `flight=ocean` link now points at Island coast.

## Match the reader's settings

The sandbox follows four settings of the browser or the operating system, also when they change while it is open.

- **Larger text.** Text grows with the browser's text size, up to 200% with every control in reach. Long panels scroll. The displays on the cockpit console are part of the 3D picture and keep their size. Scroll out for the same readings beside the ship.
- **Reduced motion.** Views change at once, the camera stops with the pointer and nothing on the page is animated. The world itself still moves while time runs. Press P to stop it.
- **More contrast** and **forced colors.** Readings and controls get a plain background, and a pressed button differs by more than its color.

Every sound has a sign on the screen. The engine lights its button, the thrusters show at the hull, heat glows, and each other cue comes with a few words. Style new controls in `rem`, take a chart label's size from `legible` in [reader.ts](../apps/web/src/sandbox/view/reader.ts), and give a new cue a notice in [sandbox.tsx](../apps/web/src/sandbox.tsx). The checks are in [sandbox-access.spec.ts](../apps/web/tests/sandbox-access.spec.ts) and run with `npm run visual`.

## Extend the sandbox

Add bookmarks in [destinations.ts](../apps/web/src/sandbox/simulation/destinations.ts) using surveyed locations. See [planets](planets.md) for terrain and buildings. In `apps/web`, run `node scripts/world-panel.mjs` against a built client to check the map and controls. Add `--fly` for a coast-to-orbit jump or `--park` for a parked launch and powered departure. With the release worker built, `node scripts/ocean-approach.mjs` samples a prescribed path through the natural weather at three speeds. It measures the simulated surface and air along that path. [aviation.ts](../apps/web/src/sandbox/simulation/aviation.ts) plans the air routes from the site survey and the seed. The Rust [flight](../apps/worker/src/sandbox.rs) and [descent](../apps/worker/src/descent.rs) adapters advance state. The [scene](../apps/web/src/sandbox/view/scene.ts) draws observations. Keep the [asset credits](../apps/web/public/sandbox/credits.txt). Run `tools/ci.sh client` for the worker checks and `tools/ci.sh sandbox` for the browser checks, which need a graphics card.

This is an engine example with local time, a single rotating planet, point gravity and an equivalent drag panel with two thermal nodes. The orbital predictor excludes drag and blocks burns that require atmospheric flight. The landing range adds terrain contact to the spherical surface. Station approach scores proximity and speed. See [berthing](berthing.md) for capture and settlement and [persistent worlds](worlds.md) for multiplayer.
