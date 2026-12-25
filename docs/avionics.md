# Local steering and actuator allocation v1

[gravity-avionics](../crates/avionics/src/lib.rs) is an optional library and file runner for [surface flight](surface.md). A controller reads an instrument view, computes a requested force and torque, and returns a bounded control for one interval. The flight model alone spends propellant and power, integrates motion and applies physical failures. Omitting this crate from a host leaves direct manual control available and removes the optimizer dependency.

## Fly an asymmetric assembly

```sh
cargo build --release --locked -j 2 -p gravity-avionics
target/release/gravity-avionics examples/avionics/hold.json
target/release/gravity-avionics - < examples/avionics/outage.json
```

The [nominal recording](../examples/avionics/hold.json) starts with two welded members, a non-diagonal inertia tensor, 200 kg propellant, 13 unequal reaction jets, an offset gimballed main engine and three wheel axes. The initial body rate is [0.03, −0.06, 0.65] rad/s. An 8 s relative rotation is followed by a 1.5 s request for 12 kN along body +X with zero rate, then a 10 s inertial attitude hold. The [outage recording](../examples/avionics/outage.json) lowers the core temperature limit of the wheel's heat sink. At 0.191117 s the physical model isolates the actuators.

| 19.5 s recording | Nominal | Lower core limit |
| --- | ---: | ---: |
| Control pulses | 1,170 | 1,170 |
| Optimizer calls | 1,170 | 12 |
| Pulses with no actuator authority | 0 | 1,158 |
| Largest solver iteration count | 15 | 12 |
| Peak absolute rotor momentum per axis | 100.000 N·m·s | 34.401 N·m·s |
| Final attitude error | 0.00002806 rad | 3.10262 rad |

The [recorded measurements](../evidence/avionics/independent.json) include solver accuracy, balance checks and the fault time. Neither recording used a reduced-accuracy solution. The nominal flight consumed 8.265022 kg. Its wheel saturates, leaving external thrusters to provide additional angular impulse. The isolated assembly continues to tumble.

## Connect a host

Use the [experiment adapter](../crates/avionics/src/experiment.rs) for sealed command windows on a private flight branch. Its `Experiment` JSON contains `version = 1`, the same `model` and `initial` as surface flight, `tuning`, `intervals` and `trace_every`. A trace stride of one captures every input measurement, requested and expected wrench, solver diagnostics, actual controls and events. Zero disables pulse recording. Durations and absolute instants use decimal microsecond strings. An interval can contain raw actuator commands or a target such as

```json
{
  "duration_us": "1500000",
  "input": {
    "track": {
      "target": {"rate": [0, 0, 0]},
      "force_body_n": [12000, 0, 0],
      "reserve_mg": 1000000,
      "routes": {"main": true, "jets": true, "wheel": true}
    }
  }
}
```

A Rust host can directly operate a loop at exact command boundaries.

```rust
use gravity_aero::Simulation;
use gravity_avionics::{Request, Target, Tuning, experiment::{Input, Loop, Pulse}};

fn pilot(flight: Simulation) -> Result<(Loop, Pulse), String> {
    let mut branch = Loop::new(flight, Tuning::default())?;
    let measured = branch.measure()?;
    let target = Target::body_turn(&measured, [0.0, 0.0, 0.2].into())?;
    let input = Input::Track(Request::new(target));
    let until = measured.at_us.checked_add(10_000).ok_or("clock overflow")?;
    let pulse = branch.step(until, &input)?;
    Ok((branch, pulse))
}
```

