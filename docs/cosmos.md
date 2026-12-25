# Generating, observing and traversing a system

These are optional headless capabilities. The runtime, contact library and network protocol can omit all of them. The convoy application is under [examples/exploration](../examples/exploration). Run these commands at the repository root.

```sh
cargo run --release -j 2 -p gravity-guidance --example exploration -- examples/exploration/convoy.json
cargo test --release -j 2 -p gravity-cosmos --test motion
cargo test --release -j 2 -p gravity-guidance --test pilot
cargo test --release -j 2 -p gravity-guidance --no-default-features --test controller
cargo test --release -j 2 -p gravity-regions -p gravity-cosmos -p gravity-guidance --all-features
apps/host/disposable.sh cargo test --release -j 2 -p gravity-cosmos --features postgres --test postgres -- --ignored --nocapture
```

For a narrow iteration run the motion or pilot test with its individual test name. For merge, also run the complete tests, disposable database proof and independent trajectory comparison. [Evidence](../evidence/cosmos/) records measured local results.

## Versioned generation and streaming

`gravity_cosmos::Generator` takes a private 32-byte seed, signed three-axis chart address, origin, manifest, epoch, validity horizon, attempt count and body limit. Stable IDs are local to a system. SHA-256 derives independent keys by address, attempt, body, purpose and relevant revision. ChaCha8 samples the corresponding recipe. A change to surface decoration cannot change deposits or orbits. The physical recipe generates a compact star system with inclined circular planetary and lunar rails, different surface gravities, temperatures, atmospheres and finite reserves. The scaled parameters are illustrative.

`Definition::validate` checks version support, parent ordering, all-phase radial clearance, nested reference envelopes, tidal radius, finite physical ranges and time horizon. An application can reject a candidate in `Generator::propose_with` for placement, reachability or resources. A bounded failure identifies the key and failed condition. Replay needs the accepted definition, including the private terrain keys. Never send the seed or raw definition to a remote client. Public charts are scoped separately.

`gravity_regions::generate` samples Perlin on world coordinates at 1 m spacing. The 17 by 17 vertices of adjacent tiles overlap on their common boundary. `vertex_owner` gives a single tile for placing a border object, including corners in negative coordinates. `Stream::select` replaces a bounded resident set atomically. It leaves durable definitions and simulation activity untouched.

`Ledger` models a finite process with integer units and a micro-unit remainder. The next boundary is depletion or the ephemeris horizon. Passive reads refuse to cross it. An authority can advance through depletion in one step because the subsequent law is stopped. The exact depletion instant is recorded. The process can run while dormant. Withdrawals need explicit activation. Retirement is a terminal transition and preserves the record. There is no lossy aggregation of individual flight tracks.

With the `postgres` feature, `catalog::Catalog::open` accepts a SQLx pool from `gravity_store::connect()`. Tables live under `gravity_cosmos`. Call `Catalog::install` once to create them. Opening never changes the schema. A universe pins the seed identity, origin and clock bounds. A unique spatial key arbitrates speculative concurrent proposals. For custom generation constraints, use `accept_with` and the same deterministic validator that selected the candidate. The catalog reproduces prior rejected attempts and compares the resulting bytes. The committed definition survives future generator revisions. Each trusted authority edit takes an expected revision and an operation ID. A locked compare-and-swap writes the resulting ledger and journal record in one transaction. Equivalent retries return the original effects. A full audit verifies the base, every transition and the final state. This adapter owns only its regional process. Cross-domain custody and multi-account transactions need their respective authority adapters.

## Motion and navigation

`System::enter` translates an inertial body into its deepest reference sphere. `System::advance` evaluates prescribed primary positions at every stage of the shared DOP853 integration. Differential third-body terms reduce cancellation. The bias between gravitational and prescribed origin acceleration is retained. Every source still contributes near a moon. Inertially oriented frames switch at an inner radius and exit at a 5 percent larger radius. Both sides of a switch contain the same instantaneous physical state.

