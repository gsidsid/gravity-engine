# Atmospheric and surface flight v1

Use [gravity-aero](../crates/aero/src/lib.rs) to evolve a welded assembly around one rotating spherical primary. The [headless pilot](avionics.md) is a separate optional consumer. Air, geometry, material properties, limits and command histories come from data. The engine reports pressures, temperatures, impacts, remaining propellant, actuator failures and trajectories. A host decides what the consequences mean in its application.

## Run a recording

From the workspace root, run the release build and choose a single input. The executable also accepts one JSON document on standard input with `-`. It writes one JSON report to standard output. Invalid input or physics returns exit code 2 and a diagnostic on standard error.

```sh
cargo build --release --locked -j 2 -p gravity-aero
target/release/gravity-surface examples/surface/launch.json
target/release/gravity-surface examples/surface/landing.json
target/release/gravity-surface examples/surface/entry.json
target/release/gravity-surface - < examples/surface/entry-bare.json
```

Each [Scenario](../crates/aero/src/model.rs) contains `model`, `initial`, `segments` and `trace_every_ticks`. Use `model.version = 1`. Epochs and positive durations are decimal **strings** in microseconds so JSON readers can preserve instants beyond 2⁵³. Physics uses SI except where the field names give a scale. Attitude is a body-to-inertial Hamilton quaternion in [x, y, z, w] order. Position, velocity and spin are inertial in a frame translating with the primary. Coordinates refer to the assembly mass center. A segment holds its input exactly until the next command boundary.

For example, the middle interval of the landing input is

```json
{"duration_us":"2100000","control":{"throttle_ppm":500000}}
```

A control with empty braces releases the wheel and requests zero flow and neutral gimbal. Main and 16 indexed reaction outlets share a feed, with total requests up to 1,000,000 parts per million of nameplate **mass flow**. Unassigned slots must stay zero. The main engine points along body +X. Positive pitch turns +X toward +Z. The two gimbal angles have a joint norm and slew bound. Off-center outlets produce torque from their actual arms. Wheel requests can be free, fractional body torque, body rate, quaternion hold, inertial pointing or a unit east-north-up direction. The local horizon uses spin north with a deterministic polar fallback. See [Control and Steering](../crates/aero/src/control.rs).

The [report](../crates/aero/src/state.rs) contains start and end telemetry, extrema, a mass, heat and impulse balance, ordered physical events and optional trace. A trace stride of zero disables the trace. The diagnostic periapsis and apoapsis use the instantaneous two-body conic and the spherical reference radius. A path through air or terrain needs further propagation. Altitude telemetry subtracts the actual local surface.

For an asteroid or comet, put its mesh, pull and spin in `planet.body`. It then replaces the sphere for gravity, contact, altitude and the local vertical. See [Bodies that are not round](irregular-bodies.md).

## Reproduce the consequences

These are authored test worlds, with no real-vehicle calibration. The launch and landing use a compact primary of radius 100 km and angular speed 0.0002 rad/s. The entry uses a separate 6,371 km primary, starting 115 km above datum with radial and transverse velocities of −600 and 7,550 m/s. All seven cases below were run at 60 Hz. The [case runner](../examples/surface/cases.py) changes only the stated variable and disables trace collection. It checks the complete report bytes across three separate processes per input. [Measured results](../evidence/surface/cases.json) include input, binary and report digests, elapsed time, events, balances and extrema.

