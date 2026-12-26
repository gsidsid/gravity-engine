# How many ships can crowd together

In a physical world, ships that touch are solved as one contact group. The cost of a tick grows with the number of touching ships and with the parts in each ship. [The crowd test](../crates/coupling/examples/crowd_bench.rs) measures it without a server or database.

```sh
cargo run --locked --release -j 2 -p gravity-coupling --example crowd_bench -- check
cargo run --locked --release -j 2 -p gravity-coupling --example crowd_bench -- time
```

`time` accepts part counts and a number of ticks, for example `time 8,32 1200`. Run it on a machine that is doing nothing else. The last line says `"quiet":false` if the machine was busy, and those times should not be used without a check of what else ran.

## Limits

**Plan for no more than 32 ships of up to 32 parts in a world where pilots can fly them all together.** In each cell, the first time is the slowest 1% of ticks for the step and for encoding the world. The second adds the time the server needs to hash the world. The target for the second is 12 ms. A tick at 60 Hz lasts 16.67 ms.

| Ships in one pile | Even hull, 32 parts | Uneven hull, 8 parts | Uneven hull, 32 parts |
| ---: | ---: | ---: | ---: |
| 16 | 0.6 / 0.9 ms | 0.8 / 1.2 ms | 2.5 / 3.5 ms |
| 32 | 1.3 / 2.0 ms | 1.8 / 3.3 ms | 5.0 / 9.7 ms |
| 48 | 2.2 / 3.5 ms | 3.3 / 5.8 ms | 9.5 / 17.9 ms |
| 64 | 3.3 / 5.1 ms | 6.5 / 10.0 ms | 12.3 / 23.4 ms |
| 96 | 6.2 / 8.9 ms | 7.8 / 13.0 ms | 19.6 / 35.9 ms |
| 128 | 8.6 / 12.1 ms | 10.6 / 17.3 ms | not run |

The engine joins boxes that share a whole face into one box for contact. In the **even** hull all boxes line up, so each ship is one box to the solver. In the **uneven** hull (`stepped` in the output) every second box is 1 cm slimmer, so none can be joined. A real design lies between the two.

| Hull | Step and encoding pass 12 ms | Pass 16.67 ms |
| --- | ---: | ---: |
| Even, 8 or 32 parts | not at 128 ships | not at 128 ships |
| Even, 128 parts | 128 ships | not at 128 ships |
| Uneven, 8 parts | not at 128 ships | not at 128 ships |
| Uneven, 32 parts | 64 ships | 96 ships |
| Uneven, 128 parts | 4 ships, the fewest tested | 4 ships |

These times come from an Apple M2 with eight cores on 25 December 2026. The run for 8 and 32 parts counts as quiet, with a load of 3.1 at the start and 3.3 at the end. The rows for 128 parts come from a run just before it, during which the load rose to 7 as a backup started. Where the runs overlap they differ by less than 10%, except for 64 uneven ships of 8 parts, which took 4.7 ms in one and 6.5 ms in the other. The time to hash is measured apart, at 2.65 ms per megabyte, and added. Storing each tick in the database is not included.

## Fast meetings and small parts

**The limit above is for ships that press together slowly.** When uneven hulls meet fast, or have very small parts, single ticks can take far longer, even with four ships. Nearly all of that time goes to the check that stops fast ships from passing through each other. It compares many pairs of parts, so it depends on parts and speed more than on the number of ships.

For uneven hulls of 32 parts, fast begins at about 3 m/s for each ship. When 32 of them met at 2 m/s, the slowest tick took 4 ms. At 3 m/s it took 17 ms, and at 5 m/s about 36 ms. Smaller parts start sooner: 16 ships of 64 parts needed 26 ms at 2 m/s.

During such a tick the region of the fight slows, and with `--one-clock` the world slows for everyone. Neither stops. With `--recover-stalls`, a tick from 500 ms to under 2 seconds holds the world instead.

In this test uneven four-metre hulls fly to one point, with damage off. Each row covers three seconds, which is 180 ticks.

