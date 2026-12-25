# Local markets and piloted freight

`gravity-exchange` is a headless game module over [the stock and work service](../../docs/custody.md). Its policies belong to this module. Other consumers can use the stock service directly without commerce, accounts on a server, routes or a game clock.

## Run the sample

From the workspace root, run the following commands.

```sh
cargo run --release --locked -j 1 -p gravity-exchange --example markets -- examples/markets/route.json
cargo test --release --locked -j 1 -p gravity-exchange --test markets local_price_time
cargo test --release --locked -j 1 -p gravity-exchange --all-targets
apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-exchange --test authority -- --ignored --nocapture
```

After building, `target/release/examples/markets examples/markets/route.json` runs edits to the supplied profile and command sequence without invoking Cargo. With no path, the example loads its compiled fixture. It writes one JSON report or exits with a diagnostic on an unexpected decision.

The example buys two plates at the yard. The carrier pays for propellant at a single shared berth. An attempted launch during fueling is rejected. Even after fueling, the ship exceeds the yard's launch limit, so the carrier unloads one plate. The remaining plate and a sealed freight consignment depart together. At the habitat the carrier delivers the consignment, sells the plate, salvages insulation under an exclusive claim, then brings it to the yard for a procurement customer. That round trip unlocks a funded discount on a subsequent launch.

In the supplied run, the carrier starts with 50 credits and ends with 56.1875. It uses 24 lots of propellant. The three departures include a 1.2-credit subsidy. The clearing agent preserves all 172 credits and every unit of stock, including the propellant sink. These outcomes depend on the sample's prices, route, customers and starting inventory.

## Change the scenario

`gravity_exchange::example::Scenario` contains a decimal-string epoch in microseconds, a `Profile`, and ordered `Step` values. The event time for an `At` step is the epoch plus its decimal-string `elapsed_us`. A `Command` step contains fixture actor, command ID, typed action and an optional exact expected business rejection. Commands execute in listed order at the current time. Replaying an identical command for an actor returns its original result. Different input under a used ID is a conflict. Objects created by successful commands receive monotonically increasing IDs beginning at 1. Use the reported IDs after adding a step that creates an object.

`example::scenario()` parses the supplied input. `example::run(scenario)` and `example::route()` return a `Result<RouteReport, String>`. The operator report includes all fixture decisions, actor balances and manifests. A remote player must receive the projection from `Market::view(authenticated_actor)`. The profile, raw market, demonstration report and audit are privileged.

## Economic rules

| Mechanism | Policy |
| --- | --- |
| Units | Prices use integer microcredits, with 1,000,000 per credit. Amounts use whole commercial lots. Mass is milligrams and volume is milliliters per lot. Absolute times and stable IDs use decimal strings in JSON. The sample's unit 2 is a 1 kg propellant lot. |
| Order book | Price priority, then earlier admitted ID, by site and unit. Maker price. A buy reserves its limit times lots. A sale deposits local warehouse stock. Each fill delivers to the buyer at that same port, pays the seller and refunds price improvement. Any self-cross rejects the entire attempted order. Cancellation or expiry returns only the unfilled balance. |
| Freight | The issuer deposits reward and goods. Acceptance requires a carrier at origin, available hold capacity and any collateral. The ship carries the issuer's sealed freight separately from its own cargo. One active contract per ship. Delivery needs actual docking at the destination under that assignment before the exclusive cutoff. |
| Procurement | The issuer deposits the reward. The carrier supplies its own cargo at the destination. There is no implied freight trip. |
| Breach | Timeout and explicit forfeiture return the reward and transfer collateral to the customer. Title to sealed goods passes to the carrier on the same ship, including in transit. The issuer chooses collateral and bears risk for an undersecured offer. |
| Sponsorship | A finite grant is debited from the sponsor at startup. Each carrier can redeem it once on the configured lane after the required number of completed freight deliveries for allowlisted customers. Each subsidy records the qualifying contract IDs. Procurement, promises, defaults, unconfirmed arrivals, self-dealing and stale claims earn no credit. The operator receives the full tariff. Unspent funding returns on expiration. |
| Salvage | A co-located ship can claim one wreck at a time. Recovery transfers existing stock to the hold. Release or deadline frees the remaining contents. An exhausted wreck cannot be claimed again. Old claim IDs cannot affect later claims. |
| Dock service | One refueling job per port. A metered recipe reserves supply, tank space and money and posts whole delivered lots with fractional elapsed work carried forward. Stopping retains delivery to date. The network of stock accounts prevents an operator selling the reserved propellant twice. |
| Dispatch | Hold mass and volume include parcels. Wet mass includes dry mass, cargo and actual tank mass. Tariff equals the base plus the ceiling of wet mg times the rate per kg divided by 1,000,000. The launch rechecks the caller's maximum charge. Scheduled fuel uses a separate base plus a similarly rounded per-tonne rate. |

Elapsed service on the preceding interval settles at the boundary. Arrivals and expirations then resolve before new commands at that instant. Offer acceptance and final delivery deadlines are exclusive. An elapsed reservation never gains an extra interval from a delayed poll.