| Input | Observed result |
| --- | --- |
| [Launch](../examples/surface/launch.json) | 70.599953 s powered and 60 s coasting. Periapsis 18,999.998 m and apoapsis 19,000.002 m above datum, 305.601128 kg of propellant left. |
| Same pitch program with 150 kg more dry mass | Ends at 13,997.98 m inside the 16 km air column. Osculating periapsis is −10,801.70 m. |
| [Manual landing](../examples/surface/landing.json) | After 1.063 s coasting and 2.1 s at half throttle, touchdown closes at 0.814 m/s. Peak impulse 1,134 N·s. Final speed relative to the moving surface is 0.000011 m/s with 24.8 kg left. |
| Same landing with 10 kg starting fuel | Runs dry at 1.896334 s. Impact at 2.494333 s produces 34,018 N·s and isolates actuators. |
| [80 kg coating](../examples/surface/entry.json) | Ablation starts at 61.275100 s. Peak skin temperature is 1,250 K. The shell loses 21.612834 kg. The feed stays connected. |
| Same entry with 2 kg coating | Coating exhausted at 78.766514 s. Thermal limit opens the feed circuit at 83.824398 s. |
| [Bare entry](../examples/surface/entry-bare.json) | Thermal limit disconnects the feed at 73.369874 s. Peak skin temperature reaches 2,691.986 K. |

The final launch pitch and duration were fitted offline for this fixture. The runtime reads only the supplied intervals. The landing has three raw intervals and no attitude assistance. Four joined tiles form the moving pad. The [scenario tests](../crates/aero/tests/scenarios.rs) repeat landings at 60, 120 and 240 Hz and compare an additional vacuum revolution of the launch against the flight conic within 0.1 mm and 0.000001 m/s. The entry test subsequently commands a one-second burn. Only the protected assembly can consume its 2.4 kg.

## Embed in an authority or preview

A Rust host can parse a recording with serde_json and call `Scenario::run`. For incremental operation, use one branch per owner and feed the same controls from a network command, a manual client or a local controller.

```rust
use gravity_aero::{Control, Event, Scenario, Simulation, Telemetry};

fn pulse(sc: &Scenario, control: &Control)
    -> Result<(Telemetry, Vec<Event>, Vec<u8>), String>
{
    let mut flight = sc.start()?;
    let end = flight.now().checked_add(10_000).ok_or("clock overflow")?;
    let events = flight.advance(end, control)?;
    let sample = flight.sample()?;
    let cut = flight.cut()?;
    let restored = Simulation::restore(&cut)?;
    assert_eq!(restored.sample()?, sample);
    Ok((sample, events, cut))
}
```

- `Simulation::new` compiles the model and initial state. `Scenario::start` also checks the declared schedule. The first interval can begin on a support. A member initially embedded more than 1 mm is rejected.
- `advance(until_us, &control)` commits the whole request on success. Solver errors, malformed commands and invalid field samples discard the speculative state, including fuel and heat. The current command stays observable at the returned edge. Supply the next control explicitly and pass neutral input when a lease expires. `Scenario::run` neutralizes the command at the end of the schedule.
- `sample_in` and `advance_in` accept `Providers` with a gravity field and atmosphere. Gravity receives seconds since the model epoch and the stage body. Air receives position and absolute integer microseconds. Use the same time-valid providers for samples, integration and replay. Split at known field discontinuities. The built-in vacuum handoff checks the authored air column, so external air users must also verify their provider's vacuum boundary.
- `Simulation::from_vehicle` accepts an idle compatible flight vehicle at the model epoch plus attitude, spin and temperature. The frame, gravitational parameter, dry load including coating, engine and feed must agree. `orbital_vehicle` returns a projection only when free of thrust, contact and air across the complete hull. Retain the full cut to preserve angular, thermal and wear state. Keep one authoritative owner of propellant and motion at a time.
- Cuts are bounded, same-build bincode records including contact solver history. Restore recompiles authored caches. Retain the original model, external provider versions and admitted input tape for longer-lived replay. A cut belongs to trusted local storage. Network admission, authorization, command expiry, persistence and filtered publication belong to the host. A preview can advance a separate restored branch.

## Physical model and scope

[Assembly compilation](../crates/aero/src/model.rs) uses `gravity-assembly` for welded shapes, center and full dry inertia. Fuel is a centered uniform sphere and each coating adds a centered thin-shell inertia. Mass loss changes the tensor and carries spin. These symmetrical loads preserve the dry center. Offset stores, slosh, shape recession and dynamic fracture require additional models.

