# Travel under different step partitions

[The cadence tests](../crates/travel/tests/cadence.rs) advance the same scripted flights through `Traffic::advance` with different shared-time cuts, then compare each result with a separately stepped reference.

```sh
cargo test --locked --release -j 1 -p gravity-travel --test cadence -- --nocapture --test-threads=1
```

## Method

A partition is valid when it contains every instant at which the caller acts: a request, an interrupt or a turn. All other cuts are free.

| Partition | Free cuts |
| --- | --- |
| whole | none |
| 1 s, 0.1 s | uniform |
| irregular | fixed-seed mix of 1 to 9 µs and up to 2.9 s steps |
| edges | every microsecond within 4 µs of each transition |

The 0.1 s run is repeated with a binary save and restore at every cut. Its state and events are identical to the run without restores.

The reference integrates point gravity with fourth-order Runge-Kutta at no more than 0.05 s of trajectory time. It uses none of the engine's propagation, guard or ledger code. It finds a boundary by marching in 1 ms shared-time ticks and bisecting the first tick that closes. It differs from the closed-form circle by 1.4e-8 m, and halving its step moves its end by 1.0e-7 m.

## Results

Measured on an Apple M2 with rustc 1.90.0. Position and velocity are the worst partition against the reference, using that run's own stop instant.

| Condition | Event time, between partitions | Event time, against reference | Position | Velocity |
| --- | ---: | ---: | ---: | ---: |
| 16× boost cancelled at 23.456789 s, 0.2 rad turn, then a planned 4× boost, 120 s | 0 µs | equal | 3.7e-8 m | 4.8e-11 m/s |
| Energy limit during 16×, then cooldown, 60 s | 0 µs | equal | 4.4e-7 m | 2.5e-10 m/s |
| Heat limit during 16×, then cooldown, 60 s | 0 µs | equal | 4.8e-7 m | 2.6e-10 m/s |
| Exclusion sphere met at 64× | 1 µs | 0.30 to 1.30 µs early | 3.3e-8 m | 8.5e-11 m/s |
| Two craft, one moving port, 16× | 0 µs | 0.90 to 0.97 µs early | 2.8e-7 m | 1.9e-10 m/s |

Equal means that every transition of the flight, including the end of each cooldown, falls on the hand-calculated microsecond. The two safety-stop rows end before their cooldown does, so those check its stored end time instead.

**The largest difference in event time between partitions was 1 µs.** The exclusion row also includes 603 runs that move one extra cut from 3 µs after the crossing to about 2.6 s before it. No stop was late.

## Shallow passes

The guard adds 0.5 mm of declared track error and a small roundoff allowance to every distance. It stops a craft at that padded surface. A fast approach crosses the last 0.5 mm in far less than a microsecond. A pass that only grazes the exclusion sphere takes much longer.

| Pass | Padding crossed in | Stop, before the true crossing | Between partitions |
| --- | ---: | ---: | ---: |
| 4×, 1 mm deep | 302.78 µs | 303.22 µs | 0 µs |
| 16×, 1 cm deep | 26.31 µs | 26.85 to 27.85 µs | 1 µs |
| 64×, 1 m deep | 0.67 µs | 1.13 to 2.13 µs | 1 µs |
| 64×, 10 km deep | 0.01 µs | 0.42 to 1.42 µs | 1 µs |

Each row uses the five partitions plus 60 single cuts placed just before the stop. The early stop is on the safe side, but a host should not read a safety stop as the instant of true contact.

## Tolerances

| Condition | Asserted |
| --- | --- |
| Scheduled, commanded, cooldown, energy and heat transitions | the calculated microsecond in every partition |
| Safety stop | never after the true crossing, at most 2 µs before the padded one, and at most 2 µs between partitions |
| Safety stop in the two fast-approach rows | also at most 2 µs before the true crossing |
| State, given the same stop instants | 2e-6 m and 2e-9 m/s |
| State, across partitions whose safety stops differ | 2 µs × (rate − 1) × speed, plus 2e-6 m |

The guard brackets a crossing to at most 1 µs, then rounds down to a whole microsecond. A cut changes where the brackets fall, so a safety stop can move. At 64× that matters: a 1 µs earlier stop gave a 1.95 m different endpoint. Hosts that must agree bit for bit need the same cuts, not just the same actions.

## Conserved quantities

| Quantity | Check |
| --- | --- |
| Stored energy, heat and trajectory time | equal to a hand-written integer ledger in every row of the results table |
| Charge left at the energy limit | 5,000 nJ, less than one more microsecond of draw |
| Mass | unchanged, checked in the turn flight |
| Specific orbital energy | relative change below 1e-12, checked in the turn and exclusion flights; largest printed value 5.1e-15 |
| Angular momentum | same limit, on its magnitude across the turn and on the vector in the exclusion flight |
| Event order and trajectory revisions | identical in every partition |

Trajectory time is shared time plus (rate − 1) × accelerated time. The turn flight cools completely, so it only checks that heat stops at zero. The energy, heat, exclusion and port flights check nonzero heat.

## Saved cuts and failed predictions

A 64× flight is saved at 21.234567 s and restored. Both copies produce the same events, state and search work through 40 s, including the safety stop.

That continuation needs 43 units of work. Every allowance from 1 to 42 returns an error. So do a target in the past, a horizon over one hour and out-of-range allowances. A private copy is also cancelled, turned and driven to failure. The authoritative cut stays byte-identical throughout, and its later answer does not change.

## Limits

- Travel has no reservation object. The conflict covered here is a second request against a drive already in spool, traversal or cooldown, plus two boosts sent through one `Forbidden` moving port. The refused request changes nothing. Both craft stop at the port in turn.
- The turn is an impulsive velocity change installed with `replace_ordinary`. Travel does not integrate a finite burn.
- Coverage is one fixed primary, straight-line obstacles, 4×, 16× and 64×, and flights up to 120 s. The 100× stress rate and ordinary contact stay in [the drive tests](../crates/travel/tests/drive.rs).
- The tolerances are for these orbits. They are not bounds for longer flights or larger radii.
- Results are from one native target. Browser workers and JSON saves were not compared.