## Authority integration

`Market::new(profile, epoch_us)` selects a scheduled commercial route. Its planned duration and modeled fuel charge are the application's transport assumptions. It never moves an external physical body. Use `execute(actor, id, &action)`, `advance(to_us)`, `quote(actor, ship, to, sponsor)` and `view(actor)` directly, or wrap the market in `gravity_authority::Domain`. Invoke on `exchange_slot(actor)` with epoch and configuration 1. The model has no sampled leases. The authority's cancellation phase precedes new orders. A host authenticates sessions, looks up receipts before sealing retries, commits the candidate, then publishes recipient events. The ignored database test exercises these operations with `gravity_store::Journal`.

The default `pilot` feature includes flight integration. Build with `--no-default-features` to run the scheduled market without a flight dependency. This build refuses piloted snapshots.

For a physical ship choose `Market::new_piloted`. The host must validate the vessel identity, co-location, docking geometry, route restrictions, relative speed, active controls and authority to operate each berth. Keep the market and the physical candidate in a single reducer. Discard both candidates on any failed synchronization.

1. Bind the market's ship ID to the corresponding `gravity_flight::Vehicle`. Match dry mass to the milligram, propellant tank capacity, loaded cargo, whole-milligram fuel and time. `market.manifest(ship)?.verify(&vehicle)` checks these quantities. The vehicle retains its own thrust residual below one milligram.
2. Capture `before = market.manifest(ship)?` before a docked load, settlement, salvage, or service interval. Apply the action or advance both models to the next shared cut. Call `market.sync_docked(&before, &mut vehicle, parcel_velocity_m_s)` before committing. This calls the vehicle's cargo and fuel postings on a clone and returns flight records. Use one transfer at a time for parcels with different inertial velocities. Fuel is delivered at the vehicle's velocity. The enclosing reducer owns any counterpart motion, reaction, energy budget, endowment and forecast invalidation.
3. A trusted reducer calls `market.depart(actor, command_id, Dispatch { ship, to, max_price_micro, sponsor }, &vehicle)` at the actual release. The player action `Launch` is refused in this mode. The exchange checks payload and wet-mass limits, pays the operator and locks the commercial assignment. It neither advances the vehicle nor charges scheduled fuel. The quote's arrival time is an estimate.
4. Advance the flight and market on the same clock. Call `market.observe(command_id, voyage, &vehicle, None)` at authoritative meter cuts. Use a fresh command ID per observation. An observation requires a strictly later cut than the previous reading and verifies that the decrease in tank milligrams equals the increase in cumulative engine expenditure. The tank ledger posts each whole commercial lot to a named sink. An in-progress lot retains its `unposted_burn_mg` across checkpoints, dock calls, refueling and subsequent voyages. `Manifest::fuel_mg` is exact to the vehicle's integer accounting precision.
5. At the confirmed final cut, use one observation with `Some(site)` to certify docking at destination or returning to origin. The host supplies that fact after its physical checks. The estimated time cannot unlock delivery. Deadline default during flight preserves the ship's mass. In a separate-domain architecture, use [exclusive custody tickets](../../docs/custody.md) for actual domain transfers and bind their verified observations in the application.

This composition assumes fixed dry mass during a commercial voyage, no mid-flight payload changes and no other source of propellant during flight. A damaged or diverted ship needing other treatment requires an explicit game policy. The flight-backed integration tests use real thrust and externally supplied docking confirmations. They test accounting and admission, independently of the host's navigation and docking solvers.

## Audit and limits

`Market::validate` checks live liabilities, holds, versions, fill totals, service reservations, delivery witnesses, sponsorships, location and aggregate fuel accounting. `Market::audit` separately rebuilds every account from starting stock, checks paired postings and versions, then replays commands, refusals and work settlement cuts from genesis. It requires exact state equality.

This bounded reference module retains 8,192 command outcomes, 32,768 posting entries, up to 256 resting orders and 256 active offers or assignments. It reserves history space for mandatory settlement, expiration and final piloted observations. The book's own account and claim limits also apply. The profile supports up to eight ports, twelve participants and twelve ships. Ordinary business lifetimes are capped at 30 days of simulation time. Use a versioned archive or migration before exhausting history. The standalone example has no network admission service, production economic balancing, distributed order book or long-run capacity claim.

### Using propellant carried as cargo

A piloted reducer may call `market.decant(actor, command_id, Decant { ship, lots, forfeit }, &mut vehicle)` at a synchronized cut with the engine stopped. Meter an in-flight ship at that cut first. The host checks the availability of the transfer equipment. The operation uses whole commercial lots, keeps wet mass and inertial velocity fixed, and advances the flight revision. With `forfeit: None` only unsealed cargo can be used. With an explicitly named active freight contract, the carrier forfeits the collateral, the customer recovers the reward, and unused propellant remains in that ship's hold. The transaction rejects a mistaken contract, excess withdrawal or insufficient tank space without charging collateral. Retrying the same successful operation reuses its receipt.
