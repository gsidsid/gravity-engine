# Aerodynamics for ships of any shape

A design, not yet built. It extends the weather, `Wing` and skin rules of `gravity-environment` and `gravity-aero`.

**Goal:** winged ships with control surfaces and gear, large launch vehicles, and VTOL or single-stage ships in between, all from one model. **Rule:** no code asks what kind of ship it is. A ship is its parts.

## 1. The outer surface comes from the parts

When a design is compiled, each part's shape (box, cylinder, capsule, sphere, convex) and pose gives patches. Faces hidden inside or between parts are dropped. A patch holds part ID, position and normal in the frame of its part, area, edge radius and material. Force, heat, frost and damage all read these patches. There is no second list.

Patches are grouped into at most 16 sections. A hinged part (elevon, grid fin, body flap, leg, gear door) is a section of its own. A design that needs more than 16 merges its smallest fixed sections first.

**Section numbers never change.** They are given when the design is compiled, by the lowest part number in each section. A lost section keeps its number and stays empty. A new table uses the same sections. So heat, frost and damage saved per section stay valid.

**Covered faces are kept.** A face hidden by another part is stored with the ID of the part that covers it, and is switched off. When that part is lost, the face is switched on in the same tick and takes force and heat. A booster that loses its nose gets its blunt front at once.

## 2. Flight reads a table for each section

For each section and airflow direction, the design stores six sums over its patches, each as a force and a turning moment:

| Sum | Physical part |
| --- | --- |
| windward, blunt, sine squared of the local angle | pressure on faces that meet the flow steeply |
| windward, pointed, sine squared | pressure on shallow faces |
| windward, pointed, sine | the same, the part that fades with speed |
| lee side | base drag |
| along the surface | friction |
| shadow area | force in very thin gas |

Force = dynamic pressure x (sum of the six, each times a function of Mach number). Shading does not depend on Mach number, so speed needs no table axis. The Mach functions are the same for every ship.

- **Pointed or blunt** is decided for each patch and direction when the table is built: the pointed rule below a local angle of 30 degrees, the blunt rule above 55, a smooth mix between. Nothing looks for a nose.
- **Local air.** Each section uses its own airflow: ship velocity, spin at its position, and wind there. The air is read once per ship, and at a few points along a long one, then interpolated. One reading costs about 5 µs. Spin costs almost nothing.
- **Hinged sections.** The table is in the frame of the hinged part, so its own angle to the flow is exact at every position. Shading of the flap by the hull is stored for three positions (both ends and the middle) and interpolated. Shading of the hull by the flap uses the flap's rest position. This error is measured on the glider before step 3.
- **Owner.** Tables belong to the design and are found by its hash, which includes the version of the model. They are kept on disk and are never part of the world state.
- **Single patches** are worked out one by one, about 26 ns each, in three cases: newly uncovered faces, sections that are hot, and sections near the weakest pressure rating of their parts. The last two give force, heat and pressure ratio for each part. The part forces are scaled so that they add up to the section's force. One bit per patch and direction says whether it is shaded.
- **Lift at low speed** cannot come from local pressure angles. A part marked as lifting uses the `Wing` model, with span, chord, sweep and thickness from its shape. Between Mach 1.2 and 3 its force fades from `Wing` to the pressure sums, with weights that add up to one, so no force counts twice.

### When ships break

Losing parts never starts a table build inside a tick, and a breaking ship costs almost nothing extra:

1. In the tick of the loss, a lost section is left out, or its share falls by patch area if only some of its parts are gone. Uncovered faces are switched on. What stays wrong is only the changed shading.
2. **Wrecks and pieces never get a new table.** They keep these approximate values, or one coarse shape if small.
3. A new table is built only for a ship that still has a pilot or cargo, is in air, and has lost nothing for 5 s of region time.
4. One build at a time per region, in the order of loss, then ship number. Each build is given a fixed number of ticks by its patch count. The table takes over at that tick, and until then the approximate values hold. Because the tick is fixed in advance, a replay gives the same world. Only a machine that is slower than that budget has to wait.
5. The ship saves the design hash, its lost parts and the takeover tick. The region saves the queue of builds, so a restart keeps its order. After a restart, tables come from disk before the first tick.

With 10 ships destroyed each second, the number of builds then follows the damaged ships that still fly, not the wrecks, and never exceeds one processor core per region. The approximate error after a loss is measured in step 1.

