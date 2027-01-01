# Kestrel flight computer

Run `./gravity sandbox --open`. In **World**, choose Copper terminal and start airborne above a pad. For a moving target open the [Meridian approach](http://127.0.0.1:5188/sandbox.html?flight=station). Scroll in past the cockpit to fill the screen with its projected chart. Scroll out to fly or keep going to the planet map. **V** switches between chart and cockpit. **P** pauses the clock while you plan.

## Plot a local flight

1. Drag the chart to rotate it. Alt-scroll changes scale. Front and side views show a vertical section. Fainter lines run farther away or behind relief. The light green tint identifies gentle, dry survey samples. An obstacle, gear state, slope at contact or difficult approach can still prevent touchdown.
2. Click to aim or drag a point. Drag its upper handle to change altitude. Insert at a **+** on a leg or extend the route at the bottom. Arrow keys nudge the focused handle. Delete removes a point. Expand route details to enter exact speed, time or orientation.
3. Select an arrival mode and compare the requested and simulated paths. Check estimated time, burn and remaining fuel. If a gate fails, move it, slow down or release an exact timing constraint.
4. **Execute** engages guidance. Stick or main-engine input, changing throttle or cancelling gives you control. A stopped engine cannot hold a ship aloft.

| Arrival | What the controller does |
| --- | --- |
| Stop / Match | Cancels motion in the local surface or station frame at the point. |
| Pass | Crosses the point at the selected speed. |
| Land | Targets the surveyed surface, lowers fitted gear and brakes before descending. Near touchdown it follows the altimeter and wave motion. Raising the point or giving it speed releases landing mode. |
| Orbit | Flies a powered circle about Meridian or a movable local centre. Choose radius (25 m to 10 km), speed, direction and repeat. The forecast covers the intercept and one lap. Repeating requires sufficient main and jet reserves for another lap. |

A slow ship within 600 m of the ground gets a suggested landing on the pad it is above, or on the nearest level, dry and open place in 400 m. Open means 12 m from tree crowns and from rocks wider than 1.5 m, and 4 m from rocks wider than half a metre. The page tells the flight worker which trees it planted. Without a clearing in reach, level ground under trees has to do. A place to the side also gets a point above it, clear of the land and the buildings on the way. If all ground in reach is steep, the suggestion is a climb. In flight the search goes on between the steps, so in dense forest a new place can take up to a second. `node --test scripts/suggested-landing-checks.mjs` in `apps/web` flies these on every kind of land.

The local chart accepts 12 points with speeds up to 1,200 m/s. A surface forecast covers up to 240 seconds, a station forecast up to 1,200 seconds. Real turns, thrust, propellant, wind and terrain constrain each route. A circle uses thrusters throughout the flight. The orbital map retains timed impulse handles in space.

## Fly by hand

On a surface flight, press **M** or scroll out and select a visible spot on the globe. Return to flight for true bearing, surface distance and a nose-relative arrow. The waypoint rotates with the planet and never takes over steering. Clear it from the display. Restarting or restoring a checkpoint clears the mark and unfinished guidance.

Use the cockpit switches or **G** for gear, **B** for braking, **J** for flight mode, **L** for lights and **N** for reaction jets. **I** and **K** command vertical motion. The gear takes time to travel and locks near the ground. On a runway steer with **A** and **D** and brake with **B**. See [landing and saving](sandbox.md#landing-and-saving) for runway and water approaches.

The flight strip shows main fuel against tank capacity and the separate RCS reserve. Missions can begin with a partial load. Low and critical warnings start at 15% and 5%. Low altitude, gear, lift and terrain warnings use the current vehicle and measured clearance. In the cockpit press **Y** or select **Silence** on the overhead panel. The current warnings stay quiet for one real minute, including recurrences. Press again to rearm. New hazards and escalations can still sound. A gentle, gear-down flare keeps the low altitude indication quiet. Sound also follows pause and the instrument menu’s mute switch.

## Fit another cockpit

Start with [the flight deck](../apps/web/src/sandbox/avionics/deck.ts). It composes the display, hardware and sensor policy at the sandbox entry point. A second palette is available at `sandbox.html?hud=amber`.

- Supply a `FlightTheme` to `themed` for both the HUD and the terrain renderer. Replace individual React panels in `panels`. The renderer-independent `sample` and `alerts` fields supply SI readings and paired entry/recovery thresholds.
- Replace `assembly.cockpit` for the frame, screen factories, hit rectangles and miniature chart optics. Replace `assembly.ship` for hull, sensor geometry, heat, exhaust and undercarriage. A `WheelProfile` changes the bogies while retaining the physical support plane.
- Register stable vehicle keys in [vehicle.ts](../apps/web/src/sandbox/avionics/vehicle.ts). Choose propulsion, landing supports, air-control envelope and contact limits. A new physical drive or contact geometry also needs corresponding Rust worker support. Only the vehicle key crosses checkpoints and worker messages.
- Kestrel’s game drive uses 2,150 s main and 1,150 s lift specific impulse. The reference craft retains its chemical engines. Ideal delta-v excludes atmospheric, gravity and steering losses.

[The planner](../apps/web/src/sandbox/maneuver) uses east, up and south in metres. Automatic braking knots preserve the pilot’s gate indices. The forecast and live guidance issue the same actuator commands. The simulator owns contact, heat and propellant.

After `GRAVITY_WASM_PROFILE=release tools/wasm.sh`, run `cd apps/web` and `node --test scripts/kestrel-checks.mjs` for the physical flights. For an interactive regression use `node scripts/kestrel.mjs artifacts/kestrel land`. Substitute `cockpit`, `alarms`, `orbit`, `layout` or `map` for another case.
