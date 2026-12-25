# Gravity Engine

A headless Rust engine for persistent, multiplayer space simulations. Build a vehicle, submit a flight plan, advance a world, then inspect or replay the result. The same workspace supplies a native host, a WebAssembly worker and an optional browser client.

[Module map](docs/README.md) · [Extend the engine](docs/extension.md) · [Verification](docs/verification.md) · [Agent kickoff](SWARM.md) · [Design specification](Gravity-Engine-Spec-v1.0.md)

[![Fly Kestrel in the orbital sandbox](evidence/sandbox/flight.jpg)](docs/sandbox.md)

**[Try the sandbox](docs/sandbox.md)** with `./gravity sandbox --open` after [client setup](CONTRIBUTING.md). Swap hardware, plan a burn and fly a rescue with the Rust worker. No account or server world required.

## Run a flight

Use Python 3.11+, Rust 1.90 with Cargo, and a native linker on macOS or Linux. Run from this directory. The first run compiles the selected packages.

```sh
./gravity describe --module flight
./gravity check -p flight --target-test continuity
./gravity run-scenario --profile berthing examples/deadweight/port-run.json
```

The [freight example](docs/berthing.md) loads cargo, rejects premature docking, continues a burn after disconnect, approaches a moving berth and settles payment. The pilot finishes with 9,400,700 mg of fuel and 55,783,800 microcredits. Change the destination's closing-speed limit to `0.001` in a copy to see a missed capture.

## Choose a workflow

| Goal | Start here |
| --- | --- |
| See every module and profile in one line each | `./gravity describe` · [Module map](docs/README.md) |
| Build or change a ship | [Workshop](docs/experiments.md#inspect-a-design) |
| Save, restore and compare a flight | [Orbital experiments](docs/experiments.md#save-a-flight-in-progress) |
| Start a persistent authority | [Local worlds](docs/worlds.md) |
| Add a package, behavior or asset | [Generate a module](docs/new-module.md) · [Plugin example](docs/adding-a-module.md) · [Asset guide](docs/adding-assets.md) |
| See current checks, add requirements or assign tasks | `./gravity desk --open` · [Desk guide](tools/coverage/README.md) |
| Build clients and run CI locally | [Setup and checks](CONTRIBUTING.md) |

## Scope

The [runtime](crates/runtime) owns time and replay. Optional packages add physics, engineering, commerce and online authority. The host decides which commands commit and what each client can observe. The browser draws projections and runs private forecasts.

The orbital sandbox is a Gravity Engine demo. Development of a separate game has not started. The [example application](profiles/Example-Application.md) maps possible future game features to engine capabilities. The [26 work packages](work/packages.json) define broader acceptance criteria. A passing module check covers the exercised behavior. Public deployment, sustained player capacity and a complete game campaign have separate requirements.

Worlds, pilot credentials, notes and assignments stay local. Keep [asset credits](apps/web/public/credits.txt) with the client.

## License

[Apache License 2.0](LICENSE). Bundled third-party software and imagery keep their own terms. See [NOTICE](NOTICE). Report vulnerabilities as described in [SECURITY.md](SECURITY.md).
