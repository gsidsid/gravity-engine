# Handover for open tasks

Working notes for the agents that take these tasks. This branch is never merged. Read docs/cloud.md first.
The probes were written against the source just before 0.1.0 and may need small changes. Paths under `.local` in the texts do not exist in a clone. What is needed from them is in the folders here.

## T122 · Show journal growth, checkpoint time and contacts in the server metrics

From T113. Spec 14.3. /metrics has tick, step time, commit age, queue, sockets, bytes and connection endings. Missing: lag behind real time as its own figure, checkpoint and archive time, journal size, transaction retries, contact and activation counts, and rejected solves. The writer already measures several of these and prints them as JSON lines. Rules: no pilot names, keys or ids as labels.

### Acceptance
Each listed figure is in /metrics with a help line, or the guide says why it is left out. A test reads them from a running world. No label can hold a pilot, ship or command id.

**Edit:** crates/transport, crates/store/src/maintenance.rs, apps/universe/src/physical.rs, docs/deploy.md

**Waits for:** Nothing. `T122/apply.py` holds an uncompiled draft for the tree before 0.1.0. Read it, then write the change on main. Agree with the ship damage work on `apps/universe/src/physical.rs`.

## T124 · Give multiplayer worlds air, ground and landing

From T113. crates/aero, crates/environment and the planet work in T094 cover drag, heat, terrain and touchdown, but shared worlds use none of them: in the physical profile the ground is an error (T115), and in the fleet profile ships pass through the planet. Large. Start with a short design note on this task: which provider the physical profile takes, how surface contact joins the existing contact groups, what is saved, and what one tick costs with 32 ships. Then build the smallest complete path behind an optional feature: one ship enters air, heats, lands and takes off in a shared world. Build on the T115 fix, and take terrain from T094 instead of writing another.

### Acceptance
In a shared world a ship can enter air, land, stay down, save and restore, and take off, while other ships keep flying with unchanged paths. Results match the standalone surface program within its stated bounds. A world without the feature behaves bit for bit as before. Step time with 32 ships is measured. The guide and limits are updated.

**Edit:** crates/landing, a small part of crates/coupling/src/lib.rs

**Waits for:** Nothing. Start from branch `work/T124`: part 1 is drafted there with tests. In its private build before 0.1.0, 4 of 5 site tests passed and `touching_a_parked_ship_wakes_it_before_impulse_transfer` failed. It has not been compiled on main. `T124/design.md` is the design. `cost.rs` and `rest.rs` are its probes. The ship breakup work also edits crates/coupling/src, so keep that change small and merge often.

## T138 · Let plugins act beside ships in the flight world

Follows T137, which runs plugins in a world without ships. Here a world holds a flight model (Fleet or Physical) and a set of plugins together. Start with reading: each tick the host gives the plugins the ship facts they may use (position, velocity, fuel, contacts, landed), under the same entity ID. Then let plugins act on ships only through actions that the flight model already accepts, such as passing fuel or opening a feed, so mass, fuel and power still balance. Plugins must not write ship state directly. Define the order inside a tick and what is saved. Follow the wrapper pattern of crates/berthing. Large: write a short design on this task first.

### Acceptance
An example plugin, such as fuel boil-off or a docking fee, runs beside flying ships in one persistent world. Fuel and money balance. Save, restore and replay give identical bytes. Without plugins the flight world behaves bit for bit as before. The guide says what a plugin can and cannot do to a ship.

**Edit:** a new package beside crates/hosted, no change to crates/fleet if possible

**Waits for:** Nothing. Write the design first and have it reviewed.

## T149 · Give the plain fleet profile an outcome for ships that reach the planet