The conservative step horizon solves the distance bound with current relative speed and an acceleration ceiling from all surface gravities and rail accelerations. It includes a 1 mm numerical allowance and a floating-point pad. A potential exclusion returns an early stop and the affected body. This is a request for the surface or contact solver. A work limit or unsupported horizon returns an error without committing an endpoint. Supported cases are smooth unpowered test particles on prescribed circular hierarchical rails. Mutual primary perturbations, extended-body attitude and atmospheric entry require other models. The numerical allowance has been tested only on the local profile.

Use an independent inertial calculation to check the translated model.

```sh
cargo run --release -j 2 -p gravity-cosmos --example flyby_vectors | uv run --no-project --with scipy==1.17.1 --with numpy==2.4.4 --python python3 crates/cosmos/check_flyby.py
```

The checker uses SciPy to integrate Cartesian acceleration directly from the exported rail geometry, independently of the Rust step boundaries. [The 24 flybys](../evidence/cosmos/independent.txt) crossed 48 reference boundaries with maximum endpoint differences below 0.001 mm and 0.001 µm/s on this machine. Those figures apply to this corpus.

`chart::Chart` uses petgraph to search only the current recipient's observed or legitimately traded fixes. A route quotes shared time and mass-dependent energy. Recheck at the earliest expiring fix. It confers no permission to depart. `jump::Jump` version 1 preserves ordinary velocity on parallel inertial axes plus a separately priced delta. It validates charge, elapsed preparation, mass, departure geometry and a destination shell. Delayed admission coasts from one immutable maturity anchor in an isolated fixed-primary quarantine, sweeps the primary exclusion and checks current manifest and body spheres at admission. A failed check leaves the ticket with the custody adapter. The jump law cannot issue a ticket or debit a battery by itself.

## Scoped sensing and autonomous input

`gravity_regions::sensing::Scanner` samples permitted channel, frequency, directional source and receiver cones, lifetime, flux, range and occlusion at an explicit cadence. A held track has a separate release threshold. The private history stores scoped handle mappings. A report records emission time, observation time, frame, coverage, range resolution, validity and truncation. Delayed mode requires the corresponding immutable historical cut and uses its blockers. This simple constant-latency model does not trace through moving intervening media. Sharing requires current grants and a newly assigned recipient handle. A shared observation confers no action rights.

The core `gravity_guidance::Controller` supports one-shot, periodic and event decisions without a fleet dependency. It stores pending jobs and the trigger cursor. Each job pins a source cut, a digest of visible data, a subject revision, a decision instant and a deterministic allowance. Work exhaustion discards even a partial solution. Superseded jobs cannot consume newer results. A host can checkpoint the controller or replay the accepted typed inputs.

The optional fleet adapter takes `Fleet::observe`, the same projected vehicle and measurements exposed by the pilot adapter. It uses ricemath-orbit's Lambert solver to seed a pair of finite burns. It checks powered clearance, coast periapsis, reserve and actual feed through the existing flight forecast. If necessary, nalgebra solves a bounded six-variable differential correction. A goal is relative to the observed target's radial, transverse and normal frame, including rotational velocity. The target is assumed to coast. Hidden burns cannot be predicted.

The optional `exploration` feature supplies `gravity_guidance::exploration::run_json`. The convoy is an isolated fixed-primary flight around one generated planet. The example submits ordinary lease and schedule commands to `Domain<Fleet>`, restores an active burn and replays every sealed batch from genesis and from the checkpoint. The public digest covers the escort's observations and events only. Internal replay checks full state and effects. Set `intervention` to `none`, `disconnect`, `feed_loss` or `leader_burn`. Reducing `work` below the solver's cost yields a hold. The fixture supplies no expected outcomes. Its development seed is local test data.

The pilot tests decode the actual Protobuf projection, round-trip a schedule through the standard parser and compare authority results. A second world with an undisclosed plan and an unassigned vessel produces identical visible bytes and decisions. A diverging target can still spoil the formation after a legitimate burn.

The [recorded convoy](../evidence/cosmos/convoy.json) ended 40.000285 m from its leader after spending 924,184 mg. Its two scheduled burns completed after disconnection. The 611 accepted steps and the saved mid-burn state replayed on the same build.

## Optional accelerated travel

Run the fixed-primary experiments separately.

```sh
cargo test --release -j 2 -p gravity-travel -- --nocapture
cargo run --release -j 2 -p gravity-travel --example corridor
```

