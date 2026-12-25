# Local Maneuvers

Run `./gravity sandbox --open`. Scroll in through the cockpit until the centre display fills the window. Scroll out to fly. At the opposite end, the orbit map plans timed impulses.

## Plot a path

- Drag a diamond or ring across the local plane. Drag its upper grip to set height. Drag empty space to orbit the chart. Alt-scroll adjusts its scale.
- Insert at a `+` on a leg. The bottom `+` extends the path. Select a point and set its speed with the slider or number field in m/s. Arrow keys nudge a focused handle. Delete removes the selected point.
- A ring asks for zero velocity on all three local axes. The landing control projects the last point onto the surface and requests a stop there. Dragging its height or giving it speed releases contact mode.
- Compare the requested curve and simulated flight. Check the selected point’s time and speed, the total time and estimated fuel. A miss with a point number identifies a gate the ship cannot reach as drawn. Slow down or move it. The arrow control switches to a single local impulse.
- Execute starts the controller. Planning leaves the clock running unless you pause it. Stick, main engine or throttle input cancels local guidance. A stopped motor cannot hold a ship aloft.

Try **Station approach** for a moving reference and **Final descent** for a vertical stop. The water target follows measured heave during final approach. A surface stop leaves orbital-frame velocity from planetary rotation.

## Extend the controller

The [maneuver directory](../apps/web/src/sandbox/maneuver) separates the curve, controller and editor. Coordinates are east, up and south in metres. `spline.ts` builds timed cubic Hermite legs with analytic velocity and acceleration. `path.ts` converts them to desired thrust and orientation. `forecast.ts` sends the same attitude, throttle and time steps as live guidance through an isolated flight worker. Physical integration, fuel, heat and contact stay with the simulator.

The demo accepts up to 12 points, 0–400 m/s at each point and 240 s of planned flight. Each segment ends on its speed gate. The controller can settle for up to 12 s at a final hold or 4 s on touchdown. A stopped target is exact in the curve. Actual speed depends on thrust, turn rate, weather and contact. Preview timing and live frames can differ. Checkpoints restore the craft, not unfinished instructions.

Run `cd apps/web && node --test scripts/maneuver-checks.mjs` after building the WebAssembly client. [Sandbox checks](sandbox.md) also drag the handles, execute a route and take manual control.