Found in T115. gravity-fleet used without gravity-coupling has no surface: a ship passes through the planet, and only primary_radius_m for sensor shadows knows it is there. In a probe (.local/t115/plain.rs) a ship falling exactly along the radius reached a point near the center where Vehicle::state() returns an error, so its pilot can no longer be shown anything and any later step that needs that state would fail for everyone. Not reachable with the fuel in the built-in formation. The coupled profile now loses the ship at primary_radius_m (SURFACE_IMPACT). Either do the same in Fleet or say in the guide that this profile has no ground, and make the exact radial fall safe.

### Acceptance
A test flies a plain fleet ship into the planet, including exactly along the radius, for as long as it takes to pass the center. The world keeps stepping, every pilot can still be shown a view, and the guide states what happens to the ship.

**Edit:** crates/fleet, docs/worlds.md

**Waits for:** Nothing. `T149/plain.rs` is the probe.

## T153 · Stop the custody crash test from reading a half-written file

faults::sigkill_around_five_boundaries_and_restore in crates/custody/tests/handoff.rs fails now and then (1 of 6 runs alone, on a busy Mac) with left: [] at line 1184. The parent waits until the marker file exists, but the child creates it before it writes the digest. The engine is not at fault. Write to a temporary name and rename it.

### Acceptance
The child publishes the marker with a rename, and the test passes 30 times in a row.

**Edit:** crates/custody/tests/handoff.rs

**Waits for:** Nothing. Small.

## T161 · Limit how many places one pilot can hold

From the T110 review. When a pilot joins again, the server closes the old connection as replaced, but that connection keeps its pilot place until the client answers the close or 500 ms pass (PARTING in crates/transport/src/server/stream.rs). A pilot with a valid key who rejoins nonstop and never closes can so hold many of the 64 places, and others are refused as busy. Measured on the submitted T110 code, another pilot joining from 50 ms away: 29 of 29 at 20 rejoins a second, 20 of 30 at 60, 17 of 30 at 150, 3 of 31 at 300. Pilots who have joined stay. It needs a key, so the operator can see who it is and remove the key. The proxy example (2 requests a second and 4 sockets for each address) also stops it from one address. Possible fixes: give the place back as soon as a session is replaced, while open sockets keep their own limit, or allow each pilot a few places, for example 4.

### Acceptance
With one keyed pilot rejoining 300 times a second and never closing, another pilot joins at every try, and joined pilots stay. The number of open sockets stays bounded. A pilot who reconnects normally, also right after a lost connection, is never refused because of the new limit. A test covers this and fails on the current code.

**Edit:** crates/transport/src/server.rs, crates/transport/src/server/stream.rs

**Waits for:** Nothing. Goes well with T122, which edits the same package: one agent could do both. `T161/attack.py` repeats the attack.

## T167 · Open a world quickly after crowded ticks

From the T159 review. When a world opens, replay::read in crates/store/src/replay.rs replays the ticks since the last snapshot, up to 30 s of play, and compares every stored event and receipt with one SELECT each. After 40 ticks of 8,320 events (332,800 events) that took 12.6 s on a busy Mac. A crowd that cancels full burn queues again and again before a restart could make it much longer. It does not affect a running world. Idea: read the rows of a tick, or of several, in one query and compare them in order, as T159 does for writing.

### Acceptance
Opening the world of the measurement is at least five times faster. The audit still finds a missing, changed, extra or misplaced event or receipt, shown by the existing tests and one test for each of these. Memory stays bounded for a tick with 65,536 events.

**Edit:** crates/store/src/replay.rs

**Waits for:** Nothing. `T167/compare.py` with `both.rs` has the measurement.

## T171 · Keep fast meetings of detailed ships from slowing a world

