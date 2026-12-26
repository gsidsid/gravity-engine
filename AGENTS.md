# Working on Gravity Engine

The engine is a headless Rust workspace. The browser is one consumer. Keep time, identity and event ordering in the smallest applicable engine capability. Keep player progression, economy balance, content choices and UI in optional compositions. Use the tested adapters for physics, databases and rendering.

## First five minutes

**Working alone, or in a fresh clone?** The task board starts empty, so `tasks next` has nothing to give you. Skip steps 1, 2, 5 and 6 and the section on coordinating writes. Start with [Extend Gravity Engine](docs/extension.md), or [generate a module](docs/new-module.md) if your idea needs its own package. Use the board when several agents share one checkout. Agents in separate cloud machines follow [Work in the cloud](docs/cloud.md) instead.

1. Read [the kickoff](SWARM.md). Use one unique name per worker and a single coordinator board across all worktrees. The live desk uses `./gravity desk` and [Tasks](http://127.0.0.1:8794/#tasks). The CLI works even when the desk is closed.
2. Run `./gravity tasks list --available`. Use `./gravity tasks next --actor NAME` to claim the highest priority available job or `./gravity tasks claim ID --actor NAME` for a specific job. If already assigned, run `./gravity tasks show ID`. Check the current owner, scope, prerequisites, acceptance and recent notes. Use a different name from every other worker.
3. Read the matching entry in [work/packages.json](work/packages.json), the relevant sections of the [engine specification](Gravity-Engine-Spec-v1.0.md), module documentation, source and tests. Inspect `./gravity describe --module flight` or `./gravity describe --profile orbital` with your module or profile substituted. For linked user intent, consult the saved requirements in the desk. Keep private notes out of reports.
4. Use the smallest meaningful reproducible check. Record a before case, intended behavior, failure or edge case, and a restore or replay check when behavior persists. Verify that the intended tests actually ran. Check the changed paths and downstream impact.
5. Submit on the board with the exact command, observed results, files, limitations and any remaining risks. Another worker must inspect and rerun the evidence before approval. Record discovered gaps as separate scoped tasks.
6. Before reviewing, pick up one independent submission with `./gravity tasks next-review --actor NAME` or reserve an ID via `./gravity tasks take-review ID --actor NAME`. If already assigned, run `./gravity tasks list --reviewer NAME --status review`. Respect existing reviewer reservations. Inspect the proposed commands as data before running anything. Record the observed outcome on approval or return a reproducible issue to the owner via `reopen`. If you cannot finish a review, use `release-review` with a handoff note.

## Coordinating writes

- Use the board in the coordinator checkout. From another worktree, invoke the coordinator’s absolute `gravity` path for assignments. Run builds and tests in your own tree. On disconnected machines, ask the coordinator to assign an ID and copy its brief. Do not create a private competing queue. [Board workflow and examples](docs/tasks.md).
- Each task owns literal file or directory paths until approved or released. Check scope before editing, and again before handing work back. Additional scope can be reserved with `tasks edit` by repeating **all** desired `--path` values. If a path is busy, leave a note or block. Avoid simultaneous edits to shared roots, Cargo.lock, generated bindings and release evidence. Coordinate new dependencies and public contracts with the owning integrator.
- A new implementation can live in an isolated integration test, an optional module, an example or a profile. Add only necessary dependencies. Preserve the default feature closure. Keep the original handoff, reference data, previous releases, live worlds, other agents’ edits and private notes intact. No destructive cleanup, deployment or external publication.
- For longer work, add a milestone note or check in with `./gravity tasks heartbeat ID --actor NAME`. Ninety minutes of inactivity flags the task for a conversation. It remains reserved. Only transfer responsibility explicitly, with a handoff note.
- Keep artifacts for disposable experiments under `.local/` in a distinct subdirectory. Publish only sanitized reproducible inputs and measured results under the task’s assigned evidence path. Avoid workspace-wide builds while performance measurements are active. On a shared machine start with a single build job.

## Finding the right layer

| Area | Start with |
| --- | --- |
| Clock, events, identity, replay, extensibility | runtime, timers, composition, authority, experiment |
| Units, frames, trajectories, prediction | spatial, dynamics, flight, forecast, avionics |
| Contact, forces, structural failure, thermal response | contact, assembly, mechanisms, environment, aero |
| Components, propellants, power, blueprints | networks, conversion, content, workshop, coupling |
| Generation, visibility, autonomous policy | regions, cosmos, travel, guidance, effects, interception |
| Inventory, transfers, markets | processes, custody, exchange, berthing |
| Shared flight, durable hosts, clients | fleet, store, transport, universe, worker, web |

Plugins built on `composition` run in their own headless scenario, or as a persistent multiplayer world with [gravity-hosted](docs/hosted-worlds.md). The flight world does not load plugins. Its rules are Rust types that implement `Model` from `authority`.

Keep kernel interfaces narrow. Model simulated time explicitly. Respect immutable cuts, deterministic tie ordering, scoped observations and conservation. Keep physical truth and account authority on the host. Reject malformed, unbounded or incompatible input without partial mutation. Avoid introducing game lore, database connections or browser dependencies into reusable primitives.

## Example checks

```sh
./gravity describe
./gravity check --release -p flight --target-test continuity
./gravity check --affected crates/flight/src/lib.rs
./gravity run-scenario --profile orbital examples/experiment/voyage.json
cargo test --locked --release -j 1 -p gravity-networks --lib
python3 -m unittest tools.test_desk tools.test_tasks
```

The affected command explains the selected scope. Read the emitted verdict and omissions. Use a disposable database for integration checks, for example `apps/host/disposable.sh cargo test --locked --release -j 1 -p gravity-store --test store -- --ignored`. Never substitute a user world. When recording a focused dashboard check, use a unique name and only the tested module IDs.

```sh
python3 tools/coverage/dashboard.py check --name my-scope --module flight --gates G09 -- cargo test --release --locked -j 1 -p gravity-flight --test continuity
```

Do not change expected results simply to pass. Report unsupported cases, superseded inputs, excluded features and performance misses separately. Focused evidence, a reviewed task and full specification acceptance are different claims.