## 3. What I tested

Two scratch programs in plain JavaScript, on a very busy Mac. Processor time, boxes only.

| Ship | Table grid | Force error, typical (rms) | Worst | Moment error (rms, share of force x half length) | Memory | One read of all sections |
| --- | --- | --- | --- | --- | --- | --- |
| Glider, 5 sections | 25 x 25 | 2.1% | 11% | 1.1% | 0.3 MB | 1.4 µs |
| Booster, 12 sections | 25 x 25 | 1.3% | 4.5% | 0.2% | 0.7 MB | 2.5 µs |
| Booster, 12 sections | 33 x 33 | 0.8% | 3.9% | 0.2% | 1.2 MB | 2.5 µs |

The error is against a direct sum over all patches, for 1,500 random directions at one set of Mach weights. The worst cases are probably at shadow edges. I have not confirmed that. Building took 0.3 to 1.0 s, too slow for a tick. The read used one direction for all sections. With local air per section it costs more, and I have not measured that. These tests used four sums. The design now has six.

**Memory with six sums.** One section table at 25 x 25 is 88 kB with 32-bit numbers, and 44 kB if stored in 16 bits with a scale per section. A ship with 12 fixed sections needs 0.5 MB, and one with 16 sections, 6 of them hinged, 1.2 MB. 100 designs are 50 to 120 MB, plus about 120 kB each for the shading bits. A client loads only designs near it. A 17 x 17 grid needs less than half, with a typical error of about 3%. Whether 16 bits are enough is not tested.

**Pressure rule against published data**

| Shape | Model | Published | Source |
| --- | --- | --- | --- |
| Apollo capsule, 18 degrees, lift/drag | 0.27 | 0.255 | NASA TN D-5276, Mach 10 to 29 |
| Apollo capsule, 29 degrees, lift/drag | 0.45 | 0.435 | same |
| Flat underside, 30 degrees, Mach 10, lift/drag | 1.57 | 1.40 (Shuttle model, Mach 10.3) | Langley report, value from a search summary, not yet read in the report |
| Sharp cones 10, 20, 30, 40 degrees, drag | 0.05, 0.21, 0.45, 0.74 | 0.10, 0.28, 0.57, 0.91 | JPL TR 32-677, fig. 12a, read by eye |

The square law alone is too low on pointed shapes, by a fifth to a half. A closed formula for sharp cones closes the gap without fitting:

Cp = sin²d x [1 + ((g+1)K² + 2) / ((g-1)K² + 2) x ln((g+1)/2 + 1/K²)], with K² = (M² - 1) sin²d.

At Mach 4 it gives 0.08, 0.27, 0.55 and 0.89 against 0.10, 0.28, 0.57 and 0.91, which I read at about Mach 4. That is within 4% from 20 degrees up and about 18% low at 10 degrees. The gap at 10 degrees may be friction, which the formula leaves out. Compare again with the friction sum added before fitting anything there. Against a numerical solution of the exact cone equations (Taylor and Maccoll) it is within 6% from Mach 3 up. No published source for the formula was found, so that comparison is what supports it. Repeat it as a test. The fixed 0.26 of my first version is gone. The formula splits into the two pointed sums within 3%: Mach 3: 1.90 and 0.195, Mach 5: 1.94 and 0.108, Mach 10: 2.03 and 0.039.

Below about Mach 2 there is no such formula. There the Mach functions are fitted to the measured cones and cylinders of JPL TR 32-677.

## 3b. Step 1 as built

[crates/aero/src/hull](../../crates/aero/src/hull/mod.rs), checked by `cargo test --release -p gravity-aero --test hull`. `cargo run --release -p gravity-aero --example polars` writes all curves as CSV.