The [smooth step](../crates/aero/src/solver.rs) uses `ode_solvers::Rk4` on a coupled state including position, velocity, quaternion, inertial angular momentum, moving material, cell temperatures and integrated exchanges. The existing flight ledger provides delivery and accepts one solved interval. Different exhaust speeds can share a single mass debit. The last fractional microsecond uses averaged thrust. Ablation goes through `Vehicle::shed_dry`. A trial cannot debit the feed. The body rate follows from total angular momentum, the current inertia and stored wheel momentum. Motor and rotor exchange equal and opposite impulse. An engaged three-axis wheel bank draws fixed electrical power, bounded by remaining battery, torque, speed-dependent work and stored momentum. Motor work subtracted from the draw, including braking recovery, heats its assigned core.

The [column](../crates/environment/src/column.rs) interpolates positive density in log space, tapers quadratically to vacuum and interpolates sound speed, temperature and relative wind linearly. Wind adds to co-rotation. Empty layers mean vacuum. [Windward facets](../crates/environment/src/facets.rs) use disk-center quadrature, upstream ray occlusion, local spin velocity, Mach tables and one projected area factor. Drag opposes relative velocity. Lift uses the authored slope and incidence. The heat law is `k A_projected sqrt(density / nose_radius) speed³`. The material supplies the coefficient. The facet approximation cannot resolve partial shadows, shocks or wakes.

A craft without authored facets gets its air loads from its parts. [Hull](../crates/aero/src/hull/mod.rs) cuts the outer faces of all members into patches, drops the faces hidden inside or between parts, and groups the rest into at most 16 sections. Each section meets the air at its own speed, including spin, and long craft read the wind at three points. Pressure, suction behind the craft, friction and the drag of very thin gas follow from the Mach number and density by the same rules for every shape. Set `lifting` on a wing or fin member, a box or convex hull. Below Mach 1.2 it then acts as a wing with the outline of the part, and above Mach 3 as plain faces. Do not list it in `wings` too. Give a member a `hinge` (a point, an axis, end angles and a rate) to make it a control surface that `Control.stick` drives: an elevon, rudder, body flap or whole fin. A hinged lifting member right behind a fixed one works as its flap, at its own place along the span. One wing can have several. Leave out `mix`, and it is derived at the start so that a stick about one axis leaves the others alone where the parts allow it. That is done for slow flight nose first, so a craft that flies tail first needs its own. A craft takes 12 hinged members, and at most 16 together with `wings`. Telemetry lists their angles in `hinges_rad`. `Hull::lose` gives the loads right after parts break off, and `Hull::most_force_n` a safe upper limit of the force. Heating still needs authored facets, and a craft that has any keeps using them for its loads. [The design](design/aerodynamics.md) lists measured errors.

`Craft.wings` adds up to 16 [lifting surfaces](../crates/environment/src/wing.rs). Each has an aerodynamic centre, a normal, a chord direction, area, aspect ratio, stall angle and drag. Lift follows the angle to the local air, including spin and gusts at that wing. Past the stall the wing acts as a flat plate at any angle. The lift slope changes with Mach number. An optional `flap` makes a wing a control surface with a travel limit and a finite rate. `Control.stick` asks for torque about body +X, +Y and +Z, each from −1 to 1. The share of each flap follows from its position, or from an explicit `mix`. Flap angles are part of a cut. Isolated actuators leave the flaps where they are. Wings have no heating, wake or ground effect, and flaps draw no power.

`Planet.world` takes a [planet definition](planets.md) in place of a plain column. Its wind and storms then act on the craft in `run`, `advance` and `sample`. Radius and spin must match. The world starts at zero rotation at the model epoch, as the raised patch does. Contact still uses the patch.

