# Flying a cargo contract to a moving berth

The [berthing profile](../profiles/berthing.toml) combines controlled flight, component loads, a commercial ledger and a single authority clock. It runs without a browser. The example uses two stations in a shared inertial frame. Their small separation makes the whole experiment reproducible in seconds.

```sh
./gravity describe --profile berthing
./gravity run-scenario --profile berthing examples/deadweight/port-run.json
cargo test --release --locked -j 1 -p gravity-berthing --test corridor
apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-berthing --test corridor -- --ignored --nocapture --test-threads=1
```

The last command starts a private PostgreSQL instance. It replaces the writer partway through a burn, checks fencing, finishes the trip and compares the reconstructed ledger and hash against the committed cut.

## Read the trip

In [port-run.json](../examples/deadweight/port-run.json) the pilot starts at the Yard with an eight-member rig, a 900 kg hull and 8 kg of fuel. The customer deposits a 10 kg consignment. Launch price depends on wet mass. The contract and commodity names belong to the fixture. For authoring the same events at a different cadence, keep absolute microsecond times in decimal strings and change command tick numbers as needed.

| At elapsed time | What the authority can establish |
| --- | --- |
| 0.1–0.3 s | An offer, acceptance and paid departure. The ship has taken custody of the freight. |
| 0.4–0.6 s | The pilot takes control. A request to dock almost 20 m short fails. The two-burn program is scheduled. |
| 1.0–1.4 s | The first burn fires. The session leaves at 1.2 s. The saved program continues and the pilot claims control again at 1.8 s. |
| 7.3–8.2 s | The quoted travel time has elapsed. Freight remains on the ship. Delivery returns `BUSY` while the ship is in flight. |
| 8.65–9.04965 s | The brake burn fires. Position, drift and spin at the next authority cut determine whether the requested latch can succeed. |
| 9.1 s | The destination socket is moving at about 707 m/s. Closing speed must be at most 0.1 m/s, offset at most 1 m and spin at most 0.01 rad/s. |
| 9.2–10.3 s | Delivery moves the consignment to the customer, releases collateral and pays the pilot. The pump transfers 3 kg over one second. A departure attempt during service fails. |

The carrier finishes with **55,783,800 microcredits**, **9,400,700 mg** of propellant and no cargo. The two burns consume 1,599,300 mg. The exchange posts one full 1 kg lot and retains a 599,300 mg debit for subsequent transactions. `unmetered_mg` is zero at the end. These are separate quantities. The transcript includes declined commands so a reproducer can explain why a request failed.

For a counterexample, copy the fixture into `.local` and set the second station's `max_closing_m_s` to `0.001`. The ship still gets close enough but capture fails. Fuel remains spent, the cargo remains aboard and the pilot receives no payment. Returning to the Yard also fails to qualify as delivery.

## Host integration

- Start with `Scenario::open` for an authored example or construct `Harbor::new(layout, profile, space)` with an existing `Physical` fleet. Pass the result to `gravity_authority::Domain`. A bay must begin at its socket with matching rig, mass, frame, ownership and epoch. Airborne survey populations are outside this adapter's starting conditions.
- Seal each operation against the authenticated session. On channel 2 use `trade_slot(actor)` for offers, orders, settlement, service and `Action::Depart`. The departure grant includes the current ship epoch and hardware configuration. A plain scheduled `Launch` fails in a piloted market. On `flight_slot(ship)` use the ordinary flight lease for thrust, cancellation, `Action::Capture` and `Action::Decant`. The standalone donation command is disabled because it bypasses the commercial books.
- Pass only the arrival request and site. At settlement the host checks that the voyage names the site, no drive program or active contact has custody, a bay is free and measured relative motion is inside limits. Declines leave the ship in free flight. A successful latch advances the ownership epoch, revokes control, reconciles the meter and transfers the physical rig into protected storage. Power, heat, rotation and the station orbit continue to advance.
- Submit market, power, propulsion, service, event and lease changes together. Use `Journal<Harbor>` with `RULES` and a distinct world key for durable sessions. Look up an operation ID before readmitting it. Save the new cut before acknowledging the result. The host also recognizes an exact repeated pump key before sampling another fuel meter.
- Expose `Harbor::observe(actor)` and the actor's own `approach` through a projection adapter. The full `Report`, `audit`, `space`, raw market and fixture `Command::seal` are for trusted hosts or tests. The CLI takes all session identities from a local file. The default shared flight server uses its own protocol and profile.

## Conservation and limits

Posted mass less any consumption since the last meter reading equals physical wet mass. Total launch and service transfers have an equal and opposite station entry. A latch is inelastic at center of mass. The station records the linear and angular reaction, dissipated relative kinetic energy and the signed work needed to move the hull to the socket, including the change in gravitational potential. The test compares these with independent before and after momenta and orbital energies. A gimballed bay preserves spin.

The rails are prescribed two-body orbits. Stations are neither deformable nor finite-inertia collision partners. The capture volume describes a center-of-mass service connector. It does not enforce a particular port orientation. Departure clearance uses conservative enclosing spheres. A close assembly can cause an early refusal. This adapter admits at most 32 ships and 128 stations. The fixture limits are 4 MiB, 512 commands, 4,096 ticks and 240 Hz. The market retains bounded command history. A long-running service must shard or archive markets explicitly before exhausting their allocation.

See [the implementation](../crates/berthing/src/lib.rs), [the authority adapter](../crates/berthing/src/authority.rs), [orbital limits](../crates/berthing/src/layout.rs) and [tests](../crates/berthing/tests/corridor.rs).