**What differs from the plan above**
- *Table entries are filled when first needed.* One direction for all sections takes 0.1 to 0.3 ms and a whole table 60 to 220 ms on a cloud machine, so nothing waits for a build. An entry depends on the design alone, so a replay reads the same numbers. The build queue of section 2 may not be needed.
- *Directions* are nodes of a subdivided octahedron, 578 in all, with linear interpolation on its triangles. It has no poles and treats left and right alike.
- *Nine sums.* A tilted blunt face keeps more pressure at low speed than the square law gives, and has more of it near its leading edge. A narrow rounded edge beside a blunt face, such as the shoulder of a capsule, gets less, and the face beside it keeps full pressure. Each needs a sum of its own. The first was added after comparing with the capsule's lift and drag, the others after comparing with its trim angle. So the capsule is no longer an independent check of the model.
- *The linear pointed sum acts along the flow.* Along the normal it gave a long booster twice its measured side force near Mach 1.
- *Lifting parts* came forward from step 3. Lift that the body carries is (1 + body width / span) squared. Wings with an aspect ratio under 2 get vortex lift by Polhamus.
- *Not built yet:* heat and pressure per patch for the skin, shading bits, tables on disk and the browser. The browser still uses its fixed areas.

**Against published data**

| Craft | Range | Lift | Drag |
| --- | --- | --- | --- |
| Capsule, Apollo flight tables (NASA 19740072778) | Mach 3 to 6 | 4% low to 4% high | 1 to 6% high |
| same | Mach 0.9 to 2 | 9 to 13% low | 2 to 3% low |
| same | Mach 0.4 | 34% low | under 1% low |
| Glider, entry fit for the Shuttle, 20 to 40 degrees | Mach 20 | 11 to 22% low | 4 to 7% low |
| Glider, Enterprise flight (NASA TP-2002-209032) | Mach 0.4 | slope 22% high | least drag 23% high, best lift/drag 3.8 for 4.7 |
| Lifting body, HL-20 (NASA TM-107580), 10 to 20 degrees | Mach 0.3 | 24% low to 6% high | 37 to 15% low |
| Booster, similar vehicle (NASA TP-3704), side force slope | Mach 0.7 to 4 | 4.3 to 6.9 per radian for 4.3 to 5.2 | no data |
| Single stage | | no data found | no data found |

**Balance.** The capsule trims within 2 degrees of its flight angle from Mach 0.4 to 4, and 4 degrees too high at Mach 6 and 10 (22 for 18.6). These angles were used to set the leading edge sum, so they are a fit and not a prediction. The mass centre is 41.6 in from station 1000, the bond line of the heat shield, plus about 2 in of heat shield, which is my estimate. The shift toward the leading edge belongs to each unbroken face and falls with the square of its width over its length, so long bodies and separate plates get no false torque. That rule is chosen, not measured. The glider's centre of pressure is about 63% of its length behind the nose at 40 degrees and Mach 10 to 20. No published value was found to compare it with.

The targets of section 7 are met for the capsule's drag and missed for the glider in entry and for lift and drag at low speed. The reports were read as extracted text, not as page images. The entry fit is a textbook curve, not a measurement.

**Hinged parts.** Each has a section and three tables of its own, at both ends of its travel and in between, in the frame that turns with it. Its shadow on other parts stays where it rests. A hinged lifting part behind a wing changes the lift of the strip of wing ahead of it by thin aerofoil theory, at the place of that strip. The body beside a turned surface adds less lift than it does when the whole craft tilts, and adds it at the body, so it gives no roll (slender-body theory, NACA Report 1307). When a flap breaks off, its area leaves the wing. Between the stored angles the force is within 1.1% rms and 6.3% at worst of a craft built at that angle, for the glider with elevons, body flap and rudder, and 0.5% and 3.1% for a booster with four turning fins, at Mach 6 and 100 directions.

The stick turns the craft the right way about each axis from Mach 0.3 to 6 at the angles tested. Three limits follow from the rules. Elevons on a stalled wing answer weakly or the wrong way below the speed of sound. At Mach 6 only the side of a surface that faces the flow works, so roll also pulls the nose down. A rudder behind the body does nothing at 30 degrees.

Elevons of the glider against flight, tunnel and data-book values for the Shuttle orbiter (NASA TP-1779, figures 5 and 7, read from the page images), at Mach 0.4 to 0.6 and 2 to 10 degrees. All per degree of elevon, about 65% of the body length:

| Coefficient | Published | Model |
| --- | --- | --- |
| Normal force | 0.014 to 0.019 | 0.023 to 0.024 |
| Pitch | about -0.0088 | -0.0079 to -0.0084 |
| Roll, half the difference of left and right | 0.0034 to 0.0041 | 0.0047 to 0.0050 |

Lift is at least a fifth and roll about a fifth too strong. The glider's lift slope at this speed is too steep by about as much, which is probably the main cause. Pitch is 5 to 10% too weak, because the added lift acts too far forward. Nothing was tuned to these values.