`gravity_travel::Traffic` is an opt-in authority component. Build a group from ordinary craft and known obstacles. Keep obstacle identities and pending contact pairs private. `request` checks the selected craft and public profile. It cannot be used to query hidden fields. Apply ownership and module checks in the enclosing authority. Route signatures through the scoped receiver. Call `interrupt` before changing any physical law, then install any changed body with `replace_ordinary`. Use `Craft::permits` at action admission. Whenever thrust or aggression interrupts a spool, drop before executing that action. Disconnection has no physical effect.

`advance` returns a candidate state and transitions. Commit them together with other elapsed processes. A nonempty `pending` is a stop at a possible ordinary physical approach. Hand the shortened interval to the contact solver before continuing. Work exhaustion yields an error and leaves the initial group unchanged. A `Sample` applies to one cut. The derivative is rate times ordinary velocity and is only for displaying track motion. Collision and transfer use ordinary velocity. Power and heat use shared microseconds with integer nanojoule accounting. The active field pays for every shared microsecond of extended reach. Inert obstacles have physical extent only. A host must account for the initial charge and authorize any replacement field.

The demonstration uses 20 s spooling, 30 s cooldown and 60 s re-entry delay after aggression. Only 4×, 16× and 64× may be selected ordinarily. The 100× rate requires a stress flag. A moving-primary law fails validation. The [opposed stress sweep](../evidence/cosmos/travel-tests.txt) dropped both trajectories 0.624 µs early and called for ordinary contact resolution 62 µs later. Other checks exercise tangency, overtaking, two fields, invalidated candidates, resource interruptions and equal-arc energy and angular momentum.

The [corridor benchmark](../evidence/cosmos/travel.json) runs 1,024 independent outbound legs. Each trial sweeps its courier and a coasting receiver phased for that specific rate. At arrival they are 12 m apart with 0.0072 m/s relative speed. After cooldown, the example passes both ordinary bodies into a shared-service fleet. It claims control, submits a standard fuel transfer, checks the receipt and verifies the debit and credit of 100 kg. Shared time is scaled 1:1 to real time for the throughput calculation. The CPU duration is recorded separately.

| Rate | Controls locked during traversal | Through receipt | One-way kg per hour | Forced drop in the field variant |
| --- | ---: | ---: | ---: | ---: |
| 1× | 0 s | 980.2 s | 367 | — |
| 4× | 240 s | 290.2 s | 1,241 | 139.964 s |
| 16× | 60 s | 110.2 s | 3,267 | 49.991 s |
| 64× | 15 s | 65.2 s | 5,521 | 27.498 s |

The field variant fails to deliver on schedule. Without rephasing, the ordinary waypoint would be over 11,000 km away at the 64× arrival time. These are comparison fixtures with a short-range transfer law, synthetic power costs, no return leg, no turnaround and no docking simulation. They do not establish economic balance or support enabling this feature in a shared world.

## Physical effects and interception

```sh
cargo test --release -j 2 -p gravity-effects -p gravity-interception -- --nocapture
cargo run --release -j 2 -p gravity-interception -- examples/interception/engagement.json
python3 examples/interception/matrix.py target/release/gravity-interception
```

`gravity_effects` is independent of scenario rules. A host can use it for debris, moving machinery or a vehicle strike.

1. Compile a `Hull` from the physical assembly. Provide a radius for a centered spherical contribution to inertia from payload and consumables. A changed center of mass requires a new hull.
2. Supply a spherical `Segment` and a target `PoseArc` in the same frame at the same instant. Split at every control or topology change. The supported paths are ordinary lines and fixed-primary conics. Constant thrust is limited to 16,667 µs and requires a conservative radius bound. The target's angular velocity is prescribed over this interval.
3. Call `first_contact` with a mutable deterministic work allowance. It uses Parry nonlinear sweeps on a relative chord inflated by a curvature allowance, subdivides to 10 ns or finer and verifies an actual intersection on uninflated member geometry. Keep this result private. A missed budget, unresolved tangent, competing member or excessive penetration requires an earlier cut or a coupled solve. The host must compare all candidate pairs before resolving the earliest event.
4. Pass both current revisions to `Witness::resolve`. A changed trajectory invalidates the result. A local Rapier island resolves a 1 µs impulse in the target's initial rest frame. It reports the ordinary velocities, spins, energy split and linear and angular momentum residuals. The target absorbs the specified fraction of lost kinetic energy. The other share is available to the host. The finite-step angular residual must be at most 0.0001 of the incoming momentum times separation plus initial spin angular momentum.
5. Post the trusted depositions for one target revision through `Exposure::post` in a single causally ordered batch. Heat and vector impulse aggregate per member before evaluating the material limits. Repeated sequences and revisions fail. The host owns the revision counter, commits changed bodies and material effects together, advances cooling with the thermal model and decides the consequences of a material failure. The numerical types are authority facts and must never be accepted as client assertions.

