# Local authority and shared power relay

Run commands from the Gravity Engine repository root. The Rust host needs the pinned workspace toolchain, protoc (tested with 25.3) and PostgreSQL server tools in PATH (tested with Homebrew 16.8). The browser bindings use Node 24 and npm.

```sh
npm ci --prefix apps/host
apps/host/check-bindings.sh
cargo test --locked -p gravity-host --lib relay::tests::simultaneous_loss_precedes_guard -- --exact
cargo test --locked -p gravity-host --features flight-contract-test --test flight_wire
apps/host/disposable.sh cargo test --locked -p gravity-host --test online -- --ignored --nocapture
apps/host/disposable.sh cargo run --locked -p gravity-host -- --seed 17
```

With the web app running at http://127.0.0.1:5173, open `/?online=alpha` and `/?online=beta` separately. Claim the relay in the first tab, run it, and drain the store in the other tab during the first two seconds. Each session can inspect its own status. The browser can reconnect after a lost reply. A second session for one actor supersedes the earlier session. The optional `--protected` policy requires a lease for the drain action as well. Clients with the observer grant receive only the public view.

A full run spends 8,000 of 10,000 units over four seconds. A drain removes 5,000 units when available. A drain at ignition wins over the guard. A drain after the start can interrupt the run exactly 2.5 seconds after ignition. Disconnect releases the lease and retains admitted work. The server clock uses the runtime's 60 Hz boundaries and integer microseconds starting above 2^53. State accounting uses integer milliunits. Distinct manual samples control the displayed analog output independently of scheduled work. A watchdog returns it to zero. The first sample on a fresh lease or after expiry must be neutral.

The launcher creates a private Unix socket and temporary PostgreSQL cluster. It prints the directory on startup and removes it on exit. Stop with Ctrl+C. No local default database or Docker service is required. Loopback development binds 127.0.0.1 on port 8765. Only the two allowlisted port 5173 origins receive development grants. These ten-second single-use grants select local test actors. The adapter has no production user authentication, TLS endpoint or Internet deployment support.

## Back up and replay

An isolated archive drill creates a world with one second of an ongoing four-second operation. These commands require a new file path and restore into another empty disposable database. Use only trusted private archives.

```sh
mkdir -p .local
apps/host/disposable.sh apps/host/archive.sh snapshot .local/relay.dump 17
apps/host/disposable.sh apps/host/archive.sh restore .local/relay.dump 17
```

To archive an active development cluster, replace the final directory below with the exact directory printed at startup. The archive includes **all** seeds in that cluster, private journal and receipt fields. The seed selects the world to check. Restore verifies the shared policy in isolation, then exits and discards the test cluster.

```sh
apps/host/archive.sh snapshot .local/live.dump 17 /tmp/gravity.XXXXXXXX
```

The versioned journal saves a complete state check per tick and installs an immutable snapshot every 1,800 ticks. Recovery checks the manifest and checkpoint, replays sealed inputs, verifies every state and receipt in the tail, then records a host pause and clears leases. The writer conditions every head update on its fence, prior cursor and time. A serializable transaction persists the head, journal, command receipts, checkpoint and outbox. The recorder consumes each public event once. Control identity is per lease. Durable command identity is per world, actor and ID, with normalized payload equality independent of websocket metadata. Ambiguous outcomes require reconnect and retry under the original ID.

## Boundary and evidence

- `relay.proto` describes a bounded binary envelope and the relay payloads. Rebuild TypeScript with `npm run generate --prefix apps/host`. Rust bindings regenerate via prost-build. The optional flight IDL is confined to `tests/flight` and `flight-contract-test`. Its test uses Node 24's experimental transform-types flag on generated TypeScript. Regenerate with `npm run generate:flight --prefix apps/host`.
- The local host uses Axum 0.8.9, Tokio 1.55.0 and tracing 0.1.45 (MIT), prost 0.14.6 (Apache-2.0), SQLx 0.8.6 and uuid 1.30.0 (MIT or Apache-2.0), and @bufbuild/protobuf 2.17.0 (Apache-2.0 and BSD-3-Clause). The workspace lock and host package lock record transitive versions. Reevaluate on a browser protocol change or measured backpressure. Lightyear 0.25.5 was considered at the dependency and API level for Bevy 0.17. Its ECS replication, prediction and message APIs would still need adaptation to the generated TypeScript client and durable clock. This small apparatus uses full authorized keyframes at 20 Hz plus committed changes. No Lightyear benchmark was run.
- `tests/online.rs` starts loopback processes, forcibly kills a writer after a drain during active work, reconnects independent sessions, retries the missing receipt and checks the interruption against exact elapsed time. It also verifies permission rejection, grant reuse, old controls, serializable rollback, stale writers, replay corruption detection, recorder deduplication and checkpoint rotation. The latter emits warm transaction timings for a virtual-clock idle relay. Counts include durable commits, exclude process startup and measure a small local workload.
- `src/services.rs` supplies optional SQL operations for a versioned region, two-ended reservation, balanced posting and exclusive cross-domain ticket. The tests exercise simultaneous visits, capacity contention, a failed second posting, expiry, stale source and destination generations, delayed admission, incompatible versions and duplicate delivery. The transit example moves a two-member assembly along one axis and charges a sensor through actual arrival. It uses an explicit power-loss timestamp. The SQL service examples have independent fixtures and do not modify the web relay or flight scene.
- Remaining work includes full remote authentication, endpoint hardening, generalized feature registration, rate and jitter campaigns, client latency estimation, delta baselines, long-term journal retention, online schema rollout, recovery across every crash point, general assembly placement and obligation transfer, and scale tests. The local service permits small bounded batches, one outstanding command per socket and 16 sockets. It stops on lost storage, a stale fence or excessive clock lag. Keep the disk budget in view during extended runs.
