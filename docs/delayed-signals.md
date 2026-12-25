# Signals that travel at the speed of light

`gravity-regions` normally shows a source where it is now. At 1.5 × 10¹¹ m that is wrong by 500 seconds. The opt-in [delay module](../crates/regions/src/delay.rs) shows each source where it was when the light arriving now left it. The [link module](../crates/regions/src/link.rs) estimates what a radio can carry over that distance. Nothing changes for a host that uses neither.

```sh
cargo test --locked --release -j 2 -p gravity-regions --test delayed_signals -- --nocapture
```

The [tests](../crates/regions/tests/delayed_signals.rs) need no server, database or browser.

## Use it

The host keeps one `Archive` for each inertial frame. At every step it records a `Knot` for each source and each body that can block light. It then asks what a receiver sees.

```rust
let mut archive = Archive::new(Limits { sources: 64, bodies: 16, knots: 2048, reach_m: 3e11 })?;

// Every step, for everything that exists:
archive.record_source(ship, Knot {
    at_us: now, position_m, velocity_m_s, value: Emission { watts: 20., channel: 7 },
})?;
archive.record_body(moon, Knot {
    at_us: now, position_m, velocity_m_s, value: Extent { radius_m: 1.7e6 },
})?;

let seen = archive.observe(now, revision, &receiver, 32)?;
send(&seen.delayed);            // to the recipient
log(&seen.missing);             // for the host only
```

`receiver` is the ordinary `Receiver`, with its position at `now`. Assignment, channel, range, flux, order and the result cap work as they do for `Receiver::project`. The answer holds an ordinary `View`, so `admit` and `decide` work unchanged. Each hit also has an `Arrival` with the direction to where the source was and the one-way `delay_s`.

| Event | What to record |
| --- | --- |
| Power or channel changes | A knot at that instant with the new value |
| Impulse | Two knots at one instant and position, with the velocity before and after |
| Source or body disappears | A last knot, then `end_source` or `end_body` |
| Ended entries take up room | `retire(now)`, which waits until their last light has passed `reach_m` |

## How much history to keep

A receiver that looks as far as `reach_m` needs `reach_m / c` seconds of knots, plus one step on each side. At one knot a second, 1.5 × 10¹¹ m needs about 502. `Limits` fixes the storage at the start, at no more than 2²⁰ knots in total. When an entry is full, its oldest knot is dropped.

Position between knots is the cubic that matches position and velocity at both. The error grows with the fourth power of the spacing. For a 7,000 km orbit seen from 10,000 km:

| Spacing | Position error |
| ---: | ---: |
| 1 s | 3 × 10⁻⁸ m |
| 10 s | 2 × 10⁻⁴ m |
| 60 s | 0.3 m |
| 120 s | 5 m |

A knot takes 72 bytes in memory and about 140 as JSON. On a loaded Mac laptop, observing 100 sources past 20 bodies with 1,024 knots each took 0.8 ms, and recording took 0.2 µs per knot. The spacing errors and costs are one-off measurements and not part of the tests.

## When there is no answer

`missing` lists each assigned source that the archive could not decide.

| Reason | Meaning |
| --- | --- |
| `Trimmed` | The light left, or passed a body, before the oldest knot kept |
| `Unrecorded` | The host has not yet recorded that far for the source or a body |

The recipient simply sees no reading for that source, the same as if it were hidden. `missing` contains global IDs and cannot be serialized, so that it is not sent by accident. A source is in neither the view nor `missing` when it is blocked, out of range, on another channel, or its light has not arrived yet.

## What the tests show

- **Uniform motion.** 2,000 random cases at up to 0.899 c match the closed form. The worst light-path error is 9 × 10⁻¹⁶ of the distance scale.
- **Orbits.** Three Kepler orbits match a separate bisection of the light equation, off the knots.

| Source and distance | Knots | Delay error | Position error |
| --- | ---: | ---: | ---: |
| 7,000 km orbit from 4 × 10⁸ m | 1 s | 4 × 10⁻¹⁶ s | 7 × 10⁻⁸ m |
| Eccentric orbit (0.7) from 1.5 × 10¹¹ m | 2 s | 1 × 10⁻¹³ s | 2 × 10⁻⁵ m |
| Planet from 7.8 × 10¹¹ m | 1 h | 1 × 10⁻¹² s | 2 × 10⁻⁴ m |

- **No news travels early.** A source 10 light-seconds away changes power, channel and course. Every view before the light arrives is byte-identical to one where nothing changed. Views already delivered do not change when asked for again.
- **Blocking follows the light.** A body blocks if it touched the light at the moment the light passed it. In one test the instantaneous rule gives the opposite answer at two times. In 400 random cases with curved motion the result matches 40,000 samples along each ray.
- **Gaps are explicit.** After 400 steps in a 16-knot archive, older queries report `Trimmed`, never an empty sky.
- **Hidden sources leave no trace.** A source that is blocked, out of range, on another channel, unassigned, not recorded, or whose light is still under way changes no byte of the recipient's view, even with the result cap full.
- **Restore.** Saving and restoring at all 90 steps gives the same bytes. A saved archive that breaks the recording rules is refused.
- **At rest** the view equals `Receiver::project` in 300 random scenes.

## Radio links

`budget` applies the Friis equation, thermal noise and the Shannon limit. Give it the `distance_m` of a hit, so that it is only asked about sources in view.

```rust
let b = budget(&transmitter, &listener, &Demand { bits_s: 1e5, eb_n0: 1.26 }, hit.distance_m)?;
if b.carries(&demand) { /* ... */ }
println!("{:.1} dB margin", decibels(b.margin));
```

| Field | Meaning |
| --- | --- |
| `received_w`, `noise_w` | Power at the listener after losses, and `k·T·B` |
| `capacity_bits_s` | Shannon limit for the bandwidth |
| `supported_bits_s` | The rate the coding reaches, never above that limit |
| `margin` | Received energy per bit over what the demand needs |

Gains and ratios are linear. A gain of 48 dBi is `10^4.8`. `margin` ignores bandwidth, so use `carries` to decide whether a rate fits. The tests compare the results with the usual decibel form and with the flux in the view.

## Rules for the host

- **Record everything that exists before you observe.** A new source or body cannot start earlier than anything already recorded, because that could change a delivered view. `observe` refuses a time that recording has not reached. Call `advance` if there is nothing to record.
- **Do not teleport.** Motion faster than 0.9 c between knots is refused. After a jump, end the entry and use a new ID.
- **Keep one frame.** All positions are in one inertial frame. Convert before recording.
- **Treat a view with `missing` entries as provisional.** An `Unrecorded` source may appear once its history is filled in.
- **Never send the archive to a client.** It holds every source and global ID.

## Limits

- Light travels in straight lines at c in empty space. There is no refraction, gravitational bending, relativistic Doppler shift or change in brightness from motion.
- A source sends equally in all directions. The `Scanner` in `sensing.rs` has lobes, frequency bands and hysteresis, but keeps its own fixed latency and does not use this archive.
- Only the one-way delay is modelled. There is no message queue, and no solver for when a signal sent now will arrive.
- Antenna gains are those toward the other end. The host applies pointing. There is no interference, polarization, weather or solar noise.
- Below one metre, flux and link power use one metre. Link power never exceeds what was sent.
- A body can block a source without being seen, so a recipient may infer it from a known source going dark.