- Resolve a relative turn once with `Target::body_turn` or `Loop::resolve`. Reuse the resulting inertial target for subsequent pulses to avoid a continually moving reference. `Target::Point` aligns +X and leaves the roll reference free. `Target::Rate` and `Target::Torque` are body-axis requests. `Input::Raw(Control)` follows the same physical command path.
- `Loop::step` commits the flight and controller together. On failure both remain at the previous edge. `Loop::cut` and `Loop::restore` preserve the controller frontier, flight and hardware calibration on the same build. The adapter bounds control pulses to 1–16,667 µs, with up to 512 intervals, a 100,000-pulse work estimate and 4,096 events per experiment.
- For a separate pilot process, derive `Config::from_craft` with the calibrated center and `Tuning`. Give `Controller::new` that configuration, then call `decide(&observation, &request, dt_us)`. `Observation::from_telemetry` projects attitude, rates, current inertia and mass center, rotor momentum, power and feed availability, gimbal, missing outlets, usable fuel and measured aerodynamic loads. It omits position, other entities, internal fault thresholds and future state. A different instrument can supply the same fields. The included observer uses exact local samples with no latency or noise.
- Stale overlapping measurements, impossible inertia, unsupported versions, nonfinite values and invalid timing fail closed. Every successful decision advances the controller's frontier. Apply `Decision.control` inside its own window and log the accepted command and admission edge. A host that might reject the application should stage a controller clone or use the transactional loop. Publication, pilot ownership, permissions and dropout policy belong to the host.

## How allocation works

The attitude controller uses shortest-rotation error, a bounded rate target and damped proportional feedback. The torque request includes the measured tensor and gyro term `ω × (Iω + h)`, where h is rotor momentum. A direct torque request bypasses that compensation. Optional aerodynamic cancellation uses only the observed load. Moving the measured centroid updates each actuator's lever arm. The bundled surface model has symmetric fuel and coatings, so it changes inertia while keeping the centroid fixed.

The [allocator](../crates/avionics/src/allocation.rs) minimizes squared force and torque errors scaled separately, plus linear shared flow cost, wheel effort, optional unloading preference and a small regularizer for redundant outlets. It assembles a second-order cone program in [Clarabel’s Rust problem format](https://clarabel.org/stable/rust/getting_started_rs/). The [pinned dependency](../crates/avionics/Cargo.toml) is Clarabel 0.11.1. The [adapter](../crates/avionics/src/conic.rs) delegates linear algebra, optimization iterations and termination to that solver.

- Shared feed capacity includes the available propellant above the requested reserve. Unavailable channels and disabled routes contribute no variable. Individual outlets respect their own limits and exhaust speeds. Opposing forces can produce a couple even if inlet flows differ.
- The main thrust vector uses cone constraints for available flow, joint angle and average direction during a bounded slew. The inverse command accounts for travel and hold time. This is an interval approximation. The reported expected wrench is recomputed with the quantized flow and a Simpson estimate of mean gimbal direction.
- Each wheel obeys torque, measured momentum, capacity and remaining battery limits. Eight linear inequalities conservatively bound motor work for the three signed axes. A physical wheel can still derate or disconnect during the interval.
- The solver uses a single thread and at most 80 iterations. Solved or almost-solved results must also meet primal and dual residual limits of 2 × 10⁻⁸, a scaled gap limit and a separately recomputed maximum constraint violation of 2 × 10⁻⁷. Poorly scaled problems or uncertified results return an error. Integer ppm rounding excess is removed from the largest outlet first. The controller reports the remaining wrench error. A feasible allocation can still miss the requested force or attitude. No-authority decisions request zero flow and motor output.

## Check against an independent trajectory

```sh
cargo test --release --locked -j 2 -p gravity-avionics
uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 python examples/avionics/verify.py
```

The [controller tests](../crates/avionics/tests/controllers.rs) cover coupled reserves, asymmetric couples, changing center, slew, wheel limits, energy, randomized requests, stale controls, loss of authority and exact restart. The [independent replay](../examples/avionics/verify.py) reads the actual accepted nominal control tape and reconstructs mass, first moment and inertia from the two box shapes. It integrates body-rate equations with SciPy DOP853, splitting at servo arrival and pulse boundaries. Rust instead evolves inertial angular momentum. Terminal differences were 9.46 µm, 0.908 µm/s, 1.68 µrad and 0.251 µrad/s. The independent rotational energy ledger closed to 4.21 × 10⁻¹² J including motor work, external moments and outgoing spin energy. The wheel heat difference was 0.0000259 J. This comparison checks motion and energy for the supplied vacuum control tape. Solver optimality and the separate outage run are checked through diagnostics and behavior tests.
