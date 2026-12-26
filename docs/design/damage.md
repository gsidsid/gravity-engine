# Damage by degrees, and ships that break all the time

Ships should show wear before they fail, and a world should stay fast while ships of any size are damaged and destroyed in it all the time. This is the design for both. Damage on each ship part and breaking up are built in `crates/coupling`. Clients receive damage, wrecks and debris. [Ship damage](../ship-damage.md) describes the messages.

## What is built

A world opts in with `Physical::with_damage()`, which gives a `Damaged` world. A plain `Physical` world keeps its rules and its saved bytes. The server's rules for worlds with damage are called `gravity.physical.1.6.0`, and `Worn::convert` is the converter for an [upgrade](../world-upgrades.md).

Each part has a level from 0 (sound) to 1 (destroyed) in 16 bits. It never heals by itself.

| Source | Rule |
| --- | --- |
| Hit | Below half the hull's impulse limit there is no harm, however often it repeats. Above it, with `r` the impulse divided by the limit, the share `(2r - 1)²` of the ship's mass can be destroyed. The struck part takes it first. The rest goes to its neighbours by joints, so a harder hit never does less harm. |
| Heat | From 80% of the allowed temperature rise a part loses strength, a twentieth each second at 90%. At the limit it is destroyed. The rule runs on a fixed beat of 100 ms of the world's own clock. |
| Loss of the ship | When half of its mass is destroyed, or it has no power, or it hits the planet. |

- **Engine.** Thrust falls in steps of one percent with the parts that hold the engine. Fuel flow stays the same, so the fuel balance and the planned ends of burns stay correct. An engine at zero closes its feed and cannot be opened again.
- **Cause.** The source that did more harm than all others together: impact, heat, air load or overload. The last two have no rule yet.
- **Char.** How far the skin was ever scorched, from 0 at 60% of the allowed rise to 1 at the limit. It is kept apart from the cause, because skin darkens before it loses strength.
- **Marks.** The last 16 hits: part, cause, time, size, and the point and normal in that part's own frame, so a mark moves with its part.

Every pilot who can see a ship gets the section `damage.v1` with these values. A ship that was never harmed has no record, costs nothing and sends nothing.

Limits today: a design does not say which part holds the battery or the controls, so power does not weaken by degrees.

## Any kind of ship

The rules must fit winged craft with landing gear, large launch vehicles, and everything in between.

- Values belong to a part, never to a named zone such as a nose or a cabin.
- What a damaged part loses depends on what it does. A part with two jobs follows both rows.
- Several engines fail one by one. A lost wing, leg or stage takes its force, heat and contact shape with it.
- A part is known by its position in the design, by ascending part number from 0. That never changes when parts break off. A piece keeps the design and the numbers of its ship.

The curves below are first guesses. The engine, the tank at 1 and the joints at 1 are built.

| The part | At damage d | At 1, or when it breaks off |
| --- | --- | --- |
| holds others (every part) | joint strength falls | its joints may break |
| engine | thrust falls | no thrust |
| tank | above 0.5 it leaks, faster with more damage | its fuel is lost |
| lifting surface | keeps its lift up to 0.5, then loses it | no lift |
| hinge | turns slower, above 0.8 it jams | stays at its last angle |
| leg | less stiffness and strength | carries nothing |
| skin | takes more heat for the same flow | no protection |

## Breaking up

### How it works now

The rules below run in every `Damaged` world, in `breakup.rs`.

- **When.** The joints of a part let go when that part is destroyed, by whatever cause. Joints do not weaken by degrees yet.
- **The ship** is the heaviest piece that is still joined together, with the lowest part number among equals. It keeps its number, pilot, battery and record. A ship with no sound part keeps one destroyed part.
- **The tank** sits in the part nearest to the design's center of mass. When that part leaves the ship, the fuel and cargo leave as debris.
- **Lost parts count as lost mass**, so a ship that breaks in two may be lost although most parts are sound.
- **Wrecks** are solid pieces of at least 1% of the design's mass. They collide, wear down and fall to the planet, but do not split again. One that is half destroyed becomes debris.
- **Speed limit.** No wreck leaves its ship faster than `LEAVE_M_S`, 20 m/s. Pieces separate only by the spin the ship already had, so a cap on their speed would break the balance of momentum. A piece that would be faster leaves as debris instead, with its true motion. The center of mass of the ship itself also moves when it loses parts. It then flies on with the speed that point of the hull already had.
- **Debris** is read with `damage().wreckage().debris(after)`. It is one body with its parts, mass, motion, spin and a seed, and is never saved. The seed tells which debris is new.
- **Replacement.** `Damaged::scrap` takes a lost ship out and leaves its hull as wreckage. `install` puts the next one in.
- **Events.** `PARTS_LOST` for each split, and `BROKEN_UP` when the split loses the ship.

