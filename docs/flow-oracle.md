# Resource network oracle

`crates/networks/tests/flow_oracle.rs` checks `gravity_networks::Network::step` against an independent answer. The oracle tries every whole-number flow on every link and keeps those where each port balances within its stock. It uses no graph search and no Petgraph code.

```sh
cargo test --locked --release -j 1 -p gravity-networks --lib --test flow_oracle -- --nocapture --test-threads=2
```

The oracle tests took 18 s on the shared development Mac on 24 December 2026, after compilation.

## What is compared

| Test | Bounds | Cases |
| --- | --- | ---: |
| Single demand, exhaustive | 3 ports. Each of the 6 directed links absent, disabled, 1/s or 2/s. Stock and demand 0 to 2 per port, demand not all zero | 2,875,392 |
| Priority sequences, exhaustive | 3 ports. Any subset of 6 links at 1/s. Stock 0 to 2. Every ordered sequence of one to three 0/1 demand vectors | 689,472 |
| Seeded networks | Seed `0x5eed0005`. 5 ports in two dimensions, 0 to 7 links with parallels, rates 0 to 4/s, stock 0 to 3, 1 to 4 requests, two consecutive intervals of up to 0.6 s with random residuals | 20,000 networks, 100,143 admissions |
| Partition and restore | 9 rates from 1/s to 2,500,003/s, 6 ways to split 3 s, each with and without one disabled span | 3,618 intervals |
| Late rejection | Duplicate ID, empty, zero or unknown-port demand after a valid one, and rate overflow | 5 |

Every accepted or denied request matched the enumeration, given the stock and throughput that earlier requests had used. For each result the tests also check:

- **Conservation.** Stock drawn plus arrivals equals consumption plus departures at every port. Total stock drawn equals total demand served: 3,164,928 units in the single-demand cases and 69,013 in the seeded cases, with no discrepancy.
- **Limits.** No port is overdrawn, no link exceeds its whole throughput, and a denial takes nothing.
- **Order.** Service follows priority, then ID, regardless of submission order.
- **Time.** At every cut, the exact amount due from cumulative enabled time is served and one more unit is refused. Disabled links keep their residual.
- **Restore.** A network reloaded from JSON gives the same allocation and next state.

The single-demand cases include 449,280 with an isolated port, 1,752,192 with a directed cycle, 2,363,634 with a disabled link, 2,211,840 with several inputs and 850,944 drawing on more than one stock. No case in the two tests that track it sent flow around a cycle.

## Known limitation: earlier routes are not revised

Requests are admitted one at a time. A route chosen for an earlier request can use stock that a later request needs, even if another route would have served both. The smallest case found:

- Ports A and B hold one unit each. C is empty. Links A to C and B to C each carry one unit.
- Request 1 needs one unit at C. Request 2 needs one unit at whichever of A or B request 1 drained.
- Request 2 is denied, although drawing request 1 from the other port would serve both.

This happened at 768 of the 689,472 sequence steps, counting only the first such denial in each sequence. It agrees with the crate's documented order-by-order allocation, and stock is still conserved. `earlier_routes_are_not_revised` records it. Choosing routes jointly would be a separate policy change.

## Can the oracle fail?

Seven faults were introduced one at a time in a scratch copy of the crate. The five comparison tests above caught all of them, and an unmodified copy passed.

| Fault | Tests failing |
| --- | ---: |
| Ignore priority | 2 |
| Reuse link throughput between requests | 2 |
| Do not post stock withdrawals | 4 |
| Drop fractional residuals | 2 |
| Let disabled links carry flow | 3 |
| Accept partial service | 4 |
| Reverse link direction | 5 |

## Not covered

Exhaustive results apply only within the bounds above. The tests do not cover networks near the 256-port or 1,024-link limits, very large quantities beyond the overflow rejection, solver speed, deposits into ports, or the buffered plants in `gravity-conversion`.
