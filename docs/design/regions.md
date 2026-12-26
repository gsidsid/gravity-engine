# Regions with their own clocks

One world has one writer and one clock today, so one slow tick slows everybody. A tick has
to finish in 16.7 ms. A fight of 16 ships with 32 parts each needed up to 240 ms.

This design splits a world into **regions**. A heavy fight slows only itself, at full
fidelity. When it ends, its ships return without a jump and without fast-forwarding.

Status: the ideas below were tried on the engine crates. The code on this branch is a first
version. Read the checks in its commit message before you rely on it.

## Rules

1. A region is one `Domain` with its own thread, clock, hash and saved history. The first
   region is the **sky**. Its clock is the time of the universe, and every ship that needs
   no slower clock is in it.
2. Every region computes the same ticks of 1/60 s. Speed only decides *when* a tick runs. It
   is never an input of the physics.
3. Speed follows the measured time of a tick, its commit included. There is no limit by
   count of ships, parts or players, and no slowest speed. A region whose ticks fit in real
   time never slows.
4. Lost time is not given back. A returning ship is carried along its orbit to the time of
   the universe. Its fuel, heat, power and cooldowns continue where they were.
5. Regions follow interaction, not place. Watching a fight does not join it.
6. A contact is never cut. All craft that touch leave together, into a new region, and their
   solver goes with them. So a fight that surprises the server can still leave. Nobody
   returns or changes regions during a contact, because two solvers can't be joined.
7. What a region tells outsiders must not reveal hidden ships. Its speed is shown in steps
   of 5 percent.

## Crossings

A ship moves by a **passage**, in two steps that need no common transaction. A common one
would make the sky wait for a slow tick.

1. The region it leaves takes it out with `Input::Depart` and, in the same commit, writes a
   row in `passages` with everything about it.
2. The region it enters puts it in with `Input::Arrive` and marks the row in the same commit.

So a ship is always in exactly one place, also when the server ends in between. A restart
finds the open rows and goes on. `audit` checks the rows against both histories.

- `Way` in `crates/coupling` carries positions and directions along an orbit from one time
  to another. The slower region sets the orbit: `guide: true` means that of the region left.
- Every time in a ship moves by the difference of the clocks. With no difference, every bit
  stays the same.
- Leases go along with the next generation. Controls stamped with the old clock are dropped,
  and the last one stays in force for the rest of its time.
- Two regions exchange ships through the sky.
- For a moment nobody computes the ship. Until it has entered, views show its last state,
  carried on along its orbit.
- A pilot who joins during a passage follows the ship when it enters. If the pilot of a
  lease does not come within 4 s, the lease ends.
- A pilot with ships in two regions can get two events with the same number. This is a
  known limit.

## The server

`crates/transport/src/server/regions.rs` starts and ends regions, one order at a time.
`Control::{split, merge}` is the way to give such orders. The table `regions` holds the open
ones, and a restart opens them again at their own times.

`server/plan.rs` gives them without anybody's help. Four times per second it hands the latest
state of every region and its measured load to `Adapter::planner`, on a thread of its own. In
a physical world that calls `touch` and `decide`. The planner looks ahead for the time
between two plans, two of the slowest ticks and one second. An order can come too late, for
example because a contact began. Then nothing changes and the next plan tries again.

Before a group leaves, the server checks that the target has room for it. Only the server
moves ships between regions, one group at a time, so the room is still there when they come.
A region that is so slow that pilots would soon be dropped takes nobody in.

`--one-clock` turns the planner off. When several machines run one world,
only the machine with the sky plans, and it sees only the regions that it runs itself. The metrics count splits, merges and orders that could
not be done, and give the speed of each open region. Pilots don't learn how many there are.

A pilot follows their own ship. A client that names the feature `regions.1` gets a second
`Welcome` on the same connection and starts again from the next frames. Any other client is
closed with `moved` and joins again.

`Adapter::look` builds the view of a pilot from their own region and the latest states of the
others. Each of those is continued to the present by its speed, for at most 200 ms, carried
to the time of the universe along its orbit, and from there to the time of the viewer.

Ships between two regions are drawn from the last state before they left. Their own time
stands still until the step that lets them in begins, and then goes on, also while that step
is still computed. The orbit of the region that sets their way carries them all the time. So
beside the group they stop for a tick or two and never step back. A new region begins at
the moment they left, so on the way into one they don't stop at all. Two limits remain:

- Another machine can't tell in time when it lets them in. Their time goes on at once then,
  and the ships step back by the few milliseconds that it took.
