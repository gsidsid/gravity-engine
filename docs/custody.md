# Stocks, work and cross-domain custody

The optional `gravity-processes` crate depends on the runtime and serde. Its public operations work without flight, accounts on a server, graphics or SQL. The native `gravity-custody` integration composes those operations with a coupled physical district and the existing authority journal. Movement uses the same vehicle and hardware implementations as local flight.

## Small checks

Run these from the workspace root. The database suite starts a new socket-only PostgreSQL cluster, creates a second database for the restore check, and destroys the cluster on exit. It requires local PostgreSQL tools including `initdb`, `pg_ctl`, `pg_dump` and `pg_restore`. The fault test needs Unix child process signals.

```sh
cargo test --release --locked -j 2 -p gravity-processes --test stock shared_exclusive
cargo test --release --locked -j 2 -p gravity-processes --all-targets
cargo run --release --locked -j 2 -p gravity-processes --example commerce -- examples/commerce/sort.json
cargo test --release --locked -j 2 -p gravity-custody
apps/host/disposable.sh cargo test --release --locked -j 2 -p gravity-custody -- --ignored --test-threads=1 --nocapture
```

The commerce example reads a small sorting recipe. Edit the integer rate, inputs, customer acceptance and price in the JSON to change the outcome. After building, `target/release/examples/commerce examples/commerce/sort.json` runs directly. With the supplied data, processing 12 lots of 4 g takes 1,714,286 µs, consumes 36 J and pays 1,824,000 microcredits on acceptance. Without acceptance the obligation expires and the provider retains the sorted material. A checkpoint interrupts the example after 123,456 µs.

## Stock operations

1. Create a `Catalog` with a base symbol, integer quanta per unit, bound and optional milligrams per quantum. Bind recipes to zero-based account ports. A `Scale` converts with a checked wide numerator, floors once and carries its remainder. A book is one site. Accounts hold one current lot of each eligible unit.
2. Call `Book::new(site, now, catalog, accounts)`. Account IDs are scoped to a site. Parents share space with all descendant contents. Every edge must resolve and containment is acyclic. Source and sink accounts are explicitly named finite reservoirs. Creation and loss are visible transfers against those accounts.
3. Build a versioned `Batch` using `quote`. The quote names touched accounts, capacity ancestors and children of moved containers. Simultaneous gross debits require stock at the prior cut. Space is reserved for each batch's positive net increase. Different future withdrawals cannot fund a reservation.
4. Bind an authenticated actor and command as `Cause`. Call `execute` with `Exchange`, `Reserve`, `Take`, `Offer`, `Accept`, `Start`, `Pause`, `Resume` or `Cancel`. This mutates one candidate atomically. Each success has a unique site-local serial. Host command retries go through `Writer` for durable deduplication. The pure book uses read versions to reject stale proposals.
5. Compose the book's `next_boundary` with the other selected systems. Call `advance` through that cut before applying new intents. Partial work, rate remainder, held input, space, deadlines and approval evidence survive serialization. An explicit `loss` can pause, interrupt or leave work independent according to recipe policy. Ending a process releases the unprocessed balance. The original amount minus the residual gives delivered lots.

An offered obligation locks no third party's resources. The final required acceptance rechecks the versioned proposal, reserves its legs, and binds the signers until the deadline. Unsigned offers expire. At the deadline, accepted agreements settle in full. Work over the preceding half-open interval is accounted before timeout. An assignment can change legal title while preserving physical custody and parent. Signatures include the prior and next title holders and custodians.

`Book::view` and `District::inventory` expose permitted accounts and shared terms. Missing and unauthorized inventory both return `None`. Raw books, events with internal proof data, tickets and registry queries are operator interfaces. Bind principals and project data before exposing anything to a remote client. The signed-in actor may query its own durable receipt after changing domains.

## Native integration

Create the profile with `District::create(name, frame, hz, physical, books, routes)` and acquire the domain with `Writer::acquire(pool, key, initial)`. A `Physical` rig has one matching book whose site is its stable assembly ID. The vehicle's wet cargo mass must match physical book contents. Positive-mass stocks cannot use an exterior source or sink in this profile. Use `Action::Deliver` between co-located authorized craft instead. It checks both epochs, book versions, physical reach, relative speed and contact ownership. It revises both trajectories, preserves linear momentum and records inelastic heating.

`Writer::commit` accepts bounded sealed batches. Supply one empty batch to advance one tick. A request retry with identical semantic fields returns its existing receipt before current lease checks. Changed reuse gives `ID_CONFLICT`. Duplicate-only batches do not advance time. An application must authenticate sessions and resolve uncertain writes by command ID. A stale writer must stop.

