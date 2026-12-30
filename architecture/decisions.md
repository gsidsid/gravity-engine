# Initial engineering decisions

The [v1 specification](../Gravity-Engine-Spec-v1.0.md) is the design contract. This implementation uses source packages and the proposed upstream stack. No third-party engine source is patched. This historical record describes the first build. For current interfaces see the [module map](../docs/README.md).

## D01 · Clock, components and records

Keep entity storage, queries and ordered systems in standalone Bevy ECS 0.17.3. One Rust crate owns identity, timeline, manifest validation and portable cut boundaries. A profile installs systems and supplies its typed save and restore data. Runtime ownership checks apply to declared keys. Application code still has to declare all of its writes. The implementation does not discover unregistered component state. The counter plugin verifies that an independent feature can be removed without changing facts.

The timer store and actuator are separate Bevy entities linked by stable identities. A cut keeps the queued work, fact history, revisions, seed and version manifest. Exact instants and IDs are decimal text at JSON boundaries. A failed speculative step restores the prior cut. Each profile must recheck portable invariants before constructing runtime handles. Previous schemas are refused until a migration is provided. The private cuts are bounded by the calling scenario. Histories in long-running simulations need compaction.

Run the [clock tests](../crates/runtime/tests/engine.rs) to check exact tick boundaries. The proposed stack passed the basic headless and web compatibility probes. We have no same-fixture measurements for Unity, Unreal, full Bevy or Godot. Reopen the choice on a hard platform failure, inaccessible authoring or repeatable iteration misses.

## D02 · Tooling and freshness

Cargo owns resolution, building, linking and test discovery. The local Python command layer supplies bounded inputs, filters and structured output. It fingerprints the selected source directories, Cargo manifests, lockfile, configuration and wrapper before and after a check. The scenario report includes a second digest of the exact executable plus the input digest. Shell flags, driver, seed and selected operation are visible in the reproduction command. The wrapper does not cache test verdicts. Use the stdin content again to reproduce a piped probe. The short scalar benchmark deliberately measures direct execution with an already built adapter. A full command which checks the build can be slower under Cargo contention.

The selected caller supplies a complete time, phase and step budget. The ordinary loop is single-threaded. A candidate can name revision prerequisites and stale output is dropped on merge. The timer branch is isolated from the host. Browser forecast jobs carry generation, plan and request identity. Superseding a plan destroys the old worker. The live relay's public keyframes and its effects never enter a private orbit forecast.

## D03 · Physical libraries

The [physics report](../evidence/physics/README.md) documents versions, model domains, the moving-primary solver issue and calibration limits. Replicate using its numerical checks. The optional flight adapter is feature-gated. The assembly example and sensor use Rapier without an orbital dependency. The trajectory viewer uses shared Rust motion without Rapier. Browser map scaling is a visual convention. The optional travel mechanic remains disabled.

Petgraph 0.8.3 supplies Dinic allocation per atomic consumer in stable priority and ID order. All demands use one trial network. A failed multi-resource claim consumes nothing. This lossless model carries fractional throughput, with unused whole bandwidth expiring at the end of a step. It needs new validation before applying it to lossy lines or converters. Noise 0.9 generates deterministic samples at common tile coordinates. Renderer residency is separate from accepted physical data. The local observation service uses bounded, instantaneous line-of-sight with spherical blockers and observer-local handles. Longer delay and multiple authorities need versioned history.

## D04 · Browser and authority

Babylon owns drawing and asset import. The [browser guide](../apps/web/README.md) lists visual assumptions and attribution. Local command-line builds use Vite and React, generated Rust bindings, glTF Transform and the Khronos validator. The default debug worker includes timer, orbit and contact probes. There is no browser-side duplicate gravity solver. Flight, presentation and the orbital lab share one [WebGPU device boundary](../docs/webgpu.md). All authored stages use WGSL. On unsupported devices the lab keeps telemetry and the sandbox reports the launch failure.

The [host decision](../apps/host/README.md) uses one clock, Tokio, Axum, generated Protobuf and SQLx. We chose a small explicit projection for the TypeScript client after considering the scope of a replication framework. Browser clients only require the relay's public state. There was no comparative throughput test against Lightyear. Reopen the choice when a larger recipient set needs acknowledged deltas. The local host writes a journal and runs a real recovery pass under a new writer fence. The relay has a distinct policy and composition from the generic actuator.

## D05 · Reproduction and licenses

The [machine inventory](../evidence/machine.json) describes the initial build. The [Rust inventory](../evidence/dependencies.json) lists external crates resolved from the [lockfile](../Cargo.lock) with all workspace features enabled. Each entry records the package name, version, declared license and repository URL when provided.

Regenerate the inventory from the repository root after a lockfile change.

```sh
python3 -m tools.supply_chain --write
```

The [dependency check](../docs/dependencies.md) also covers advisories, licenses and the origin of bundled files. Check the [client](../apps/web/package-lock.json) and [host](../apps/host/package-lock.json) npm lockfiles alongside the [browser](../apps/web/public/credits.txt) and [sandbox](../apps/web/public/sandbox/credits.txt) credits. Review distribution rights before publishing a build.
