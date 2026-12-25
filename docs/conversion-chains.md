# Chains of converters

This page shows what stays the same, and what does not, when several converters feed one another and time is cut differently. The rules are in [conversion](conversion.md). The checks are in [chains.rs](../crates/conversion/tests/chains.rs).

```sh
cargo test --release --locked -j 1 -p gravity-conversion --test chains -- --nocapture
```

## The plant

```text
ore ─► extractor ─► water ─► electrolyser ─► gas ─┬► liquefier ─► propellant
                                                  └► burner ─► exhaust
```

The extractor, electrolyser and liquefier share one battery line. The liquefier and burner share one gas line. Tailings, vented gas, boiloff and waste heat each have their own account. Gas, vented gas, propellant and boiloff carry both mass and energy.

## What holds for every cut

- **Totals.** Mass and energy over all stores, buffers and loss accounts are equal after every step. The test adds them up from its own table of units.
- **Restores.** Saving and loading the plant between cuts, as JSON or binary, changes nothing. This includes a restore in the middle of an outage.
- **Stocked chains.** If buffers and lines never bind, every stock and every fractional remainder is identical for one 37.5 s cut, for even cuts of 1 s and 16.667 ms, and for six irregular partitions. The lots equal the whole part of rate × duty × time: 161, 163, 116 and 37.

## What depends on the cut

Throughput does, once one stage waits for another. The table is the same 40 s with the gas line off from 10 s to 20 s. It starts with 2,012 mg and 1,800 mJ, and every column ends with the same totals.

| Account | 10 s cuts | 1 s cuts | 250 ms cuts | Irregular, seed 1 | Irregular, seed 2 |
| --- | --- | --- | --- | --- | --- |
| Ore, mg | 1880 | 1605 | 1645 | 1645 | 1635 |
| Battery, mJ | 1498 | 800 | 939 | 938 | 898 |
| Water, mg | 22 | 59 | 65 | 65 | 61 |
| Tailings, mg | 20 | 66 | 59 | 59 | 61 |
| Gas, mg | 39 | 33 | 38 | 37 | 38 |
| Vented gas, mg | 13 | 40 | 34 | 34 | 36 |
| Propellant, mg | 25 | 166 | 131 | 133 | 140 |
| Boiloff, mg | 3 | 14 | 11 | 11 | 12 |
| Exhaust, mg | 10 | 29 | 29 | 28 | 29 |
| Waste heat, mJ | 142 | 494 | 433 | 432 | 450 |

Here the 1 s cuts make the most propellant, so a finer cut is not simply a better one. Two intentional rules pull in opposite directions. Each has a small test that keeps the counterexample.

**Coarse cuts delay the next stage.** Products become usable at the next cut. Two equal stages at 10 lots/s start with an empty buffer between them and run for 1 s.

| Cuts in 1 s | 1 | 2 | 5 | 10 |
| --- | --- | --- | --- | --- |
| Lots finished by the second stage | 0 | 5 | 8 | 9 |

**Fine cuts can stop a stage completely.** A line that carries 10 units a second feeds one 10-unit lot a second, which is exactly enough on average. Whole units of unused line capacity do not carry over, so a cut of 900 ms or shorter never passes a whole lot.

| Cut | 1 s | 500 ms | 100 ms |
| --- | --- | --- | --- |
| Units moved in 10 s | 100 | 0 | 0 |

Between 900 ms and 1 s some lots can get through, because the line carries a fraction of a unit from cut to cut. With 950 ms cuts it passes 9 or 10 units in turn, and ten cuts move 50 units of the 90 asked for.

So treat the cut as part of the scenario. To compare two runs, use the same cuts. To avoid the second effect, give each line enough rate to pass a whole lot in the shortest cut, with room for every stage that shares it. `Plant::blocked_lots` lists the devices that a cut would stop, see [cut length and line rate](conversion.md#cut-length-and-line-rate).

## Shortage and outage

- **Shared shortage.** The lower priority number goes first, then the lower device ID. The order of the settings has no effect.
- **Downstream outage.** With both gas consumers off, the electrolyser stops first and the extractor stops one cut later, each reporting `output_space`. Blocked stages take no ore or power.
- **Recovery.** No lots queue up during the outage. Each stage asks for one second of work per second when it restarts.
- **Refused steps.** Running out of solver work at any point in the chain, or a stale revision, leaves the plant unchanged. A stage that omits its waste heat is refused, and so is a loss account that cannot hold the energy of what is lost.

## How it is checked

A second implementation in the test file has no graph solver and no bisection. It lowers each request one lot at a time. It matches every request, grant, reason, stock and remainder over 24 random runs of 160 cuts, with changing duties, priorities, minimum shares, switches and restores. Half of those runs also limit the heat store that all four stages share.

## Limits

- The second implementation knows this plant's layout, where each inlet has one supply. It does not check rerouting through several lines. [plant.rs](../crates/conversion/tests/plant.rs) and the [flow oracle](flow-oracle.md) do.
- The plant has no feedback loop. One is covered in plant.rs.
- Quantities are small authored numbers, not a model of real equipment.
