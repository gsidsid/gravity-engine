# Extend Gravity Engine

Choose the smallest place that can own the change. Keep rules such as launch fees, sponsorship and weapon access in a profile or optional module.

| Change | Start with |
| --- | --- |
| Ship, mission or input data | [Workshop and replay](experiments.md) · [Authored assets](adding-assets.md) |
| A new observation, operation or saved component | [Working Bevy plugin](adding-a-module.md) · [Save upgrades](plugin-upgrades.md) |
| A new simulation rule | [State that changes with time](new-module.md#change-state-as-time-passes) · [Minimal model](../crates/runtime/tests/engine.rs) · [Authority adapter](../crates/authority/tests/pump.rs) |
| Reusable physics or service | [Module map](README.md) · [A composition with a ledger](../crates/berthing/src/authority.rs) |
| A client feature | [SDK](../apps/host/sdk) · [Worker](../apps/worker) · [Browser](../apps/web/README.md) |

**Choose a host.** A `gravity-composition` plugin can run in a scenario, [a persistent multiplayer world](hosted-worlds.md) or [a host you write](standalone-composition.md). The fleet server uses a `Model` from `gravity-authority`. Change [fleet](../crates/fleet) to extend its flight rules, or wrap a different simulation in its own model as [berthing](../crates/berthing/src/authority.rs) does.

## Register a headless scenario

1. Give an existing package a Cargo binary or example. Read a bounded JSON file from the first argument. The launcher accepts a fixture or stdin and stages a private copy. Write one JSON report to stdout and diagnostics to stderr. Reject invalid data before it changes state. See the [berthing package](../crates/berthing).
2. Copy [berthing.toml](../profiles/berthing.toml) to `profiles/<name>.toml`. Set the package, target, features, fixture and guide. List editable fields, units, observations and the event field. Keep authored inputs in `examples/<name>/`.
3. Run `python3 -m tools.profile_audit`, then `./gravity describe --profile <name>` and `./gravity run-scenario --profile <name>`. Test the default fixture, a refused command and a restored run. Confirm the expected state and event order.

## Add a package

Run `python3 -m tools.scaffold new NAME --summary "..."` to [generate a working package](new-module.md) and its registrations. For manual changes, follow the same steps the generator uses.

Put a library under `crates/` with a unique `gravity-<name>` package name. The workspace discovers it automatically. Register application packages explicitly in [Cargo.toml](../Cargo.toml). Keep adapters optional, reuse workspace dependencies and review the lockfile change.

Keep simulation time explicit. Persist stable IDs and versioned data. Restore derived handles on load. Let the host commit commands and expose only authorized observations. Validate conservation and replay across any new boundary.

Add the package to the [module map](README.md), [work package links](../tools/coverage/coverage_map.json), [verification recipes](../tools/validation/suite.py) and [source inputs](../tools/coverage/coverage_sources.py) when fixtures live outside the package. Run the focused check and inspect downstream impact.

```sh
./gravity check -p flight --target-test continuity
./gravity check --affected crates/flight/src/lib.rs
python3 tools/validation/suite.py --module flight --run
```

Substitute your module and test names. The affected command previews scope. Run the selected consumers before handoff.