| Call | Effect |
| --- | --- |
| `Action::Pilot` | Reuse fleet controls, cancellations, scheduled burns and delegation. |
| `Action::Stock` | Use `stock_slot(root)` for a named stock operation at the next boundary. |
| `Action::Prepare` | Begin uninterrupted jump preparation. Motion revision, power loss or new controls can invalidate preparation. |
| `Action::Depart` | Resolve a configured destination. Clear manual control and revoke the source lease. Charge once, withdraw the inactive assembly and issue its exclusive ticket. |
| `Writer::pending` | Read bounded notices sorted by the next deadline. Deliver them through the destination writer. |
| `Writer::notify(notice, admit)` | Advance the ticket's private evaluator. Delay with `false`. With `true`, attempt placement after maturity on the next unsealed destination boundary. |
| `Writer::catch_up` | Replay ordinary local evolution without admitting historical input. The host supplies the authorized frontier. |
| `reconcile(pool, universe)` | At a paused barrier re-execute all domain journals, compare each committed head, verify every projection and reconcile member, stock, fuel and electrical totals. |

All connected districts use the same cadence and epoch. A valid ticket advances through actual admission, including service work, already approved obligations, electrical exhaustion, heat, attitude, scheduled flight and cancellations. A delayed or blocked handoff replaces the obsolete notice atomically. An old notice resolves to its recorded disposition. A future notification cannot create a state. If the destination is behind, first catch it up to the ticket anchor under the universe clock. Long gaps use bounded catch-up transactions. A surviving failed assembly arrives disabled. Under the retirement policy, outstanding work stops, posted amounts remain, and tombstones preserve the final record for every member.

Ordinary drift requires the same inertial frame and gravity field. The optional jump uses `gravity-cosmos` for the charge, exit transform and destination quarantine coast. A jump requires an idle propulsive system. Its isolated crossing preserves the departure trajectory anchor until the exit transform, while other processes continue on universe time. A potential jump placement hazard blocks admission. Solver-held, incident, attached or held craft require resolution before either type of crossing. The assembly, welded members and all account IDs move as a closed set. Each member is keyed by its assembly plus its local ID. Preallocate observation aliases and compatible hull definitions independently at each destination.

## Durability and recovery

The integration uses the shared journal's serializable linked commit. In that same transaction, the custody schema compares member versions and balances, writes paired postings, advances the custody digest, consumes the old notice and enqueues the next one if needed. Installation and departure force journal checkpoints. The ticket captures the full carrier cut and a frozen set of child IDs. The legal holder and the exclusive simulation custodian are separate records. Source, ticket and destination use successive epochs. The source and destination never own the assembly together.

A genesis registration reserves the immutable membership set before opening a writer. A process dying in that interval can reopen only with identical genesis bytes. Full audit refuses an incomplete registration. Keep both `gravity` and `custody` schemas in the same backup. Stop admission, restore to a fresh database, run reconciliation, and reopen with exactly matching initial profiles before advancing. If verification reports an inconsistent head, ticket, posting or membership, preserve the cut for investigation. Do not regenerate from a model default.

The first local schema is independently pinned by a migration digest. An unsupported version fails closed. There is no in-place migration for a different hull catalog, new membership, a different cadence or an unknown evaluator. The build must retain the corresponding decoder and evaluator for as long as its records remain supported.

## Operating envelope

- Books allow up to 512 accounts, 32 dimensions, 16 containment levels, 32 legs and assignments in one batch, 128 active claims and 4,096 total retained claims. Closed claim history stays in the book. Reaching a bound requires explicit archival or migration.
- Districts support 1–240 Hz and up to 128 routes in this profile. A transit delivery advances at most 240 ticks. External notices are for the host. Call the destination writer at the announced deadlines. There is no separate network daemon or ambient production clock.
- Per-tick linked changes and payloads are bounded. The first implementation uses in-process candidates and a single PostgreSQL cluster. Local SIGKILL coverage concerns the writer process. Power loss of a storage device, distributed consensus and fleet capacity under network load remain separate tests.
- The physical service handles isolated transit. It has no mid-route encounters, cross-ticket towing or changing the hull during transit. Unsupported dependencies and incompatible placement defer or reject the transition.

## Optional market policy

The [market example](../examples/markets/README.md) is a second consumer of `gravity-processes`. It implements local books, freight, procurement, sponsored launches, metered fueling, salvage, ship capacities, a player projection and a separate operator replay. Its scheduled transport model runs independently. A piloted integration instead synchronizes with `gravity_flight::Vehicle` and waits for a trusted docking observation. Select the consumer that owns each account. Do not credit a cargo lot in two independent ledgers.

The [local verification record](../evidence/custody/README.md) describes the observed fault coverage, timing samples and unsupported cases.