- A slow region is drawn up to 200 ms ahead of its last state. When its ships leave, they
  step back by what it had not computed: 1.3 m for ships that part at 20 m/s, at a third of
  the normal speed.

## Speed

`Pace` in `server/pace.rs` measures whole passes of the writer. The mean of the last eight,
without the longest, is the load. The clock goes down to the load quickly and returns
slowly, and steers to 50 ms of lateness over eight ticks. That much waiting work keeps the
processor busy when ticks are uneven, so no speed is lost next to the load. One pause of the
host costs no speed. A slow database slows a region and no longer stops it.

Measured with `apps/universe/tests/pace.rs` on a cloud machine with four cores at 2.1 GHz:
ships of 32 uneven parts, pressed together by their engines, with a pilot and a database.
The time is that of a whole pass. *Allowed* is 16.67 ms over that time.

| Ships in the fight | Pass | Allowed | Speed | Sky |
| --- | --- | --- | --- | --- |
| 16 | 7.6 ms | 100% | 100% | 100% |
| 32 | 14.1 ms | 100% | 100% | 100% |
| 40 | 18.1 ms | 92% | 92% | 100% |
| 48 | 22.9 ms | 73% | 73% | 100% |
| 64 | 33.4 ms | 50% | 49% | 100% |
| 90 | 48.9 ms | 34% | 34% | 100% |
| 125 | 70.3 ms | 24% | 25% | 100% |

Three fights of 40 ships at once, with everything on the same cores:

| Cores | Speed of the fights | Sky |
| --- | --- | --- |
| 4 | 80 to 86% | 100% |
| 2 | 43 to 47% | 100% |
| 1 | 11 to 14% | 99 to 100% |

On Linux the threads of regions run at a lower priority (`nice` 5) than that of the sky.
Without it, the sky ran at 77% on one core. Lowering needs no rights, and raising the sky
would. On macOS the call would slow the whole server, so all threads are equal there. On one
core the fights run at about 80% of what their own passes allow, because the time a thread
waits before its pass also makes it late.

Each periodic report of a writer names its `domain`, its `speed` since the last report and
the time of whole passes (`pass_us`).

A new arrival waits only while a tick of the region takes more than half of the 2 s after
which connections are dropped.

## Links between regions

- **Touch.** Ships that can come into contact share a region, a solver and a clock.
- **Follow.** An effect that acts one way, such as engine exhaust, does not join regions. The
  region that is hit may not run ahead of the one with the engine. Its tick N reads the
  engine's record of tick N-1, so both can compute at once. A record is kept until the
  slowest follower has passed it. The follower saves the records it used, so its history can
  be replayed alone.

A launch beside a busy port therefore slows only the ships its jet hits, and only if the
rocket itself is slow.

## Splitting and merging

A group is a set of ships that can touch each other within the time looked ahead, with
their speeds, the thrust they have and the fastest piece that can break off. Contact is
certain only when it is too late to leave, so a group has to leave while it approaches.

- Split a group off when the measured load of its region, plus the estimated cost of the
  contact, no longer fits in a tick. Scale the estimate by measured over estimated cost so
  far. A docking that fits stays in the sky.
- Wrecks are part of the group whose ships they can reach, and cost time like ships. Only
  ships count for the room of a region and for a contact that keeps a group there: one that
  pushes a wreck may return, and the solver begins that contact anew. Wrecks alone stay.
- Merge a group back when it has not been in contact for a while and, even if all of it
  touched, would fit in half of the time that the sky has left. So a fleet that flies on
  in formation does not keep its slow clock. A ship that nobody can reach always returns.
- Leaving at a full tick and returning at half, after a wait, keeps a group on the edge
  from going back and forth.
- A group that is already in contact leaves by copy. The cargo holds the solver without
  everybody else. The new region has its own orbit through the centre of the group, and the
  solver is shifted to it.

The course after such a split is not the one without it. The solver goes through contacts in
the order of a list, which changes when others leave it, and a burn elsewhere no longer
divides the tick. In tests of ten seconds beside other contacts the two were up to 4 m apart.
Neither is more right: a change of 1e-12 m/s grew to 0.2 m in one of these fights. What holds
is that nothing jumps, momentum and stocks balance, and replay and restart are exact.

For this the contact has to enter a new region at the tick it left. So a new region stands
still until its first cargo comes, and then runs its empty ticks up to that moment. An arrival
is never refused because of a contact: at another tick, or in a region that has held craft
before, the solver of the group begins anew from the same motion. That happens only if a server
ends while a contact is on its way.

