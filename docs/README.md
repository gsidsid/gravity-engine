# Module map

Start at the behavior you want to change. Each link opens its owning package. Use `./gravity describe --module flight` for dependencies and `python3 tools/validation/suite.py --module flight --run` for a focused check. Substitute any module name below.

| Capability | Owners and responsibilities |
| --- | --- |
| Simulation | [runtime](../crates/runtime) orders time, events and saved state. [timers](../crates/timers) is the smallest reference model. [composition](../crates/composition) registers Bevy plugins, schemas and access rules. |
| Authority | [authority](../crates/authority) admits commands and advances a domain. [store](../crates/store) commits state and recovers it in PostgreSQL. [transport](../crates/transport) defines session messages. [foresight](../crates/foresight) predicts what a pilot's client already knows. [hosted](../crates/hosted) runs plugins as a multiplayer world. |
| Flight | [spatial](../crates/spatial) transforms reference frames. [dynamics](../crates/dynamics) propagates trajectories, with optional [perturbing forces and eclipses](perturbations.md) and [bodies that are not round](irregular-bodies.md). [flight](../crates/flight) executes finite burns. [travel](../crates/travel) maps time for isolated coasts. |
| Collision and structure | [contact](../crates/contact) adapts Rapier. [assembly](../crates/assembly) models welded parts. [mechanisms](../crates/mechanisms) resolves moving structures and failures. [effects](../crates/effects) applies localized impacts. |
| Physical systems | [networks](../crates/networks) allocates flows. [conversion](../crates/conversion) buffers and transforms resources. [environment](../crates/environment) models exposure. [aero](../crates/aero) handles atmospheric flight and surfaces. |
| Shared simulation | [fleet](../crates/fleet) connects vehicles, sensors and leases. [coupling](../crates/coupling) coordinates hardware with motion. [custody](../crates/custody) transfers ownership across domains. |
| World and perception | [cosmos](../crates/cosmos) generates systems, charts and transitions. [regions](../crates/regions) supplies terrain and scoped observations. [forecast](../crates/forecast) predicts from private inputs. |
| Control | [guidance](../crates/guidance) plans from permitted observations. [avionics](../crates/avionics) controls attitude and actuators. [interception](../crates/interception) tests pursuit against physical outcomes. |
| Commerce | [processes](../crates/processes) tracks stock, reservations and work. [exchange](../crates/exchange) clears orders and freight. [berthing](../crates/berthing) connects arrival physics to settlement. |
| Authoring | [content](../crates/content) builds versioned data. [workshop](../crates/workshop) compiles ships. [experiment](../crates/experiment) branches and compares private trials. |
| Native applications | [lab](../apps/lab) composes headless probes. [host](../apps/host) runs the relay and supplies the client SDK. [universe](../apps/universe) hosts persistent multiplayer flight. |
| Browser | [worker](../apps/worker) runs shared Rust simulation in WebAssembly. [web](../apps/web) presents results with Babylon.js and React. |

## Guides and worked examples

| Goal | Start here |
| --- | --- |
| Extend the engine | [Choose a layer](extension.md) · [Use a standalone crate](standalone-composition.md) · [Add a plugin](adding-a-module.md) · [Generate a module](new-module.md) · [Run plugins in a world](hosted-worlds.md) · [Upgrade saves](plugin-upgrades.md) · [Check profiles](profile-audit.md) |
| Author a ship | [Shipyard catalog](shipyard-catalog.md) · [Import a GLB](adding-assets.md) · [Change a catalog](manifest-transitions.md) · [Chain converters](conversion-chains.md) |
| Fly and replay | [Sandbox](sandbox.md) · [Headless burn](experiments.md) · [Fly step by step](agent-session.md) · [Command timing](command-edges.md) · [Surface flight](surface.md) · [Ship aerodynamics, design](design/aerodynamics.md) · [Mechanical breakup](mechanisms.md) · [Ship damage, design](design/damage.md) · [Debrief](debrief.md) |
| Explore a system | [Generate a chart](cosmos.md) · [Make a star system](star-systems.md) · [Fly through belts and rings](debris.md) · [Plan a transfer](travel-cadence.md) · [Find transfer windows](transfer-windows.md) · [Control a craft](avionics.md) · [Share observations](recipient-views.md) · [Forecast limits](forecast-horizons.md) · [Delayed signals](delayed-signals.md) |
| Deliver cargo | [Markets](../examples/markets/README.md) · [Haul quotes](quotes.md) · [Launch costs](market-study.md) · [Dock and settle](berthing.md) · [Transfer custody](custody.md) |
| Model game rules | [Objectives](objectives.md) · [Sponsorship](sponsorship.md) · [Schedule encounters](director.md) · [Dispatch responders](response.md) |
| Operate a world | [Persistent flight](worlds.md) · [Run on a server](deploy.md) · [Use a managed database](database.md) · [Upgrade a world](world-upgrades.md) · [Limit crowds](crowding.md) · [Wear ships down](ship-damage.md) · [Regions with their own clocks](design/regions.md) · [Assign work](tasks.md) · [Work in the cloud](cloud.md) · [Verify coverage](verification.md) · [Check dependencies](dependencies.md) |
| Check the physics | [Flight contract](../examples/orbital/Flight-Contract.md) · [Reference model](../examples/orbital/reference/README.md) · [Error bounds](physics-verification.md) · [Perturbations and eclipses](perturbations.md) · [Frame precision](frame-precision.md) |
| Review past builds | [Engineering decisions](../architecture/decisions.md) · [Recorded evidence](../evidence/README.md) |