| Ships | Parts | Speed of each ship | Slowest tick | Ticks over 16.67 ms |
| ---: | ---: | ---: | ---: | ---: |
| 16 | 16 | 25 m/s | 13 ms | 0 |
| 32 | 16 | 25 m/s | 62 ms | 1 |
| 4 | 32 | 25 m/s | 57 ms | 43 |
| 16 | 32 | 2 m/s | 3 ms | 0 |
| 16 | 32 | 10 m/s | 61 ms | 3 |
| 16 | 32 | 25 m/s | 240 ms | 63 |
| 16 | 64 | 10 m/s | 302 ms | 150 |
| 16 | 64 | 25 m/s | 823 ms | 149 |

Even hulls of 32 parts stayed under 3 ms, with up to 32 ships at up to 25 m/s. Uneven hulls of 128 parts, each 3 cm long, needed up to 1.9 seconds for one tick while only pressed together.

So for ships that strangers fly, line boxes up so that they share whole faces, or keep uneven hulls to about 16 parts. Then 32 ships that met at 10 to 35 m/s had at most three slow ticks, the longest 62 ms. Measure any other design. Lowering the number of pilots does not prevent these ticks.

## Setting a limit

Limit the pilots a world has room for, with `--actors` (`GRAVITY_ACTORS` in a [deployment](deploy.md)) or the ships in the authored document. Any pilot can fly to any other, so plan for all of them in one place.

Don't lower `Physical::limit` for this. It counts ships in the contact solver. If one more ship needs contact, the step fails with `CONTACT_CAPACITY` and the world stops. Keep it at least as high as the number of ships. The default of 128 is also the most ships a physical world can hold.

## Above the limit

Nothing is skipped or simplified. When steps take longer than a tick, the world runs slowly: every tick is still computed and saved in order, and the time at which it is due moves. The server logs `slow` when this starts, and again when the world has kept up for a second. `slowed_us` in its reports says how much time was given. Pilots can still join and command ships, and normal speed returns when the crowd parts.

The speed follows the measured time of whole ticks, saving included, so a database that is always slow also slows the world and does not stop it. There is no limit by number of ships and no slowest speed. Each frame tells the pilot the speed in steps of 5 percent.

A single pause of the computer or the database is not a slow step. After a short one the world catches up in the time its steps leave free. If steps leave less than a tenth of a tick, it can't, and the world counts as slow for a moment. When a pause puts the server 500 ms behind, it still stops with `safe frontier lag exceeded`, or holds the world with `--recover-stalls`.

If the computer pauses during a step, the server can't tell the two apart and treats it as a slow step. The world goes on later than planned and does not stop. With `--recover-stalls`, one such pause from 500 ms to under 2 seconds holds the world instead.

A restart computes the ticks since the last checkpoint again before pilots can join. A checkpoint comes every 30 seconds of world time, and also once the ticks since the last one took a second to compute. So a restart computes about one second, also after a slow crowd.

## How it is measured

- **Pile.** Four-metre hulls stacked like logs. Every ship thrusts toward the middle at a tenth of full flow, so the pile closes and stays pressed together. The first three seconds are not timed. Hull positions confirm that piles of 32 ships or more form one touching group from start to end. Smaller piles touch at first and come apart later, so their slowest ticks are the ones to read.
- **Damage off.** The impact limit is raised, because a damaged ship loses its engine and drifts away.
- **Check.** 16 ships in a pile, and 8 pairs meeting head-on at 2 to 50 m/s, run at 60 Hz and at 240 Hz. Every ship that is hit in the finer run must be hit in the 60 Hz run, and no pair may pass through each other.

The check passes for both hulls. First contacts differ by at most one 60 Hz tick. Piled hulls overlap by up to 7 mm. In fast impacts the 0.5 m hulls briefly sink into each other by up to 144 mm at 60 Hz and 183 mm at 240 Hz, and none pass through.

## Not covered

Ships resting on ground, joints between ships, survey traffic, and hull shapes other than a row of boxes. The fast meetings were timed with a private copy of the crowd test, so the command above does not repeat them.
