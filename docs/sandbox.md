# Flight sandbox

Run `./gravity sandbox --open` after [client setup](../CONTRIBUTING.md). The first run builds Rust to WebAssembly and bundles the client. The [flight deck](http://127.0.0.1:5188/sandbox.html) runs locally in a WebGL 2 browser. Use `--dev` for hot reload.

![Kestrel approaching Meridian](../evidence/sandbox/flight.jpg)

## Fly Kestrel

Open the ship menu in the upper left for 17 starting situations. Six begin in orbit, on entry or over the landing range. The other eleven begin above a surface world. Drag to look around. Scroll in for the cockpit and then the path planner. Scroll out for the ship and then the orbit map. Sound starts after your first input.

| Keys | Action |
| --- | --- |
| W / S · A / D · Q / E | Pitch down / up, yaw left / right, roll left / right |
| Shift / Ctrl · Z / X | Raise / lower throttle, set full / cut |
| Space | Hold for main thrust along the nose |
| T · R | Toggle rotational damping · steer toward the cyan marker of a loaded burn |
| V | Open or close the [path planner](maneuvers.md) |
| M · 3 · 4 · 1 | Orbit · Shipyard · Thermal lab · Flight |
| P · comma / period | Pause · slower / faster |
| C · F · H · Esc | Change camera · recenter · hide instruments · close |

The gold wings are fixed to your nose. The green circle marks your velocity, the crossed circle its opposite. Pink points to Meridian. A chevron at the rim means the direction is behind you. The globe is also a stick. Drag on it to steer, which resumes a paused flight.

## Four experiments

- **Station approach** — Press **V**. A path that stops 190 m from Meridian is already drawn. [Change it](maneuvers.md#plot-a-path) if you like, but keep the last ring within 300 m of the station. Check the time and fuel, then execute. The flight is complete within 300 m at under 2 m/s.
- **[Last periapsis](../evidence/sandbox/plan.jpg)** — Press **M**. Drag the node along the blue path or click a point on it. Pull any of the six handles to set signed prograde, radial and normal velocity changes. Hold **Shift** for finer control. Gold shows the projected trajectory. The goal is a periapsis of at least 180 km. +220 m/s prograde at the suggested time gives about 287 km. **Execute burn** flies it for you. **Load on navball** leaves it to you. Aim, wait for the burn window and hold **Space**. Misalignment leaves a correction.
- **[Atmospheric entry](../evidence/sandbox/entry.jpg)** — Keep the shield facing the flow. Watch heating, pressure and coating mass. Repeat with zero nose shield in **Shipyard**. In **Thermal lab** compare a separate 3 m capsule with and without ablator, scrub to peak heat or export the run.
- **[Final descent](../evidence/sandbox/pad.jpg)** — Start paused, 190 m over pad V3. Press **C** for another view. Use **Space** to arrest the fall. Touch down at 5 m/s or less, sideways speed included, and within 15° of square to the ground. The mountains count as terrain. Buildings on this range are scenery.

The other goals: raise **High transfer** to an apoapsis of 1,500 km with a periapsis of 300 km or more. Leave orbit in **Breakaway** with 500 kg of propellant left. Get below 30 km in one piece in **Atmospheric entry**.

**Save checkpoint** in the **⋯** menu keeps one browser-local return point. Restore pauses both trajectories and retains attitude, propellants and temperatures. Changing flights or launching a refit starts over. Switching away pauses flight and cuts thrust.

## Land on a surface world

Point at a flight's picture, or move keyboard focus to it, for a dice button that builds a new world from a random seed. The picture itself loads the standard world. These flights start paused. The landing limits of **Final descent** apply. Wind pushes you sideways, so cancel the drift before you touch down.

Kestrel has wings, elevons and rudders on these worlds, sized from its hull in the shipyard. Above about 60 m/s it glides and the stick moves the surfaces. The jets take over as the air thins, when the ship slows down or when it falls tail first. With **T** off the surfaces follow the stick directly. Raise the nose too far and the wings stall. Storms bring gusts, rain, snow or dust, according to the biome.

- **Forest clearing** — Start 19 m above the ground, drifting at 3 m/s. Settle between the trees. The ground is solid. Trees, plants and stones are scenery.
- **Range 04** — Approach a spaceport in alpine country from 1.8 km west and 595 m up.
- **Frost terminal** — Descend toward a polar port from 3.9 km out and 1,150 m up, already moving at about 147 m/s.
- **Copper terminal** — Start 105 m above a desert solar refinery, falling at 9 m/s. Brake at once.

At the three ports the buildings are solid. Contact uses simple boxes that can be slightly larger than the building you see. Vehicles, moving cranes and small fixtures are scenery.

Up to nine cargo craft fly between each port and its districts. They are scenery too: you cannot hit them and they do not affect your flight. Each route stays at least 34 m above terrain and buildings and clear of the landing approach. The world seed and the clock fix every position, so a pause, a replay or a checkpoint shows the same traffic.

## Match the reader's settings

The sandbox follows four settings of the browser or the operating system, also when they change while it is open.

- **Larger text.** Text grows with the browser's text size, up to 200% with every control in reach. Long panels scroll. The displays on the cockpit console are part of the 3D picture and keep their size. Scroll out for the same readings beside the ship.
- **Reduced motion.** Views change at once, the camera stops with the pointer and nothing on the page is animated. The world itself still moves while time runs. Press P to stop it.
- **More contrast** and **forced colors.** Readings and controls get a plain background, and a pressed button differs by more than its color.

Every sound has a sign on the screen. The engine lights its button, the thrusters show at the hull, heat glows, and each other cue comes with a few words. Style new controls in `rem`, take a chart label's size from `legible` in [reader.ts](../apps/web/src/sandbox/view/reader.ts), and give a new cue a notice in [sandbox.tsx](../apps/web/src/sandbox.tsx). The checks are in [sandbox-access.spec.ts](../apps/web/tests/sandbox-access.spec.ts) and run with `npm run visual`.

## Extend the sandbox

Add a preset in [schema.ts](../apps/web/src/sandbox/simulation/schema.ts), a goal in [flight.worker.ts](../apps/web/src/sandbox/simulation/flight.worker.ts) and a success and failure case in [pilot-checks.mjs](../apps/web/scripts/pilot-checks.mjs). Add a surface world in [worlds.ts](../apps/web/src/sandbox/simulation/worlds.ts) and see [planets](planets.md) for its terrain and buildings. [aviation.ts](../apps/web/src/sandbox/simulation/aviation.ts) plans the air routes from the site survey and the seed. The Rust [flight](../apps/worker/src/sandbox.rs) and [descent](../apps/worker/src/descent.rs) adapters advance state. The [scene](../apps/web/src/sandbox/view/scene.ts) draws observations. Keep the [asset credits](../apps/web/public/sandbox/credits.txt). Run `tools/ci.sh client` for the worker checks and `tools/ci.sh sandbox` for the browser checks, which need a graphics card.

This is an engine example with local time, a single rotating planet, point gravity and an equivalent drag panel with two thermal nodes. The orbital predictor excludes drag and blocks burns that require atmospheric flight. The landing range adds terrain contact to the spherical surface. Station approach scores proximity and speed. See [berthing](berthing.md) for capture and settlement and [persistent worlds](worlds.md) for multiplayer.