The analytic 2 km/s crossing between clear endpoints has a first contact at 49,511.5 µs. The measured result was 49,511.501193 µs. Its linear momentum residual was below 1e−9 N s and its relative angular momentum residual was 6.63e−6. Those figures apply to that fixture. The method assumes smooth segments and a single isolated pair. It does not provide post-impact fracture, fragment trajectories or a simultaneous multi-body impact solve.

The optional `gravity_interception::run_json` consumer reads a bounded [engagement fixture](../examples/interception/engagement.json). One craft may schedule an undisclosed evasive burn. A seeker gets a scoped track at 0.1 s, optionally another at 4.1 s. The defending interceptor samples the seeker at 5.3 s. Each sample passes through the instrument cone, range and occlusion filter and enters a delayed mailbox. At delivery, current ownership, configuration and trajectory metadata can invalidate the stored sample. The planner receives only the old filtered projection. It calls `Rendezvous::flyby` with a single finite burn and submits the result through the normal lease and schedule path.

[The default engagement](../evidence/cosmos/interception.json) resolved a defensive contact after 7.791022 s at 86.318 m/s. Member 40 received 10,997 J and exceeded its skin temperature limit. There were 779 sealed 10 ms authority steps before the fractional event. Replay checked those steps independently of policy execution, then reproduced the impact. A second run compared 780 cuts including the terminal state. Restoring the checkpoint at 200 ms with a pending observation reproduced the last 760 cuts.

The [intervention matrix](../evidence/cosmos/interception-matrix.json) changes only inputs. With defense disabled the second seeker observation lets it hit aft member 10. Without reacquisition, evasion succeeds even though the first decision is identical. An opaque moving screen, expired delivery or zero planning work produces no guided action. An unfunded interceptor cannot defend. Too little physical sweep work stops the experiment with an error.

The report is a privileged offline diagnostic. `committed_until_us` is the last whole free-flight cut. `contact.local.at_us` and `fractional_us` identify the later terminal contact. This example ends at that contact. It neither advances the world through an unresolved collision nor publishes hidden telemetry to pilots. The steering and impulse models make no claim about real weapon or material performance.

## Repeating the local checks

```sh
packages=(-p gravity-regions -p gravity-cosmos -p gravity-guidance -p gravity-travel -p gravity-effects -p gravity-interception)
cargo fmt "${packages[@]}" -- --check
cargo clippy --release -j 2 "${packages[@]}" --all-targets --all-features --no-deps -- -D warnings
cargo test --release -j 2 "${packages[@]}" --all-features -- --nocapture
```

Use Bash or Zsh for the package list. Run the disposable database test separately as shown above. [The local stamp](../evidence/cosmos/checks.json) identifies the source subset, tools and warm single-test timings. [Test output](../evidence/cosmos/tests.txt) covers the package suite and the guidance core without optional features. These results describe the recorded local build.

### Use a role that cannot change the schema

On a [managed database](database.md), call `Catalog::install` from a one-time program connected as the migration role. `gravity-migrate` installs only the store's own tables. Then grant the server's role its rights:

```sql
GRANT USAGE ON SCHEMA gravity_cosmos TO gravity_runtime;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA gravity_cosmos TO gravity_runtime;
GRANT UPDATE ON gravity_cosmos.system TO gravity_runtime;
```

`Catalog::open` names the problem if the tables or these rights are missing.
