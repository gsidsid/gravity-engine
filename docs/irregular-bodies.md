# Bodies that are not round

Asteroids, comets and contact binaries need more than a radius and a point mass. Give [`gravity_dynamics::irregular`](../crates/dynamics/src/irregular) a closed triangle mesh, a gravitational parameter and a spin. It supplies the pull, the ground, the local vertical and safe distances from the same mesh. Round primaries keep their closed forms and their results bit for bit.

```rust
use gravity_dynamics::{attractor::*, irregular::*};

let mesh = Mesh { vertices_m, triangles };           // or Mesh::star(level, |direction| radius)
let spin = Spin { epoch_us, attitude_xyzw, spin_rad_s, precession_rad_s };
let rock = Irregular::new(Definition { mu_m3_s2, mesh, spin })?;

let later = rock.coast(now_us, body, 3600.)?;        // or .burn(...)
let here = rock.ground(now_us, body.r_m);            // altitude, normal, ground velocity, up
let first = approach(&rock, now_us, body, 3600., Limit::Ground(5.), &mut 10_000)?;
```

## The mesh

- **Rules.** Metres, in body axes. Triangles wind counterclockwise from outside. Every edge has exactly two triangles. 4 to 20,000 triangles. Open, inside-out and degenerate meshes are refused. Triangles that cut through each other are not detected.
- **Origin.** The engine moves the origin to the mass center. Subtract `shape().origin_m()` from anything else placed in the author's axes.
- **Size.** Use a coarse mesh of 300 to 1,300 triangles for gravity and contact. Small surface detail has almost no effect on the pull a little way up, and the cost near the body grows with the count.
- **`Mesh::star`** makes a mesh from a radius per direction. A body that folds back on itself needs its own mesh.

## What it computes

| Question | Answer |
| --- | --- |
| Pull | That of the mesh filled at constant density. Within about two outer radii, the closed form of Werner and Scheeres (1996). Beyond that, a harmonic series from the same mesh, cut where the rest is below 1e-10 of the pull. It is also right inside the body. |
| Altitude | Distance to the nearest ground, negative inside. Not the distance along a radius, which can cross the surface more than once. |
| `up` | Against the weight felt by something that turns with the ground. It differs from the surface normal and from the direction to the center. |
| `hold_m_s2` | Weight along the normal. Negative where the spin throws loose things off. |
| Strongest pull | An upper bound that holds everywhere, from the shape of greatest attraction. Sweeps and guards rely on it. |
| Spin | Steady, or steady plus precession about a fixed axis. The second describes tumbling with two equal moments of inertia. |

## Use it

- **Flight.** Call `Vehicle::arrive_in` and `advance_in` with any `Attractor`. The saved vehicle is unchanged and does not name its attractor, so the owner must pass the same one each time. Only one mistake is caught: a coast that began on a two-body arc is refused. Calling plain `advance` later is accepted and goes on around a point mass.
- **Forecasts.** `Flight::around` in `gravity-forecast`, or `Observation::forecast_in`. The error bound of a stale track is reported as unknown, because it rests on the tide of a point.
- **Rendezvous.** `Rendezvous::solve_in` in `gravity-guidance`. It follows the path to check clearance. When `exclusion_m` is smaller than the outer radius, the path must stay clear of both that ball and the real ground, through the maneuver and one more transfer time.
- **Encounters.** Make a `Course` for each craft and pass them to `encounters::guard`.
- **Landing.** Put the body in `planet.body` of a [surface scenario](surface.md). `mu_m3_s2` and `omega_rad_s` must match it.
- **Shared worlds.** `Physical::around` or `Damaged::around` in [`gravity-coupling`](../crates/coupling) moves a world's ships around the body. Ships, wrecks and the contact solver feel its pull. A craft that reaches the real ground is lost there, and the wreck turns with the ground.
- **Your own primary.** Implement `Attractor`. Everything above takes `&dyn Attractor`, except landing and shared worlds.

## Checks

| Check | Result | Bound in the test |
| --- | --- | --- |
| Pull at 72 places from 0.05 to 30 outer radii, against ESA's `polyhedral-gravity` | 1.8e-10 of the pull | 1e-9 |
| Five paths of up to 55 hours around a spinning or tumbling two-lobed body, against SciPy on that package | 4.4e-7 m, 7.9e-11 m/s | 1e-3 m, 1e-6 m/s |
| Closed form against series where they meet | 8.3e-14 | 1e-10 |
| Jacobi constant over 60,000 ticks | 2.0e-13 | 1e-9 |
| The same path in ticks and in one step | 1.2e-9 m | 1e-5 m |
| A planned rendezvous, flown in ticks | 0.001 m from its goal | 0.06 m |

In a shared world, ships alone and in contact range stay within 2e-9 m of one long coast after 20 seconds.

The two-body planner misses the same rendezvous by 15 m after 20 minutes.

```sh
cargo test --locked --release -p gravity-dynamics --test irregular
cargo test --locked --release -p gravity-guidance --test asteroid
cargo test --locked --release -p gravity-aero --test irregular
cargo test --locked --release -p gravity-coupling --test around
python3 crates/dynamics/check_irregular.py      # needs numpy, scipy and polyhedral-gravity
```

The Python script does not call the engine. It recomputes the reference and compares it with the committed file.

## Cost

`cargo run --release -p gravity-dynamics --example irregular_bench` on one core of a cloud machine, per craft and tick:

| Place | 320 triangles | 1,280 triangles |
| --- | --- | --- |
| 1.1 outer radii | 14 µs | 54 µs |
| 3 outer radii | 3 µs | 3 µs |
| 10 outer radii | 0.8 µs | 0.8 µs |

A shared world with 100 ships near such a body takes 2.4 ms a tick at 320 triangles and 8.1 ms at 1,280.

A two-body coast costs 1 µs there. Logarithms and angles in the field come from a portable library, so ordinary ticks give the same bits on every machine. Coasts of more than 0.05 s, and very fast ones, use the adaptive integrator, whose step control uses the system's math. They cost far more, so a host that ticks slower than 20 times a second should split its ticks.

## Limits

- One long coast near a fast spinner can stop with `Need more than 10000 steps`, for example a week at 0.005 rad/s or a day at 0.1 rad/s. Split it into shorter ones.
- Constant density. Tumbling with three unequal moments is not covered, nor are bodies that disturb each other.
- `Vehicle` needs a gravitational parameter of at least 1 m³/s², that of a ball 240 m across at 2,000 kg/m³.
- Landing needs a steady spin. Air on such a body is layered by distance from the center, and a generated `planet.world` with weather is refused.
- Transfer searches, director scenarios, docking corridors, custody and interception still assume a point mass.
- The world server and its browser client cannot open such a shared world yet. A shared world around it has no landing: the ground destroys a craft. Craft cannot cross between regions there.
