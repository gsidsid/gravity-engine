# Mechanical assemblies in a local contact group v1

[gravity-mechanisms](../crates/mechanisms/src/lib.rs) runs moving welded assemblies in one nonrotating frame. A held drive, impact, broken joint, capture, thermal trip or resource shortage changes what subsequent commands can do. The library and headless runner are optional. The default build uses Rapier, Parry, the assembly compiler, the network solver and insulated heat stores. The `radiation` and `air` features independently add the two-node material and aerodynamic panel adapter from gravity-environment. A host supplies order admission, persistence, control ownership and observer policy.

## Run the examples

```sh
cargo build --release --locked -j 1 -p gravity-mechanisms
target/release/gravity-mechanisms examples/mechanisms/piston.json
target/release/gravity-mechanisms examples/mechanisms/latch.json
target/release/gravity-mechanisms examples/mechanisms/overload.json
target/release/gravity-mechanisms - < examples/mechanisms/impact.json
target/release/gravity-mechanisms --fields examples/mechanisms/exposure.json
```

The CLI consumes one [Scenario](../crates/mechanisms/src/model.rs) or, with `--fields`, a [FieldTape](../crates/mechanisms/src/fields.rs). Both write the same JSON [Report](../crates/mechanisms/src/state.rs). The CLI rejects input over 4 MiB, emits diagnostics to standard error and exits 2 on malformed input or an unresolved calculation. A denied physical command is a normal event in a successful simulation. Reports include both boundary snapshots, the event journal and optional snapshots of the completed intervals. Set `trace_every` to zero to suppress interval snapshots.

| Example | What to inspect |
| --- | --- |
| [Gas piston](../examples/mechanisms/piston.json) | A rotating pair meters gas and energy through a coupler, exchanges mass between members, then separates with equal and opposite impulses. A second request waits for the detached supply. Inspect charge progress, heat, changed inertia and the two resulting spins. |
| [Repeated capture](../examples/mechanisms/latch.json) | A 42 rad/s pair releases and redocks twice. The held drive loses its electrical control path during both gaps. Supply resumes only during its unexpired lease. |
| [Rated weld](../examples/mechanisms/overload.json) | A pure moment accelerates the intact pair. Its tangential and centripetal loads exceed a 215 N rating between cadence edges. The released member takes the supply with it. |
| [Impact](../examples/mechanisms/impact.json) | The front member strikes a wall. Its individual damage limit fractures its connection, isolates the electrical path and prevents subsequent docking. |
| [Heated rotating assembly](../examples/mechanisms/exposure.json) | A heated tank between two members breaks both connections. The rear drive loses power. Force, moment and heat continue acting on the individual sections through the remainder of the loaded interval. |

## Host integration

A recording contains a versioned model, optional initialization orders, intervals with positive `duration_us` and optional orders on their **right edges**. Assembly positions and initial orientations are in the model frame. Velocities supplied per group are center-of-mass velocities. Spin is inertial. Every interval is closed to late commands on return.

```rust
use gravity_mechanisms::{Event, Model, Order, Simulation, Snapshot};

fn run_edge(model: Model, admitted: &[Order])
    -> Result<(Snapshot, Vec<Event>, Vec<u8>), String>
{
    let (mut branch, mut events) = Simulation::initialize(model, &[])?;
    let edge = branch.now().checked_add(10_000).ok_or("clock overflow")?;
    events.extend(branch.advance(edge, admitted)?);
    let cut = branch.cut()?;
    assert_eq!(branch.sample()?, Simulation::restore(&cut)?.sample()?);
    Ok((branch.sample()?, events, cut))
}
```

- `Simulation::initialize` returns the initial branch and its zero-time events. `new` starts with no orders and discards the initialization journal. `Scenario::start` validates the tape limits and returns its initialized branch. `Scenario::run` executes the complete tape.
- `advance(until_us, orders)` advances a disposable candidate. Only a successful candidate replaces the branch. Malformed orders, stale sequence numbers, failed solvers and violated conservation checks leave the original untouched. Valid orders share an integer boundary. Give each a unique, increasing admission sequence independent of array order. Orders that cannot physically operate produce a typed refusal or wait.
- Use `body_of(member)` and `cluster(body)` to recover current ownership and complete instantaneous member poses. The lowest member ID labels the current rigid body. Requery that mapping when `revision()` changes. Stable member IDs, thermal state, damage, stores and prior contact IDs survive edits. `ray` accepts a frame- and time-qualified gravity-contact query and returns current body IDs.
- The host should publish only authorized samples. Keep the cut with the accepted input log and hardware version. A cut includes the complete Rapier state, closure frontier, inventory fractions, effective controls, partial charges and contact episodes. It is same-build, trusted local bincode up to 64 MiB. Long-lived replay uses versioned inputs. Use a restored private branch for a preview and keep one live owner per body and inventory.

