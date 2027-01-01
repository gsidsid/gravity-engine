# Flight sandbox

Run `./gravity sandbox --open` after [client setup](../CONTRIBUTING.md). The first run builds Rust to WebAssembly and bundles the client. Open the [flight deck](http://127.0.0.1:5188/sandbox.html) in a [WebGPU-capable browser](../apps/web/README.md#graphics-requirements). Use HTTP on loopback or HTTPS from another machine. Append `--dev` to enable hot reload. On `work/raysynapse-sandbox` every sandbox camera uses [RaySynapse](raysynapse.md). Use a release build to evaluate flight performance.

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

| Start | Location |
| --- | --- |
| [Rainy island approach](http://127.0.0.1:5188/sandbox.html?start=air&at=-0.8,1.88,133&heading=278&time=09:00) | The natural coast, 133 m above the waves facing west. The first shore is about 1.4 km away. |
| [Mountain meadow](http://127.0.0.1:5188/sandbox.html?start=air&at=38.182437,134.500705,450&heading=90&time=09:00&weather=0) | The rolling valley in morning sun. High meadow is still available separately. |
| [Forest lake](http://127.0.0.1:5188/sandbox.html?start=air&at=49.076256,-13.622513,24&heading=0&time=09:00&weather=0) | Look across the water at the skyline. Descend toward the lake to see the lift engines disturb the surface. |
| [Estuary](http://127.0.0.1:5188/sandbox.html?flight=marsh) | Watch the changing water depth and the flooded banks. Try it again in heavy rain. |
| [Copper C4 at midnight](http://127.0.0.1:5188/sandbox.html?start=landed&at=25.8012,36.3046,0&stand=C4&time=00:00&weather=0) | A clear night in the capital berth. |
| [Frost terminal in snow](http://127.0.0.1:5188/sandbox.html?start=air&at=-71.1587,-144.3314,370&day=78&time=12:00&weather=90) | Southern summer, locally noon, 370 m above P1. |
| [Forest from orbit](http://127.0.0.1:5188/sandbox.html?start=orbit&at=49.0764,-13.6179,200000&time=17:00) | Circular orbit at 200 km. Address heights are always in metres. |

## Fly Kestrel

Scroll in for the cockpit and then the path planner. Scroll out for the ship and then the orbit map. Drag the windshield to look around the cockpit without steering. Press **F** or choose **Instruments → Recenter** to face forward again. Sound starts after your first input.

The six switches between the canopy lights also appear beside the fuel gauges in the external view and on smaller screens. Click or tap a switch, or use **Tab** and **Space**. Open **Flight systems** for each control's full name and shortcut. A switch marked **Armed** is waiting for flight mode or for a flight program to release control. Auto engages below 22 km and 395 m/s airspeed. **J** enables manual flight mode below 120 km. The gear arrow shows the command and the percentage shows actual extension. Once parked, the gear locks and you can still switch the landing lights on or off.

| Keys | Action |
| --- | --- |
| F2 · Esc | Open World · return to flight |
| W / S · A / D · Q / E | Pitch down / up, yaw left / right, roll left / right |
| Shift / Ctrl · Z / X | Raise / lower throttle, set full / cut |
| Space | Hold for main thrust along the nose |
| U · O | Toggle level attitude · altitude hold |
| I / K · J | Climb / descend · switch flight mode on or off |
| N · B | Toggle RCS jets · velocity brake |
| G · L | Toggle landing gear · landing lights |
| Y | Silence or rearm the indicated alarms in the cockpit |
| T · R | Toggle rotational damping · steer toward the cyan marker of a loaded burn |
| V | Open or close the [path planner](maneuvers.md) |
| M · 3 · 4 · 1 | Orbit · Shipyard · Thermal lab · Flight |
| P · comma / period | Pause · slower / faster |
| C · F · H · Esc | Change camera · recenter · hide instruments · close |

The gold wings are fixed to your nose. The green circle marks your velocity, the crossed circle its opposite. Pink points to Meridian. A chevron at the rim means the direction is behind you. The globe is also a stick. Drag on it to steer, which resumes a paused flight.

**Master warning and caution** sit on the overhead panel under the switches. The upper line shows the hazard that is sounding. If a new caution overlaps a silenced warning, the panel marks the silenced one **Muted**. A brief caution stays readable for at least 4.5 seconds unless a related warning replaces it. **Clear** means the condition has passed. Select **Silence** or press **Y** in the cockpit to acknowledge the indicated warnings for one real minute, even if one clears and returns. Press again to rearm. A new hazard or a more serious fuel warning can sound immediately. In chase view the canopy muffles the chimes. Switch to the cockpit to read or silence them.

## Landing and saving

Kestrel has wings, elevons and rudders sized from its hull in the shipyard. Steering depends on air density, speed and the angle of the airflow. RCS jets help when the air thins, the ship slows or it flies tail first. With **T** off the surfaces follow the stick directly. Raise the nose too far and the wings stall. For a vertical landing cancel sideways drift before touchdown. Aim for under 5 m/s total speed and within 15° of level.

The main engines and the downward lift engines share the main fuel tank. **RCS jets** draw from a separate 100 kg tank for turning and fine translation. The **velocity brake** uses drag and steers the lift engines first. In the atmosphere it eases off automatic RCS trim below 20 kg and leaves the last 5 kg for steering and guided maneuvers. Allow extra room to stop when the tank is low. The lift engines can still brake a hover with RCS off or empty.

For a landing without RCS, leave **Level** on (**U**) and keep the lift engines running with **Alt hold** (**O**) or a climb or descent command. **Lift** on the Level switch means the four downward engines are balancing pitch and roll. They need main fuel and some throttle to spare. The stick takes priority on the axis you move. Turn on **Brake** (**B**) to slow sideways drift and lower the **Gear** (**G**) before descending. Level by itself does not command lift or steer your heading.

While parked you can switch **RCS** (**N**) and **Lights** (**L**) before starting the engines. **Lift off** engages the hover controls and preserves both switches, including after restoring a checkpoint. The RCS gauge shows **OFF** with the feed closed. If a bank of jets breaks away, the gauge shows how many of the original attitude jets remain connected.

**N** also works in the orbital map. The planner estimates turn time with the jets still attached and calculates burn time using the mass and main thrust left after damage. A closed feed can prevent automatic alignment. You can still load the cue on the navball. The plotted burn assumes you hold the requested direction. An off-centre engine can throw the ship off that course.

**Runway landing.** In **World** choose **Copper terminal**, **Airborne**, then **Runway 17** under **Stand**. Start the flight and hold **K** until the wheels touch. Release **K** at **Rolling** and press **B** to brake. The wheels resist sideways slip and the brakes slow the roll along with air drag. Use small **A** and **D** corrections. Approaching across the strip or with a high sink rate can wreck the gear. At rest, choose **Takeoff roll** if the ship is lined up and the strip ahead is clear. Pull back with **S** around 65 m/s. **Enter** cuts takeoff power.

**Water landing.** In **World** choose **Equatorial ocean**, **Airborne**, then **Ditching** under **Approach**. Resume at idle. The starting speed is 36 m/s with the gear up and the nose 6° high. Keep the wings level and the nose aligned with the direction of travel. A wingtip, lowered gear or a steep drop into a rising wave can turn a gentle slide into a breakup. In very shallow water follow the shallows advisory and settle slowly onto the bed. A floating Kestrel with enough lift can take off again.

**Damage.** Check **Flight systems** after a strike. Losing a wing also costs its aerodynamic surfaces and any equipment mounted there. An engine cut loose under power can run on the fuel that went with it. Pieces keep tumbling and can hit each other or the ship, even after landing. Level and altitude hold use the remaining controls. They can run out of authority. Losing the hull, cockpit, a main tank or all the main engines ends the flight. The result records the moment of failure while the wreckage continues to move.

Watch the deck, supports and overhead girders as you fly beneath elevated streets. Banked wings and the dorsal fin need extra headroom. The three ports use simplified collision volumes, so allow a margin around the visible structure. Small fixtures, moving cranes and cargo traffic are scenery. Up to nine cargo craft fly over each port. Their routes depend on the site plan and the simulation clock.

**Save checkpoint** in the **⋯** menu keeps one browser-local return point, including a safe landing. Restoring pauses the flight and retains attitude, propellants, temperatures, time and weather.

### Earlier flight exercises

The old gallery has been retired. For specific exercises, the [Meridian approach](http://127.0.0.1:5188/sandbox.html?flight=station) and [re-entry](http://127.0.0.1:5188/sandbox.html?flight=entry) still open their original trajectories on the home globe. Press **V** during approach to edit the [path](maneuvers.md#plot-a-path). During entry, keep the shield facing the flow and compare pressure and heating in **Thermal lab**.

Earlier recordings and compatibility tests can still address the legacy landing range, standalone water test (`flight=ocean&globe=0`) and old seeded small planets. Normal **World** launches always use the home globe. A plain `flight=ocean` link now points at Island coast.

## Check frame rate

Open **World** with **F2** and select **Performance**. The panel shows the most recent flight, including the output size and the resolution RaySynapse used for the scene. The 1% low uses the average time of the slowest 1% of frame intervals. A large gap between it and the draw rate can help identify stutters. These figures measure submissions to the GPU. The monitor may display fewer frames.

On a high-density screen, turn on **Prefer frame rate** and return to flight to try a smaller image. On a 1280×720 screen the renderer can also use a smaller input if it keeps missing frames. The ship and distant scenery can look softer. Switch it off to restore the default detail. This preference stays in the browser when storage is available and travels separately from saves.

## Match the reader's settings

The sandbox follows four settings of the browser or the operating system, also when they change while it is open.

- **Larger text.** Text grows with the browser's text size, up to 200% with every control in reach. Long panels scroll. The displays on the cockpit console are part of the 3D picture and keep their size. Scroll out for the same readings beside the ship.
- **Reduced motion.** Views change at once, the camera stops with the pointer and nothing on the page is animated. The world itself still moves while time runs. Press P to stop it.
- **More contrast** and **forced colors.** Readings and controls get a plain background, and a pressed button differs by more than its color.

The engine lights its button, the thrusters show at the hull and heat glows. To see written warnings, enter the cockpit with **C**. The overhead panel includes live text and a keyboard-accessible **Silence** switch. Style new controls in `rem`, take a chart label's size from `legible` in [reader.ts](../apps/web/src/sandbox/view/reader.ts), and give a new cue a notice in [sandbox.tsx](../apps/web/src/sandbox.tsx). The checks are in [sandbox-access.spec.ts](../apps/web/tests/sandbox-access.spec.ts) and run with `npm run visual`.

## Extend the sandbox

See [Building a flyable assembly](flight-assemblies.md) for the attachment graph, nozzle and tank ownership, off-centre thrust and the lifecycle of a detached engine. The example uses a two-part craft with its own mass distribution.

Add bookmarks in [destinations.ts](../apps/web/src/sandbox/simulation/destinations.ts) using surveyed locations. See [planets](planets.md) for terrain and buildings. In `apps/web`, run `node scripts/world-panel.mjs` against a built client to check the map and controls. Add `--fly` for a coast-to-orbit jump or `--park` for a parked launch and powered departure. With the release worker built, `node scripts/ocean-approach.mjs` samples a prescribed path through the natural weather at three speeds. It measures the simulated surface and air along that path. [aviation.ts](../apps/web/src/sandbox/simulation/aviation.ts) plans the air routes from the site survey and the seed. The Rust [flight](../apps/worker/src/sandbox.rs) and [descent](../apps/worker/src/descent.rs) adapters advance state. The [scene](../apps/web/src/sandbox/view/scene.ts) draws observations. Keep the [asset credits](../apps/web/public/sandbox/credits.txt). From the project root, run `tools/ci.sh client` for the worker checks and `tools/ci.sh sandbox` for production flight checks on hardware WebGPU.

This is an engine example with local time, a single rotating planet, point gravity and an equivalent drag panel with two thermal nodes. The orbital predictor excludes drag and blocks burns that require atmospheric flight. The landing range adds terrain contact to the spherical surface. Station approach scores proximity and speed. See [berthing](berthing.md) for capture and settlement and [persistent worlds](worlds.md) for multiplayer.
