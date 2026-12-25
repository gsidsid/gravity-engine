# Price and launch-cost study

The study runs one haul 25 ways and reports what each run earned. Tariffs, cargo mass, fuel price, market depth, the return trip and a freight contract vary. All economic choices are in [study.json](../examples/market-study/study.json). [study.py](../examples/market-study/study.py) turns them into scenarios for the existing [market example](../examples/markets/README.md) and reads the receipts. It needs Python 3 and no extra packages.

```sh
cargo build --release --locked -j 1 -p gravity-exchange --example markets
python3 examples/market-study/study.py
python3 examples/market-study/study.py --csv
python3 -m unittest discover -s examples/market-study
```

The build is only needed once. JSON is the default output and includes fills, refusals and the hash of the study file. `--csv` prints one flat line per case. `--runner PATH` selects another build. Repeated runs give identical output.

## How a case runs

Sellers and buyers place their orders, and any contract is offered and accepted. The carrier refuels, buys, loads, launches, delivers, unloads and sells. A return leg repeats this in the other direction. The script sends one command at a time and uses its receipt to choose the next, for example loading only the lots that were filled. Refusals are actual exchange decisions. The case stops there, except after a late delivery, when the carrier can still sell its own cargo.

## Columns

Amounts are integer microcredits. One credit is 1,000,000.

| Field | Meaning |
| --- | --- |
| `gross_micro` | Sale proceeds plus any contract reward. |
| `net_micro` | Gross minus purchases, launch tariffs, fuel bought and collateral lost. It equals the change in the carrier's balance. |
| `status` | `completed`, or `infeasible` with the step in `stopped_at`. A case can stop with no refusal when no ask meets the buy limit. |
| `legs` | Lots wanted, bought, sold and unsold, with fills as `[lots, price]`. |
| `break_even` | The value of one input that brings net to zero with all others fixed. |

For an infeasible case, net is the money already spent. Unsold goods and leftover fuel count as zero value. They are listed so you can price them yourself.

## Break-even values

- **Sale price** is the lowest single price for the lots that sold on the outbound leg.
- **Tariff base** is the fixed part of the outbound launch price.
- **Fuel price** is the highest whole price per lot at the origin port.

Each answer is confirmed by new runs. The sale and fuel prices must break even, and moving one microcredit the wrong way must lose money. The tariff must give a net of exactly zero. A blank means the case is infeasible, or no valid value breaks even.

A confirming run can need more credit than the case itself. For example, a higher tariff is paid at launch, before anything is sold. If the exchange refuses a run with `Funds`, that value is unavailable and the rest of the table still prints. In JSON the value is `null`, and `break_even.unavailable` gives the refused `step` and `code`. In CSV the cell reads, for example, `unavailable out-launch:Funds`. Any other refusal stops the study. None of the supplied cases is affected.

## Results

The base case buys 10 lots of alloy, 5 kg each, and flies one way.

| Case | Bought / sold | Gross | Net | Break-even sale price | Break-even tariff base | Break-even fuel price |
| --- | --- | --- | --- | --- | --- | --- |
| `base` | 10 / 10 | 14,700,000 | 2,437,800 | 1,226,220 | 3,437,800 | 404,725 |
| `tariff-low` | 10 / 10 | 14,700,000 | 2,937,800 | 1,176,220 | 3,437,800 | 467,225 |
| `tariff-high` | 10 / 10 | 14,700,000 | 1,437,800 | 1,326,220 | 3,437,800 | 279,725 |
| `tariff-loss` | 10 / 10 | 14,700,000 | -562,200 | 1,526,220 | 3,437,800 | 29,725 |
| `tariff-by-mass` | 10 / 10 | 14,700,000 | 2,575,600 | 1,212,440 | 2,575,600 | 421,950 |
| `cargo-light` | 4 / 4 | 6,000,000 | -235,200 | 1,558,800 | 764,800 | 70,600 |
| `cargo-heavy` | 20 / 20 | 28,200,000 | 5,791,900 | 1,120,405 | 6,791,900 | 743,544 |
| `cargo-lane-limit` | 28 / 28 | 39,000,000 | 8,555,900 | 1,087,290 | 9,555,900 | 1,050,655 |
| `fuel-cheap` | 10 / 10 | 14,700,000 | 2,837,800 | 1,186,220 | 3,837,800 | 404,725 |
| `fuel-dear` | 10 / 10 | 14,700,000 | 1,637,800 | 1,306,220 | 2,637,800 | 404,725 |
| `fuel-loss` | 10 / 10 | 14,700,000 | -762,200 | 1,546,220 | 237,800 | 404,725 |
| `thin-asks` | 4 / 4 | 6,000,000 | -235,200 | 1,558,800 | 764,800 | 70,600 |
| `thin-bids` | 10 / 6 | 9,000,000 | -3,262,200 | 2,043,700 | | |
| `no-bids` | 10 / 0 | 0 | -12,262,200 | | | |
| `return-empty` | 10 / 10 | 14,700,000 | 92,900 | 1,460,710 | 1,092,900 | 111,612 |
| `return-loaded` | 10 / 10 | 21,900,000 | 3,084,500 | 1,161,550 | 4,084,500 | 485,562 |
| `contract-delivered` | 10 / 10 | 17,700,000 | 5,419,800 | 928,020 | 6,419,800 | 777,475 |
| `contract-only` | 0 / 0 | 3,000,000 | 364,800 | | 1,364,800 | 145,600 |
| `contract-late` | 10 / 10 | 14,700,000 | -1,580,200 | 1,628,020 | | |

| Infeasible case | Stopped at | Receipt | Spent |
| --- | --- | --- | --- |
| `cargo-over-lane-limit` | launch | `Capacity` | 29,500,000 |
| `cargo-short-of-fuel` | launch | `Fuel` | 28,400,000 |
| `cargo-over-hold` | load | `Capacity` | 43,100,000 |
| `no-asks-at-limit` | buy | No fill | 800,000 |
| `self-trade` | sell | `SelfTrade` | 12,262,200 |
| `contract-missed-launch` | launch | `Deadline` | 14,400,000 |

With these inputs the ship's own mass dominates the tariff, so a fuller hold spreads a nearly fixed cost. Four lots lose money and 28 lots earn the most per trip. An empty return uses almost all of the base profit. One lot over the lane limit strands the whole purchase, because the refusal comes after buying. These are properties of the authored numbers and not advice for game balance.

## Settlement checks

The script exits with an error and prints no table if any of these fail:

- The carrier's balance change equals the net from its receipts. The supplier's and buyer's changes equal their trades, plus any contract payment.
- Credits across all participants equal the starting total and the audit total, with no open orders.
- A refused command leaves every balance and ship unchanged.
- The audit's refusals, deliveries and defaults match the receipts. A contract either pays once or defaults.
- The supplier, who is the contract customer, receives the collateral on default and pays the reward on delivery.

The tests alter real reports, for example by moving one microcredit between two participants, and confirm that the study rejects each one.

## Change the study

Edit `base` or add a case whose `set` replaces base settings. Unknown settings are refused. `return` and `contract` are replaced whole. The script assumes one ship, one good per direction and at most one contract. Sponsorships, salvage, piloted flight and competing traders are not covered.
