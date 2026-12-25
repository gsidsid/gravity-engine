# Numerical and mechanical evidence

Run from the Gravity Engine repository root. The tests use Rust 1.90, native arm64 macOS and the locked Cargo dependencies. The SciPy comparison additionally needs Python 3.11 and uv. The full scripted verification is local after installing dependencies.

```sh
cargo test --locked -p gravity-spatial -p gravity-dynamics -p gravity-contact -p gravity-assembly -p gravity-environment --features flight --lib
cargo build --locked -p gravity-dynamics --features flight --bin gravity-flight --example coast
node examples/orbital/tools/verify.mjs -- target/debug/gravity-flight
uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 crates/dynamics/check_scipy.py
uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 examples/orbital/reference/independent_check.py
```

`flight.log` records the 16 frozen vectors against the Rust adapter. `rust-scipy.log` compares compiled Rust to an independent integrator on 24 one-hour coasts, and on a two-burn flight with both payload masses at 60, 120 and 240 Hz. A run at 1 Hz is a control that must be worse. `native-browser.json` compares a ten-minute forecast with two burns between a native program and the browser build of the same code, three times. `independent.txt` covers the supplied JS reference only. The native and worker adapters consume inputs without consulting expected outputs. The optional flight profile assumes the fixture's preauthorized actor and a constant full-throttle consumption of ten milligrams per microsecond. Its binary checkpoints retain the active instruction and pending edges. Flight plan admission on a real network and long-term save migration remain separate work.

## Model decisions

* **Frames** use nalgebra 0.33.3 (Apache-2.0). SI vectors and signed integer epochs enter the solver. Relative translations precede the f32 conversion. Unit rotations use active Hamilton composition and canonical sign. The focused check is `cargo test --locked -p gravity-spatial moving_rotating_frame`.
* **Trajectory** uses ricemath-orbit 0.1.2 (MIT or Apache-2.0) for universal-variable propagation. Its Cartesian f64 interface exposes bounded convergence errors without a second vector framework. Unsupported roots or radial inputs take a Cartesian DOP853 path. Numerical error thresholds apply only to tested domains. Orbit endpoints do not prove clearance. The focused check is `cargo test --locked -p gravity-dynamics conic_energy`.
* **Integration** uses ode_solvers 0.5.0 (BSD-3-Clause) to share nalgebra with Rapier. RK4 uses integer step coordinates so its ceil-to-whole-steps logic reaches exactly one requested control interval. With the original solver time argument the translating-primary test failed a stiffness check at 1.616963 s. The 0.5.0 DOP853 tableau has a zero twelfth stage time. Integrating elapsed time alongside state makes the system autonomous and keeps moving primary evaluations on the same stage as the trial position. Recheck this adapter on dependency changes. DOP853 uses bounded sparse endpoints and scaled variables. Dense interpolation remains unqualified. The focused check is `cargo test --locked -p gravity-dynamics linear_primary`.
* **Contact** uses Rapier 3D f64 0.26.1 and its Parry re-export (Apache-2.0) with enhanced determinism, no optional SIMD or parallel solver. A thin wall tests CCD. A moving linear stage exercises a prismatic motor, a sensor, a ray query and mid-run restore. The opaque bincode 1.3.3 (MIT) cut is same-build only and contains private Rapier state. Rebuild the stable ID lookup from collider and body data on restore. It is unsuitable for public interchange. The focused check is `cargo test --locked -p gravity-contact thin_wall`.
* **Encounters** use rstar 0.12.2 (MIT or Apache-2.0). Each time bucket bounds a chord by acceleration, extent, numerical margin and roundoff. R-tree overlaps become stable candidate pairs, refined in chronological order. Changes to any source or member invalidate the entire index. Exhausted work returns uncertainty or an error. Activation is separate from collision response. The small-group oracle exhaustively checks all pairs. The focused check is `cargo test --locked -p gravity-dynamics indexed_sweeps`. The sparse 2,000-track and dense 800-track fixtures exercise limits only. They establish no sustained capacity.
* **Handoff** transfers mass, center, velocities, orientation and spin for a common nonrotating frame. Rapier owns each active interval. The force-free spherical path enforces a two-second quiet period and enlarged swept clearance before retirement. General conic promotion under differential gravity, constrained compound retirement and automated region scheduling remain unverified. Run `cargo test --locked -p gravity-environment handoff`.
* **Welds** use petgraph 0.8 (MIT or Apache-2.0) and Parry mass properties. Box parts in a common nearby datum form one zero-density compound with separately supplied inertia. Port checks include identity, unique occupancy, orientation, point speed and alignment. The proof covers a single resolved edit, reattachment and retention of the most recent contact identity. It does not solve internal member stress, arbitrary shape clearance, persistent contact deduplication or articulated separation. Run `cargo test --locked -p gravity-assembly spin_split`.
* **Environment** evaluates a co-rotating fluid and one-sided panels with a user-supplied coefficient and speed limited to 50 km/s. The two-node thermal approximation conserves conductive exchange and treats radiation as an explicit sink. It lacks ablation and measured material calibration. The surface accepts the generator's 17 by 17 grids in millimetres, rejects inconsistent seams and computes conservative height ceilings per local cell. Full-planet streaming and thermal event coupling into persistent authority require more integration. Run `cargo test --locked -p gravity-environment atmosphere_swap`.

## Timing and limits

`measurements.json` gives first and repeat times for individual filtered checks. It includes compiler and Cargo lock waits. On the repeat, four uncontended tests took 117–184 ms each. A shared build lock delayed the fifth to 7.73 seconds. These are single checks without edits. Their SHA-256 identity covers the root Cargo manifest, lock, local Cargo configuration, five crate trees and orbital contracts in sorted path order, combining each relative path, zero delimiter and binary SHA-256 of its contents.

```sh
cargo run --locked -q -p gravity-dynamics --example encounter_bench
```

`encounter-bench.json` records three rounds on the local Apple M2 under the Cargo development profile. Each round discarded one warm-up per layout, then alternated five samples per layout. The benchmark rebuilds four buckets over a one-second horizon for 2,000 quiet conics and 200 transient movers. It includes index construction and the earliest candidate search. Population construction and executable startup are outside the timed interval.

| Layout | Samples | p50 | p95 | p99 | Result |
|---|---:|---:|---:|---:|---|
| Dispersed | 15 | 114.29 ms | 136.94 ms | 136.94 ms | All returned activation candidates |
| Coincident | 15 | 445.49 ms | 460.15 ms | 460.15 ms | All rejected at the density limit |

Nearest-rank p95 and p99 are both the maximum at this sample size. A full rebuild every active step would miss the 12 ms target. The coincident case establishes a conservative refusal. Saturation recovery, incremental horizon maintenance and admissible operating density remain unmeasured. This workload excludes contact solving, authority, journal, network and rendering. The hardware, build profile and brief run do not support release capacity claims.