**Numerical error**

| Craft | Patches | Table, rms and worst | Patches, rms and worst | Memory | One read |
| --- | --- | --- | --- | --- | --- |
| Capsule | 6,000 | 0.7%, 2.0% | 0.1%, 0.2% | 1.2 MB | 1.5 to 2 µs |
| Glider | 4,916 | 1.2%, 6.5% | 1.3%, 3.8% | 2.0 MB | 4 µs |
| Booster | 4,320 | 0.9%, 6.0% | 0.2%, 0.3% | 1.5 MB | 2.5 µs |
| Lifting body | 5,539 | 1.0%, 6.0% | 2.5%, 8.6% | 0.5 MB | 1.5 µs |
| Single stage | 6,792 | 0.7%, 3.2% | 0.3%, 0.7% | 2.2 MB | 4 µs |

Table against its patches, and patches against eight times as many, for 150 directions at Mach 4. The search for narrow rounded edges depends on the patch size, which causes most of the lifting body's patch error. A 260-part craft compiles in about 20 to 30 ms. The first read of a craft fills three entries and takes 0.3 to 0.6 ms, or 5 ms for 128 round parts that overlap. `cargo run --release -p gravity-aero --example hull_timing` measures this.

**After a loss,** the quick answer is within 0.1 to 3% of a new table on average, over every part of three craft. The worst direction is 28% off, when the main body of the single-stage craft goes and shading changes most.

**Upper limit of the force.** `Hull::most_force_n` takes density and speed. In 5 craft, 4 densities, 8 speeds and 150 directions the model reached at most 43% of it.

## 4. Ship format: new optional part fields

All are optional. A design without them compiles to the same bytes as today.

| Field | Content | Used by |
| --- | --- | --- |
| `skin` | edge radius, emissivity, heat capacity per area, temperature limit, pressure rating, ablative layer | air, heat, damage |
| `lifting` | profile thickness; span, chord and sweep come from the shape | air |
| `hinge` | axis, pivot, end angles, rate, power, purpose (control or stow) | air, landing gear |
| `lattice` | marks a grid fin, which has its own force curve | air |
| `motor` (extended) | exit area, gimbal range, lowest throttle, tank group | air |
| `tank` | propellant density, drain order; the shape is the part's | air |
| `leg` | defined by the landing gear model. The air model only reads its hinge and its patches | landing gear |
| `chute` | area when open, reefing, opening limits | later |

Everything names its part. If the part is lost, so are its lift, thrust, fuel and heat.

- **Several engines.** Each engine has its own position, direction, throttle and gimbal. Thrust = flow x vacuum exhaust speed - outside pressure x exit area. The orbital layer keeps its single combined engine, so shared worlds and saved plans do not change.
- **Moving fuel.** The amount in each tank follows from the ship's total fuel and the drain order. Normally no new state is saved, and the exact fuel balance stays. A tank that leaks or is cut off gets its own saved amount from then on, since the order no longer tells its content. Mass centre and inertia then follow from tank position and fill level. When a tank is lost, its share leaves the total. Sloshing comes later, as one pendulum per tank.
- **Loads on a tall body.** `Cluster::reactions` already works out joint loads from the force on each part. Feeding it the part forces of section 2 gives bending at high air pressure. The damage model turns overload into damage. `Cluster::reactions` covers welded trees only: braced designs are refused there today.

## 5. Heat

Patches of a section share one film value while the section is cool and far from its pressure rating. Otherwise each patch is worked out from its own edge radius and angle (the `Patch::load` rule). The damage model gets per patch: part ID, heat, pressure ratio, material and position in the frame of its part. Engine exhaust heats the base of a booster through section 6.

## 5b. Any planet

Gas and gravity are inputs. Heat capacity, pressure and the entry heating constant come from the planet's gas. In very thin gas the pressure sums fade into the shadow area sum, by free path over ship size. In dense gas the ship gets buoyancy and added inertia from its volume, and the same rule makes it float in water. Exhaust in vacuum throws ground dust on ballistic paths. The cone formula takes the gas's heat ratio. None of this was in the tests of section 3.

## 6. Exhaust, wakes and other ships

**Decision: exhaust pushes and heats other ships in the simulation. Wakes do not, in this version.**