A typical segment requests a powered release at the end of 4 ms. The earlier `prime` order must already have completed its gas and electrical delivery.

```json
{"duration_us":"4000","orders":[{"seq":"2","command":{"detach":{"joint":101,"powered":true}}}]}
```

## External loads on moving members

The host can attach a `FieldSample` to an interval without changing a scenario or issuing an actuator command. Supply at most one resultant `FieldLoad` per member. Its application point is in member coordinates. Force and additional pure torque are in model axes. A sensor measuring total torque about the member datum should supply a zero application point. The solver transforms the point, sums loads and recomputes the moment about the current center after mass or ownership changes. Mechanical failure can disable a drive while leaving external pressure or heating active.

| Input | Unit and bound |
| --- | --- |
| `member` | Stable hardware ID, unique within the sample |
| `point_m` | Origin by default, norm ≤ 10,000 m |
| `force_n` | Zero by default, norm ≤ 10¹² N |
| `torque_nm` | Zero by default, norm ≤ 10¹² N·m |
| `heat_mw` | Heat entering the material, integer 0 through 10¹² mW |

`FieldSample::from_snapshot` copies the observation frame, instant and revision. All three must match the receiver. Set `valid_until_us` to the last valid right edge when a measurement has a shorter lifetime. Times and cumulative `external_heat_nj` are canonical decimal strings in JSON. Each mW·µs adds one nJ to this counter. Internal power stores are debited only for hardware consuming their supply. Insulated material retains floating-point compensation in the checkpoint and locates a crossing using the temperature that would actually be committed.

- `advance_with_fields(until_us, &sample, orders)` holds the sample through the interval. It rejects an observation expiring before the requested edge. The optional `FieldTape` has `version`, `scenario` and one entry in `inputs` per segment. Each entry is the observation at that segment's start or `null` for no field.
- `advance_with_provider(until_us, &provider, orders)` asks a read-only host function for samples at accepted step boundaries and during the resolution of structural changes. The expiry of any observation also bounds the step. A callback may run more than once at one instant. Keep it deterministic and free of side effects. A rejected callback discards the complete transaction. Save its inputs and version for replay.
- Each interval accounts for the field's work, heating and joint stress. At the final edge the field expires before new structural or drive orders. A newly observed overload can first break a joint one microsecond after the last sealed instant. Future calls must supply fresh observations.

With the `air` feature, [Airframe](../crates/mechanisms/src/air.rs) adapts the existing [windward panel model](../crates/environment/src/facets.rs). Each disk is mounted in a member frame and samples local spin and flow. A disk on a separated fragment can still shadow another member until it clears the ray or leaves the chosen local range. The adapter sums pressure loads about the member datum and rounds positive heating to the nearest mW once per member. The maximum quantization error per member is 0.5 mW. It propagates the earliest air validity limit. The host may inspect each site's Mach number, dynamic pressure, heating and exposure.

```rust
use gravity_environment::Atmosphere;
use gravity_mechanisms::{Event, Simulation, air::Airframe};

fn advance_in_air(
    state: &mut Simulation, until: i64, rig: &Airframe, air: &dyn Atmosphere,
) -> Result<Vec<Event>, String> {
    let provider = |s: &Simulation| rig.evaluate(s, air).map(|(sample, _)| sample);
    state.advance_with_provider(until, &provider, &[])
}
```

The radius for shadow tests is measured from each receiving member's datum to neighboring disk centers. Choose a range up to 10 km covering the local geometry and author at most 256 disk samples in total. Partial exposure requires multiple samples. Only installed sites occlude. The model uses a center ray per disk and piecewise constant loads between samples. It does not resolve wakes, deformation or gas dynamics around fragments.

## Physical and data contracts

The model uses SI units with explicit scaled field names. Instants, durations, admission IDs and network IDs are canonical decimal strings. Local geometry IDs and integer quantities are limited to the exact JSON integer range up to 2⁵³ − 1. Quaternions use [x, y, z, w] order. Joint endpoints are [member ID, socket index] pairs. Each group is a connected tree. Member and fixed boundary IDs share one namespace.

[Topology](../crates/mechanisms/src/topology.rs) compiles each tree through gravity-assembly with full Parry mass properties. A stable root datum keeps offsets separate from the moving center of mass. Each live body has one zero-density compound and one complete mass source. Shapes can be cuboids or supported gravity-assembly forms. Initial penetration over 1 µm, repeated identities, missing anchors, duplicate socket occupancy and unsupported shapes fail validation. Interference on a proposed capture is a refusal.

