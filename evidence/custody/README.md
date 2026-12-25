# Local stock and custody checks

The [service guide](../../docs/custody.md) and [market guide](../../examples/markets/README.md) include the public entry points, smaller checks and limitations. Each test log in this directory ends with a local check receipt. The receipt under `evidence/progress/checks` gives the source revision, status, elapsed time, test counts and command digest. Absolute checkout and temporary socket paths in the copies here are normalized. Check receipts identify the original command output.

## What the fixtures exercise

| Evidence | Observation |
| --- | --- |
| [Conserved stock](processes.log) | Nested capacity, exclusive and partial reservations, counterparty consent, ownership reassignment, expiry, integer work, partitioned time steps, interruption, recovery and overflow refusal. |
| [Standalone recipe](commerce.json) | A metered sorting job continues across a saved cut. The accepted agreement pays 1,824,000 microcredits for 48 grams. |
| [Physical district](physical.log) | The physical cargo exchange preserves momentum, updates mass and revises trajectories. The tests also cover preparation, control revocation and filtering private agreement information. |
| [Private PostgreSQL](postgres.log) | Two domains, delayed admission, blocked placement, duplicate and reordered decisions, incompatible versions, stale writers, contested quantity transfers, power loss, deliberately altered records and rollback. |
| [Game consumer](markets.log) and [route report](markets.json) | Per-site price and time priority, handoff of sealed and unsealed stock, capacity, metered services, funded subsidies, salvage, and deterministic replay through a three-voyage route. |
| [Market replay](market-postgres.log) | A restart during refueling retains the outstanding pump reservation. Replay from genesis and the checkpoint tail yields the same market. A second dispatch sends no additional effects. |
| [Scheduled-only build](market-scheduled.log) and [normal Rust dependency list](scheduled-tree.log) | The example runs with the pilot feature removed. Its normal dependency graph omits the flight crate. Validation refuses a piloted cut in that build. |

The moving-assembly test leaves during an active burn, misses the nominal admission boundary and enters the destination at tick 60 during another burn. It compares the destination state to uninterrupted flight, including the vehicle, work, partially consumed quantities, attitude and hardware state with the single 223 mJ charge accounted for. Old custody epochs cannot act. A separate jump case exercises a priced velocity change and a 710,000 µs delay beyond maturity.

The isolated power-loss test trips the feed at 338,850 µs after the epoch. Retirement closes remaining work at the first outer boundary witnessing failure and retains all ten member records as tombstones. The alternate policy installs the disconnected ship with its actual partially completed job and other outstanding obligations.

The Unix fault controller kills a writer immediately before and after each of five commits. These cover conflicting agreements, settlement, departure, a delayed handoff and final admission. A SQL trigger blocks the final statement before commit. A marker records the successful return before the simulated caller receives an acknowledgment. Each pre-commit failure preserves the preceding cut. Each post-commit recovery advances the journal once. A custom-format backup of both schemas while the assembly is in transit is restored to a fresh database. The restored and uninterrupted branches reach the same digest at destination tick 125 with 26 paired postings.

The piloted example supplies real `gravity_flight::Vehicle` burns and host-certified berth observations. A delayed arrival, an early return, timed refueling and two voyages account for exactly 2,100,002 mg of propellant. The ledger has two spent 1 kg lots and a 100,002 mg remainder. Crossing the nominal ETA alone leaves the ship in transit. A separate test explicitly breaks a freight seal and routes five lots to the tank while preserving wet mass and velocity.

## Timing method

[Machine details](machine.json) identify the local environment. [Timing statistics](timings.json) use nearest rank at p50, p95 and p99 and include the maximum, count and per-run results. Regenerate statistics from these logs with `python3 evidence/custody/summarize.py`.

- For stock work, each of three runs discards eight warm-ups and records 64 samples. A fresh eight-account book, cause and two-leg recipe are prepared before the timed section. The first timer covers admission of a ten-lot job. The second covers advancing through its completion at 1,428,572 µs of simulation time. Measurements are wall-clock nanoseconds per call.
- Each of three PostgreSQL runs moves the same assembly between domains 34 times at a 60 Hz cadence. The first two crossings in each run are warm-ups. This leaves 96 samples per operation. Departure measures the complete `Writer::commit` with control acquisition, one stock movement and departure. Arrival measures `Writer::notify` with admission. Setup, destination catch-up, notification discovery, duplicate checks and final reconciliation are outside those timers. The first warm-up also exercises a catch-up gap larger than the 240-tick bound. Measurements are wall-clock microseconds per call. At 96 samples, nearest-rank p99 is the maximum.

These small, shared-machine probes use an existing local socket, synchronous commits and one active test thread. The fault injection kills the writer process. The tests do not establish distributed consensus, device power-loss tolerance, internet latency, maximum supported load or an edit-time budget. The two-domain physical tests and commercial-policy tests use separate fixtures. The piloted tests certify accounting at supplied berth decisions. They do not test an autonomous docking solver.
