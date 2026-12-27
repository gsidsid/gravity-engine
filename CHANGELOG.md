# Changelog

## Unreleased

- **Swamps with banks and creeks.** Under trees the water runs in winding creeks between firm, wooded banks. Trees no longer stand in open water, and undergrowth fills the banks.
- **Orbits around the globe.** Station approach, entry, high transfer, rescue and breakaway fly around the same planet as every landing. A ship that comes down from orbit gets real land and weather under it, so it can land anywhere. Older saves stay in their own orbits.
- **No more walls in the ground.** At the ends of some valleys the land stepped up by as much as 44 m at once. Valleys end softly now, and a test walks over the planet to find any step.
- **Old land wears down.** Mountain belts have an age. Under a dry sky the old ones are long gentle plains with rare hills that stand alone, some pointed and some with a flat top. Jungle, savanna and dry woods need a winter without frost.
- **A climate with seasons.** The tilt and the orbit of the planet decide where rain falls through the year: a wet equator, savanna, deserts beyond it, and dry land behind mountains. Kinds of land lie in large connected areas, clay pans are rare, and coasts are worn by water. The poles are open sea with pack ice, and polar land lies under ice sheets. Warm wet land has deep soil with few stones. Landing places and the three spaceports have moved. See [One planet with every climate](docs/design/biomes.md).
- **Volcanic land.** The planet has hot spots with chains of shield volcanoes and arcs of steep cones. Around them lie ropy and blocky lava, ash plains, calderas, cinder cones with rain gullies and layered crater walls, fallen lava tubes, warm ground with steam and black beaches. Old flows turn green. See [One planet with every climate](docs/design/biomes.md).
- **One list for everything placed by hand.** The spaceports, shaped mountains, craters, fixed climates and clearings of the home planet are entries in `worlds/home.json`. The three spaceports now stand on the same globe as all other land. See [Places decided by people](docs/design/places.md).
- **Belts and rings to fly through.** Asteroid belts and planet rings list the pieces around a ship, however large they are. What is hit flies off, strikes others and breaks into solid parts and dust. Nothing draws them yet. See [Belts and rings](docs/debris.md).
- **Star systems from data.** One settings file, written by hand or from a seed, gives a star, its planets and moons, their air, warmth, seas, spin, rings and belts. Values that cannot exist at a place are refused unless the file says why. Our solar system is the first example. Bodies with little or no air, such as the Moon and Mars, also get real ground with craters, lava plains, canyons, volcanoes, ice caps, dunes and dust storms, and a survey that proposes places for bases, spaceports and industry. Ice on seas and land follows from star, distance, tilt and air. The game draws the Moon in its sky, but no ship can fly there yet. See [Star systems from data](docs/star-systems.md).
- **Weather and wings.** Worlds have rain, snow, thunder, dust storms and gales by biome, with gusts and wet ground. A world without air has none. Ships can have wings and control surfaces that lift, steer and stall. Their skin heats up, ices over, gets wet and dries. See [Planets](docs/planets.md) and [Surface flight](docs/surface.md).
- **Roads in the ground.** The generator plans the roads of a port and cuts and banks them into the land, so ships, trucks and pictures use the same ground. A planet definition can have its own `roads`.
- **Fights with a clock of their own.** When touching ships would take more time than a tick has, the server gives them a slower clock by itself. Everybody else goes on at full speed, and the ships come back when the fight is over. It works with `--damage` too, and wrecks go where their ships go. `--one-clock` turns this off. See [Regions](docs/design/regions.md).
- **Any air, any rain.** A planet can state its gas and the substance that rains and freezes, such as methane on Titan. See [Planets](docs/planets.md).
- **Damage by degrees.** A physical world started with `--damage` wears ships down part by part. Hits and heat harm the parts they reach, an engine weakens before it fails, and everyone who can see the ship receives its damage. `apps/web/src/fleet` draws it, for ships of any shape. Older worlds keep their rules and can be upgraded. See [Damage by degrees](docs/ship-damage.md).
- **Parts of the sandbox ship bend and break off.** Wings, fins and flaps bend under load and snap. What breaks off leaves with a torn edge, falls and comes to rest, and the ship flies on without its lift and weight. See [Damage by degrees](docs/ship-damage.md#in-the-flight-sandbox).
- **Trees and rocks are solid.** The sandbox ship strikes the rocks and trunks that are drawn, and the part that hits takes the damage. A trunk breaks when the blow is hard enough, falls and stays down in the saved flight. See [Damage by degrees](docs/ship-damage.md#trees-and-rocks).
- **The sandbox ship wears out part by part.** Its 17 parts each keep their own damage and soot, by the rules of shared worlds. A wing tip that touches the ground breaks first and passes on only what it cannot take. Each part looks its state: sheets tear off along their joints and show the frame behind them, cracks follow the ribs, heat shield blocks come off and soot covers the side that burnt. Older saved flights still open.
- **Air on any shape.** A craft without authored facets now gets lift, drag and torque from its real parts, also after it loses some. Before, it had the drag of a box. Members can be marked as `lifting`, and turn on a `hinge` as control surfaces that the stick drives. See [Surface flight](docs/surface.md).
- **Asteroids and comets.** Craft can orbit, meet, land on and leave bodies of any shape, given as a mesh with a spin. Gravity, the ground and the local vertical come from that mesh. Shared worlds can sit around one in code, but the world server and the browser cannot open such a world yet. See [Bodies that are not round](docs/irregular-bodies.md).
- **The sandbox ship flies on its own shape.** Lift, drag and steering come from the drawn hull, wings and fins, and the elevons and rudders turn with the stick. Above 900 m/s it keeps the drag of its heat shield.
- **Saved states.** States saved by `gravity-aero` or `gravity-avionics` 0.1.0 are refused, because the format changed. Start the run again.
- **Exact numbers from JSON.** Every package now reads a number back from JSON with the same bits it was written with. Before, some builds, such as `gravity-surface`, read some numbers one bit off, so the last digits of their reports can change.
- **A slow world starts again in about a second.** The server saves an extra checkpoint once the ticks since the last one took a second to compute, and deletes it at the next one. Before, a restart could take as long as the slow part itself.
- **To upgrade an existing installation**, run the new `gravity-migrate` and then apply [`deploy/grants.sql`](deploy/grants.sql) again before the first start. The server's role now has to delete from `gravity.cuts`, and the server refuses to start without that right. The Compose file does both by itself.

## 0.1.0, first public version (25 December 2026)

Gravity Engine simulates vehicles, stations and worlds in space. It is a Rust workspace that runs without graphics. The same simulation code runs in a program on your computer, in a multiplayer server and in a web browser. You can stop a simulation, save it, restore it and replay it. Most parts are optional, so you can use only what you need.

Start with the [README](README.md) or the [module map](docs/README.md).

### What it does

- **Time and replay.** Simulation time is a whole number of microseconds. Commands and events run in a fixed order, and a saved state continues as if it had not stopped.
- **Flight.** Ships coast on orbits and burn propellant in finite burns. A fuel tank that runs dry stops the burn at that moment. Optional forces add flattened planets, the pull of other bodies, sunlight pressure and eclipses.
- **Collisions and structure.** Ships are assemblies of welded parts. Contacts, moving mechanisms, broken joints and local impact damage change the mass and how the vehicle can move.
- **Air, heat and landing.** Vehicles fly through an atmosphere, heat up, lose heat shield and touch down.
- **Power and resources.** Networks share out flows by priority. Converters turn one resource into another and account for what is lost.
- **Sensing and forecasts.** Each observer receives only what the host permits. Signals can arrive late because of light time and fade with distance. Private forecasts work from that view and state how far they can be trusted.
- **Control.** Libraries hold attitude, share thrust between engines, plan from permitted observations and schedule encounters.
- **Transfer windows.** A search finds when to leave for another body and what the trip costs. See [Transfer windows](docs/transfer-windows.md).
- **Generated systems.** Star systems, charts and terrain come from seeds.
- **Trade.** Local markets match orders by price and time. Freight, fueling, docking and payment settle from the real flight. Tests check that money and stock balance.
- **Persistent multiplayer worlds.** A server commits its progress to PostgreSQL before clients see it. It recovers after a stop, and a full history can be replayed and checked. It can use a managed database over checked TLS connections, serve pilots on other machines from behind a TLS proxy, and report health and metrics.
- **Input checks.** Tests feed damaged and oversized data to the network protocol, saved worlds, ship designs, content files and the browser worker, and check that each is refused without a crash.
- **Deployment.** The files in `deploy` run one world behind a TLS proxy, with Docker Compose or systemd. The guide covers backup, restore and pilot keys.
- **Browser.** Shared Rust code runs in WebAssembly. The client kit connects to a world. The flight sandbox runs locally and needs no account.
- **Flight sandbox.** Seventeen flights in the browser, from docking approaches and burn planning to entry, landing in a forest and three spaceports with moving traffic. You can change the ship, draw a path in space, and build new worlds from a seed. It follows your settings for larger text, reduced motion, more contrast and forced colors. See [Flight sandbox](docs/sandbox.md).
- **Tools for people and agents.** One command describes modules, runs scenarios and picks checks for a change. Another command generates a working module with its profile, test and guide. Guides cover plugins, ship designs, 3D models and save upgrades. A dependency check covers licences, withdrawn packages and known vulnerabilities.
- **Sessions for agents.** `./gravity session` opens a private orbital world that an agent flies one request at a time. It can look, act, step, save, go back, and compare two branches. It covers the orbital profile only.

### Known limits

- This is an engine with examples. It is not a finished game.
- The world server listens only on your own machine unless you give it pilot keys, exact web origins and a public address. It has no TLS of its own, so it needs a proxy in front. Connections without a key cannot take a pilot's place, but a fast enough flood of them keeps new pilots from joining, so the proxy has to limit each address. One pilot with a valid key who reconnects nonstop can also crowd out others. Remove that key and restart the server.
- Saved records work only with the build that wrote them. A library function can upgrade a world. It has no command and was tested only with small models and the fleet profile. It refuses a world with cargo custody, so such a world needs the build that saved it.
- Plugins are compiled code with full access to the process. The engine does not isolate them.
- In the sandbox, vehicles, moving cranes, air traffic, trees and small fixtures are scenery. You cannot hit them. About one generated port in ten has no trucks between its districts.
- At normal contrast, the fuel label is hard to read in front of a bright cloud. The setting for more contrast gives it a plain background.
- The sandbox is made for a desktop or laptop. In a phone-sized window the shipyard and the thermal lab are cramped, and one time label runs outside its box.
- The sandbox uses simplified physics: one planet, point gravity and a simple drag model. It is separate from multiplayer worlds.
- The encounter scheduler and the sponsorship example are not connected to the multiplayer server.
- One ship whose internal change counter is full stops its whole world from advancing until the host replaces that ship. This was found by reading the code, not by a test.
- Multiplayer worlds do not use the new orbital forces, and the search for close encounters ignores them. Only the first flattening term is modeled.
- Crowds are limited. When steps take longer than a tick, the world runs slowly and still saves every tick. On the test Mac, 32 touching ships of up to 32 parts fit in a tick. Uneven ships, whose boxes do not line up, are different. When they meet at more than about 3 m/s each, a single tick can take up to 0.8 seconds, even with few ships. With 128 parts, only pressing together can take up to 1.9 seconds. The world slows for that moment. With `--recover-stalls`, a tick over 500 ms holds it instead. Fewer pilots do not prevent this. Keep such ships to about 16 parts. See [Crowding](docs/crowding.md).
- Multiplayer worlds have no air, terrain or landing. Those parts work in their own programs and in the sandbox. In the physical profile, a ship that reaches the planet is wrecked and stays where it hit, and the other ships fly on. In the plain fleet profile, ships pass through the planet. A ship that falls exactly through its center could stop that world. The built-in ships do not carry enough fuel to do it.
- The flight world does not load plugins. A separate server, `gravity-hosted`, runs plugins as a multiplayer world without ships. See [Run plugins in a world](docs/hosted-worlds.md). To change the flight world, edit its Rust model. On a full plugin server, four or more pilots who make a plugin crash in the same instant can cost other pilots an order or a delivery.
- Opening a world replays up to 30 seconds of play. After ticks with thousands of events this can take long: 40 ticks of 8,320 events took 12.6 seconds on a busy Mac.
- The engine refuses a plugin system that can change data its module did not declare. It cannot check operations, systems that take the whole world, or queued commands. `describe().unchecked` lists those.
- The browser client kit measures server time when you ask it to. After a long pause in a busy world, its estimate can be wrong by more than the error it reports, for several seconds. The kit does not reconnect by itself. See [its guide](apps/host/sdk/README.md).

### Worlds saved before this release

- The rules are now `gravity.fleet.1.1.0` and `gravity.physical.1.5.0`. Berthing and custody build on the physical 1.5 rules.
- Burns of one ship must now start at least 250 ms apart. The server refuses a closer one with `TOO_FREQUENT`.
- Upgrade a fleet world with the [upgrade call](docs/world-upgrades.md). Keep a custody world on the build that saved it.
- A physical world saved by an older build may refuse to open, or report a state mismatch, once several ships had been close together. There is no repair. Go back to a backup that opens. See [Upgrades](docs/database.md).
- Physical ships that collide fast are now wrecked when the push is more than the hull can take. Before, collisions from about 200 m/s often left no damage. A wrecked ship loses its engine.
- Create a physical world again if a development build saved it before that fix, even under the 1.5.0 rules. It opens, but collisions between its old ships report no push.
- An old physical world that stopped on too many commands takes about 9 seconds for that one tick with 128 ships. Without `--recover-stalls` the server saves the tick and stops. Start it once more.

### Not tested

- **Long running.** The long soak test and the test with players joining and leaving were deferred. The longest complete runs are two of 30 minutes with 32 scripted pilots, and both replayed in full. Eight other attempts stopped early, often while the computer was busy. Seven exceeded the server's 500 ms lag limit and one lost a connection. The cause was not confirmed. Both 30-minute runs used an earlier version of the server. On the same busy Mac, later multiplayer tests also stopped at this limit or lost their connection.
- **Upgrades on a host.** Nobody has run the upgrade commands for Docker Compose or systemd in the [deployment guide](docs/deploy.md). The container package itself passed its GitHub check on Linux: serve, restart, back up and restore a small world.
- **Hosted databases.** No PostgreSQL provider has been tried. TLS and restricted roles were tested with PostgreSQL 16 on one Mac.
- **Other browsers.** The sandbox has only been tested in Chrome on one Mac. Screen readers and Windows high contrast have not been tried.
- **Sandbox on GitHub.** The browser flight check needs a graphics card, so it is a separate Mac workflow. It passed there on 0.1.0, but it does not run on pull requests.
- **Other computers.** The results recorded in this repository come from one Apple silicon Mac. The engine, client, server and database checks also passed on GitHub's Ubuntu 24.04 machines. Windows has not been tried.
- **Public servers.** No test has run the server on a public address or with a certificate from a public authority.
- **Capacity.** Nothing here shows how many players a server can hold or how it behaves over the internet.
- **Drawing speed.** Frame rate, graphics memory and load time have not been measured on a quiet computer. Only the size of the web files is checked: 9.2 MiB compressed for the whole client. The orbital lab can draw with WebGPU (`?graphics=webgpu`), checked against WebGL 2 in one browser on one Mac. WebGL 2 is the default, and the sandbox uses only that.
- **Edit speed.** Data, Rust and server changes have not been timed in a large project.
- **Going back.** Upgrading a world with traffic on it and returning to the older build were rehearsed with a test build, not with two released versions. Custody worlds, histories over 60 seconds and a crash in the middle of an upgrade were not covered.
- **Rebuild speed.** In all six WebAssembly edit-speed measurements, 95% of saves finished within the eight-second target. Three of 600 took longer, up to 8.2 seconds. One grew more than allowed with project size: three edits at once in a project ten times larger took 6.1 seconds against a limit of 5.7.