A latch requires matching socket kinds, opposing outward normals, coincident origins within 1 mm, optional aligned keys, clear geometry and limits on relative spin and **point velocity**. Tip velocity is the center velocity plus spin crossed with the offset. Rigid capture uses both incoming momenta and the new full tensor. Lost kinetic energy goes equally to the two receiving members. Release evaluates the existing cluster at one instant. Every child inherits parent spin and the velocity field at its own center. Multiple mandatory fractures are selected on the original configuration before any rebuild.

A powered release applies matched impulses at the common socket midpoint. For unit direction n the inverse effective mass is the sum, over both children, of inverse mass plus `(r × n) · I⁻¹ (r × n)`. The two children initially share the point velocity. With inverse effective mass k, a release of magnitude J costs `k J² / 2`. Efficiency, available stored energy and the impulse cap bound J. Unused energy heats the piston member. Gas stays in a sealed return at the same member. New reaction mass never appears at the boundary.

[Service](../crates/mechanisms/src/service.rs) meters gas in mg and electrical energy in nJ. One mW drawn for one µs consumes one nJ exactly. Each network node has a member mount. A link between members must name a real coupler between those members. Unlatching or isolating a member disables the corresponding paths. Inactive links retain their subunit throughput residual. The network uses gravity-networks priority order and its underlying maximum-flow allocator. Continuous controller inputs are evaluated before lower-priority piston fills. One accepted fraction receives all its required inputs. Fractional gas and energy costs use differences of integer cumulative products. Interrupted fills keep already moved mass and energy. Cancellation stops further delivery. A disconnected device cannot use isolated stock.

A transfer changes each member's uniform wet density. The mechanism preserves group center, linear momentum and intrinsic angular momentum while repositioning the datum and recomputing inertia. The pump pays the change in rotational kinetic energy and dissipates the remainder. A contact or swept obstruction can defer that motion. An unfunded transfer releases its candidate inputs. Other independent assemblies can still receive service. A drive is an external force and torque port at a member-local point. Its optional electrical meter powers the control electronics at rated draw while active. External mechanical work and control heat are measured separately.

[Load recovery](../crates/mechanisms/src/loads.rs) uses the compiled tree's Newton–Euler subtree reactions. It separates continuous force and torque ratings from the normal-impact impulse and angular impulse ratings. The inertia tensor, lever arms, spin and applied loads determine reactions. Uniform acceleration cancels from the internal calculation. Closed stress loops, compliance, material crack propagation, slosh and articulation are outside this welded model. General articulated constraints remain available through gravity-contact.

## Time and contacts

[Chronology](../crates/mechanisms/src/run.rs) uses exact outer cadence boundaries. Leases, supply depletion, charge completion, heat limits, speed and spin caps can split an interval. Gravity-contact's Parry sweep narrows approaching pairs. The actual Rapier solve owns rigid motion, CCD and impulses. A disposable free-motion trial supplies an end-inertia estimate for the gyroscopic torque. Only the accepted trial contributes state. Detected first load and rating crossings are refined against a restored pre-step state down to integer microseconds.

1. The previous controls consume power and exchange heat. The pre-edit solve supplies motion, measured work and verified manifold points.
2. [Contact processing](../crates/mechanisms/src/contact.rs) maps each Rapier compound index to its original member. It aggregates damage on all members before testing failure. Linked dynamic bodies share an impact energy budget. Separate impacts on the same fixed wall keep separate budgets.
3. Mechanical and thermal limits isolate hardware or sever connections. Recompute inertia, surviving control bindings and routes. Expire controls and apply cancellations before structural orders, then new control requests. Consequences caused by the new state get another numbered round without advancing time.
4. Recheck effective supply and ledger totals. An observer can read the complete settled result.

Contact heat is bounded by measured group kinetic loss after external work and apportioned by normal impulse times positive closing speed. Remaining dissipation is recorded as a sink. Damage tracks absorbed heat and adds no second energy debit. Contact episodes are keyed by member pair and kept across compound changes until geometric separation or capture. Changed compound manifolds rebuild with new solver handles. Unrelated warm starts and the full remaining contact solver state persist. A one-micrometre separation band affects episode identity only. Physical recontact is always allowed. Tangential friction contributes to motion but is excluded from the normal impulse stress estimate. Fixed support exchange includes solver discretization.

