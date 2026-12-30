# Gravity Engine
## Engine architecture and implementation specification

**Specification 1.0 · 24 December 2026 · Browser first**  
**For agents building the engine locally and the team directing them**  
**Status** Design contract. Work packages G01–G26 describe the intended scope. See the [module map](docs/README.md) and [verification guide](docs/verification.md) for the current implementation.

**Build a reusable simulation platform for a persistent physical universe.** An application chooses the worlds, activities, equipment and rules it wants to run. The engine supplies time, state, interaction, computation, authority and the tools to see what happened. The flight sandbox demonstrates the engine. The [example application](profiles/Example-Application.md) describes a possible future game.

**The primary developer is a coding agent.** Optimize for the number of trustworthy changes a small team can make per hour on one computer. An agent should be able to ask a new question in an ordinary test, build the smallest relevant world, change an input or rule, run to a precise instant, inspect exactly what changed and turn the result into a regression check. Access to an editor session, a particular conversation or a running production server must never be necessary.

**Read these first for agent workflows** → [development interface](#development-interface) · [iteration speed](#iteration-speed) · [first session](#chapter-15). The work package selector in the kit extracts the relevant sections for a single change.

| Size of change | First useful evidence | Further evidence |
|---|---|---|
| Value, input, data definition | One targeted check or paired run, no recompilation | Affected compositions and boundaries |
| Function, behavior or view | One filtered test, scoped build or deterministic browser view | Real backend and downstream contracts |
| New cross-system feature | Small independently provable steps, each against public interfaces | Shared replay, migration and integration proof |
| Platform decision | Measured edit cycles and headless parity on the local machine | Browser, performance, maintenance and recovery gates |

A developer should be able to add a robotic arm, a new propulsion method, a ground vehicle, a greenhouse, a sensor network or an orbital station without modifying the clock, renderer, transport or persistence internals. A designer should be able to assemble new equipment and environments with data alone when their behavior already exists.

### How to use this document

[1. Engine boundaries](#chapter-1) · [2. Composition, toolchain and ownership](#chapter-2) · [3. Extension and data contracts](#chapter-3) · [4. Time, prediction and event execution](#chapter-4)

[5. Flight dynamics and reference frames](#chapter-5) · [6. Modular assemblies, resources and failures](#chapter-6) · [7. Atmosphere, surfaces and physical contact](#chapter-7) · [8. Persistent trajectories, encounters and accelerated travel](#chapter-8)

[9. Multiplayer authority and transport](#chapter-9) · [10. Journal, recovery and ownership](#chapter-10) · [11. Reusable world services](#chapter-11) · [12. Browser, rendering and instruments](#chapter-12)

[13. Content pipeline and developer tools](#chapter-13) · [14. Verification, performance and operations](#chapter-14) · [15. Local execution plan](#chapter-15) · [16. Decisions, references and open measurements](#chapter-16)

| Chapter | Contract | When to read |
|---|---|---|
| 1–2 | Architecture, buy-versus-build decisions, module ownership and dependencies | Every implementer |
| 3–4 | Extension lifecycle, data model, chronology, replay and prediction | Before any shared interface changes |
| 5–8 | Dynamics, bodies, networks, fields, contact and trajectory indexing | When implementing the physical capability libraries |
| 9–10 | Online authority, protocol, durable world and ownership | When building the multiplayer host |
| 11 | Optional reusable services and the line between engine and game | Before adding a game rule |
| 12–13 | Browser, content and existing development tools | When implementing the client and automated visual workflow |
| 14–15 | Verification, local work packages, release gates and operations | At kickoff, integration and handoff |
| 16 | Decisions, external references and remaining experiments | When choosing a dependency or changing a model |

**Required** clauses bind a module when selected. **Initial** values are tunable defaults to pin in the chosen profile. **Experimental** modules stay opt-in until evidence supports them. Each profile has its own feature set. No flight, cargo, combat, account, market, quest or economy state is required to start the runtime. The optional flight exercise in the companion package is one interchangeable regression dataset. It is never an engine startup path.

Start with the [Gravity Engine README](README.md) to run the engine locally. A standalone reader can still implement the architecture from this specification. Use versioned decisions to document substitutions. Existing repositories retain their established conventions where these meet the same contracts. Start in an isolated local workspace, review its instructions and preserve any uncommitted work.

<a id="chapter-1"></a>

## 1. Engine boundaries

### 1.1 Design invariants

1. **Time is explicit.** One committed chronology per interacting world. A headless virtual clock, interactive host, recorded replay and private forecast can run the same systems with different time sources. Rendering never advances authority.
2. **There is one writer for each fact.** One integrator owns a body's translation and rotation at an instant. One authority commits a domain. One custodian holds each independently transferable object. A visual transform, cached path and network estimate cannot overwrite physical truth.
3. **Fidelity follows interaction.** A body can spend hours on an inexpensive trajectory and milliseconds in detailed contact. Change representation without an impulse, resource gain, missing interaction or time discontinuity. A player's absence never relaxes the physics.
4. **State and effects are inspectable.** Reproduce a result from a versioned state, explicit inputs and rules. Identify the cause of a discontinuity or rejected action. An application can omit advice while preserving accurate measurements.
5. **Composition is demonstrable.** Remove an entire feature, including its content and wire messages, without editing the core. Feature removal from a populated save is a separate versioned migration. Do not silently discard state.
6. **Reuse precedes custom code.** Use a proven engine or library for each standard capability. Write the integration, policy and tests particular to this simulation. New foundational infrastructure needs a concrete gap and a measured comparison.
7. **Feedback must stay fast.** A local change should cost roughly the same to test as unrelated game content grows. A clean, focused verification path accompanies each new feature. Expose the exact change tested and the coverage left outstanding.
8. **Performance has budgets.** Profile on the local target before distributing components. Bound jobs, queues, numeric work, asset expansion and time horizons. Do not sacrifice chronology, asset conservation or contact safety to meet an average frame rate.

### 1.2 Four layers with a one-way dependency rule

| Layer | Owns | Cannot require |
|---|---|---|
| **Runtime** | Bevy ECS composition, stable identity, time domains, ordered phases, command and event records, dependency revisions, checkpoint and projection interfaces | Gravity, vehicles, renderer, SQL, authenticated users or a particular objective |
| **Capability libraries** | Optional spatial frames, propagation, force fields, contacts, assemblies, resource networks, signals, controls, generation, transfers and queries | Named gameplay items, mission paths, factions, prices or UI layout |
| **Adapters** | Browser presentation, native hosting, transport, durable storage, logging, asset import, inspection and test runners | A specific universe or hard-coded list of gameplay actions |
| **Application and content** | A chosen composition, definitions, balancing, world rules, AI policy, progression, objectives, visual language and scenarios | Direct mutation of another module's internal state, private physics forks or unjournaled side effects |

The composition root selects capabilities and injects concrete adapters. Source dependencies point inward. Cross-feature glue belongs in the smallest module that needs both capabilities. A new pair of features should not force either base library to depend on the other. A native executable and a browser bundle are different composition roots using the same physical implementations. No runtime dynamic-library ABI is required.

**The scope is intentionally focused.** Optimize for persistent 3D worlds, large changes in spatial and temporal scale, constructed objects, interacting systems and multiple observers. Keep optional capabilities useful on their own. Do not add abstractions for unrelated game genres, a universal scripting language, a new asset format, a custom operating environment or a public plugin marketplace.

### 1.3 What to reuse

The initial stack is a proposed set of owners. Keep a filtered Rust test and a data-only run independent of JavaScript, GPU and WASM builds. Run the compatibility probes in §2 before locking versions. Prefer the fewest dependencies that meet the gates. The candidates below are not a requirement to install everything immediately.

| Capability | First choice | What Gravity Engine owns |
|---|---|---|
| Entity storage, queries, resources, change access and system schedules | **Bevy ECS** in standalone form, with **bevy_app** for composition when useful | Stable IDs, domain time, ordered system sets, reproducibility and portable saves. No second entity store or scheduler for ECS jobs. |
| Browser rendering and scene tools | **Babylon.js**, its supported loaders, materials, cameras, gizmos, Inspector, GUI helpers and rendering diagnostics | Camera-relative origin, depth strategy, visibility filtering and adapters for instruments. Babylon owns the draw path. |
| Local rigid motion, contacts, CCD, joints and spatial queries | **Rapier 3D f64** and its compatible **Parry** APIs | Handoff to and from long-horizon motion, force providers, swept scheduling across quiet intervals and extracted physical consequences. Keep Babylon physics off for authoritative bodies. |
| Numeric primitives and graph algorithms | Use the selected physics version's supported math types at its boundary, existing f64 math and **petgraph** for graph traversal and connectivity | Unit and frame meaning, physical constraints, stable ordering, budget policy. Avoid a vector library or graph framework of our own. |
| Kepler and perturbed propagation | Evaluate an existing universal-variable implementation such as **simbiguity-orbits** and **ode_solvers** for adaptive integration. Independently compare against SciPy. | Time segmentation, suitability for WASM, conservative bounds and event localization. Only fill gaps demonstrated by fixtures. |
| Browser interface | **TypeScript, React, Vite**, accessible DOM components, **wasm-bindgen** and native Web Workers | Control and editor UX, observation filtering, state reconciliation. Avoid a second flight implementation in TypeScript. |
| Asset production | **Blender → glTF 2.0/GLB**, Khronos validator, existing texture and mesh tools, Babylon Inspector | Authoring conventions, physical metadata, validation and adapters. Never build a modeling suite. |
| Native multiplayer | **Tokio, Axum, secure WebSocket**, typed **Protobuf** through prost and generated TypeScript | Time admission, actor permissions, interest filtering, snapshot corrections, command equivalence. Use stock networking and codecs. |
| Persistence | **PostgreSQL** with **SQLx** migrations, constraints, transactions, backups and indexed queries | World journal semantics, stable cutting points, causal outbox and recoverable ownership. Avoid building a database or broker. |
| Testing and operations | **Cargo test, proptest, Criterion, Playwright, tracing**, DB-native diagnostics, existing CI | Fixtures, invariants, fault scenarios, replay comparison, workload traces. Start with these existing runners. |

**Why this combination.** The browser needs mature scene and authoring facilities. The authoritative numerical path must also run headlessly. Headless experiments and authored state must be usable from files without the web layer. The primary design uses Bevy's data and execution layer in Rust and Babylon's browser facilities. Only one side owns graphics and only one side owns simulation. WebAssembly links the two. A complete Bevy client remains a valid fallback if a local prototype shows a simpler toolchain, reliable asset inspection and equivalent performance at browser scale. Do not operate two renderers in production. Do not add a general rendering abstraction solely to preserve that option.

**What is genuinely custom.** An exact chronology for mixing cheap long coasts with expensive close interaction, event-safe changes of representation, privacy-preserving forecasts, multi-scale coordinate discipline, coupling of modular physical systems, and consistency between a continuous world and durable discrete transactions. These are the first places to spend original engineering effort.

### 1.4 Should the team fork a full engine?

**Decision 001 · Adopt a composable baseline and keep an independent headless kernel. Start with upstream releases and plugins.** A source build compiles upstream code. A fork commits the team to maintaining changes in that code across releases. Only the latter creates a permanent patch burden. Distinguish the decision to use an editor from the decision to let its update loop own time.

The hard constraints are noninteractive operation, low edit-to-verdict latency at project scale, local browser execution, a background-independent authority, cheap isolated forecasts, numerical control across scales, testable persistence and a short iteration loop for a small team. Visual fidelity, designer productivity and release costs still matter. Assess the same vertical slice for every candidate. The comparison below is engineering judgment based on platform documentation, without performance claims for untested builds.

| Approach | What the team inherits | What still needs engineering | Decision trigger |
|---|---|---|---|
| **Babylon.js + shared Rust kernel** | Browser rendering, scene tooling and ordinary web development. Standalone ECS and physics libraries support the kernel. | Bridge, authoring conventions, precision, bespoke time and persistence. More integration work than an integrated editor. | Default while the web, data-heavy interfaces, headless CI and local prediction are primary. |
| **Stock Unity with packages** | Mature scene and prefab workflow, editor extensions, profiling, web and dedicated-server builds. | Keep domain time and authority independent. Prove worker interoperability, content throughput and cross-runtime prediction. Managed C# threads are restricted on Web. Native and eligible Burst jobs have separate support. | Unity supports batch mode. Prefer it if automated edits, tests and the Web build pass the same gates at lower total cost. Use packages first. Unity distinguishes source access from Adapt rights for shipping engine changes. Verify terms before a custom distribution. |
| **Unreal Engine with a project plugin** | Mature world, materials, content and C++ tooling, source builds and dedicated servers. UE 5.9 adds an experimental in-browser WebAssembly/WebGPU path using mobile rendering and requiring a source build and code project. | Prove browser reach, build sizes, isolated prediction, asset and iteration costs. Remote Pixel Streaming requires a rendering host and has a different cost and latency model. | Real contender if native high-end presentation becomes primary, or the web target qualifies on the actual device matrix. Never silently replace local browser rendering with streaming. |
| **Full Bevy or Godot** | An integrated runtime with its own scene path. Bevy reduces the Rust/TS split. Godot offers an editor and a WebAssembly/WebGL 2 export. | Measure browser bridge, inspector workflow, dedicated prediction, precision and installation constraints. Avoid doubling ownership of bodies or entities. | Use a focused alternative prototype if the default bridge or content pipeline fails. Select a single presentation owner. |
| **Everything bespoke** | Maximum internal control and no external engine branch. | Rebuilding rendering, asset ingestion, tooling, collision, animation, UI and profiling displaces the work that differentiates the game. | Reject as a starting architecture. Replace an individual provider only when a test demonstrates the need. |

**Fair comparison before lock-in.** Feed the same versioned observation trace to the candidate client. Import an asymmetric GLB, select and reposition a connector, view a second instance at a very large relative scale, open a numeric editor, start a long forecast while retaining input and force context recovery. Separately run a headless 60 Hz replay with no window. Record cold bytes and time to first interaction, hot-edit latency, peak memory, main-thread p95, worker latency, dropped input, visual precision, target browser coverage, actual build/CI requirements and operator time. Include one change to a component and one content-only change. Record which steps require a GUI, hosted service, native plugin or paid entitlement.

**Evaluate the agent workflow directly.** On each serious candidate run a source-only edit in a small module, a content-only edit, a new arbitrary assertion, a visual check, a public interface change and two independent worktrees in parallel. Repeat with the padded project in §14.5. A command-line build alone earns no credit for fast iteration. Count cold import, editor startup, time to the first relevant verdict and total time, required graphical interactions, binary-only state, lock contention, nonlocal changes and failures to reproduce from a fresh checkout. Require ordinary files for game rules, experiments and build instructions. A graphical authoring tool is valuable when its output is reproducible and automation can validate it.

**Treat compile costs as a risk.** Rust, native linking, WASM and generated bindings introduce real potential delays. Before investing heavily, run the game-rule change through a filtered native test and the smallest shared worker. If it remains slow after profiling and narrowing the dependency boundary, compare a smaller composition, a more data-driven authoring path or a different implementation for the affected layer. Never pay for a release WASM bundle to ask a local numeric question.

Test the default first. Pick the strongest challenger if the default misses any hard gate or an established workflow materially changes the expected cost. Never budget for five parallel ports. A candidate fails if it requires a second authoritative simulation, cannot run or recover on the target browsers, makes offline headless testing impossible, or cannot protect hidden state. Among passing candidates prioritize reproducible delivery and lifetime authoring cost. Preserve the same logical contract if changing the implementation language.

**Fork threshold.** Require a minimal reproducer against a pinned upstream version, evidence that configuration, data, a plugin, an external process and an upstream fix are insufficient, measured benefit, a responsible maintainer, distribution and licensing review, upgrade costs, regression coverage and a removal path. Isolate any unavoidable patch. Never fork a whole engine merely to implement custom gravity, a different clock, a network protocol or an inventory system.

<a id="chapter-2"></a>

## 2. Composition, toolchain and ownership

### 2.1 Prove compatibility before committing

In a clean native build and a real browser worker, evaluate a small world with a transform, one generated component binding, a scheduled event, a sphere contact and a round trip to saved state. Record compile time, compressed bytes, memory, setup latency, simulation time, compatibility, dependency duplication and failure behavior. Test a worker with no DOM or GPU. Run the smallest Babylon scene separately. Then connect them using a bounded typed buffer.

| Probe | Pass evidence | If it fails |
|---|---|---|
| Bevy ECS plus selected Rust/WASM targets | Same ordered events, no mandatory native threading or window dependency, explicit flush points | Disable unneeded features and use a single-thread schedule in the worker. Drop optional app conveniences before replacing the ECS. |
| Rapier precision and restore | Native and browser agree on ordinary contact outcomes, restarts preserve the next step, no unsupported target assumptions | Inspect precision, solver features, insertion order, serialization and SIMD policy. Pin one compatible configuration. Escalate if warm-start state cannot be recovered. |
| Orbital and integration candidates | Finite valid results over declared domains, inspectable errors, bounded failure, permitted license, reproducible native/WASM builds, independent comparisons | Adapt an existing library, restrict its valid domain or replace the missing function only. Document exactly what failed. |
| Browser composition | Right-handed model and colliders agree, selection works, lost context recovers, prediction worker survives scene changes | Fix the adapter first. Compare a full-engine alternative only with an equivalent test and build budget. |
| Replication and storage | Split clients can join, receive a filtered projection, repeat a command, checkpoint and reconnect with a small test module | Before a large replication build, evaluate existing replication tooling such as Lightyear against the same use case. Prefer it where its transport, time model, filtering and browser bindings fit. Keep one replication owner. |

Record the decision for each substantive dependency in a short architecture decision record. Include target versions, supported platforms, license, binary footprint, relevant benchmarks, alternatives, why selected and the trigger to revisit. Freeze working compiler, target, lockfiles, binary schemas, generators, content tools and math configuration. New libraries must earn a role. No requirement to re-evaluate working tools for every change.

### 2.2 Suggested source layout

Treat this table as dependency boundaries. Small implementations may group several Rust modules into one crate until compile time or feature isolation justifies a split.

| Directory | Responsibilities |
|---|---|
| `crates/runtime` | Clock, stable identity, system sets, events, projection and checkpoint traits, type registrations |
| `crates/spatial` | Frames, units, point and direction types, query bounds, error envelopes, reference transforms |
| `crates/dynamics` | Trajectories, force providers, numerical adapters, ephemerides, motion ownership |
| `crates/contact` | Rapier pipeline, geometry queries, contact groups, handoff, impact and constraint facts |
| `crates/assembly`, `crates/networks` | Reusable topology, ports, mass and resource solvers, each independently usable |
| `crates/observation`, `crates/forecast` | Observer access, measurements, isolated branches, plan validation hooks and trace generation |
| `crates/authority`, `crates/store`, `crates/wire` | Host-side leases, ordered database commit, typed wire translation, session and resumption |
| `apps/host`, `apps/worker`, `apps/web` | Local native executable, WASM entry point and browser application. Explicit composition roots. |
| `features/`, `content/` | Optional game and simulation combinations, domain rules, versioned assets and authored packs |
| `examples/`, `tests/`, `tools/` | Independent example profiles, deterministic traces, interoperability, asset linting and test adapters |

Keep the lowest-level runtime free of concrete dynamics, networking, database, renderer, world definitions and game imports. Do not persist Bevy entity indexes, Rapier handles, GPU pointers or DB connection identities. Map stable IDs to process-local handles and rehydrate references in a verified second pass. A saved relationship points to a stable ID or an explicit absent state. Missing required references fail recovery.

### 2.3 Runtime assembly

Use existing Bevy plugins and system sets as the extension API. A module registers typed components, resources, action handlers, observations, versions, checkpoints and named phase membership at composition. Use explicit dependencies and execution barriers. Avoid runtime code loading in the first release. A composition template is a small list of plugins plus validated data. Use Cargo features for optional compile-time dependencies and application setup for allowed sets. No new plugin compiler or runtime reflection framework.

After registration, verify dependencies and reject incompatible versions, duplicate ownership, missing migrations and ambiguous write conflicts. Freeze a manifest of selected modules and versions into every save, forecast job and replay. Expose the active manifest to tools. A prediction build can omit private logic by consuming authorized observations at a defined boundary.

Keep each system's hot authoritative state in one ECS world. Let Rapier own private solver internals only while it has the current integration lease. Publish copied snapshots and sparse changes to observers. Worker jobs operate on immutable inputs, return candidates with input revisions and never commit independently. Use a single-thread deterministic reference schedule. Parallelize independent pure jobs after comparison. Sort merges, reductions, near-tie decisions and externally visible iteration by stable keys. Preserve explicit deferred-command flush boundaries. Bevy scheduler order, task completion order and hash map order cannot decide a physical result.

Use a separate isolated world or a minimal snapshot for forecasts, replay and editor preview. Begin with bounded copies of only the selected entities. Add structural sharing after profiling. Maintain one canonical representation per quantity. A render node may cache transforms. It is disposable.

<a id="chapter-3"></a>

## 3. Extension and data contracts

### 3.1 Minimum useful runtime

| Contract | Required information | Invariants |
|---|---|---|
| Identity | Typed stable world, entity, component, action and event IDs | Stable across restore. Retired IDs cannot alias new entities. Opaque externally. |
| Time | Checked i64 instants in microseconds, nonnegative durations, explicit domain and epoch | Use checked differences before converting to float64 seconds. Prevent overflow and negative steps. |
| Schema | Namespaced stable type ID, independent revision, units, limits, compatibility and migration | Use existing Rust serialization, Protobuf for transport and JSON Schema where helpful for content. No universal dynamic property language. |
| State | Authoritative components and resources, per-effect revisions, stable links | Separate authored defaults from mutable instances. Cache eviction or observer count cannot change state. |
| Intent | Actor, command ID, target, authority epoch, prerequisites, expiry, typed payload | No implied success. Normalize once. Admission, execution and completion can be separate events. |
| Candidate | Time or bracket, participants, prerequisite revisions, job ID and uncertainty | Recomputable. Cannot award anything or change committed state. |
| Fact | Stable ID, time, sequence, cause, module and schema versions, participants, ordered effects | Apply once. A replay cannot repeat external side effects. |
| Projection | Observer-scoped identifiers, instant, frame if spatial, source, validity and uncertainty | Never expose arbitrary components to a client by default. |
| Checkpoint | World cursor, versions, canonical component data, in-progress systems, pending work, random streams and integrator state | A complete cut resumes partially executed work without double application. |

### 3.2 Adding capabilities

Every stateful module declares the following in its normal code and tests. Use existing plugin registration and ordinary functions. A library does not need hook implementations for things it never does.

| Responsibility | Contract |
|---|---|
| Installation | Register component and resource types, prerequisites, version, parameters, commands, phase sets and declared writes. Validate before creating the first world. |
| Evolution | State whether the component has a closed form, a bounded numerical step, a discrete event or no time evolution. Register its next possible discontinuity and validity horizon. |
| Mutation | Consume validated intents or committed causes. Return typed state changes and facts in stable order. New motion invalidates dependent segments before the next search. |
| Visibility | Declare fields as public, owner, observed, derived or authority-only. Export through a recipient projection. Default private. |
| Persistence | Define canonical saved data, transient caches, restore rules, migrations and invariants. Preserve unknown mandatory state by refusing incompatible loads. |
| Tooling | Expose property units, ranges, diagnostics and fixture creation to established inspector or test tools. Supply at least one positive and one failure case. |

**Example of adding behavior.** A field sampler publishes a vector at a position and time. A force module consumes it together with area and orientation, then contributes force and torque through a defined interface. A heat model can consume the same sample. A renderer can illustrate it. None knows the name of the object, its owner or the player's goal. A later module could use that path for currents, winds or a radiation environment. Where a coupling needs two optional systems, put the coupling in a small integration plugin.

**Example of adding a new product feature.** A remote inspection instrument needs a sensor model, observation filter and inspector widget. Reuse the spatial query and profile infrastructure. Add its definition in data and ship the minimum public measurement schema. No schema change to unrelated actions, checkpoint internals or the renderer is necessary. Confirm that an older application without the instrument still runs.

### 3.3 Narrow interfaces

These are logical signatures. Use existing typed APIs directly inside the owning module. Introduce an adapter for boundaries with a real alternate implementation or a test seam.

| Operation | Input → result |
|---|---|
| `build_profile` | Selected plugins, definition revisions, configuration → validated world and manifests |
| `admit` | Actor, command, committed head, permissions → proposed receipt and scheduled work, or typed failure |
| `next_boundary` | State, upper instant → earliest known event, safe validity interval or unresolved bound |
| `advance` | Sealed inputs, world, interval and model versions → candidate state, facts, resource deltas and dirty dependencies |
| `sample` | Subject, epoch, optional frame → state or first unresolved boundary. Query is pure. |
| `project` | Committed world, observer, previous authorized baseline → filtered snapshot or delta |
| `branch` | Authorized state, candidate inputs, horizon, tolerance, cancel token → trace, limits, uncertainty and predicted facts |
| `snapshot / restore` | Complete cut and journal ↔ equivalent executable state |
| `commit` | Fenced version expectations and effects → durable head, receipts and external work to publish |

Optional physical interfaces include `make_segment`, `first_interaction`, `sample_field`, `apply_wrench`, `compile_assembly`, `request_flow` and `resolve_contact`. Each specifies units, coordinate frame, validity, error and fallback. No default behavior for an unavailable physical model may invent a safe result. Examples of typed failures include invalid input, expired authority, stale revision, out-of-range time, unavailable frame, exhausted solver, unsupported module, storage conflict and incompatible replay.

### 3.4 Generality tests

A capability is reusable once **a second consumer or a removal test** exercises its boundary. These are small automated fixtures. They need no campaign, polished scene or second commercial game.

| Composition | What it proves |
|---|---|
| Empty headless world with timers | Time, scheduled events, branching and restore work without spatial state, database, GPU or account. |
| Articulated mechanism on a moving base | Rigid contacts, joints, actuation, measurement, save and replay work without orbital propagation, commerce or multiplayer. |
| Passive trajectory viewer | Inertial frames, long-range propagation and charting work without a controllable vehicle or contact simulation. |
| Coupled assembly and field | Swap one field or actuator implementation, split a graph, remove a sensor and replay. No edits to runtime, network or scene traversal. |
| Online shared apparatus | Two actors contend for one control, disconnect and resume. No hard-coded pilot role, spacecraft class or mission objective. |

Compile the minimal composition with feature dependencies disabled. Inspect Cargo metadata for forbidden reverse dependencies. Compare normalized outputs from the same base fixture with a disabled or presentation-only plugin. The factual trace must not change. Test a deliberately missing capability and an ambiguous integration owner. Both must fail at setup with a precise diagnostic.

### 3.5 Serialization and interoperability

Use Protobuf messages generated from one versioned schema tree. Keep a small stable transport envelope with protocol major and minor, world and authority-domain IDs, stream generation, sequence, kind and a versioned feature payload. Allowlist compiled payload types and pair each type with its validator, authorization policy and decoder. A typed extension can ride the same envelope without every feature appearing in a universal command enum. A removed capability must fail explicitly. No remote type loading.

- Preserve exact 64-bit values in Rust and TypeScript. Use BigInt at the JS boundary and decimal strings in diagnostic JSON. Normalize signed zero. Check finite values, representable ranges, unit dimensions, valid epochs, lengths and duplicate identities. Validate explicit presence where zero has meaning.
- For durable command equivalence compare normalized semantic fields in a documented order, excluding transport headers. Do not rely on raw Protobuf serialization as a canonical byte sequence. Reject ambiguity before admitting irreversible actions. Unknown required semantics cause a typed failure. Reuse generated readers and established schema compatibility tools.
- Keep distinct schema versions for wire, save state, rules, content and visuals. Preserve old decoders or deterministic migration programs for supported saves. Never reuse a removed field number. A compatible texture change must leave simulation facts unchanged.
- Establish a language-neutral scenario runner accepting a versioned initial state, profile, observation scope, time driver, ordered intents and requested checkpoint cuts. Emit canonical event records, selected values with units, error bounds, warnings and a final state identity. **A test fixture supplies actions, never its own expected result to the running system.**

### 3.6 Reference proof independent of spaceflight

The kit contains `architecture/time-cases.json`. Use the same initial time, a positive integer beyond 2⁵³ microseconds, in native and browser tests. A neutral actuator has 10,000 energy units and uses 10 units per microsecond over the half-open interval from offset 20,000 through 20,800. A start guard requires the full 8,000 units. An external loss at the start occurs before the guard. A loss at cutoff occurs after the completed interval. No orbit, item, display, account or multiplayer server is required.

| Input | Required trace | Final units |
|---|---|---:|
| No disturbance | Start at 20,000, finish at 20,800 | 2,000 |
| Lose 5,000 at 20,000 | Loss then skip at 20,000 | 5,000 |
| Lose 5,000 at 20,200 | Start, loss, interruption at 20,500 | 0 |
| Lose 1,500 at 20,800 | Start, finish then loss | 500 |

Replay each case uninterrupted and through every specified checkpoint. Run a private branch with a different input, discard it and recompare the original. Repeat with a visible display, no display and different render cadences. The supplied checks verify arithmetic and the dependency declarations. Producing the trace from an actual runtime is the implementation team's first proof.

<a id="development-interface"></a>

### 3.7 The development interface is a product

An implementation agent is the primary user of the development tools. A game feature is cheap to build when an agent can discover the supported operations, set up precisely the state it needs, change one thing, advance to the interesting instant, inspect the resulting facts and keep a test. The same tools must scale from one expression to a multiplayer change. Use typed library calls in ordinary tests and expose them through thin commands. Keep the API independent of a model vendor, prompt format, GUI, code agent and test framework.

**Three entry points.** Keep the smallest one sufficient for most edits.

1. **A pure call** accepts typed values and returns a result with units or an explicit failure. Allow module-level tests without constructing the runtime. New math, validation and policy logic should generally start here.
2. **An in-process test world** installs only the selected providers. A builder accepts an explicit epoch, seed, capabilities and a small initial state. A test can advance to a time, next event or bounded condition, submit an ordinary intent, sample values, save a cut, branch, compare and discard. No special test-only version of a simulation rule. A pure unit test can be promoted into an interaction test with the same inputs.
3. **A composed host** reuses the same commands and observations across native, browser worker, network, storage and rendering tests. A test chooses a real adapter when its claim depends on one. A browser UI fixture can inject a recorded projection without booting a universe. A server test can attach a scripted observer without loading textures. Test an actual browser, database or protocol separately for claims that involve those systems.

For each exported component, keep one small source example, one negative or edge case, public units, parameter ranges, observables and a way to filter its tests. Generate discovery records from the existing registration, binding and validation metadata. Include prerequisites, supported backends, which fields may be edited, and how to run the example. Avoid maintaining a separate agent-only model of the engine. Data edits are valid only where the module explicitly supports them. New behavior is ordinary compiled code with tests.

| Operation | Minimum contract across tools |
|---|---|
| Discover and explain | Enumerate available profiles, operations, schemas, defaults, provenance, examples and filters. Explain why a change includes an asset, code unit or test. Return missing prerequisites by name. |
| Construct and validate | Load a small versioned description or use a typed builder. Resolve immutable dependencies. Apply an ordered list of validated field replacements atomically. Report offending path, source span if known, expected units or type, and actual value. No partial writes. |
| Run and inspect | Select seed, observer scope, starting state, allowed inputs, stop condition, step and wall budgets, and a sparse list of measurements. Stop on first requested event, predicate, invariant failure or deadline. Permit ordinary test functions for custom predicates. Do not invent a query language. |
| Fork, replay and diff | Fork a verified checkpoint in memory. Vary allowed inputs. Compare observations or canonical facts. Report earliest divergence, source rule, parent cause, before and after values, units and tolerance. Explain a missing event as well as an extra event. |
| Sweep and reduce | Evaluate a bounded matrix in one invocation with independent, resettable worlds. Retain paired seeds, distribution and failure counts, shrink a failing input with existing testing tools, replay the reduced input afresh and retain that file. |
| Capture | Produce exact-frame views and interaction evidence using §13.2. A build agent must be able to see what a player sees and tie it to an observed event. |

**Scenario protocol.** Reuse serde and existing JSON Schema tooling for local files, a typed Rust builder for native tests and generated TypeScript types where needed. Keep this format out of public networking. Predeclare stable fixture IDs. An input can inline a small fragment or refer to a versioned fixture and supply typed edits. Do not require a developer to author a full scenario or commit temporary files to ask a one-off question. Accept a file, stdin or an in-memory value. Allow a batch per process. A persistent process, if justified by timing, can read one bounded request per line with an isolated state and request ID for each. Never evaluate code received over a live socket.

A typical request after the timer probe is installed might look like this. The concrete field paths come from the selected profile.

```json
{
  "schema": 1, "id": "trial-017", "profile": "timers",
  "fixture": "actuator/loss-during@1", "seed": "17",
  "backend": "native", "scope": "isolated-test",
  "edits": [{"path": "/actuator/units_per_us", "value": 5}],
  "stop": {"offset_us": "20801", "max_events": 64, "wall_ms": 500},
  "observe": ["actuator.mode", "store.units"], "compare": "unmodified"
}
```

Each response includes request ID, selected scope, source and artifact identity, seed, versions, status, end cursor, termination reason, actual measurements, units, warnings, first failing assertion or difference, and reproduction command. Include elapsed times by stage. Use a small bounded summary by default, structured output on stdout and diagnostics on stderr. Write lengthy traces or images to explicit per-run artifact paths. Return success only for completed requested checks. Distinguish invalid setup, unsupported target, physical outcome, failed assertion, timeout, solver uncertainty and internal error. A failed in-game maneuver can pass a test. A timeout can never pass one. A changed value is a difference until an assertion judges it.

**Play testing.** A scripted player sees only authorized projections, issues normal timed commands and experiences the real admission and input rules. Use virtual time and seeded latency for rapid design experiments. A separate evaluator may measure hidden ground truth in a disposable test world. Never return that data to the pilot or ship evaluator hooks in the player protocol. A recorded scripted run is useful for regressions. Human playtesting remains essential for discovery, comprehension and enjoyment.

**Trustworthy experimentation.** Evaluate changes on identical inputs first, then on held-out seeds, more stringent tolerances or a separate implementation when the claim calls for it. Include rejected and inconclusive runs in totals. Preserve the exact seed, configuration, original failure, minimized reproducer and command. A fast local comparison can justify a next edit. Publishing a new rule additionally requires the affected checks in §14.5.

The companion kit illustrates the smallest file-driven loop with `node tools/kit.mjs run architecture/edits.json`. The two requests vary one rate. Their first different event is an interruption at offset 20,500 versus completion at 20,800. The rate also changes the continuous balances earlier. Distinguish a sampled state difference from a logged event difference. This narrow JS example accepts flat requests listed in the kit. The implementation owns the general contract above.

<a id="chapter-4"></a>

## 4. Time, prediction and event execution

### 4.1 Clocks and rights

| Quantity | May advance independently? | Allowed influence |
|---|---|---|
| Universe time T | One authoritative progression for causally connected domains | Physical evolution, durable deadlines, public facts and resource production |
| Branch time F | Yes, via private seek, bounded simulation and restore | Hypotheses, tests, planned controls and analysis only |
| Motion parameter s | Equals T in ordinary evolution. An explicit optional motion provider may map it differently | Sampling one eligible trajectory. Never silently scales general component time. |
| Presentation time | Yes, as a smoothed estimate with an uncertainty and age | Visual interpolation and input feedback only |

A virtual-clock driver is useful for local simulation, playback, test and isolated worlds. It may jump to the next proven event boundary. A connected multiplayer writer cannot give one observer a different committed time. A pause must name its domain and its relationship to external deadlines. Never take a tab's visibility, elapsed time or timer callbacks as authoritative.

One chronology means comparable timestamps and causal order across interacting authorities. Each domain has a committed-through frontier. Cross-domain effects land at the next causally eligible unsealed instant. Never create a remote effect inside a committed interval. Pacing can be faster than real time for headless tests or slower for replay, with identical world outcomes for the same sealed inputs.

Pace healthy live worlds with a monotonic clock plus a durable mapping. Use `epoch_us + floor(n × 1,000,000 / cadence_hz)` with checked wide multiplication. At 60 Hz frame durations are 16,666 or 16,667 µs as needed. Never repeatedly add one rounded duration. Subtract integers before conversion to bounded solver seconds. Keep the integration cadence, network refresh, AI cadence, chart sampling and rendering independent.

### 4.2 Prediction is an application-independent service

An observation cut contains authorized state, reference time, validity intervals, rule versions, confidence and measurement age. Fork the minimum dependency closure into an isolated world. Extrapolate unobserved future behavior only from disclosed assumptions. A private branch never receives a magic answer about a hidden actor. Compare the outputs of two worlds with identical visible state and different hidden state. Without new observations their forecast outputs must match.

| Action | Semantics |
|---|---|
| Seek | Sample a valid segment or advance through all intervening events. Reverse by restoring an earlier checkpoint and re-executing. Never integrate irreversible processes backward. |
| Branch | Change an input or policy on a copy, explore alternatives, compare state, uncertainty and timings. No receipts, reservations, authority or external side effects. |
| Rehearse | Capture permitted controls on a future branch. Compress only after bounded re-evaluation. Save inputs and assumptions with explicit control frames. |
| Submit | Send selected typed intentions with times and predicates. Admission revalidates them against the actual world. Reject elapsed windows and require an explicit replan. |
| Observe | Invalidate dependent predictions from the first changed cause. Cancel superseded worker jobs and discard stale results. Display actual state and projected state separately. |

Bound CPU, horizon, memory and outstanding branches per client and session. Index reusable trace prefixes by observation cut, plan prefix, content and solver profile. A fast preview may advertise approximation. An authoritative-quality forecast runs the same models as live evolution for the selected components. Exogenous events remain uncertain. A branch cannot settle inventory or export a position as an instruction.

### 4.3 Chronology inside a step

A boundary state includes all resolved events at that instant. A continuous input is effective over `[start, end)`. Starting from a committed boundary at a, consume pending events in `(a, b]`. Include initialization events at epoch zero exactly once. Continuous dynamics use the preceding controls up to each edge. An immediate input can never be assigned to an already sealed time.

| Phase | At the earliest instant with work |
|---|---|
| 0 · Arrive | Advance free motion, spin, actuator state, proper resource use and thermal flow over the preceding interval. Account for continuous commands ending now. Resolve depleted feeds and thresholds. |
| 1 · Contact | Evaluate contacts, already arriving strikes and external losses on the pre-change geometry. Solve simultaneous physical constraints together. Aggregate same-instant damage before testing survival. |
| 2 · Consequences | Resolve failures, forced drive exits, retired entities, broken connections and mandatory detachments. Recompute assemblies, frames, mass, custody implications and effective controls. |
| 3 · Orders | Apply manual expiries, lease changes, cancellations and takeover before new controls. Process admitted structural changes before control starts. Evaluate dependent actions with post-change resources and topology. Spawned effects may enter the same-instant closure. |
| 4 · Settlement | Recheck all contested attachments, reservations, transactions and transfers. Serialize scarce claims by their sealed admission sequence. Commit one coherent set of physical and ledger effects. |
| 5 · Publish | Check expected revisions and writer fence, commit, invalidate derived schedules and expose only the authorized results. Continue from the new state. |

A new zero-time effect before settlement starts a new numbered causal round at that instant. Recheck earlier phases for newly caused work only. Never apply a contact impulse, grant or ignition twice. Record the parent event, causal round and stable IDs. On nonconvergence halt the affected frontier at its last valid commit and capture a reproducer. Do not advance a fake microsecond to escape a cycle.

Resolve continuous contacts on a refined fractional interval within the cadence even when two contacts serialize to the same microsecond. Use stable sub-order or an aggregate constraint group. Round an uncertain safety stop early. A damage event requires verified geometry. At 10 km/s a microsecond is 1 cm, so simply sampling a rounded position is inadequate. Persist any substep or residual that changes replay. Orders and accounting instants remain exact integers.

### 4.4 Writer algorithm

```text
advance_to(target):
  seal the next bounded input batch on the committed world
  fork working state and create empty effect buffer
  while working frontier < batch end:
    choose horizon at next schedule edge, model boundary or batch end
    obtain conservative swept candidates through the horizon
    refine the earliest interaction or internal threshold across all jobs
    integrate affected groups to that instant, checking job revisions
    resolve phases 0 through 4 and close the causal rounds
    discard invalid predictions and rebuild the affected suffix
  commit the sealed batch and effects under the writer fence
  publish the authorized views and advance the committed frontier
```

Treat phases 0–4 as speculative until the batch transaction succeeds. Schedule endpoints include partial controls, manual timeout, contact, energy, temperature, structural failure, reservations and external arrivals. When a solver finds an earlier event, throw away later proposals and recompute from the earlier cut. Pure worker outputs never escape before validation. No client can force advance by asking for a far-future chart.

### 4.5 Deterministic execution profile

Use stable iteration and reduction order, explicit rounding for ledger crossings, normalized quaternion signs, a pinned math policy and no platform-specific fast math in the authoritative build. Run identical ordered inputs repeatedly on that build. Require matching canonical state and event sequence at every recorded cut. Include algorithm, build, seed-stream revision, numeric configuration, model and content IDs in recordings. Partition random streams by purpose and stable identity. A cosmetic draw or an added NPC cannot advance another subsystem's generator.

Test native and WebAssembly numerically and compare discrete decisions at defined margins. Never trust cross-platform bit parity without measurement. If a prediction is within error of a threshold, show uncertainty and accept the authoritative decision. On same-build replay divergence stop, localize the first difference, preserve the inputs and diagnose before resuming. Do not smooth the authoritative state to fit a display.

<a id="chapter-5"></a>

## 5. Flight dynamics and reference frames

### 5.1 Physical model boundary

The kernel evolves frames, bodies, fields, interactions and conserved quantities. A vehicle, rotating habitat, launched payload and free fragment can share this representation. Specific devices, environments, permissions, failure policies and tuning belong to feature modules or content packs. A body needs no pilot, inventory, engine or objective to participate.

Register model implementations at build time through the project's module boundary. Resolve identifiers and model versions when compiling content, before the hot loop. The following are capability contracts, which can be traits or typed functions in existing systems. Do not introduce a separate plugin runtime, component store or dependency scheduler for physics.

| Capability | Inputs → result | Required behavior |
|---|---|---|
| Frame or ephemeris | Identity, instant → pose, rates, acceleration, validity interval | Same epoch throughout a query. Explicit parent and units. |
| Environment or force | Immutable trial state, fields, actuator output → forces at points, pure torques, fluxes and validity limits | Pure evaluations. A stage of an integrator cannot spend resources or emit durable events. |
| Propagation | State, force model, time interval, error profile → segment, bounds, candidate edges | Advertise preconditions. Return a typed failure on an unsupported regime. |
| Device or material | Parameters, ports, state, available supply → demand, output, derivatives, thresholds | Version state, migration, initialization and checkpoint data. Supply a prediction-safe implementation where visible. |
| Contact backend | Local bodies, shapes, joints, loads, interval → solved states, impulses and intersections | Sole integrator for participating dynamic bodies. Expose only domain IDs and typed observations outside the adapter. |

A model declares the discontinuities it can induce, the conservative bounds it can supply and its sleep eligibility. If a bound or quiet evaluator is unavailable, use active evaluation. If a required model is absent or fails verification, reject the affected pack with a diagnostic. Roll back a failed trial to the last safe state. Never silently drop a force, collider or consumer to make a step finish.

### 5.2 State and axes

Use SI, radians and kelvin. Subtract signed 64-bit microsecond instants before converting bounded differences to float64 seconds. Physical vectors, matrices and continuous state use float64. Distinguish points, directions, relative velocities, angular rates and impulses at API boundaries.

In the right-handed system frame +Z is normal to the reference plane and +X is an authored fixed direction. A prograde circular body on +X moves toward +Y. Vessel axes are +X nose, +Y port and +Z dorsal. Convert imported geometry, colliders, sockets and actuator axes once. Quaternions use Hamilton multiplication, active child-to-parent rotation and serialized order `[x,y,z,w]`. Compose parent rotation on the left. Normalize after integration and canonicalize the sign for serialization. Reject singular or nonfinite transforms.

Store the mass center, linear velocity, orientation, intrinsic angular momentum and a distinct assembly datum for geometry. With origin O, velocity V, rotation R and angular velocity Ω expressed in inertial axes, lift local position x and local derivative u at one instant through

```text
p = O + R x
v = V + R u + Ω × (R x)
```

Subtract both origin motion and rotational velocity before inverting with the transpose of R. Integrate in nonrotating translated frames. Subtract the origin's acceleration if the frame accelerates. Use a common nearby origin for contacts. Rotating frames remain useful for instruments, terrain and point velocities.

### 5.3 One integrator per dynamic body per interval

| Regime | Owner of translation and rotation | Eligibility |
|---|---|---|
| Quiet conic | Two-body propagator for translation, separately bounded spin model for attitude | Single primary, vacuum, no other translational force, no constraints |
| Smooth free flight | Shared ODE adapter | Perturbed coast, powered motion or aerodynamic motion outside a constraint group |
| Constrained or interacting | Rapier dynamics pipeline | Physical contacts, articulated bodies, active joints and imminent collision groups |
| Prescribed motion | Ephemeris or parent transform | Authored boundaries or rigidly attached geometry. Use kinematic proxies where needed. |

For pure conics, evaluate an existing universal-variable propagator such as [ricemath-orbit](https://docs.rs/ricemath-orbit/latest/ricemath_orbit/) behind the adapter. Require native and WebAssembly conformance for inclined, near-parabolic, elliptic and escape trajectories. Validate convergence behavior, licence, maintenance and numerical range before adoption. Route unsupported radial states or ill-conditioned roots to Cartesian integration. A mathematical endpoint cannot certify clearance along the arc. Period reduction may only skip state calculations after the full interval is cleared of relevant events.

For moving primaries evaluate continuous prescribed ephemerides at every solver evaluation instant. Sum `μᵢ (pᵢ − p) / |pᵢ − p|³` in stable body-ID order. Near a moon, use differential third-body accelerations to limit cancellation. Coordinate changes must preserve the selected force law. Never change gravity because a client disconnected.

Start with [ode_solvers](https://docs.rs/ode_solvers/latest/ode_solvers/) for fixed-step RK4 and adaptive DOP853. RK4 handles finite thrust, mass change, torque, attitude and changing drag together on bounded substeps within the 60 Hz outer cadence. DOP853 handles smooth perturbed coasts with dense output. Scale state components before applying scalar tolerances, then assess physical error separately in metres and metres per second. Bound dense interpolation error independently of step acceptance. End segments at control edges, eclipses, depletion, threshold crossings and changes to prescribed inputs. Each accepted subinterval commits consumption once. Rejected steps and solver retries have no observable side effects.

**Handoff rule.** Before possible contact, promote the connected set of affected bodies at a common resolved instant. Convert datum poses, mass centers, world velocities, spin, inertia, shapes, joints and controller state into the local frame. Keep purely visual or sensing neighbors out of the dynamic group. During membership, Rapier alone advances rigid pose and velocity. The model layer supplies per-body forces, torques and time-bounded resource updates. Feed each physical impulse once. Never run RK4 over the same rigid state and then pass its advanced pose through a second dynamics step.

Use zero uniform gravity in a variable field and supply local gravity minus frame acceleration as a force per body. Clear persistent user forces and torques before applying new loads. Split or refine the interval to bound errors from changing mass and fields. After separation, demote only once constraints are gone and upcoming swept bounds are clear. Anchor from solved state. Restore any solver memory that affects replay when resuming an existing group.

Forecast and live execution share promotion conditions, model versions, step policy and contact backend for the same known state. Compare free-flight against forced promotion in a noncontact test. Refine local substeps and improve the accelerating frame until transfer budgets pass. Never correct a miss by snapping to the planned orbit. Unknown contacts introduce prediction uncertainty. Rendering and spectator count cannot select the solver.

### 5.4 Read-only dynamics services

Expose frame transforms, body states, surface-relative velocities, orbital elements, geometric intersections and closest approach to consumers. With h = r × v, define radial R = unit(r), normal N = unit(h), transverse T = N × R. Velocity-prograde is unit(v) and can differ from T. Use `atan2(hypot(hx,hy),hz)` for inclination. Suppress undefined angles near circular, equatorial or radial singularities. Isolate minima of squared separation across all relevant segments, checking endpoints and grazing cases. Return relative velocity at each minimum's instant. An instrument, autopilot or tool can combine these operations without owning flight state.

<a id="chapter-6"></a>

## 6. Modular assemblies, resources and failures

### 6.1 Assemblies and topology

Compile immutable definitions into instances with stable IDs. A simple body needs a transform, mass and optional shape. Separately attach capabilities for structure, articulation, containment, transfer, sensing, actuation, heat or control. The feature module specifies which combinations are valid. Editing tools, runtime simulation and inspection consume the same compiled data.

| Data | Reusable representation |
|---|---|
| Geometry | Local transforms, primitives, convex sets, surfaces, material and exposure samples |
| Mass | Center, dry inertia, fill-dependent contributions, moving subassemblies |
| Connections | Keyed socket frames, permitted degrees of freedom, load ratings, typed ports and directional limits |
| Behavior | Model identifiers, validated parameters, response curves, initial state, control bindings |
| Composition | Root datum, instance transforms, relationships, detach groups and allowed interaction filters |

Use the chosen ECS and an existing graph library for membership, topology, connectivity and ordering. Keep transient backend handles separate from stable instance IDs. Validate finite quantities, admissible inertia, consistent units, socket compatibility, unique occupancy, bounded dimensions and declared collision exceptions. Return structured diagnostics identifying instance and field. Accept physically plausible designs with poor performance. Missing power or insufficient lift are properties a player can discover.

Compile a welded cluster into one Rapier body with local colliders. Give genuine articulations separate bodies connected by Rapier joints. Reuse backend motors, limits, springs, contact response and constraints. Map physical load or torque observations to damage thresholds through a feature model. If per-member stress matters within a welded cluster, introduce a verified structural analysis module or resolve those members as joints. A compound collider alone supplies no internal stress solution.

### 6.2 Mass and momentum

Use the [Parry crate re-exported by rapier3d-f64](https://docs.rs/rapier3d-f64/latest/rapier3d_f64/) for compatible shapes and [mass properties](https://docs.rs/parry3d-f64/latest/parry3d_f64/mass_properties/struct.MassProperties.html). Derive shape properties or load explicit measured data, transform each contribution into datum coordinates with `transform_by` and combine in stable order. Preserve full inertia including off-axis terms. Choose one mass source per contribution. If supplying the complete combined properties manually, set collider densities to zero, including sensors. Verify effective mass, local center and world inertia after each update. Refresh before the next impulse or velocity conversion.

A change in contents or topology invalidates affected mass properties and any dependent trajectory. For isolated internal transfer preserve center-of-mass motion and total angular momentum including moving hardware. Derive the resulting datum pose consistently. A mass-center change cannot become free thrust. For open systems track mass and momentum carried across the boundary. Count exhaust reaction once when the thrust law already includes it.

At detachment evaluate one pre-event state and rebuild connected components. Each rigid child at center cᵢ inherits `v_parent + ω × (cᵢ − c_parent)` and the parent spin. Preserve each articulated member's solved motion. Account for stored actuator momentum. Apply any powered separation as matched impulses at defined points with an explicit energy source. Preserve surviving identities, temperatures, damage and contents. Rebuild affected ports and bindings. Require immediate recontact to remain possible.

### 6.3 Resource and actuator modules

A store declares quantity, capacity, dimension and endpoints. A connection defines compatible units, direction, rate, loss and enable state. A converter declares coupled inputs and outputs, a response curve and minimum operating fraction. Keep continuous resource changes in the trial state and retain residuals when transferring into discrete accounting units.

Use graph connectivity and existing flow or optimization routines appropriate to each model. The module declares priority, tie order, allocation policy and behavior on shortfall. Resolve simultaneous requests against one snapshot with shared edge and source limits. A coupled consumer receives only a feasible combined allocation. Return unused supply before commit. Break algebraic cycles with explicit stored state or an approved bounded solve. An unsolved network returns a diagnostic, never invented supply.

Actuator models convert bounded inputs to force and torque at named application points. Feature modules own throttle lag, finite gimbal rate, steering authority, wheel saturation and controller memory. For an ideal constant exhaust speed vₑ, mass flow is F/vₑ. Verify vacuum Δv against `vₑ ln(m_initial / m_final)`. A guarded command may require an entire operation's supply before starting. An interruption can still stop a running action at depletion. A reusable failure effect can disconnect a port, alter capacity, change response, fracture a joint or release mass. Route all changes through the same state-transition interface.

**Verification.** Reorder definitions and compare resolved behavior. Test shared bottlenecks, disabled connections, failed actuators, moving mass, rotating splits, energy limits and reconnection. Reconcile mass, momentum, energy sources, sinks and surviving IDs. Demonstrate a new device using existing capabilities without changes to the orbital or contact solvers.

<a id="chapter-7"></a>

## 7. Atmosphere, surfaces and physical contact

### 7.1 Environmental providers

An atmospheric provider samples density, sound speed, temperature, flow and validity at a given position and time. Include body rotation, wind and the velocity of each panel under vehicle spin. A co-rotating surface in still air experiences zero aerodynamic load. Guard normalization at zero airspeed.

The initial aerodynamics module computes dynamic pressure `q = ρ |v_air|² / 2`, drag opposite relative airflow and lift perpendicular to it. Apply loads at panel centers of pressure, including torque. Use versioned coefficient curves and deterministic upstream exposure queries. Count projected area once. Reevaluate exposure after rotation, damage and topology changes.

A first thermal module can approximate stagnation flux with a coefficient times `sqrt(ρ / effective_radius) × |v_air|³`. Require documented units, calibration ranges and input domains for each model. Integrate stored energy with external loads, symmetric conduction, radiation and removed material. Use kelvin for radiation. Subdivide stiff transfers or use an established implicit solver. Split when protective material runs out. Continue thermal evolution after heating ceases. Environmental profiles, material constants, damage thresholds and calibration trajectories live in packs.

### 7.2 Surfaces

A surface provider supplies stable identity, motion, bounds, geometry, normals and materials. The initial planetary provider combines a body-fixed datum with versioned elevation. Use shared samples and canonical seam ownership across tiles. Support authored moving or static geometry through the same query interface. Physical geometry must remain independent of render detail. Require conservative elevation bounds over swept corridors. Prefetch required collision data. Hold the last safe frontier if the authority cannot establish clearance.

Use actual contact points for slip, angular motion, load and impact observations. Mechanical supports use backend joints and limits. A feature module can classify sustained support, loss of grip or overload from those observations. Sleep relative to a support only while its constraints and wake conditions remain valid.

### 7.3 Contact adapter

Use [Rapier scene queries](https://rapier.rs/docs/user_guides/rust/scene_queries/) for local ray, shape and overlap tests. Use collision and solver groups for pair filters and sensors for nonphysical overlap observations. Keep contact geometry independent from detection policy. Use primitive or convex moving shapes and preprocessed compounds. Prefer meshes or heightfields for suitable stationary surfaces.

Enable [Rapier CCD](https://rapier.rs/docs/user_guides/rust/rigid_body_ccd/) on fast moving bodies. Its motion clamping and substep limits require explicit tests. For scheduled encounters use compatible Parry shape casts, including rotational casts where supported. Decompose curved trajectories into bounded intervals. A cast does not automatically follow arbitrary orbital acceleration. Refine potential hits, account for clamping and resweep after a changed trajectory. Never apply an extra collision impulse from a query callback. Deduplicate observations across backend substeps. A fast transient sensor crossing requires a swept query even when both endpoint overlaps are empty.

Implement attachment through compatible socket frames, point velocities `v + ω × offset`, orientation, clearance and relative rates. A feature selects capture conditions, permitted motion and release policy. Use [Rapier joints](https://rapier.rs/docs/user_guides/rust/joints/) for compliant capture and rigid attachment or explicitly merge a welded assembly with conserved momentum. Account for dissipated energy and external reactions from prescribed bodies. Never keep both a merged body and an active constraint representing the same attachment.

**Verification.** Test a trajectory crossing a narrow target between samples, a near miss, tumbling capture, repeated latch/release, terrain seams, glancing impacts, reversed aerodynamic exposure and delayed heat failure. Compare convergence of continuous quantities separately from event ordering. Repeat after checkpoint and restoration with the same model versions.

<a id="chapter-8"></a>

## 8. Persistent trajectories, encounters and accelerated travel

### 8.1 The world between updates

A stationary database row at an old epoch is valid only if it carries the information needed to compute the present and has uninterrupted protection against intervening events. A body can coast for hours without per-frame integration. It cannot skip an eclipse, approach, heat failure or scheduled control simply because no client is watching.

| Regime | State evaluation | Promotion or exit |
|---|---|---|
| Attached | Parent transform and local constraints, resource graph, thermal and legal events | Detach, overload, damage, topology change, transfer |
| Quiet single primary | Analytic position and velocity, independent spin and resource transitions | Burn, atmospheric entry, eclipse, active control, sensor or physical encounter |
| Perturbed coast | Bounded numerical segment with dense output and event brackets | New acceleration, boundary, uncertainty limit or interaction |
| Active | Coupled forces, six-axis motion, heat and resource substeps | Hysteretic retirement only after residual forces and all activation hazards clear |
| Contact group | Common local frame, simultaneous constraints, swept shapes | Split after separation margin and absence of imminent recontact |
| Accelerated | Optional reparameterized motion with physical exit guard | End of authorization, charging limit, hazard, interruption or manual cancellation |
| Ticket | Exclusive durable transfer state, departure and arrival rules | Single authorized installation at destination |

For each subject cache a rolling sequence of **bounded** segments. A record contains the interval, force model, conservative volume, numerical error envelope, source revisions and earliest unhandled boundary. Keep a priority queue of the next refresh, control edge or interaction. Update the space-time index before exposing a changed frontier. A quiet body can be sampled without mutating this schedule. New launches, projectiles, plan changes or previously unknown disturbances invalidate overlapping candidate pairs even when a body was due to sleep for another hour.

Use coarse body and orbital-region partitions with time buckets first. Index a conservative swept box or capsule per bucket in a dynamic bounding-volume tree. Split long trajectories by angular span, curvature, model change and increasing volume. Insert objects into every affected bucket. Handle large bodies and extended fields through separate conservative volumes. Never rely on two endpoints, a client's view, a guessed distance to the nearest pilot or a point's current cell. At small scale compare indexed results with an exhaustive all-pairs sweep. Optimize only while retaining that oracle.

Require a protected look-ahead at least as long as refresh delay plus activation and ownership coordination. With an unresolved relative motion limit use a wake radius no smaller than interaction reach + maximum relative speed × look-ahead + ½ maximum relative acceleration × look-ahead² + state and extent margins. Include clock uncertainty, gimballed thrust, rotation, newly fired objects and active sensors as appropriate. No previously accepted acceleration may invalidate an exclusion without synchronous reindexing. A genuinely unknown bound requires active evaluation or an earlier barrier.

When potential interactions connect A to B and B to C, promote the connected group together. Assign one frame and one writer. Build a graph of actual constraints within it. Keep disconnected groups independent. Check continuity of force and state during promotion. Retire only after a tunable quiet interval, initially two seconds, and a larger exit separation than the entry margin. Avoid repeated retire/promote transitions at a boundary.

### 8.2 Finding the first interaction

For a smooth interval of length h, if the magnitudes of the two accelerations are bounded by A₁ and A₂, the relative curve deviates from its endpoint chord by at most `(A₁ + A₂) h² / 8`. Apply that bound in a common inertial frame. Add shape extent, bounded interpolation and floating-point error. For a constant-rate central arc use `A = k² μ / r_min²` with a certified lower radius. An endpoint acceleration alone is insufficient.

1. Compute the closest point on the relative chord to the origin. Exclude only if even the padded chord is clear. Handle a stationary chord and an interval that begins inside the guard.
2. Search earlier subintervals first. Include grazing contacts and multiple crossings without a sign change. Split on impulses, rate changes and topology. Use a conservative lower bound on time of contact to order candidates across workers.
3. If the broad-phase bound remains uncertain, use the appropriate narrow phase. Interdiction fields can force an early safety stop. A hull, projectile or terrain hit requires a verified continuous overlap and contact normal. Check the full relative rotation.
4. At the first event invalidate the old trajectory of **every changed participant**, including its precomputed encounters with third parties. Search the remainder again from the new state. Releasing two stale events together can award a hit on a ship that no longer reaches the location.
5. Cap per-job work. Surface unresolved intervals as errors, switch to a conservative fallback and record the slow case. For a proposed new boost refuse admission if protection cannot be reserved. Never silently treat budget exhaustion as clear space.

### 8.3 Extending the motion law

An optional provider can advance a trajectory by a path parameter s while all other systems advance on T. It must declare a frame, mapping, error envelope, swept bounds, eligibility, interruption behavior, speed interpretation and continuity conditions at entry and exit. The default is ds/dT = 1. An alternative provider must explicitly account for energy changes and never pass a visual track derivative into an ordinary contact solver by accident.

For an autonomous single-primary unpowered arc, a constant multiplier k permits sampling the ordinary solution after k times the shared interval. Track speed becomes k times the ballistic velocity, with the ordinary velocity retained at exit. This is fictional propulsion. A target moving for only one shared minute will not be where an unmodified ten-minute plan expected it. A moving multi-body path generally cannot be retimed this way. Never enable such a provider across an unsupported domain boundary.

Prove that accelerated and ordinary movement can interact without skipped hazards, past edits, hidden-state leaks, extra collision energy, or additional production time. Test rate changes, moving fields, tangencies, two simultaneous crossings, interruption, contact just after exit and an observer disappearing. On uncertainty choose a conservative earlier stop and verified physical resolution. The optional application profile can reject the mechanic entirely without changing engine time.

<a id="chapter-9"></a>

## 9. Multiplayer authority and transport

### 9.1 Runtime and extension boundaries

Start with one native host. An **authority domain** is the set of entities and rules whose interacting state one logical writer can commit together. Map the first playable region to one domain. Split only where measured scale warrants a clear transfer boundary. A process may own several domains. A connection can observe several authorized projections. An entity has exactly one active simulation custodian.

Use mature libraries for the host infrastructure. Pin compatible releases in the workspace and run their integration tests against the actual supported database and browser versions.

| Need | Default implementation | Application responsibilities |
|---|---|---|
| Concurrent I/O | [Tokio](https://docs.rs/tokio/latest/tokio/sync/mpsc/index.html) tasks, bounded channels and cancellation | Admission limits, priority, ordered input sealing and explicit overload behavior. Run simulation workloads outside I/O workers. |
| Session transport | [Axum WebSockets](https://docs.rs/axum/latest/axum/extract/ws/index.html), Tower middleware, established TLS endpoint | Authentication, origin checks, version negotiation, stream resumption and authorization. |
| Messages | Protobuf, [prost](https://docs.rs/prost/latest/prost/) and generated TypeScript bindings | Schema evolution, semantic validation, units, permissions and canonical request identity. |
| Durable state | [SQLx](https://docs.rs/sqlx/latest/sqlx/) pool and migrations with PostgreSQL transactions and constraints | Deterministic candidate effects, ownership checks, journal cuts, replay and reconciliation. |
| Diagnostics | [tracing](https://docs.rs/tracing/latest/tracing/) spans and a configurable subscriber | Correlation by domain, batch and operation, bounded metrics, redaction and incident replay. |

Compile feature adapters into the host. Each declares action types and versions, required capabilities, validation limits, resources it can mutate, scheduling semantics, projection policy and replay compatibility. An adapter consumes explicit state and validated input and returns proposed effects. It never owns a socket, commits SQL directly or reads an ambient clock. Use ordinary typed functions and registries first. A new interaction should need no new session protocol, parallel clock or persistence engine.

### 9.2 Permissions and identities

An **actor** is an authenticated principal, delegated service or system-controlled agent. A **capability** grants a bounded action on an explicit scope. A **lease** temporarily binds one actor and session to a control channel. A capability can permit viewing without controlling, controlling without transferring ownership, or proposing without approving. Model crew and shared machines as assignments of channels. Resolve competing grants at a recorded boundary, clear the outgoing manual stream, and announce the effective instant.

| Identity | When it changes | What it protects |
|---|---|---|
| Writer fence | A process acquires a domain | Condition every commit on this generation. A retired process cannot publish new authority. |
| Owner epoch | Simulation custody moves | Reject actions for an older custodian while preserving the entity's identity. |
| Configuration revision | Installed structure or capabilities change | Revalidate referenced components and assumptions. |
| State or dependency revision | A relevant input to a cached result changes | Discard stale jobs and dependent predictions. Reevaluate valid scheduled actions against their actual conditions. |
| Lease ID | Control is granted, revoked or reassigned | Prevent stale controls across sessions and roles. Never reuse the ID. |

### 9.3 Session and message lifecycle

Use one versioned binary envelope per secure WebSocket message. Authenticate before granting access. Use same-origin sessions with origin validation or short-lived single-use join grants. Keep secrets out of URLs and logs. Bound encoded and decoded size, list lengths, numeric ranges, work and rate by account, connection and target. Reject malformed input and incompatible capabilities before scheduling work. A reported client state never establishes an authoritative outcome.

1. **Join.** Exchange protocol range, supported features, simulation and content versions and an optional scoped resume cursor. Return chosen versions, authorized domain, live and committed times, current authority and first keyframe.
2. **Synchronize.** Collect monotonic round-trip samples and server receive and reply instants. Estimate display offset and jitter from recent low-delay samples. Only the writer assigns effective times. Never rewind settled actions to fit a client timestamp.
3. **Act.** Route sampled controls, durable commands and read-only queries separately. Keep queries within the recipient's permitted view. A durable receipt records admission or rejection. Later events explain execution, failure or interruption.
4. **Observe.** Name the stream, sequence, acknowledged baseline, committed instant and relevant frame and revision information on state updates. Use recipient-scoped event IDs or opaque cursors for reliable history. Delivery acknowledgments never change simulation state.
5. **Resume.** Rotate session and control grants. Install a snapshot at a named committed cut. Return permitted missed events through that cut for display only. Apply events after the cut once. If history expired, report the gap and return a fresh view. Resolve uncertain commands independently by ID. Never retransmit stale manual samples.

### 9.4 Continuous controls and durable actions

**Sampled control channels.** Supply the complete value for a channel with increasing `input_seq` per lease. Gaps are acceptable. Drop duplicate or lower sequences. Bound the input rate, initially 60 samples/s per active channel. Coalesce to the highest valid sample for the next unsealed boundary. Record the value and deadline actually applied. Discrete effects require durable command IDs.

A server-issued control window prevents a delayed queue of old samples from reviving a control. Issue overlapping windows during healthy play, initially every 100 ms with 500 ms validity. Bind each opaque window ID to the session, lease, stream generation and server expiry. A sample must echo a current window, valid both at receipt and application. Set its watchdog deadline to the earlier of its window expiry or 500 ms after application. Window issuance alone never refreshes output. A newer control may extend its deadline only through a still-valid newer window.

At active-window expiry without replacement, revoke the stream generation, apply the channel's declared safe value, and require a fresh server window plus an explicit neutral sample and acknowledgment before accepting non-neutral input. A delayed packet from a prior generation cannot rearm it. Ignore obsolete expired windows after a valid refresh. Invalidate streams across a host pause or lease change. Test latency and expiry together. A feature registering held fire or manual thrust must supply its neutral state. Independent scheduled actions follow their own persistence rules.

**Durable commands.** Deduplicate across reconnects and migrations by universe, authenticated actor and command ID. Authorize access to the receipt, then check for a previous outcome before evaluating current leases, time or ownership. Compare canonical semantic payloads, excluding transport metadata. Identical retries receive the original receipt. Changed reuse returns `ID_CONFLICT`. Persist admitted actions and authenticated business rejections. Parsing failures and untrusted traffic never allocate durable command identities. Preserve uniqueness through compaction. Query or retry the same ID after an ambiguous reply.

**Optional scheduled actions.** A feature can register a single instruction or an atomic bundle with absolute start times, exclusive admission expiry, half-open resource intervals, execution guards and interruption rules. Initially require lead time of at least the greater of 250 ms and twice the measured round trip plus 50 ms for scheduled controls. Report the earliest acceptable instant. Never slide instructions silently. At execution check actual authority, dependencies and resources after same-time consequences. Serialize competing claims in stable order. Prevent multiple consumers from allocating the same unit.

A flight plan is one extension. Its accepted instructions survive disconnection. Its full-burn guard checks accessible propellant for the requested profile plus retained reserve. A later physical failure can interrupt an active burn. Account for work already delivered. Cancellation ends the remaining scoped controls at the assigned instant, including the unused portion of an active instruction. A distinct takeover action also installs the replacement authority or control mode at that boundary. Ordinary stream traffic cannot implicitly cancel a plan.

### 9.5 Replication and backpressure

Evaluate simulation interactions independently of who receives data. Project only authorized facts and measurements, with source time, coordinate basis and uncertainty. Never leak hidden state through global sequence gaps, raw indexes, forecast errors or differential permission checks. Feature-specific visibility policies can expire or anonymize stale contacts.

Start with near-field updates at 20 Hz, every third outer step. Send distant estimates on change with sparse refresh. Encode replaceable updates relative to an acknowledged keyframe, including all differences and removals from that base. A missing base requires a new keyframe.

A client that names the same prediction rules as the server in Join gets less. Both run the same code to advance what the client holds, and the server sends a section only when that prediction would look wrong from where the recipient is. This decision may read only sections of that recipient. Each frame then changes the one before it. How many bytes may be on their way follows the measured round trip, and the most visible errors go first. Clients that do not name the rules keep the keyframes above.

Correct locally predicted controls against the last applied sequence. Reevaluate pending inputs in order. Interpolate remote motion behind the newest observation and mark uncertain estimates stale at their configured limit.

Bound queues before writes. Start at 64 KiB per inbound message and chunk larger outbound snapshots. Above 256 KiB unsent, coalesce replaceable state and reduce distant refresh. At 1 MiB queued or two seconds without progress, end the stream and require resynchronization. Recover reliable events from storage. Measure application and socket backlog. Keep bulk assets and recordings off the interactive stream.

<a id="chapter-10"></a>

## 10. Journal, recovery and ownership

### 10.1 Commit contract

Use one PostgreSQL database initially. Reuse unique constraints, foreign keys, conditional updates, row locks and [serializable isolation](https://www.postgresql.org/docs/current/transaction-iso.html). Keep synchronous durable commits for acknowledgments. Coordinate effects through one small storage interface shared by feature modules. Authoritative simulation state, command receipts and linked postings must agree after abrupt termination.

| Durable record | Required identity and constraint |
|---|---|
| Domain head | Universe and domain, writer fence, committed time, cursor, ruleset and checkpoint pointer. Never decrement the frontier. |
| Command receipt | Unique actor-scoped key, semantic request, admission outcome, assigned instant and links to later events. |
| Journal batch | Ordered sequence, prior cursor, time interval, sealed inputs, external decisions, ordered effects, state check and build identifiers. |
| Scheduled action | Unique action ID, scope, authority, guards, dependencies, timing, lifecycle state and latest transition. |
| Custody and postings | Each asset has a single custodian or terminal disposition. Transfers of conserved quantities use balanced postings, explicit units and unique operation IDs. |
| Snapshot, outbox and inbox | Immutable complete snapshots. Stable outgoing event IDs. Unique consumer and event pairs for transactionally applied incoming effects. |

1. Compute a candidate batch outside SQL, initially one active outer step. Close quiet spans together only after excluding intervening inputs and dependencies. Keep network waits and simulation jobs outside database transactions.
2. Under a short serializable transaction lock affected records in consistent key order. Check writer fence, prior cursor, owner epochs and read versions. Append sealed inputs and events, update action state and receipts, apply postings and custody changes, add durable outbound records and advance the head atomically.
3. On a serialization or version conflict discard the candidate, refresh state and retry the whole operation under the original sealed ordering and IDs. Bound retries and surface contention. On an unknown commit outcome inspect the head and receipt before resubmitting. A stale writer must stop.
4. Publish only committed effects. An outbox worker retries delivery. Record a consumer's inbox entry in the same transaction as its effects and resulting outbox records. If durability cannot be established, stop acknowledging and advancing authority. Private forecasts may continue with explicit stale status.

### 10.2 Recovery and evolution

Initially checkpoint every 30 active seconds and at handoff and migration barriers. Serialize an immutable cut asynchronously. Verify completeness before installing its pointer. Retain the previous usable snapshot and required tails. Each stateful feature contributes versioned state, continuation data, validation and migration tests. Include partial actions, controller and solver memory, resource residuals, reservations, stream expiries, deterministic random positions and cursors. Discard caches only when rebuilding cannot change an outcome.

Restore under the original build and content rules. Replay sealed inputs and recorded external decisions in order. Compare committed event identities and canonical state at each cut. Never emit external effects, debit a resource twice or restart a partially delivered action from its beginning. On divergence block publication and preserve the first mismatch for diagnosis. Apply migrations only at declared boundaries. Verify conservation, identity, frame and schedule continuity before reopening. Retain replay support for older records.

- **Single-host loss.** Without an independent running universe clock, recover the durable frontier and record the downtime as a pause. Hold all deadlines and production together. Rebase monotonic pacing on resume.
- **Individual writer loss.** If the universe clock survives, fence the failed writer, replay and advance through the gap under committed rules, expiries and orders. Admit no new local inputs into that period. Defer external claims until the receiving frontier is current.
- **Global pause after expansion.** Stop admission, recover durable heads and transfer records from one consistent cut, then reconcile to a barrier at or beyond all acknowledged heads. Finish earlier intervals under recorded rules. Never rewind a confirmed effect. Keep the affected world unavailable if the barrier cannot be proven.

### 10.3 Exclusive transfers across domains

A transfer changes simulation custody independently of legal ownership. A ticket owns a frozen membership list and versioned transition state. Include dependent entities, attachments, resources and obligations in the transfer or reject it explicitly. Reuse this protocol for any domain crossing that cannot commit as one immediate operation.

| Boundary | Required behavior |
|---|---|
| Before departure commit | Source remains sole writer. Recheck eligibility and versions. A failed preparation leaves no second owner. |
| Departure commit | Atomically apply departure costs, clear incompatible actions and leases, revoke source custody, increment epochs, create the ticket and enqueue notification. |
| Waiting or blocked | Keep the ticket exclusively responsible. Retry admission when the destination is ready. Deny unauthorized external mutation. |
| Arrival commit | At or after maturity and the destination's next unsealed boundary, recheck placement, ticket version, child identities and writer fence. Install the resulting state and fresh epochs and consume the ticket in one transaction. |
| Lost acknowledgment | Return the recorded disposition. Duplicate notifications and old commands cannot recreate a source or a second destination copy. |

Anchor the ticket at departure with a pinned evaluator for each continuing process. Integrate through **actual** admission, including delay beyond nominal maturity. Register earlier deadlines and threshold crossings with the transit authority. At each committed transition advance the anchor, record resource changes once and invalidate obsolete candidates. Candidates computed during retries remain disposable. A depleted, damaged or destroyed assembly follows its defined failure disposition. Install surviving state or commit terminal accounting exactly once. Never regenerate pristine assets to clear a stalled ticket.

Crash each writer around every boundary. Reconcile all identities, postings, outstanding actions and operator interventions. Require one recoverable custodian per surviving entity and one recorded disposition per retired entity.

<a id="chapter-11"></a>

## 11. Reusable world services

Select services independently. Keep policy in separately tested application plugins. The following are foundations for many forms of behavior, including systems not yet designed. They should use standard algorithms and libraries. Register a new type only when an actual consumer needs it.

### 11.1 Spatial information and sensing

Provide a spatial query service over active geometry and time-bounded distant trajectories. Accept a time, reference frame, shape or ray, layer mask, range, permitted query purpose, result cap and ordering. Dispatch local raycasts and overlaps to Parry/Rapier. Use the trajectory index to bound longer searches. Apply per-profile terrain and body occlusion. Return sorted candidates with hit distance, point, normal, epoch, subject handle and uncertainty when relevant. Explicitly mark truncation. Do not expose this unrestricted internal API to a remote observer.

Distinguish physical existence, solver activation, detectable signals, observations, identified tracks and permission to act. A source contributes named channels with magnitude, footprint, direction, lifetime and position. A receiver samples by declared sensitivity, angle, frequency, cadence and applicable occlusion. Model time of flight through a provider. The baseline uses instantaneous local observations at receiver cadence. Delayed propagation is an opt-in model with bounded historical queries and no retrospective changes to the world.

An observation stores observer-scoped identity, coverage, source, sample time, measurement error and validity. Use hysteresis at threshold crossings. Validate stale sightings and explicit sharing. The same mechanism can support an instrument, survey, communications link, autonomous agent or editor overlay. Privileged development views must operate on local test data or separately authorized interfaces.

### 11.2 Generation and streaming

Represent a world as a versioned hierarchy of frames and regions with stable spatial keys. Generators take a seed, origin, region key, generator version, dependency manifest and bounded budget. A generator proposes a definition. An authority validates and commits it once. Persist the accepted output or a reproducible base plus versioned changes. Never overwrite a visited region when a generator is upgraded. Generate separate deterministic substreams for independent concerns. Region generation, content placement, policy and visual decoration cannot advance one another's random stream.

Use established noise, sampling, mesh, spatial indexing and geometry utilities. Require seams sampled from consistent world-space coordinates and canonical ownership of border objects. Provide hooks for physical validation, clearance, reachability, forbidden overlap, resource availability and stability over a declared horizon. A bounded retry may produce an alternate candidate. On exhaustion use an authored fallback or fail with a reproducible seed. Lazy generation must be independent of discovery order. Two concurrent first visits create one region.

Separate **render residency**, **simulation activation** and **durable existence**. A visual tile can unload at any time. A dormant system needs an evolution law and a next boundary. A durable entity may be retired only through an explicit transition. Never delete remote objects because a streaming radius changed. An aggregate model must conserve the relevant quantities, honor visibility and interaction bounds, and define how to refine back to individuals. Where no trustworthy aggregate exists, keep individual tracks and limit new admissions.

### 11.3 Quantities, transfers and work

A common optional service supports conserved stock, storage, processing and custody. The engine does not prescribe commodities, currencies, prices, owners or contracts. Define the primitive operation as a set of versioned input lots, destinations, outputs, source or sink accounts, capacity constraints, reservations and a unique operation ID. Validate all prerequisites on one snapshot. Commit or reject the operation as a whole. Continuous flows can accrue in bounded subintervals with explicit remaining work and exact cumulative settlement.

| Primitive | Required properties | Possible consumers |
|---|---|---|
| Quantity and dimension | Declared base unit, integer quantum, bounds, residual and conversion policy | Charge, fluid, credits, material, process time |
| Container | Stable ID, capacity dimensions, location, custodian, eligibility policy, ancestry check | Storage, tanks, inventories, shared infrastructure |
| Reservation | Scope, actor, exclusivity, expiry, remaining amount and release cause | Manufacturing, control time, appointments, market orders |
| Process | Start predicates, rate law, inputs and outputs, limiting resource, pause and loss policy | Repairs, production, research, recharge |
| Transfer | Matched debit and credit or named creation and destruction, custody and versions | Physical exchange, resale, consumption, salvage |
| Agreement | Participants, obligations, acceptance evidence, deadlines and terminal state | Player-defined services and economic rules |

Use an application-selected precision for each dimension. For a monetary profile choose integer microcredits and a declared lot basis. For a fluid ledger milligrams can be appropriate. Multiply in a checked wider type, apply a single rounding rule and carry sub-quantum residuals. Prevent duplicated nested contents, cyclic containment, overspending and double claims. A legal transfer does not by itself imply physical motion. A physical transfer updates mass properties and invalidates affected predictions at the same committed boundary.

### 11.4 Autonomous systems and rules

Agents operate on authorized observations and issue the same typed actions as other eligible actors. An AI implementation can use a state machine, behavior tree, utility score or planner. Start with the smallest existing tool appropriate to the behavior. Integrate pathfinding or optimization as a bounded query, keep state and random choices explicit, and require physical feasibility checks when executing. No agent gets an alternate force law or a write path around the authority.

Support event-driven decisions, periodic low-rate decisions and one-shot jobs. Tag each job with its observation cut, intended decision time, subject revision and execution allowance. Prefer deterministic work counts to wall-time deadlines. Use the same safe fallback when a planner exhausts its budget. If a service introduces nondeterminism, record the accepted decision for replay. Superseded results are harmless. No unbounded AI work inside a transaction.

Expose permitted facts, time-varying regions, group membership, predicates and eligibility checks to compiled policy extensions. A region can move with a parent frame. Record entry and exit, evaluate responsibility at relevant instants and preserve source facts. A rules module can change permissions, dispatch a response or grant access. It cannot alter past physics. Progress, objectives and authored encounters remain application concerns.

### 11.5 Extending without another framework

Use data to express parameters and combinations. Add a typed Rust plugin for behavior needing simulation authority and a normal TypeScript module for an instrument or tool. Add relational storage only when a new query or invariant cannot use existing records. Keep user-generated blueprints declarative with bounded expansion, supported versions, reference validation and no arbitrary code. No custom scripting language, workflow designer or plugin VM in the baseline. If runtime scripting becomes a real need, evaluate an existing sandbox with bounded CPU and memory, explicit capability imports, version pinning, replay and a documented trust boundary.

Test a changed field policy, removed signal receiver, new process recipe and changed observation cadence against original profiles. The same engine binary with the appropriate compiled feature set should support new compositions and numeric parameters without a code change. A genuinely new physical law can add code while leaving the runtime interfaces and unrelated plugins intact.

<a id="chapter-12"></a>

## 12. Browser, rendering and instruments

### 12.1 Extend Babylon.js directly

Use TypeScript and Vite for the browser build. Let Babylon.js own the 3D scene, camera, GPU and resource lifecycle. Use React and accessible DOM controls for panels, lists, forms and keyboard navigation. A dedicated worker runs the shared Rust kernel compiled to WebAssembly. A user can open a second view of the same state without creating a second live simulation.

| Capability | Start with | Gravity Engine supplies |
|---|---|---|
| 3D presentation | Babylon Engine, Scene, TransformNode, PBR materials, lighting, shadows, postprocessing, mesh instances and levels of detail | Frame conversion, mapping stable entity IDs to scene nodes and view-specific scale policies |
| Cameras and interaction | ArcRotateCamera, UniversalCamera, orthographic projection, camera input plugins, picking, selection highlights and GizmoManager | Focus rules, input contexts, constraints and intent validation |
| Visual feedback | AnimationGroup, particles, trails, decals, Node Material Editor, Babylon GUI labels and Babylon audio interfaces | A binding from a field or event to a visual or audible response |
| Asset lifecycle | Supported loaders, AssetsManager, AssetContainer and engine context restoration | Version resolution, authorized manifests, byte budgets and fallback choices |
| Tools | Babylon Inspector, Sandbox, Playground, Vite hot reload and browser profiling | Views into simulation data that a graphics inspector cannot infer |

Pin compatible versions of the Babylon packages. Import only the modules used by each build. Load Inspector and heavy authoring tools on demand in development. Require [WebGPU](https://doc.babylonjs.com/setup/support/webGPU/) over HTTPS or loopback. Initialize the device asynchronously and supply native WGSL. On startup failure expose an actionable error and keep telemetry available in the orbital lab. See the [rendering guide](docs/webgpu.md) for device recovery.

**Keep the seam at the data boundary.** Rust publishes observations and consumes intents. Code inside a view may use ordinary Babylon classes, React and browser APIs directly. Do not build a portable rendering API, second scene graph, component framework, shader compiler, asset decoder, animation timeline or custom GUI toolkit. The simulation must still run headlessly with no browser dependency.

### 12.2 Views, workers and lifetimes

A view receives an authorized read model, a selection, an input context and explicit capabilities. It can mount, update, suspend and dispose. Start with TypeScript modules registered at build time. Make additional views ordinary imports. Add runtime discovery only when a concrete distribution requirement warrants it.

| Boundary | Contract |
|---|---|
| Read model | Session generation, source, frame, integer microsecond instant, validity interval, revisions, stable IDs and requested fields. Sources can include live observations, a local draft, forecast or replay. |
| Selection | Entity or component handle, sub-element and optional epoch. Resolve against the current revision. Clear a vanished target. Never recycle a mesh index as its identity. |
| Command sink | Accept typed user intents. Return pending, accepted, applied or rejected status from the appropriate owner. Replays have no live command sink. |
| Disposal | Release input ownership, callbacks, observers, worker requests and view-owned GPU resources. Shared assets survive until their final consumer releases them. |

Keep one live worker responsible for connection state, authorized observations, clock estimation and local prediction. Isolate expensive forecasts in a separate worker operating on authorized copies. Tag jobs with source revision, request ID and session generation. Cancel obsolete work and ignore stale completions. Multiple editors can hold independent drafts. Only the live session can submit an authorized change.

Use Vite module workers and transferable typed buffers. Copy from worker-owned WebAssembly memory before transferring and refresh views after memory growth. Recycle buffers after transfer back. Coalesce obsolete presentation frames under pressure. Keep ordered events and receipts separate. React consumes field subscriptions at useful instrument rates. Babylon updates transforms directly per frame. Avoid rebuilding a React tree at physics frequency.

Use one presentation epoch for entities in a relative measurement. Expose source, sample age, units, uncertainty and reference frame. Mark expired estimates stale. Break interpolation at discontinuous events and on a replay seek. Never turn a render-loop pause into elapsed simulation time.

### 12.3 Precision and scale

Use the [Babylon right-handed scene option](https://doc.babylonjs.com/features/featuresDeepDive/mesh/transforms/coordinateSystems/) before importing any geometry. Keep [glTF](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units) assets in their native metre, +Y up, +Z forward convention. Map authored vectors `(x,y,z)` to simulation `(z,x,y)`. Map simulation to render coordinates `(y,z,x)`. Convert rotations by basis conjugation. The simulation stores body-to-parent quaternions as `[x,y,z,w]`, nose +X and dorsal +Z. Apply the conversion once at each boundary. Map camera look direction separately.

Compute relative positions in a common frame at the same instant. Subtract a nearby origin in float64 before uploading float32 transforms. Reconstruct from stable anchors on each rebase. Use bounded local vertex positions for large geometry. First evaluate Babylon's precision and origin-management facilities against the tests below. Select a single owner of rebasing to prevent double subtraction.

Provide reusable view policies for physical scale, a distant backdrop and symbolic maps. Use Babylon cameras, layers, render groups and separate depth ranges where needed. Keep angular size, lighting and occlusion continuous across scale changes. A map may exaggerate a marker or render an occluded path with a different stroke. Compute range, motion and interactions from simulation values. Camera access never expands the observation set.

For trajectory overlays start with Babylon line meshes or wide-line helpers. Refine visible curves by projected error, targeting 0.75 CSS pixels. Split at events and seed by bounded angular span to preserve complete revolutions. Refine a selected point against the underlying trajectory. For a streamed surface, bind visible tiles to the same versioned height data used by the kernel. Retain parents until children are ready, stitch shared edges and pin nearby interaction geometry. Use standard mesh detail selection for isolated objects. Add a specialized spherical tile selector only where ordinary mesh detail cannot bound horizon error or preserve surface continuity.

### 12.4 Inputs, instruments and fault tolerance

Reuse Babylon camera controls, [gizmos](https://doc.babylonjs.com/features/featuresDeepDive/mesh/gizmo), device input and browser focus events. Map actions to configurable bindings with priorities, analog dead zones, activation edges and hold semantics. A focused text field, drag handle or modal consumes its own input before scene controls. On lost focus, pointer cancellation or device removal release held actions and attempt a neutral input. Require fresh input on resume. An armed program has its own lifetime.

Build instruments as adapters over field subscriptions, units, editable parameters, event streams, selection and time cursors. For example, a relative-motion display and a formation editor can share a frame selector, vector overlay and time cursor. An assembly tool can attach an existing gizmo to a draft and preview constraint residuals. A forecast can place the same overlays on a branch. Commit explicitly through the command sink. Keep particular equipment permissions, mission logic, recommended maneuvers and reward conditions outside these tools.

Give effects an event identity and source time. Deduplicate confirmed effects across reconciliation. Rebuild persistent effects from current fields on seek. Provide an optional audio sink with listener, gain, mute and spatial attachment. Use visual equivalents for consequential alerts. Support high contrast, reduced motion, scalable text, keyboard access and redundant line styles.

Keep [Babylon context recovery](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/) enabled. Observe loss and restoration, rebuild any custom resources and bind a fresh snapshot. Retain DOM telemetry and critical controls while graphics are down. On worker failure recover the session and outstanding receipts before accepting new irreversible actions.

At 1920 × 1080 target 60 fps, with 30 fps minimum on reduced detail. Start with 256 MiB estimated GPU residency and 12 MiB compressed for the first usable view. Measure actual drawing-buffer dimensions. Reduce postprocessing, shadows, particle density, pixel ratio and distant detail before compromising input or instrument legibility. Target under 50 ms p95 for an updated warm two-burn plot. Run graphics budgets on identified hardware.

<a id="chapter-13"></a>

## 13. Content pipeline and developer tools

### 13.1 Standard formats, separate concerns

Use existing DCC tools such as Blender for geometry, rigging and authored animation. Prefer binary glTF for runtime assets. Validate with Khronos glTF Validator. Evaluate glTF Transform for pruning, mesh optimization and texture processing. Preserve named attachment nodes and animation targets through optimization. Use the supported Babylon [loader registration](https://doc.babylonjs.com/features/featuresDeepDive/importers/loadingFileTypes/) and [asset manager](https://doc.babylonjs.com/features/featuresDeepDive/importers/assetManager/). Load reusable groups into asset containers. Configure local, versioned decoder resources so a local build never depends on a public CDN.

Keep three distinct artifacts.

- **Definitions** declare stable identity, schema version, components, parameters, units, references and optional presentation bindings. Domain modules own their component schemas.
- **Presentation assets** declare mesh, material, animation, effects, socket bindings, bounds, detail variants and fallback references. A visual substitution preserves physical behavior.
- **Instances** identify a definition revision, local overrides and state owned by the simulation. Importing a design creates a draft. Ownership changes require authority.

Use the project's schema generator and established validators. Keep custom validation focused on joint compatibility, dimensions, references, physical bounds and other cross-field invariants. A typed extension registers a namespace, version, validator, migration and optional inspector panel. A new asset format first tries an existing converter or Babylon loader. Reject unsupported mandatory components and unknown physical units. Limit import origins, nesting, dependencies, decoded size and geometry counts. Author-provided data cannot execute scripts or load arbitrary network resources.

Produce stable manifests with dependency IDs, versioned locations, byte sizes, provenance and licenses. Keep private server content separate. Preserve previous physical definitions for replay. Test builds with assets unavailable, substituted or repacked. Visual changes must leave recorded physical outcomes unchanged.

### 13.2 File-driven visual iteration

An agent must be able to change a view, render it and inspect the result from a clean checkout using one noninteractive test command. Keep panels, bindings and rendering logic in source. Store camera presets, material settings and test observations in reviewable files. Script required Blender exports in background mode. [Babylon Inspector](https://doc.babylonjs.com/toolsAndResources/inspectorv2/extensibilityAPI), Sandbox and Playground are optional diagnostics. Persist successful experiments in source and rerun the fixture. No build depends on clicking through an editor.

1. Select a checked-in fixture by stable ID through the existing Playwright runner. Each fixture specifies the authorized snapshot or replay, seed, sample instants, asset revisions, camera, viewport, device scale, quality and expected landmarks. Exercise the real Vite build in an isolated session.
2. Drive controls through accessible names and roles, with durable test IDs for ambiguous controls. Address 3D objects by stable entity and sub-element IDs. A test-only readout exposes their projected bounds, visibility and selection. Click the projected location and verify the actual pick. Never rely on mesh indices or grant a live mutation API.
3. Advance the fixture clock explicitly. Wait for the requested revision, assets, fonts, shaders and completed render. Fail with pending dependencies on timeout. Capture fixed instants of animated effects. Keep random seeds and exposure reproducible.
4. Assert landmark error, occlusion, text overflow, selected IDs, instrument values and command count. Compare full-view and region screenshots against versioned baselines using Playwright's image assertions on a pinned browser profile. Record per-view tolerances and reasons for any masks. Never auto-approve changed baselines.
5. Emit a JSON result with reproduction command, fixture, build, browser, backend, device, dimensions, assertions and timings. Attach expected, actual and difference PNGs on mismatches, plus console errors and a failure trace. Return a failing exit code for unmet checks. Retain before/after evidence for intentional changes.

Use a real-time run on the named target device for frame pacing, GPU memory estimates, input latency and backend compatibility. Record hardware and rendering adapter, resolution, workload duration and frame-time percentiles. A software-rendered pass establishes functional coverage only. Mark unavailable hardware checks unverified.

### 13.3 Minimum regression suite

1. Import an asymmetric model with a marked lateral axis and off-center attachment. Round-trip transforms and verify positive yaw, handedness, picking and local socket agreement within 1 mm.
2. Move a stationary reference through origin shifts. Require less than one pixel of unexplained motion, continuous surface edges and unchanged physical state.
3. Bind two different views to the same observation. Edit a draft, seek a replay, destroy one view and recreate it. Verify no duplicate commands, observers, leaked selections or unbounded residency.
4. Exercise missing assets, stale forecasts, a failed graphics backend, context loss, tab suspension and worker recovery. Verify no stuck controls, duplicate effects or silent changes in authority.
5. Add a new component and independent tool through ordinary module imports and a registered schema. Demonstrate that doing so requires no changes to the renderer bootstrap, clock, transport envelope or existing content definitions.

For every proposed custom subsystem, record the existing tool tried, the failing fixture or measured limitation, the narrow extension required and the test that proves it. Keep this record beside the relevant module.

<a id="chapter-14"></a>

## 14. Verification, performance and operations

### 14.1 Explain what has been established

There are four levels of evidence. A document can define an invariant. A reference program can exercise a model. A build can pass conformance and integration. A deployed workload can prove measured capacity and reliability. Preserve this separation in every report. The kit provides design checks and reference-model evidence. Passing its tests does not establish production readiness.

Prefer analytic truth, independent implementations, convergence and conservation laws over snapshots generated solely from the implementation under test. Save the failing seed, input schedule, build and ruleset, machine, feature set, residual and first divergent event. Measure errors using comparable epochs, local differences and explicit units. Differentiate intended statistical variation from numerical drift. Never change expected results merely to make a build green.

| Suite | Required evidence |
|---|---|
| Runtime | Identical ordered outcomes for a normal run, virtual clock, pause, repeated sampling, shuffled pure worker completions and checkpoint restore. Exact epochs beyond 2⁵³ µs. No drift after one million cadence edges. No backward commit. |
| Composition | Minimal build lacks heavy dependencies. Removing a module leaves unaffected results unchanged. Duplicate integration owners, ambiguous writers and unrecognized state fail early. Exercise at least one fresh third-party-style extension using documented boundaries. |
| Dynamics | Circular, eccentric, inclined, near-parabolic, escape, radial, moving-primary and rotating-frame cases. Compare independent high-accuracy truth. Aim for ≤1 m and ≤1 mm/s over one nominal hour on well-conditioned trajectories. Document the accepted domain. |
| Representation changes | Instantaneous local handoff error ≤1 mm and ≤0.01 mm/s in the smooth reference cases. Repeated promotion and retirement do not yield useful energy. Quantify cumulative error against a no-switch control. |
| Forces and constraints | Compare smooth integration at 60, 120 and 240 Hz with an independent reference. Aim for ≤0.1 m and ≤0.001 m/s in the supplied bounded two-burn adapter. Verify finite torque, saturation, depletion, power loss, contact, angular momentum and dissipation with separate cases. |
| Thermal and flows | Require exact ledger totals after rounding residuals. Internal transfers conserve accounted mass and energy. Smooth reference peak temperature and cumulative heat differ by ≤1% on successive refinements. Localize crossing events separately. Test exhaustion, no valid feed, partition and reattachment. |
| Interactions | Zero missed events against exhaustive curated and seeded high-speed cases. Track conservative false stops separately. A candidate overlap alone never inflicts damage. Include tangency, grazing, thin targets, rotation, simultaneous edges and third-party stale predictions. |
| Forecast | Given identical permitted facts and controls, compare live and branch traces, native and worker predictions. Target ≤1 m and ≤0.01 m/s over ten minutes for a smooth profile. Use tighter local tolerances for close interaction. Changing hidden data alone yields no change in authorized results. |
| Network | Independent sessions at 30, 100 and 200 ms round trips with jitter, delayed backlogs, failed upgrade, abrupt socket loss, long tab suspension and resume. Confirm watchdog behavior, baseline recovery, receipt equivalence and absence of stale manual actions. |
| Durability | Kill the writer before and after each boundary, including a partial continuous action. Lose an acknowledgment, duplicate a delivery, restore a backup and migrate under load. One acknowledged result, no missing asset, no duplicate custody or effect. |
| Rendering | Transform round trips, origin rebase, stable overlay selection, surface seams, tier changes, shader fallback, context loss, keyboard focus and disposal. Under stationary rebasing unexplained movement stays below one pixel. Quality changes produce identical authoritative traces. |
| Creator workflow | Import, validate, edit, hot-reload cosmetic assets, migrate data, detect incompatible content, inspect a failed schedule and export a deterministic reproducer. A numeric parameter change needs no kernel rebuild. |

Use generated property tests for rotations, translations, dimensions, resource budgets, event ties and graph construction. Seed bounded input generators for invalid but ordinary content. Check failure paths in the same CI as successful ones. Add a historical replay to the corpus for every regression that would change a player's outcome.

### 14.2 Local measurement plan

The following are workload hypotheses. Start with the available computer and record its actual characteristics. A suggested reference pair is an integrated-GPU desktop client at 1920 × 1080 and a separate eight-core host with 16 GB RAM. A combined host/client laptop result is useful when labeled as such. Benchmark at fixed tool versions, initial world and camera path. Use a warm-up, three independent runs and p50, p95, p99 and maxima. Preserve distributions, failure counts, build settings, OS, hardware and browser. Report memory high-water marks alongside average CPU.

| Workload | Initial target |
|---|---|
| Visible scene | 60 fps target, reduced tier at least 30 fps. Use 16.7 and 33.3 ms frame budgets. Establish draw-call and GPU allocation budgets from the measured device. |
| Editing and prediction | Two finite controls and a moving target. Warm edit-to-visible result under 50 ms p95. Long jobs cancel without starving live data or input. |
| Delivery | Initially aim for ≤12 MiB compressed until first interactive low-detail view, excluding optional profiles. Measure time to first useful control at a recorded bandwidth. Do not discard essential correctness to hit a download target. |
| Mixed authority | 32 connected actors, 2,000 quiet tracks, 24 active 32-component assemblies and 200 transient moving objects. 30-minute run. Aim for simulation p99 below 12 ms per 16.67 ms outer step. Measure total frontier lag including durable commit separately. |
| State and journal | Aim for routine 64 KiB/s average downstream per active observer. Record p99 queue age, keyframe refresh, bytes per event, database commit, write amplification, checkpoint time and replay throughput. |
| Worst locality | Force all actors and active assemblies into one contact group. Measure the saturation knee, safe admission ceiling and recovery under pressure. No missed contacts or silent time jumps. |
| Longevity | Run a four-hour churn and reconnect test, then an overnight soak before expanding capacity. Evidence must show bounded retained memory, stable handle and queue counts, successful checkpoint rotation and a fully reconciled ledger. |

The cost of the commit path counts. Require sustained frontier progress at real time with no growing backlog. Initial local service target is below 100 ms p99 frontier lag after warm-up. If durability misses it, profile short transactions, lock ordering, contention, disk and batch size. Bound any group commit period explicitly. A batch cannot acknowledge more than it has persisted. Do not turn off durability to meet a headline tick number.

### 14.3 Diagnostics and failure response

Instrument phase time, effective elapsed simulation time, solver fallbacks, trajectory invalidations, activation and retirement, candidate pairs, verified contacts, over-budget jobs, prediction correction, worker memory, queue age, bandwidth, database lag and journal growth. Use existing tracing, metrics and dashboard tools. Keep high-cardinality identities in restricted traces with retention limits, never global metric labels. Flight and replay data follow observation permissions. Exclude credentials and raw private state from routine logs.

| Failure signal | Automatic response | Evidence required before resuming |
|---|---|---|
| Falling client frame rate | Reduce visual cost and background work. Keep controls and known state usable. | Performance recovers without a physics change. |
| Slow subscriber | Coalesce replaceable state, bound bytes, disconnect and resynchronize as needed. | Correct baseline and receipt state restored. |
| Host saturation | Cancel optional forecasts and diagnostics, lower nonessential publication, reject additional joins or high-cost actions, signal lag. Use a coordinated pause if safety cannot be preserved. | No skipped boundary or different physical law. Queue drains and normal pacing returns. |
| Ill-conditioned solve | Shorten the valid interval or change to an approved fallback. Isolate at the last proven frontier if unresolved. | A saved trace and a verified alternate solve or corrected configuration. |
| Persistence or writer loss | Stop acknowledged effects. Fence the failed writer. Restore the last consistent cut. | Replay and conservation checks agree. Clients see an explicit gap or pause. |
| Manifest or schema mismatch | Reject negotiation or isolate the incompatible load. Preserve data. | A tested upgrade, previous compatible build or verified migration. |

Keep a local operator entry point for status, pause at barrier, snapshot, isolated replay and diagnostics. Destructive resets target disposable worlds only and require explicit selection. Use a real TLS endpoint outside loopback development, origin and session checks, standard authentication integrations, least-privilege DB roles and access-separated operator endpoints. Treat remote actions, imported assets, numerical ranges, clocks and content as untrusted. Bound work before allocation. Never package secrets into web builds, fixture archives or recordings.

### 14.4 Delivery and change management

CI builds minimal, full reference and web prediction profiles. Enforce formatting, lint, generated binding freshness, dependency direction, schema compatibility, pinned assets, public-manifest filtering, native and WebAssembly conformance, database migration and dual-client smoke tests. Run slow statistical comparisons, soak and device benchmarks separately. Do not claim hardware performance based only on software rendering.

Retain the launch command, manifests, migration path, exact native and browser builds, schema descriptors and replay inputs for each supported version. Practice recovery into a clean database. Roll back application code only when the saved state remains compatible. Restore to an isolated environment first if a migration cannot be reversed safely. Every release report lists passing gates, unverified targets, failed limits and the smallest reproducible case. Never ship a silent save reset.

<a id="iteration-speed"></a>

### 14.5 Iteration latency is an acceptance criterion

The relevant time is from saving a change or requesting a probe until a reliable, revision-matched verdict is available to the agent. Count file watching, dependency selection, compiler and linker work, process launch, test discovery, fixture materialization, waiting, simulation, readback and reporting. Report the first actionable failure and the complete result separately. Measure a change on every trial. A cached answer for identical inputs is a separate measurement.

**Proposed warm p95 objectives on the recorded development machine.** These are initial budgets for defined small probes. The first implementation must measure them. A large change or an arbitrary multi-hour workload cannot have a constant runtime. Keep time to the first useful check bounded, and charge additional cost to the actual affected work. Test with a warm filesystem, tools ready, correct previous build and any advertised persistent services already running. Also record first invocation, tool startup, cold build and cold restore separately.

| Actual edit and focused check | Initial p95 goal | Work that should stay out of this path |
|---|---:|---|
| One new input or scalar in a loaded small fixture, run to next event and check one value | 100 ms in a warm runner, 500 ms including a short command | Compiler, global discovery, DB, web server, graphics, loading unrelated content |
| Edit one small data definition, validate its direct composition and rerun ten short trials | 1 s | Rust or WASM compilation, rebuilding a content archive, opening the full universe |
| Edit a local TypeScript rule, UI binding or style and check a small projection in an already started test browser | 2 s | Native rebuild, public server, full page route crawl, whole-world restore |
| Edit one small Rust function body, compile, link and run one test in the owning crate | 3 s | Workspace-wide linking, bundled browser, simulation server, unrelated feature compilation |
| Change a camera, instrument or material scalar and verify one cached-asset view at a fixed instant with readback | 3 s | Re-exporting unrelated art, browser installation, all visual baselines |
| Edit shared computation and run a single worker conformance case including incremental WASM build | 8 s | Shipping optimization, full client bundling, deploying a remote build |
| Change an authority handler, verify one interaction and restore against warm disposable real dependencies | 10 s | Provisioning an entire stack or replaying a full season |
| Modify a public component interface or cross-system rule | First relevant compile diagnostic or completed representative assertion within 10 s | Waiting for every platform, full corpus and soak before presenting any evidence |

Do not pass a fast stale answer, a progress indicator or a cached unrelated test as a verdict. If the chosen tools miss a budget, publish the profile and optimize the dominant stage. Revisit the language or module boundary before accepting repeated slow edits. Replace a target only with a measured decision that preserves a responsive common path. Keep the missing gate visible until resolved.

**Exploit existing build tools.**

- Use ordinary Cargo packages oriented around real change boundaries. Keep incremental dev and test builds, filtered library tests and minimal feature selections. Benchmark small link units, debug information settings and a supported fast linker on the target machine. Pin dependency builds separately from frequently edited code where useful. Avoid global code generation, one all-feature test executable, generic type expansion across every module, and per-feature workspace lock contention. Use Cargo test filters or nextest if justified. A type check alone establishes no behavioral result.
- Keep stable math, low-level data and an explicit typed API beneath frequently changed game rules. Data changes use validation and re-instantiation. Source changes compile only the affected units. A browser prediction change must eventually run on the actual WASM target. A native-only fast test must identify that gap. Do not add a scripting VM, runtime dynamic linker or duplicate simulation in pursuit of a synthetic timing target.
- Use Vite module updates for browser code and maintain a prestarted browser with independent, short-lived Playwright contexts where measured useful. Wait for the exact requested build and scene revision. A shader change may invalidate materials. A camera change should never rebuild meshes. Content manifests index direct references. Reimport only changed sources and affected generated products. Prefer small actual assets or validated stand-ins per check. Never walk the entire art tree to run a unit test.
- Start with standard test processes. Amortize measured startup cost via batching, a watch invocation or a bounded warm process that retains immutable registries, prepared assets and baseline cuts. Every trial gets fresh mutable state, cursor, RNG streams, subscriptions, pending work and output directory. A code, schema or tool mismatch restarts affected processes. Keep an ordinary one-shot command as the reproducibility reference. Test after cancellation, reversal of test order and full process restart.
- Reuse a local PostgreSQL service for integration, isolating each run in a disposable database or schema. Keep a verified migrated template if setup dominates. Use real commits for restart, fencing and outbox tests. Use an in-memory adapter for pure decision tests. Never report one as proof of the other.
- Use a small reproducible cut before the condition of interest, a virtual clock and event-safe advancement. Reuse an earlier prefix only if the changed input could not have influenced it. A mass change at construction invalidates the derived trajectory even if the test asks about the final second. A late command can reuse the last compatible sealed prefix. Verify selected outcomes again from initial state.

**Open-ended checks.** An agent may write a one-off native test using public builders, import the browser fixture helpers, or pipe a short batch without editing a central registry. Normal project test filters must find a new test. Emit the exact test names executed. Zero matches is an error for a requested check. Support stop-on-failure, cancellation, named outputs and elapsed budgets. Directly invoke a new probe even before test impact information exists. Agents must not have to train a selector, launch a persistent service or request an infrastructure change to invent a check.

**Selection and freshness.** Use existing build graphs, importer manifests and explicit test ownership first. A thin task may compute reverse reachability through known dependencies. Persist no independent all-purpose build graph. Print why a unit ran, the input revision exercised and what remains unverified. New or deleted files, code generation, dynamic lookups or unknown edges expand the affected set conservatively. Always allow an explicit filter and an uncached rerun. A narrow run is labeled partial even if it passes.

For reusable artifacts include relevant source content, dirty and untracked inputs, selected transitive dependencies, generated schemas, toolchain and importer versions, flags, backend, feature set, content, seeds, time profile and numerical settings in identity. Include the display stack for visual baselines. Prefer tool-native fingerprints and immutable outputs with atomic publication. Avoid repository-wide hashes on each edit. Keep per-worktree mutable builds, ports and output paths isolated. A returning result must match the requested revision, worker generation and inputs. Cancel or mark superseded results. Never let a slower prior build turn a newer one green. Logs record hits, misses, fallback and invalidation reasons.

| Evidence level | Trigger and work |
|---|---|
| Focused | Every edit gets the smallest meaningful assertion. Return its result immediately, including on failure. Leave a cheap way to repeat it. |
| Affected | On demand and in parallel with continued iteration, run direct and downstream contracts, real adapters and changed profiles. A later edit can supersede obsolete work. Require completion against the merge revision. |
| Integrated | Run clean, pinned all-profile builds and real integration on the candidate. Compare selected warm results with fresh processes. Run representative replay, browser and backend checks before releasing. |
| Extended | Schedule capacity, long play, broad seed sweeps and fault campaigns independently. Tie every result to a revision and block release for relevant unresolved failures. |

**Prevent slow growth.** G01 records the reference machine. G02 records the first tiny loop. G03 measures a function edit and a data edit on the proposed stack. G04–G24 each add the smallest relevant timing probe with their capability. G25 reruns them on a full checkout and on scaled fixtures. G26 publishes both the fast path and the measured cost of complete verification.

1. Keep the target closure fixed. Compare a small project with one containing at least 10,000 additional unrelated definitions, 1,000 indexed asset references, 100 unrelated test groups and a separately stored dormant world. Increase the padded population tenfold for a scaling sweep. Use generated, labeled fixtures for volume plus representative actual assets for import tests. Repeat on the real growing game. Record total files and bytes touched, builds, tests discovered and executed, memory and waits. Store the index before warm trials. Report index maintenance separately and include it if on the critical path.
2. Run at least 50 distinct small edits per measured path after warm-up, including passes, introduced failures and repairs. Report p50, p95, max, misses and wrong answers. Use balanced ordering and the same runner configuration. Compare idle operation with three concurrent independent worktrees on supported hardware. Record contention and cap background jobs so a long sweep cannot monopolize the machine.
3. For a fixed small check aim for padded p95 ≤ small p95 × 1.25 + 50 ms and the absolute budget above. Fail unintended rebuilds or global scans even if the machine hides them. Separately grow the actual dependency closure and report how cost scales. Do not promise constant cost for a legitimate global edit.
4. Deliberately change one transitive dependency, delete or rename an input, switch features, cancel a run, inject a stale worker reply, alter a schema, and add a failing test. The focused result must either reflect the correct revision or explicitly reject it. Compare against an uncached clean run. Any false green blocks the build. Include cases where a local fix passes and a downstream test correctly fails.
5. Run a broad change spanning behavior, state, presentation and persistence. Demonstrate the new rule alone, then replay and wire compatibility, then the complete world. Stream early failures, total time and the exact tests still pending. Keep a saved minimal regression at the lowest level that can detect the bug.

<a id="chapter-15"></a>

## 15. Local execution plan

### 15.1 First working session

1. Find the intended project root, read local instructions and inspect version-control status. The handoff bundle is a design and conformance kit. Do not initialize a new repository inside an existing unrelated checkout or overwrite an existing agent guide. Use paths relative to the selected project. Work without production accounts or external services.
2. Inventory compiler, package manager, browser, hardware acceleration, available database, loopback ports and disk space. Record versions actually present. Run the supplied package checks and save the baseline. Keep generated output in ignored build or local data directories.
3. Give one integrator ownership of root manifests, lockfiles, schemas and cross-module version changes. Assign separate write scopes or worktrees. Publish the shared types, reference frames, event phases and a small fake clock before parallel feature work. Agree on a minimal reproducible command for every work package.
4. Time an atomic edit from the start. Require the small native path to stay independent of asset import and the web build. Run the default compatibility probes. Build the timer-only composition first. Bring up the independent mechanisms and trajectory paths in parallel after their shared dependencies are ready. Connect the forecast worker, then persistence and two clients. Avoid starting with the asset catalogue, campaign, menus or a fleet of servers.
5. At each merge present the smallest runnable example, tests, metrics, changed contracts and known gaps. Mark work complete only after an independent reviewer can reproduce the proof. Use the same ordering in a single-agent run.

### 15.2 Commands the implementation should expose

These are target interfaces for the local implementation. The [README](README.md) lists the commands available in this checkout. Use existing repository tooling and thin Cargo aliases or package scripts for the following tasks. Avoid adding a new build system. Commands must work from a clean checkout with documented prerequisites, return a failing exit code on a failed gate and keep local state separate from fixtures.

| Task | Required behavior |
|---|---|
| `describe` | List available profiles, typed inputs, units, writable fields, examples, observations and target support from registrations. |
| `check` | Run a named test or ad hoc probe independently, or explain the downstream selection for a change. Return the revision, test count, elapsed time, coverage and first failure. Fail empty filters. |
| `sweep` | Compare paired variations with one startup, optional prefix reuse and explicit budgets. Retain failing and inconclusive inputs. |
| `capture` | Execute one visual fixture and return a revision-matched image, numeric evidence and diagnostics. |
| `bench-edit` | Run the atomic edit matrix in §14.5, check stale replies and compare the small project with the padded one. |
| `doctor` | Report versions, target support, browser capabilities, DB reachability, free ports and relevant optional features without printing secrets. |
| `build` | Compile locked native and WASM targets, generated bindings, selected feature profiles and web assets. |
| `dev` | Start a disposable loopback world with a named seed, host and browser UI. Print the exact local URLs, persistence location and shutdown procedure. Support a second session. |
| `run-scenario` | Accept profile, seed, command trace, time driver, stop time and output directory. Produce structured results, event cursor, measurements and versions. |
| `replay-diff` | Restore at a requested cut, compare traces and report the earliest inconsistent cause and associated state. |
| `test` | Run fast unit, property, component removal, numeric and cross-target checks with a selectable filter. |
| `test-integration` | Use disposable PostgreSQL, two clients, fault injection, authority handoff and recovery. |
| `bench` | Execute a named workload with recorded settings, warm-up, distributions and a machine-readable pass report. |
| `pack` | Validate and compile authored content. Emit public and restricted manifests separately. |
| `snapshot / restore` | Create a consistent cut and verify a restore into a distinct test world before changing production data. |

### 15.3 Work packages and dependencies

Gate numbers describe integration maturity. An agent may begin an independent package when the named dependencies pass. The kit includes the same graph in `work/packages.json`. Owner names denote workstreams. One agent may own several. The required proof in every row includes an independent fast check and the integration evidence appropriate to the change.

| ID | Gate | Owner | Needs | Work and evidence required |
|---|---:|---|---|---|
| G01 | 0 | Integration | — | **Local baseline.** Inspect workspace, toolchain, licenses and device targets. Pin a clean minimum build, logging and a local doctor command. Record machine, cold start, edit timings, exclusions and decision log. |
| G02 | 0 | Verification | G01 | **Reusable test driver.** Create a one-command probe, machine-readable evidence, typed fixture builder and a timing baseline. Feed a timer trace to minimal native and worker runners. Keep expected values separate. |
| G03 | 0 | Integration | G01 | **Library evaluation.** Probe standalone ECS, Rapier f64, WASM, bindings and a Babylon GLB scene. Time real edits including native linking and a worker update. Compare a challenger only if justified by §1.4. Record what to adopt, adapt or reject. |
| G04 | 1 | Runtime | G02, G03 | **Identity and modules.** Prove ordered system sets, stable IDs, composition validation, schema discovery, optional capabilities, fresh world and canonical state without rendering or spatial libraries. |
| G05 | 1 | Chronology | G04 | **Time and event engine.** Run virtual and paced clocks, exact substep edges, event ties, cancellations, dirty dependencies and shuffled pure jobs. Preserve one history and expose bounded stepping to new tests. |
| G06 | 1 | Storage | G04 | **Memory cuts.** Snapshot and restore typed components, pending actions, versions and links using an in-memory commit implementation. Prove branch isolation, efficient cut reuse and the first replay difference. |
| G07 | 1 | Client | G03, G04 | **Observation bridge.** Render generated observations from a worker, send typed intents, interrupt a forecast and recover a stale baseline. No dependence on any particular game action. |
| G08 | 2 | Spatial | G04 | **Frames and queries.** Round-trip inertial, translated and rotating states, camera rebases, geometry transforms and frame-tagged units in the same fixture. |
| G09 | 2 | Dynamics | G05, G08 | **Motion providers.** Exercise conic, finite and numerical motion, provider fallback, field sampling and conservative error. Use independent truth and interchangeable examples. |
| G10 | 2 | Contact | G05, G08 | **Rigid bodies and constraints.** Run a mechanism with sensors and actuators using Rapier alone. Verify CCD, joints, energy accounting and restoration with orbit support absent. |
| G11 | 2 | Encounter | G09, G10 | **Motion handoff.** Quiet and active transitions, swept intervals, moving guards, multiple candidates, early stop and invalidation agree with exhaustive small cases. |
| G12 | 2 | Verification | G06, G07, G09 | **Prediction and replay.** Run a passive viewer and a private control branch. Prove native/worker agreement, observation filtering, prefix invalidation and no live mutations. Support a paired batch of typed edits. |
| G13 | 3 | Topology | G08, G10 | **Assemblies and ports.** Attach, split, rejoin and damage a moving compound. Preserve identity, full inertia, momentum and contact history across topology changes. |
| G14 | 3 | Resources | G05, G06 | **Generic resource networks.** Prove independent typed flows, simultaneous demand, partition, saturation, residual conservation, restart and optional control coupling. |
| G15 | 3 | Environment | G09, G10, G14 | **Fields and boundaries.** Implement replaceable force, heat and terrain providers. Test a moving boundary, seam, changing exposure, thermal soak and threshold timing. |
| G16 | 3 | Content | G07, G08 | **Automated asset workflow.** Import, validate, inspect, modify and version a GLB and data-only assemblies without editor clicks. Prove selective refresh. Diagnose missing connectors, invalid metadata and migrations. |
| G17 | 3 | Client | G12, G13, G15, G16 | **Spatial presentation.** Select local to astronomical views, precision and overlays. Verify reduced settings, stale data, context loss, tool disposal and stable input. Produce a one-command revision-matched capture. |
| G18 | 4 | Storage | G05, G06 | **Durable state.** Use real local PostgreSQL, serialized commands, writer fencing, conditional journal commits, outbox, versioned cuts and recovery through a partial action. |
| G19 | 4 | Network | G05, G07 | **Authority and transport.** Two distinct sessions, actor capabilities, time windows, typed controls, protocol negotiation, bounded queues, permissions and fresh resume after suspension. |
| G20 | 4 | Integration | G11, G12, G18, G19 | **Persistent interaction.** Two users affect one evolving object. Test stale requests, disconnect, restart during active input and one causally consistent recorder. Repeat with a different policy module. |
| G21 | 5 | Services | G13, G14, G18 | **Transfers and processes.** Conserve quantities, asset versions, work, custody and reservations. Crash contested multi-object operations, expire obligations and reconcile once. |
| G22 | 5 | World | G11, G15, G16, G18 | **Procedural regions.** Versioned generation with deterministic seams, streamed residency, dormant evolution and simultaneous first access. Verify multi-body transitions and occlusion. |
| G23 | 5 | Observation | G12, G19, G22 | **Signals and autonomous actors.** A sensor and an autonomous controller use the same permitted projections and actions as other actors. No hidden state leaks. Preserve replay across budget limits. |
| G24 | 5 | Storage | G20, G21, G22 | **Second authority domain.** A moving assembly crosses domain custody once. Delay admission, kill each writer, duplicate the notification and exercise incompatible versions. Preserve state and time. |
| G25 | 6 | Verification | G17, G20, G21, G22, G23, G24 | **Independent compositions and capacity.** Run removal checks, alternate consumers and a complete combined world. Measure hardware, overload, browser and recovery limits. Prove §14.5 latency under growth, parallel edits and stale-result rejection. |
| G26 | 6 | Operations | G25 | **Local release.** Clean checkout to working local world with documented commands. Exercise migration, backup, clean restore, trace analysis, long run and rollback. Reproduce focused checks and publish edit budgets, tagged versions and measured limitations. |

### 15.4 Definition of done

A work package includes one command to check an atomic edit, the observed time and tested revision, the broader proof required before merge, unit and failure tests, version impact, measurements where applicable and a short record of what remains unsupported. A complete foundation can boot headlessly, run at least three materially different compositions with feature removal, reproduce a durable two-client interaction, render and profile real assets, and accept a new component plus a new authoring tool without editing unrelated frameworks.

The final review should answer the following questions with saved evidence.

- Can a fresh agent discover a feature, add an unanticipated assertion and reproduce a failure without a prior chat, editor or full checkout rebuild?
- Does a small edit still run within its budget as the rest of the game grows? Can two agents work at once without stale answers or shared state?
- Can an agent add a new assembly and environment using existing authoring tools and data alone?
- Can an engineer add a new interaction by registering a component, rule, observation and inspector without changing the chronology or protocol envelope?
- Can the same state be sampled, forecast, executed, disconnected, restored and audited without conflicting ownership?
- Can the team prove where its measured scale and precision limits are and degrade safely?
- Which upstream projects do the work, which adapters are maintained locally, and what evidence justified any custom algorithm?

<a id="chapter-16"></a>

## 16. Decisions, references and open measurements

### 16.1 Decisions to carry forward

| Decision | Current stance | Reopen when |
|---|---|---|
| Developer interface | Files, direct test APIs and thin commands, with bounded revision-matched feedback. | The measured edit paths in §14.5 miss their budgets or diagnostics require a manual session. |
| Engine branch | Upstream libraries and project plugins. No vendor engine fork. | A minimal reproducible blocker survives the escalation in §1.4. |
| Client | Babylon.js browser baseline with shared Rust prediction. | Another stack wins the same device, content and automated iteration tests. |
| Authority | One native host with ordered domains and transactional storage. | Measured queueing or resource saturation persists after profiling and local optimization. |
| Physics | Provider-owned motion, continuous protection between updates, deterministic execution profile. | An independent reference exposes a gap in accuracy, continuity or feasible throughput. |
| Time | Private forecasts and explicit shared execution. | A proposed live travel mechanic passes interruption, economic and fairness tests without violating chronology. |
| Scope | Reusable capabilities first. Game systems are consumers. | A second consumer demonstrates a missing boundary or shared abstraction. |

Unresolved experiments include native and browser dependency compatibility, automated iteration latency, large-world rendering accuracy on the target GPU, cost of durable commits, safe operating density, high-fidelity simultaneous contacts and extended forecast horizons. No benchmark or engine comparison has been run on the receiving team's computer. Label rejected candidates and unmeasured alternatives fairly.

### 16.2 Primary engineering references

These are starting points for the local technology decisions. Pin the exact version used by the implementation and retain its corresponding documentation. Verify licensing and current distribution terms before committing to a proprietary source change.

- [Cargo profiles](https://doc.rust-lang.org/cargo/reference/profiles.html), [filtered Cargo tests](https://doc.rust-lang.org/cargo/commands/cargo-test.html), [nextest filters](https://nexte.st/docs/filtersets/), [Vite updates](https://vite.dev/guide/features.html), [Playwright contexts](https://playwright.dev/docs/browser-contexts) and [Unity batch mode](https://docs.unity.com/en-us/engine/6000.0/manual/unity-editor/command-line-arguments/editor).
- [Unity Web technical limits](https://docs.unity.com/en-us/engine/6000.6/manual/platform-specific/webgl/intro/technical-overview), [Unity dedicated server](https://docs.unity3d.com/6000.0/Documentation/Manual/dedicated-server-introduction.html) and [Unity source plans](https://unity.com/products/source-code).
- [Epic UE 5.9 announcement](https://www.unrealengine.com/news/unreal-engine-5-9-is-now-available), [release notes](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes?application_version=5.9), [source builds](https://dev.epicgames.com/documentation/unreal-engine/downloading-source-code-in-unreal-engine) and [Pixel Streaming](https://dev.epicgames.com/documentation/unreal-engine/overview-of-pixel-streaming-in-unreal-engine).
- [Godot web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html), [Babylon capabilities](https://www.babylonjs.com/specifications/), [Bevy ECS](https://docs.rs/bevy_ecs/latest/bevy_ecs/), [Bevy plugin lifecycle](https://docs.rs/bevy_app/latest/bevy_app/trait.Plugin.html) and [Lightyear](https://docs.rs/lightyear/latest/lightyear/).
- [Rapier precision and features](https://rapier.rs/docs/user_guides/rust/getting_started/), [Rapier determinism](https://rapier.rs/docs/user_guides/rust/determinism/), [petgraph](https://docs.rs/petgraph/latest/petgraph/), [universal-variable candidate](https://docs.rs/simbiguity-orbits/latest/simbiguity_orbits/kepler/fn.propagate_universal.html), [NASA NAIF two-body reference](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/prop2b_c.html) and [SciPy integration](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html).
- [NASA rocket thrust](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/rocket-thrust-equation/) and [stagnation heating](https://ntrs.nasa.gov/citations/19720003329). The compact world and tunable game models require independent calibration.
- [Rust WASM target](https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html), [wasm-bindgen](https://docs.rs/wasm-bindgen/latest/wasm_bindgen/), [worker transfers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects), [page lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) and [browser WebSocket buffering](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket).
- [Protocol Buffers evolution](https://protobuf.dev/programming-guides/proto3/), [JSON mapping](https://protobuf.dev/programming-guides/json/), [serialization and canonicalization](https://protobuf.dev/programming-guides/serialization-not-canonical/), [Buf compatibility checks](https://buf.build/docs/breaking/) and [OWASP WebSocket guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).
- [Proptest](https://docs.rs/proptest/latest/proptest/), [Criterion](https://docs.rs/criterion/latest/criterion/) and [Playwright](https://playwright.dev/docs/intro).