## Several machines

Passages and the fence of a journal already work between processes that share a database.
`crates/store/src/placement.rs` decides which machine runs a region.

- The table `placements` has one row per region with its machine and a deadline. A `Host`
  claims regions for its machine, and a `Holding` renews the deadline.
- After the deadline any machine can take the region over from its last commit. The same
  transaction raises the fence, so the old writer cannot commit again, also when it was only
  paused. A machine that ends in order lets go, and nobody has to wait.
- Only the clock of the database counts. A region stands still for at most about one term
  plus the time of the replay.
- A machine that stops inside a transaction keeps its rows locked. PostgreSQL ends such a
  transaction after one term, so every write has to use the connections of the `Host`.
- `Holding::left` is zero before the deadline in the database. From then on a machine must not
  show its region to pilots, because another one may be ahead of it.
- A machine asks for `free` regions and claims as many as it has room for. Nothing balances
  the load beyond that.

### One view from all machines

`crates/transport/src/server/mesh.rs` connects the machines. The name of a machine in
`placements` is the address where the others reach it. `server::run_mesh` starts a server
that takes part.

- Each machine asks every other one for the outlines of its regions, 20 times a second. An
  `Outline` holds what another region may know of a craft: place, speed, how it is turned
  and turns, size, design, beacon, frame and whether it stands on the ground, in 135 bytes. It
  also has the damage of each craft that was ever harmed, all wrecks and the debris of the
  last second. `Adapter::look` alone reads it, and no pilot ever gets one, because it also
  holds what they can't see.
- At most three reports are on their way to a machine. A slow connection gets fewer, and
  never a queue of old ones.
- The sky's machine also tells the time of the universe. The others follow it and add
  half of the quickest round trip.
- The craft of a silent machine fly on along their orbits for one term. Then they are gone
  from all views, until some machine has the region again.
- During a passage the last state of the craft goes to all machines, so they stay visible.

Every machine accepts every pilot and checks the grant. If their ship is on another machine,
`stream/relay.rs` passes the packets on. When the ship changes machines, the first machine
opens the next connection, and a client with `regions.1` only sees the usual second
`Welcome`. If the machine with the ship dies, the pilot is closed with `stopping`.

Both sides of a connection prove that they know `GRAVITY_MACHINE_SECRET`, which has at least
32 characters. It has no option on the command line, and nothing prints it. What follows is
neither encrypted nor signed, so the machines belong on a private network. A listener that
is not on loopback needs `private_network: true`.

What is missing:

- a server that takes over free regions while it runs, or runs regions besides the sky's
  that others can take. `split` and `merge` only work where the sky runs.
- After a crash of the sky's machine, the time of the universe goes on from the last commit
  of the sky. That can be behind the other regions.

## Known limits

- A large fleet that flies on in very tight formation keeps its region and its old lag if a
  contact of all its ships would not fit into half of what the sky has left.
- Two fights that approach each other while both are in contact stay in their own regions
  until one of them parts. Their ships pass through each other for so long.
- An outsider sees ships step once when they enter a region, and once when they return. The
  view carries them on at full speed during the passage, but their clocks stand still until
  the new region runs. The step is the length of the passage times the speed of a ship
  relative to the orbit of its region. In one run with ships at 5.2 m/s it was 0.46 m on the
  way in, for 87 ms, and 0.19 m on the way back, for 36 ms. At 100 m/s, 87 ms are 9 m.
  Between crossings no step was above 0.12 m, which is the half pixel that a client may be
  off at that distance.
- One very long tick is a visible freeze at any speed. Damage work has to keep single ticks
  near 50 ms.
- The return is exact for circular orbits. At an eccentricity of 0.1, 60 s lost and 1 km from
  the middle of the region, the error in orbital energy equals about 65 mm/s.
- A restart computes the steps since the last checkpoint again before it opens a region. A
  checkpoint comes every 30 s of a region's own time, so a region that ran at a tenth of
  the speed can take minutes. The sky doesn't wait for that. Until then nobody sees the
  ships of the region, and their pilots look on from the sky.
- In a world with `--damage`, the planner allows 20 m/s for the pieces of a ship that breaks
  up. A small piece that is hit again before the next plan, 0.25 s later, can be faster than
  that. It then stays in its own region, and passes through ships of others until it is moved.
- One task does all orders, so a crossing into a slow region holds up the next one.
- Reinforcements arrive sooner, as a slow fight sees it.
