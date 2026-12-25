# Buffered resource conversion

A plant connects stored quantities through directed lines and devices. The optional `gravity-conversion` crate uses the same `gravity_networks::Network` and `gravity_processes::Scale` used by standalone systems. It needs neither a physics solver nor a database. Example equipment, calibration and stocks live in [reclaimer.json](../examples/conversion/reclaimer.json).

```sh
./gravity run-scenario --profile conversion
./gravity check -p conversion --target-test plant rerouting
./gravity check -p conversion --target-test line_rates
./gravity check --affected examples/conversion/reclaimer.json
```

## Adding a device

1. Name each inventory unit. Map **one quantum** to a positive integer vector of quantities to conserve. The example uses mg of mass for ice, water, vapor and rejected material, and mJ of energy for both electricity and heat. A model that needs elemental balances can name those components separately. Conservation is only as complete as the declared basis.
2. Give each port a unit, storage capacity and initial inventory. A zero-capacity port is a junction. An ordinary line only moves its own unit and carries fractional throughput across steps. Disabling it freezes the residual.
3. Specify a device's coupled inputs and outputs per lot. A product with a reject port splits the output into two stores. The two units must carry the same conserved quantities. A wire with a known resistance loss can use a conversion stage from electrical stock to usable electrical stock and waste heat. A missing energy sink or a product that creates extra stock fails validation.
4. Select the rate, priority, minimum fraction and optional response curve. Curves use integer parts per million at the commanded duty. Interpolation rounds down. The operating point stays constant within the cut, so partial service acts as fewer cycles at that operating point. Select smaller cuts when duty changes. A device which must start as a whole chooses a minimum of 1,000,000 ppm.
5. Send complete settings and the expected revision to `Plant::step`. Missing settings coast with zero demand. `Plant::switch` applies one atomic list of circuit changes at a boundary. Keep the resulting plant, including the link, rate and split residuals, in the authoritative cut.

## Commit semantics

The solver visits devices in ascending priority and stable ID order. Each admission rechecks the entire input vector with Petgraph's Dinic solver. A high-priority allocation can take a different upstream path if its quantity is maintained. Requests can share a bottleneck. Multiple independent dimensions are disconnected by construction, so one cannot pay for missing material with a surplus of electricity. The solver tests the requested quantity, then uses bounded integer bisection if partial service is permitted.

Products reserve capacity available at the **start** of the interval. Neither fresh output nor space freed by a withdrawal is reusable until the next cut. This makes feedback explicit and prevents a self-powered loop. The number of available whole cycles never accumulates during an outage. Fractional time survives, including on a denied request. Loss rounding goes to the reject stream, with a per-output fractional remainder held for the next split.

A receipt records requested and granted lots, the limiting condition, inlet and product amounts, actual upstream withdrawals, line flows, deposits, solver calls, and conserved totals. Treat withdrawals and deposits as the single posting. Per-device counts describe the use of those quanta. Posting both sets would duplicate them.

Declared limits per independently solved plant are 256 ports, 1,024 lines, 128 devices, 32 different metered inlets, up to 32 products per device and 64 curve points. One step covers 1 µs to one hour. Insufficient work returns an error and leaves the prior cut unchanged. Use separate plants for disconnected installations. This model describes metered stores. Pressure waves, mixing thermodynamics, transient electrical circuits and structural stresses require specialist providers.

## Cut length and line rate

A line passes whole units. In one cut it can pass its rate times the cut length, plus the fraction of a unit it carried in. The new fraction carries over. Whole units that nobody used do not, so a line cannot save up for a large lot.

A device takes all the inputs of a lot in one cut. If its lines cannot pass that much in one cut, it is denied every time, even when the average rate is enough. A 10 unit/s line that feeds one 10-unit lot a second moves 100 units in 10 s with 1 s cuts, and none with 500 ms cuts. The receipt says `supply_or_path`, as it does for an ordinary shortage.

Ask before you run:

```rust
for lot in plant.blocked_lots(500_000)? {
    // Device 2 needs a cut of 1,000,000 us, or a faster line.
    println!("{:?} {:?}", lot.device, lot.enough_us);
}
```

`blocked_lots` lists each device that is denied in every cut of the given length or shorter. `enough_us` is the shortest cut in which its lines pass a lot every time. It is `None` when a cut of one hour, the longest allowed, is still too short. That happens when a line is switched off or a supply store cannot hold a lot. The call changes nothing. Use it when you set up a plant or change a line or the cut length, not in every cut. At the size limits above, with every device listed, it took 3.5 s of processor time.

- **Inlets are judged together.** Two inlets that share a line must both fit in it.
- **Stores count as full**, so an empty supply is not reported. The exception is an empty store that has a line into it and no device that fills it. Lines pass through such a store without filling it, so it has nothing of its own to give.
- **Every device is checked**, also one that is switched off.

A device that is not listed can still be denied. The check looks at one device and one lot, and allows each line its largest carried fraction. It leaves out other devices on the same line, current stock, output space, and a `minimum_ppm` that needs several lots at once. Between the listed cuts and `enough_us`, a device can be served in some cuts and denied in others. With 950 ms cuts the line above passes 9 or 10 units in turn.

The rule is checked in [line_rates.rs](../crates/conversion/tests/line_rates.rs), where the engine confirms each answer on 500 random plants.