Each cell couples a skin and core by conduction, net fourth-power radiation and optional core-to-core links. Ablation spends excess energy at activation temperature on latent heat, then the exposed substrate warms. Thermal limits can record an event, remove a facet, disconnect an outlet or feed, stop the wheel or isolate the actuators. The stepper brackets detected crossings to the first accepted integer microsecond and recomputes delivery on the new side. It limits spin, radiation and conduction steps. Smooth endpoint bracketing can miss a complete excursion between samples of an arbitrarily varying custom provider.

[Surface handling](../crates/aero/src/contact.rs) uses a speed and acceleration envelope around the full hull. A translated Rapier f64 island takes over rigid motion near contact. Force and heat use short held-pose intervals there. The near step is capped at 1 ms and 5 cm of estimated relative travel. The contact balance includes numerical changes introduced by the rigid solver. The observed support contains normal impulse summed over contact points and representative point, slip and closing speed. The configured impact limit acts on a **single contact interval**, so calibrate it with the chosen step policy. It is a load response model, with no material fracture law.

An optional [raised patch](../crates/aero/src/terrain.rs) uses one to 64 tiles with a common orientation. Each tile covers 16 m by 16 m and supplies either a flat elevation or 17 by 17 integer millimeter samples. Local tile axes map to +Y and +Z with +X outward before applying the patch quaternion. Exterior edges extend below datum. The sphere and collision mesh co-rotate. The shared [terrain lattice](../crates/environment/src/terrain.rs) checks seams and emits common triangle vertices. The registered patch is finite and raised. Outside it the datum is spherical. Multiple interacting craft, live terrain streaming and subsurface terrain require host-specific extensions.

The v1 bounds include 60–1,000 Hz, 128 members, 64 thermal cells, 256 core links, 4,096 intervals per recording, 86,400 s horizon, 1,000,000 trials per run or advance, 8,192 events, 16,384 trace entries, 4 MiB CLI input and 32 MiB cuts. Checks reject unsupported model versions and out-of-domain states. The existing environment interfaces remain available independently.

## Verification

```sh
cargo test --release --locked -j 2 -p gravity-aero -p gravity-environment
python3 examples/surface/cases.py
uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 python examples/surface/verify.py
```

[Physics tests](../crates/aero/tests/physics.rs) exercise the rocket equation, quadratic drag and integrated heat, free asymmetric rotation, rotor energy, cross-feed accounting, loss of steering authority, thermal crossings and rollback. Restarts during thrust, ablation and loaded contact match uninterrupted operation. The [independent reference](../examples/surface/verify.py) integrates planar unpowered entry with SciPy DOP853 and continuous-time events using the authored inputs alone. The [nine comparisons](../evidence/surface/independent.json) cover all three coatings at 60, 120 and 240 Hz. Worst terminal position and speed errors were 0.127 mm and 1.02 µm/s. Peak skin error was below 8.25 µK, relative integrated heating error below 1.90 × 10⁻¹⁰ and event error below 1.004 µs. This validates the reduced model on these inputs. It gives no accuracy guarantee for arbitrary atmospheres or impact dynamics.

## Export the contact surface

```sh
target/release/gravity-surface --terrain examples/surface/landing.json
```

The [versioned export](../examples/surface/landing-terrain-v1.json) contains the shared top lattice used by collision generation. Each tile's triangles index one common f64 metre vertex array. The boundary lists oriented exterior edges. Collision skirts, vehicle state, commands and thermal data are excluded. At the epoch, map a vertex to the local inertial frame using `origin_m + rotation(orientation_xyzw) * vertex`. Then rotate this whole vector around the primary by the scaled axis `omega_rad_s * elapsed_s`. Subtract the camera origin in high precision before converting to display coordinates. The CLI and Rust `Model::terrain_geometry()` use the same path. [Geometry tests](../crates/aero/tests/geometry.rs) verify exact fixture bytes, winding, adjacency, frame rotation, rejection of a discontinuous seam and independence from the vehicle.