Exhaust matters for play: landing next to a parked ship, stage separation, thrusters close to a station. Wakes matter mostly behind heavy winged ships at low speed. They would need stored vortices for each ship, so they stay visual. This can be revisited.

One pure function, `Stream`, describes an exhaust jet. Forces and visuals both use it:

- *In air:* the free round jet of Schlichting, with the same numbers as the sandbox's airflow field: speed on the axis u = 7.41 x sqrt(thrust / air density) / distance, never above the exhaust speed, half width 0.0848 x distance. Near the ground it turns into a radial wall jet. One set of constants, kept in the engine and compared with the shader by a test.
- *In vacuum:* the gas spreads in a cone, dense on the axis and thin at the side. The total momentum flow equals the thrust. The spread should follow from the nozzle's area ratio. Its value is open.
- *Reach:* the jet ends where its pressure falls below 100 Pa. Reach is worked out from the full thrust of all engines that could run, not from the present thrust, since an engine can start within one tick. In air at sea level that is 0.52 km for 1 MN and 4.4 km for a 70 MN booster.
- *Own ship:* a ship's exhaust never pushes the ship itself. Its recoil is the thrust.
- *Force:* the pressure of the stream on the windward patches, through the same tables. The momentum taken by all targets never exceeds the thrust.
- *Regions:* ships within reach of an engine that could run must be in one region with one clock.

**For the visuals:** the sandbox's shared airflow field adds mean wind, gusts, exhaust and wakes. Its mean wind, gust strength and air density come from the weather. Its gust pattern is its own, with the same strength, so a tree and a ship do not feel the same gust at the same moment. That is a visual approximation. Wakes are visual only.

**Braking on exhaust.** Wind tunnel studies agree on the direction: one central nozzle reduces the drag of the hull, and at high thrust all of the braking is thrust. So hull pressure in the shadow of the jet falls as thrust / (dynamic pressure x area) rises. I have not yet read the curves (Korzun's thesis has them), so the numbers are open.

**Ground effect.** The drag due to lift falls near the ground by the usual height-to-span factor. Exhaust thrown back up from the ground is left out at first.

## 7. Reference ships and checks

Built from parts only, through the same code. The Mach functions are fitted to simple shapes (JPL TR 32-677). The ships below are used only for checking.

| Ship | Compared with | Published value so far |
| --- | --- | --- |
| Blunt capsule | Apollo, NASA TN D-5276 | lift/drag 0.255 and 0.435 |
| Delta glider | Shuttle, NASA CR-172440 and wind tunnel reports | 1.40 at 30 degrees, Mach 10.3 |
| VTOL lifting body | HL-20, NASA TM-4515 | best trimmed lift/drag 3.6 at Mach 0.3 |
| Tall booster | Saturn V wind tunnel reports, Mach 0.6 to 4.65 | reports found, values not yet read |

First targets: 10% above Mach 3, 25% from Mach 0.8 to 3, 20% below. The report states the real error for each speed range, also where it misses the target. For scale: the Shuttle's own predictions were within about 2% of flight above Mach 6, and up to about 13% off below Mach 2 (NASA CR-172440, fig. III-5).

Other checks: cutting a part in two gives the same force; losing a section changes force and heat in the same tick; a replay gives the same bytes; build time for 256 parts; memory for 100 designs; time per step with 100 ships in one region; browser and native results agree.

## 8. Steps, each usable alone

1. Surface, sections, tables and four reference ships. Replaces the bounding box and the fixed browser areas.
2. Several engines, thrust by outside pressure, tanks at their place, body loads.
3. Lifting parts and hinges from the design, legs and doors as drag, ground effect. The browser sandbox builds its parts from the drawn hull in `airframe.ts`. Above 900 m/s it still uses the drag of a blunt heat shield, because the ship is not stable nose first at those speeds, and its shield covers only the nose.
4. `Stream`: exhaust on ships, braking on exhaust, base heating.
5. Shared server.

Later: parachutes, slosh, lift lost to ice.

## 9. Limits

These are engineering estimates, not a flow simulation. Shocks from one part hitting another, flow separation that changes with time, and flutter are not modelled. Speeds around Mach 1 will be the least accurate.

## 10. Still open

16-bit tables, the spread of a jet in vacuum, hull pressure during braking on exhaust, and whether regions can be formed with the reach of section 6.
