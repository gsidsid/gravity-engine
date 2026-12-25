# Haul quotes

`Market::quote_haul(actor, &HaulRequest)` in `gravity-exchange` estimates one trip. Buy a good where the ship is docked, launch down one lane, and sell at the far port. It takes `&self`, so it cannot reserve credit, move goods, consume an ID or write a receipt.

The quote copies the market state and runs the ordinary order, loading and launch code on that copy, then discards it. Price priority, admission order, maker prices, escrow, hold limits and refusals therefore come from the same implementation as real commands.

## Request and result

| Field | Meaning |
| --- | --- |
| `ship`, `to`, `good` | A docked ship owned by the actor, the destination and the cargo. The origin is the ship's berth. |
| `lots` | Most lots to buy. Thin depth reduces the purchase. Hold limits do not, they refuse the quote. |
| `max_buy_micro`, `min_sell_micro` | Limit prices per lot for the two orders. |
| `sponsor` | Optional sponsorship, checked with the usual eligibility rules. |
| `buy`, `sell` | Matched price levels in order, lots, total, `unfilled` lots and the book `revision`. Counterparties and order IDs are omitted. |
| `crossing` | The launch `Quote`: tariff, subsidy, amount charged, fuel and planned arrival with the purchase aboard. |
| `fuel_replacement_micro` | Burned fuel at the origin's pump price. The tank already holds this fuel, so it is not in the net. |
| `net_micro` | Sale total minus purchase total minus `crossing.charged_micro`. Negative for a loss. |

The launch tariff is the only fee, because these exchange rules have no trading fee. Lots that cannot be sold stay with the actor and count as zero income.

## Carrying out a quote

1. `Place` a buy for `buy.lots` at `max_buy_micro`.
2. `Load` those lots, then `Launch` with `max_price_micro` set to `crossing.charged_micro`.
3. Advance to `crossing.arrival_us` and `Unload`.
4. If `sell.lots` is above zero, `Place` a sale for that amount at `min_sell_micro`.

## Staleness

A book is one port and one good. Its revision rises on every admission, cancellation or expiry. `Market::check_haul(actor, &quote)` recomputes the quote and returns `STALE` if either revision, a price, a cost or any figure differs. Elapsed time and trades in other books do not invalidate it. If the haul has become impossible, the specific refusal is returned instead, for example `BUSY` after departure. The check is made at one instant and gives no hold on the price. Limits on the real orders remain the protection. The actor's own purchase changes the origin book, so check before starting.

## Refusals

| Code | Cause |
| --- | --- |
| `UNAVAILABLE` | No ask at or below the buy limit, or no lane. An empty destination is not a refusal. It gives a quote with zero sold. |
| `OVERFLOW` | Requested lots times either limit exceeds the exchange's integer range. |
| `MASS_LIMIT`, `VOLUME_LIMIT` | The purchase does not fit the hold, or wet mass exceeds the lane limit. |
| `FUEL_LIMIT` | The tank cannot cover the crossing. Refuel first. |
| `INSUFFICIENT_UNRESERVED_STOCK` | Credit cannot cover the buy limit times matched lots, or the tariff after buying. |
| `SELF_TRADE` | A matched order belongs to the actor, or the actor operates the origin port. |
| `FORBIDDEN` | Unknown actor, another owner's ship, or a piloted market. |

## Limits

- Both books are read at the time of the quote. Destination orders may fill, be cancelled or expire during transit. The quote does not predict expiry, because `View` does not disclose other participants' expiry times.
- Only scheduled markets are supported. Piloted crossings have no modeled fuel charge or authoritative arrival.
- Command history capacity is not checked. A market close to its receipt limit can quote a haul that it can no longer record.
- Each quote copies the market state, which is the same order of work as executing one command. Hosts should rate limit remote callers.

## Check

```sh
cargo test --release --locked -j 1 -p gravity-exchange --test quotes
```

The tests execute quotes through public commands and compare fills, fuel, unsold lots and the actual credit change. They include 300 fixed-seed books.