Rule 3 allows 8 pieces for each ship, with the ship itself. Rule 5 is 1024 parts at one instant, first come first served. Rules 6 and 7 are met in another way: boxes that share a face are joined into one for the solver, and parts in exactly the same state share one heat calculation. Neither changes a result.

A tick may have several instants, for example when a burn ends inside it. A ship that is hit at two of them splits twice.

### What it cost before

One ship as a flat sheet in `gravity-mechanisms`, with every joint breaking in the same step. Two runs on a busy Apple M2, so read them as sizes, not limits. A step at 60 Hz has 16.67 ms.

| Parts | Whole ship, each step | First step of the breakup | Each step after it |
| ---: | ---: | ---: | ---: |
| 32 | too small to tell | 15 ms | 3 ms |
| 128 | 1 ms | 0.1 s | 18 to 20 ms |
| 256 | 2 ms | 0.2 s | 34 ms |
| 512 | 4 to 9 ms | 1.1 to 1.3 s | 140 to 330 ms |

There were three causes. Each broken joint was a separate edit that rebuilt the pieces on both sides. (Joints that break in the same step are now one edit, which is about seven times faster at 256 parts.) Every fragment becomes a full physics body next to all the others. The server encodes and hashes the whole world in every tick, at 2.65 ms per megabyte, and the temperatures of a part alone take 48 bytes.

### Rules

1. **Damage never rebuilds a ship.** A hit changes numbers only. The hull changes only when a joint breaks.
2. **One split per ship and tick.** All joints that break in a tick are applied together, and the connected pieces are found once.
3. **Few real pieces.** At most 8 pieces of one ship become physics bodies, heaviest first. The rest is one debris message with parts, place, velocity, spin and seed. Every client draws the same debris from it, and the server keeps nothing.
4. **A limit on wreckage for each region**, 64 bodies to start with. Above it the oldest small pieces go first, by the region's own ticks. Pieces with cargo or a pilot are kept as records and leave contact last.
5. **New contact shapes are spread over ticks**, a fixed number of parts per tick in a fixed order.
6. **Large ships collide as a few sections.** The hit point then selects the part.
7. **Temperatures per section** while a ship is cool, per part only where it is hot.
8. **Mass, momentum, spin and fuel balance.** What leaves as debris is counted as it leaves, not dropped.

The numbers 8 and 64 are first guesses, and the load test sets them. They are part of the world's rules. Measured time must not choose them, or a replay would give another world. Measured time may only decide how fast a region's clock runs.

### In a region that runs slowly

A busy region may run slower than the rest of the universe. It computes the same ticks of 1/60 s, only later. That holds with these rules:

1. The rate is never an input to the model. It decides when a tick runs, not what is in it.
2. Marks, debris and the age of wrecks carry the region's time. Clients draw debris by that clock.
3. Whatever can touch shares one clock.
4. When ships leave for another region, each wreck goes with the ship it touches, or else with the nearest one, so the last ships to leave take all of them and the region can close. A wreck keeps its number, its marks and its age. Every group that leaves the first region takes a block of 2^32 unused numbers along, and a group that leaves another region gets a small part of the unused ones there, so two regions never give out the same one. If a region gets more than 64 wrecks this way, the oldest become debris; an arrival is never refused for that.
5. A region gives an estimate of its cost before each tick, as a relative number from its bodies, wreck pieces and waiting shape work. No single tick should take more than about 50 ms, because one long tick is a freeze at any clock rate.

### Three sizes of update

The interest filter picks one for each viewer. *Near* has all values for each part, with marks and debris. *Middle* has damage and attachment for each section. *Far* has one value for the ship. After a full state on entry, only changes are sent. Debris messages expire, so late arrivals do not get them.

### Acceptance

100 ships of 256 parts, 10 of them destroyed every second for 10 minutes and replaced, with no graphics:

- the slowest 1% of ticks stay under 12 ms on an Apple M2
- saved state does not grow
- mass and momentum balance
- a restart gives the same world

Timings from shared cloud machines do not count for the first point. The other three can be checked anywhere.