From T117, for after the push. When ships whose boxes can't be joined meet fast, or have very small parts, one tick can take 0.1 to 1.9 s, even with four ships. A profile puts the time in Rapier's nonlinear shape cast, which continuous collision detection runs for each pair of parts (crates/contact/src/lib.rs, ccd_enabled and max_ccd_substeps 8). Rapier starts it when a body moves more than a tenth of its thinnest part in one tick, so thin parts start it at low speed. Measured on an Apple M2, frozen source, damage off: 16 ships of 32 parts at 25 m/s, slowest tick 240 ms and 63 of 180 ticks over 16.67 ms; 16 of 64 parts at 25 m/s, 823 ms and 149 of 180; 4 ships of 128 parts pressed together, up to 1.9 s. Even hulls stay under 3 ms. One strangers' ship design can therefore slow a shared world for everyone. Probes: .local/lagrange/t117/swarm.rs and spikes.rs.

### Acceptance
Ships of 16, 32, 64 and 128 uneven parts that meet at 2 to 25 m/s, and four pressed ships of 128 parts, are timed by a repeatable headless command. The slowest tick stays within a tick for a stated number of ships, or a design that can't is refused with a clear message. The 60 Hz against 240 Hz check still finds no missed contact and no ship passing through another. A restart gives the same state. docs/crowding.md has the new figures.

**Edit:** crates/contact, crates/coupling/examples/crowd_bench.rs, docs/crowding.md

**Waits for:** Nothing. `T171/swarm.rs` and `spikes.rs` are the probes. The ship breakup work builds on this one, so it should start early.

## T192 · Give ships landing gear: wheels, skids and rocket legs with suspension

Sid, 2026-12-25: one engine must serve ships of any shape and purpose, from winged craft with landing gear to large launch vehicles and VTOL or single-stage craft. Landing gear does not exist yet: a search of contact, mechanisms, coupling and aero found no legs, springs, dampers or wheels. Ships touch down on their hull, and one impulse limit decides whether they survive.

WHAT TO BUILD: one support element for wheels, skids and rocket legs alike, with no branch on the kind of craft. It belongs to a real part of the ship and has:
- a line of travel, spring, damper and end stop
- a foot: wheel (radius, rolling, braking, steering), skid or pad (friction)
- an optional crushable core that shortens once and stays short
- a hinge for stowing, with angle, rate, lock and power use
- limits for force along and across the leg, after which it bends, jams or breaks off

SUGGESTED APPROACH, to be tested first: no extra rigid bodies. Cast each foot along its line of travel onto the ground or a deck, and put the spring and damper force on the hull in the same step as the other contact. That keeps state to a few numbers per leg and suits T124, which rebuilds its contact solver every tick. Stiff legs need an implicit damper or short inner steps. The hull keeps its own contact for hard landings.

NEEDS FROM OTHERS
- T124: the ground and its contact step, the parked state, and a floor that moves (decks, ships). A parked ship stands on compressed legs, so parking must save them.
- T190: legs and gear doors as hinged parts of the outer surface, with their angle, so that lowered gear has drag and heats. Ground effect stays in T190.
- T174: damage per part. Overload of a leg gives damage with cause "overload", and less stiffness and strength. T175: a broken leg leaves the ship as a part.
- T172: compression, wheel angle and hinge angle for drawing.

Design first, with a review. crates/aero, the browser flight and the shared server should call the same element. No code before the 0.1.0 push.

### Acceptance
The same code lands three example craft: a glider on wheels that rolls out and brakes, a tall booster on legs, and a VTOL craft on skids or pads. Static compression, the bounce of one leg and braking distance match hand calculations with the error stated. Energy never grows on the ground at any allowed step length. A tall ship tips over when its mass centre leaves the area of its feet, on level ground and on a slope, and stays up otherwise. One leg that is missing, jammed or broken changes the outcome as expected. A hard landing crushes, then bends, then breaks a leg, in steps that a pilot can see, before the hull takes load. Landing on a moving deck works. A parked ship on legs does not creep in a simulated day and wakes correctly. Save and restore at touchdown, while rolling and while parked gives identical results. Ships without gear give the same bytes as before. Step time is measured with 32 ships of 4 legs moving on the ground at once.

**Edit:** a new package, crates/landing

**Waits for:** Design can start now. Code waits for part 1 of T124 (ground contact and the parked state).
