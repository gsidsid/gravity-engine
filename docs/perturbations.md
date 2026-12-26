# Oblateness, third bodies, sunlight and eclipses

[`gravity_dynamics::perturbations`](../crates/dynamics/src/perturbations.rs) adds forces to point-mass gravity, and [`gravity_dynamics::eclipse`](../crates/dynamics/src/eclipse.rs) finds shadows. Both are optional. `coast`, `PointMass` and `integrate` are unchanged, so a consumer that uses none of this keeps its results bit for bit.

```rust
use gravity_dynamics::{Body, PointMass, eclipse::Shadow, integrate, perturbations::*};

let sun = Circle::new(sun_start_m, ecliptic_normal, 1.991e-7)?;
let earth = Fixed(Vec3::zeros());
let shadow = Shadow::new(&sun, 6.957e8, &earth, 6_378_137.)?;

let point = PointMass(mu);
let oblate = Oblate::new(mu, 6_378_137., 1.08262668e-3, pole)?;
let solar = ThirdBody::new(1.32712440018e20, sun)?;
let light = Sunlight::new(3.828e26, &sun, area_m2, 1.3)?.shaded_by(shadow);

let field = Fields(vec![&point, &oblate, &solar, &light]);
let after = integrate(body, &field, dt_s, None, 60)?;
```

## What each part does

| Type | Adds | Frame |
| --- | --- | --- |
| `Oblate` | The J2 term alone. Add `PointMass` for the main pull. | Centered on the body, with a fixed pole |
| `ThirdBody` | The pull on the craft minus the pull on the origin | Centered on the main body and falling with it |
| `Sunlight` | Pressure away from the sun, scaled by the visible share of its disc | Any |
| `Fields` | The sum of any fields | The one its members share |

- **Order.** `Fields` adds the smallest terms first, so the sum has the same bits in whatever order the fields are listed.
- **Positions.** `Motion` gives a source position against field time. `Fixed`, `Circle` and any `Fn(f64) -> Vec3` implement it. Field time starts at zero in each `integrate` call, so shift it when you integrate in legs.
- **`ThirdBody` and `Ephemerides` differ.** `Ephemerides` gives the full pull in an inertial frame. Do not use both for the same source.
- **Pressure coefficient.** It is 1 for full absorption and 2 for full reflection straight back. The craft is a sphere or a plate that always faces the sun, so there is no torque and no sideways force.
- **Power and heat.** `Sunlight::irradiance_w_m2` returns the power per square metre facing the sun, with shadows applied.
- **Errors.** Invalid parameters are refused when a field is made. Undefined shadow geometry, such as a sun that touches the body, makes `integrate` return an error.

## Shadows

`Shadow::light` returns the phase and the visible share of the sun's disc by solid angle.

| Phase | Meaning | Share |
| --- | --- | --- |
| `sunlit` | Nothing is covered | 1 |
| `penumbra` | The edge is covered | Between 0 and 1 |
| `annular` | The body is in front and too small to cover the sun | Between 0 and 1 |
| `umbra` | All is covered | 0 |
| `inside` | Below the surface | 0 |

`Shadow::crossings` lists every phase change along a path in `(from_s, to_s]`. It steps by the distance to the nearest boundary divided by `speed_m_s`, then bisects each change to adjacent `f64` times. `t_s` is the first time in the new phase.

- **What it can miss.** Only a phase that lasts less than `resolution_s`. That matters for grazing passes.
- **`speed_m_s` must be an upper bound** on the speed against the shadow. A step that breaks the bound is an error. The check sees only the points it samples, so it does not prove the bound.
- **`samples` caps the work.** A search that runs out returns an error, not a partial list.
- **A path that starts in shadow** has no crossing for that. Ask `light` at `from_s`.

## End a leg at each contact

The sunlight force has a kink where a shadow begins or ends. Stepping across it costs accuracy. In the reference orbits below, one unsplit call was off by up to 8 cm. Find the contacts first, then integrate from one to the next. `split` in [the tests](../crates/dynamics/tests/perturbations.rs) shows how.

## Checks

| Check | Result | Bound in the test |
| --- | --- | --- |
| Node and periapsis rates over 30 orbits at 7 inclinations, including both critical ones | Within 0.6% of the first-order rate scale, 1.5 J2 n (R/p)² | 1% |
| The same with J2 divided by 100, where the analytic rates are nearly exact | Within 0.006% | 0.01% |
| Eight orbits of 6 and 48 hours against SciPy, each force alone and all together | 8.3e-5 m, 3.8e-8 m/s | 2e-4 m, 2e-7 m/s |
| Visible share at 200 places, 78 of them partly shaded, against numerical integration | 1.2e-13 | 1e-11 |
| 14 contacts on a tilted orbit against SciPy root finding | 1.1e-11 s | 1e-6 s |
| Contacts on straight lines against the closed form, with resolutions from 1 ms to 10 s | 2.3e-13 s | 1e-7 s |

The SciPy script uses its own formulas and finds shadows from apparent disc angles, where the engine uses cones. It does not call the engine.

```sh
cargo test --locked --release -p gravity-dynamics
python3 crates/dynamics/check_perturbations.py
```

The second command needs NumPy and SciPy. It recomputes the reference and compares it with the committed file, which was made with SciPy 1.11.3 and NumPy 1.26.1. It also passes with SciPy 1.13.1 and NumPy 2.4.4. Add `--write` to replace the file.

## Limits

- J2 is the only harmonic, and it is not valid below the reference radius. For asteroids and comets use a [mesh](irregular-bodies.md).
- Bodies are spheres in shadow calculations. There is no atmosphere, refraction, reflected light or light travel time.
- When two bodies overlap in front of the sun, the overlap is counted twice and the result is too dark.
- `Circle` is not a real ephemeris. Supply a closure for one.
- `encounters` still certifies sweeps for straight lines and two-body conics only. It does not know these forces, so a clear sweep does not prove that a perturbed path is clear.
- Nothing here is wired to the durable host or a profile.