Model bounds include 512 members, 128 fixed boundaries, 1,024 possible couplers, 128 pistons, 128 drives, 256 network ports and 1,024 links. Cadence is 60–100,000 Hz. One call or recording is bounded by one day, one million accepted steps and 32,768 events. The solver rejects states requiring finer than microsecond subdivision. Adaptive splitting improves localization but cannot certify every possible submicrosecond grazing encounter.

### Solver calibration

The mechanisms profile uses `pgs_iterations = 16` by default. This sets Rapier's internal projected Gauss–Seidel iterations and the greater of two or that count for unbiased stabilization. Values 1 through 64 are accepted. The independent `extra_solver_iterations` setting adds 0 through 64 temporal iterations on each moving body and defaults to zero. Pin both when comparing replays.

In the flat four-point impact, 10 kg moving at 5 m/s hits a stationary wall with zero nominal rebound. The analytical impulse is 50 N·s normal to the wall and the available kinetic energy is 125 J. First loading was within 1 µs of the predicted 100 ms. Raising the temporal iteration count alone by 32 changed the normal impulse error from 3.0965 to 3.0953 N·s. Increasing the simultaneous constraint iterations gave the following results.

| PGS iterations | Normal impulse error, N·s | Lateral impulse, N·s | Absorbed heat, J |
| ---: | ---: | ---: | ---: |
| 1 | 3.0965 | 1.9184 | 124.26705 |
| 4 | 0.11091 | 0.28574 | 124.99381 |
| 8 | 0.012009 | 0.008595 | 124.99999 |
| 16 | 3.07 × 10⁻⁶ | 4.70 × 10⁻⁶ | 125.00000 |
| 32 | 0 at reported precision | 9.55 × 10⁻¹¹ | 125.00000 |

These errors describe this synthetic arrangement. Frictional contacts, stacks, large mass ratios and grazing encounters require their own calibration.

## Reproduce the checks

```sh
cargo test --release --locked -j 1 -p gravity-mechanisms --all-features -- --test-threads=1
cargo test --release --locked -j 1 -p gravity-mechanisms --no-default-features -- --test-threads=1
cargo tree --locked -p gravity-mechanisms --no-default-features --edges normal --prefix none
cargo build --release --locked -j 1 -p gravity-mechanisms --no-default-features
OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 python examples/mechanisms/verify.py
```

The [independent script](../examples/mechanisms/verify.py) drives the compiled CLI. The [recorded results](../evidence/mechanisms/independent.json) include local package versions, executor and input hashes, output digests, event logs, physical audits and process times. Each authored case and the larger generated exercises repeated in three independent processes with byte-identical reports. Timing includes process startup and JSON work on a shared workstation. It is a local sample with no deployment or throughput guarantee.

| Exercise | Measurement |
| --- | --- |
| Off-axis gas transfer and separation | Independent SciPy DOP853 integration uses a time-varying box inertia and computes the paid release impulse. At 1 and 16 kHz the peak terminal position errors were 8.18 × 10⁻⁷ and 9.12 × 10⁻⁸ m. Orientation errors fell from 1.61 × 10⁻⁴ to 1.81 × 10⁻⁵ rad. Total energy residuals fell from 0.0124 to 0.00140 J. |
| Heated assembly | A 30 kg spinning group split at 20,000 µs in all five trials from 60 Hz to 16 kHz. The 10 kg center section kept 1 kg of gas and reached 315 K. The external load delivered 10,000 J. The drive debited exactly 0.05 J. Peak position error against the piecewise analytical solution was 5.53 × 10⁻⁶ m or less at 16 kHz. |
| Rated weld | The analytical crossing of the 215 N rating occurred 101,528.223 µs after start. The event landed at 101,529 µs in every trial from 60 Hz to 5 kHz. |
| Repeated separation and capture | At 95 rad/s, 80 cycles with 100 µs between operations gave a peak attitude error of 1.33 × 10⁻¹⁴ rad or less. |
| Moving tree | 64 members split into 16 sections and rejoined. Peak instantaneous angular momentum and work errors over 30 edits were 1.04 × 10⁻⁷ N·m·s and 1.59 × 10⁻⁸ J or less. |
| Parallel electrical paths | 32 powered groups separated into 64 bodies and rejoined during one simulated second at 120 Hz. The independent drive schedules predicted exactly 48 J debited. Peak terminal position error was 1.57 mm or less. |

[Physical regressions](../crates/mechanisms/tests) also cover a 1 mm obstacle, persistent support across a split, post-cut replay, unpowered coasting, stale field samples, scarcity on the final gas quantum, simultaneous contact damage and rollback on invalid input. See the [normal dependency lists](../evidence/mechanisms/normal-dependencies.json) for both feature profiles. The no-default build keeps orbital propagation out of this mechanism. The optional environment features bring their own dependency closure.
