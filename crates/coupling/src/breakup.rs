//! Ships that break up. A joint lets go once a part on either side is destroyed.
//! The heaviest connected rest stays the ship. Other large pieces fly on as solid
//! wrecks. Everything else leaves the world as one debris message, with its mass
//! and motion, from which every viewer can draw the same fragments.
//!
//! The limits here are rules of the world. Measured time must never choose them,
//! or a replay would give another world.
use crate::damage::{Blow, Level, Mark, Record, Wear};
use crate::hull::{Compiled, Hull, Lump};
use crate::rig::Hardware;
use crate::{FRAME, Space, tell};
use gravity_authority::Emit;
use gravity_contact::Placed;
use gravity_dynamics::{Body, attractor::Attractor, coast};
use gravity_fleet::Ship;
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, VecDeque};

/// Solid pieces of one ship at a time, with the ship itself.
pub const PIECES: usize = 8;
/// Solid wrecks in one world. Above it the oldest go first.
pub const WRECKS: usize = 64;
/// Smallest solid wreck, as a share of the mass of its design.
pub const SOLID: f64 = 0.01;
/// No solid piece leaves its ship faster than this. A quicker one leaves as debris,
/// so the limit holds without a change to anyone's momentum.
pub const LEAVE_M_S: f64 = 20.;
/// Parts that get a new contact shape at one instant. The rest wait their turn.
pub const SHAPED: usize = 1024;
/// Numbers of wrecks begin here. Ships have lower ones.
pub const FIRST_WRECK: u64 = 1 << 63;
/// How long debris can be read after it left. It is never saved.
const HEARD_US: i64 = 1_000_000;

/// A solid piece without a pilot, load or engine.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Wreck {
    /// The ship it broke off, while that ship is in this world.
    pub ship: Option<u64>,
    pub hardware: u64,
    pub born_us: i64,
    /// Ascending part numbers of the design.
    pub parts: Vec<u16>,
    /// One for each of `parts`.
    pub levels: Vec<Level>,
    pub marks: VecDeque<Mark>,
    /// Motion of the center of mass.
    pub body: Body,
    pub orientation: Rotation,
    pub spin: Vec3,
    /// The center of mass in the frame of the design.
    pub center_m: Point,
    /// It has no part farther than this from its center of mass.
    pub radius_m: f64,
    /// A number to show to others. Its own number would tell them how many wrecks
    /// this world has had.
    pub handle: u64,
    /// False while it waits for its contact shape. It coasts until then.
    pub solid: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[repr(u8)]
pub enum Why {
    /// Too small, too fast or too broken to stay solid.
    Broken = 1,
    /// The oldest wreck made room for a new one.
    Crowded = 2,
    /// It fell onto the primary.
    Surface = 3,
}
/// Everything that left one ship or wreck at one instant, as a single body. Each
/// part keeps the place it had in the design, seen from `center_m`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Debris {
    /// The ship or wreck it came from.
    pub from: u64,
    pub hardware: u64,
    pub why: Why,
    pub at_us: i64,
    pub parts: Vec<u16>,
    /// Motion of its center of mass, with all its mass.
    pub body: Body,
    /// The center of mass in the frame of the design.
    pub center_m: Point,
    pub orientation: Rotation,
    pub spin: Vec3,
    pub fuel_mg: u64,
    pub cargo_mg: u64,
    /// The same for every viewer.
    pub seed: u64,
}
/// Everything that ever left the world as debris.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Shed {
    pub parts: u64,
    pub dry_kg: f64,
    pub fuel_mg: u64,
    pub cargo_mg: u64,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Wreckage {
    pub(crate) wrecks: BTreeMap<u64, Wreck>,
    /// Ships and wrecks that wait for a contact shape, first come first served.
    waiting: VecDeque<u64>,
    /// The number of the next wreck. A group of craft takes unused numbers along when it
    /// leaves, so no two regions ever give out the same. 0 is a region without any.
    next: u64,
    /// In the first region, where the numbers begin that no group has got yet. In any
    /// other, where its own numbers end.
    limit: u64,
    shed: Shed,
    #[serde(skip)]
    debris: Vec<Debris>,
}
/// Numbers in one block.
const BLOCK: u64 = 1 << 32;
fn block(id: u64) -> u64 {
    (id - FIRST_WRECK) / BLOCK
}
impl Default for Wreckage {
    fn default() -> Self {
        Self {
            wrecks: BTreeMap::new(),
            waiting: VecDeque::new(),
            next: FIRST_WRECK,
            limit: FIRST_WRECK + BLOCK,
            shed: Shed::default(),
            debris: vec![],
        }
    }
}
/// Debris is a message, not a part of the world.
impl PartialEq for Wreckage {
    fn eq(&self, other: &Self) -> bool {
        self.wrecks == other.wrecks
            && self.waiting == other.waiting
            && self.next == other.next
            && self.limit == other.limit
            && self.shed == other.shed
    }
}
impl Wreckage {
    pub fn wrecks(&self) -> &BTreeMap<u64, Wreck> {
        &self.wrecks
    }
    pub fn shed(&self) -> Shed {
        self.shed
    }
    /// What left later than `after`, at most a second ago, in the order in which it left.
    /// What fell onto the primary has the time at which its tick began, and a scrapped ship
    /// that of the last tick. So read a little back, and tell what is new by its `seed`.
    pub fn debris(&self, after: i64) -> impl Iterator<Item = &Debris> {
        self.debris.iter().filter(move |d| d.at_us > after)
    }
    pub(crate) fn forget(&mut self, from: i64) {
        self.debris.retain(|d| d.at_us > from - HEARD_US);
    }
    fn throw(&mut self, mut debris: Debris, dry_kg: f64) {
        self.shed.parts += debris.parts.len() as u64;
        self.shed.dry_kg += dry_kg;
        self.shed.fuel_mg += debris.fuel_mg;
        self.shed.cargo_mg += debris.cargo_mg;
        debris.seed = imprint(&debris.body, debris.spin, debris.at_us);
        self.debris.push(debris);
    }
    /// Take out the wrecks of this company, for a region that it enters. A wreck and its
    /// ship that part no longer count as pieces of one ship. `all` means that no ship stays.
    pub(crate) fn part(&mut self, company: &BTreeSet<u64>, all: bool) -> Self {
        let first = self.is_first();
        let mut gone = Self::elsewhere();
        (gone.next, gone.limit) = self.give(all);
        for id in std::mem::take(&mut self.waiting) {
            let goes = company.contains(&id);
            let list = if goes { &mut gone } else { &mut *self };
            list.waiting.push_back(id);
        }
        for (id, mut w) in std::mem::take(&mut self.wrecks) {
            let goes = company.contains(&id);
            w.ship = w.ship.filter(|ship| company.contains(ship) == goes);
            let list = if goes { &mut gone } else { &mut *self };
            list.wrecks.insert(id, w);
        }
        if !first && all && self.wrecks.is_empty() {
            // Nobody may be left to ask this region what was lost in it.
            gone.shed = std::mem::take(&mut self.shed);
        }
        gone
    }
    /// The wrecks of a load, and who still waited for a shape there, in their order.
    pub(crate) fn unpack(&mut self) -> (BTreeMap<u64, Wreck>, VecDeque<u64>) {
        (
            std::mem::take(&mut self.wrecks),
            std::mem::take(&mut self.waiting),
        )
    }
    /// For a region beside the first one.
    pub(crate) fn elsewhere() -> Self {
        Self {
            next: 0,
            limit: 0,
            ..Self::default()
        }
    }
    fn is_first(&self) -> bool {
        self.next != 0 && block(self.next) == 0
    }
    /// The numbers that this region may still use itself.
    fn own(&self) -> std::ops::Range<u64> {
        let end = if self.is_first() {
            FIRST_WRECK + BLOCK
        } else {
            self.limit
        };
        self.next..end
    }
    /// Unused numbers for a group that leaves. The first region has a block for each. Any
    /// other one gives a small part of its own, or all if no ship stays.
    fn give(&mut self, all: bool) -> (u64, u64) {
        if self.is_first() {
            let Some(end) = self.limit.checked_add(BLOCK) else {
                return (0, 0);
            };
            return (std::mem::replace(&mut self.limit, end), end);
        }
        let end = self.limit;
        if all {
            return (
                std::mem::take(&mut self.next),
                std::mem::take(&mut self.limit),
            );
        }
        // Small, so that a region that sends away many groups never runs out.
        self.limit = end - (end - self.next) / 64;
        (self.limit, end)
    }
    /// What comes along with an arrival besides the wrecks.
    pub(crate) fn join(&mut self, load: &Self) {
        let left = |w: &Self| w.limit.saturating_sub(w.next);
        if !self.is_first() && left(load) > left(self) {
            (self.next, self.limit) = (load.next, load.limit);
        }
        self.shed.parts += load.shed.parts;
        self.shed.dry_kg += load.shed.dry_kg;
        self.shed.fuel_mg += load.shed.fuel_mg;
        self.shed.cargo_mg += load.shed.cargo_mg;
    }
    /// The last number stays unused, so `next` never leaves the block.
    fn number(&mut self) -> Option<u64> {
        let own = self.own();
        if own.end - own.start < 2 {
            return None;
        }
        self.next += 1;
        Some(own.start)
    }
    pub(crate) fn wait(&mut self, id: u64) {
        if !self.waiting.contains(&id) {
            self.waiting.push_back(id);
        }
    }
    pub(crate) fn validate(
        &self,
        parts_of: impl Fn(u64) -> Option<usize>,
        active: impl Fn(u64) -> bool,
        ship: impl Fn(u64) -> bool,
    ) -> Result<(), String> {
        let sound = |(&id, w): (&u64, &Wreck)| {
            id >= FIRST_WRECK
                && !self.own().contains(&id)
                && w.solid == active(id)
                && w.solid != self.waiting.contains(&id)
                && !w.parts.is_empty()
                && w.parts.len() == w.levels.len()
                && w.parts.windows(2).all(|p| p[0] < p[1])
                && parts_of(w.hardware).is_some_and(|n| (w.parts[w.parts.len() - 1] as usize) < n)
                && w.marks
                    .iter()
                    .all(|m| w.parts.binary_search(&m.part).is_ok())
                && w.body.mass_kg.is_finite()
                && w.center_m.coords.norm().is_finite()
                && w.radius_m.is_finite()
                && w.body.r_m.norm().is_finite()
                && w.body.v_m_s.norm().is_finite()
                && w.spin.norm().is_finite()
                && (w.orientation.quaternion().norm() - 1.).abs() < 1e-9
        };
        let numbered = self.next >= FIRST_WRECK && self.next <= self.limit;
        if !(numbered || (self.next, self.limit) == (0, 0))
            || self.wrecks.len() > WRECKS
            || !self.wrecks.iter().all(sound)
            || self.waiting.len() > WRECKS + 128
            || !self
                .waiting
                .iter()
                .all(|&id| self.wrecks.contains_key(&id) || ship(id))
        {
            return Err("inconsistent wreckage".into());
        }
        Ok(())
    }
}
/// Spreads the bits of a number evenly (splitmix64).
fn mix(x: u64) -> u64 {
    let x = x.wrapping_add(0x9e37_79b9_7f4a_7c15);
    let x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    let x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    x ^ (x >> 31)
}
/// A number made only from what every viewer sees, so it gives nothing else away.
fn imprint(body: &Body, spin: Vec3, at_us: i64) -> u64 {
    let state = body.r_m.iter().chain(&body.v_m_s).chain(&spin);
    state.fold(mix(at_us as u64), |h, x| mix(h ^ x.to_bits()))
}

impl Wreck {
    /// Wears it down like a ship. It does not split again.
    pub(crate) fn strike(&mut self, def: &Hardware, blow: &Blow) {
        let count = def.dry.parts().len();
        let mut record = Record::new(count, 1.);
        record.keep(&self.parts);
        for (&part, &level) in self.parts.iter().zip(&self.levels) {
            record.parts[part as usize] = level;
        }
        record.marks = std::mem::take(&mut self.marks);
        record.strike(def, blow);
        self.marks = record.marks;
        for (&part, level) in self.parts.iter().zip(&mut self.levels) {
            *level = record.parts[part as usize];
        }
    }
    /// Half of what broke off is destroyed too.
    fn spent(&self, design: &Compiled) -> bool {
        let lost = self.parts.iter().zip(&self.levels);
        let lost = lost
            .map(|(&i, l)| l.damage() * design.mass_of(&[i]))
            .sum::<f64>();
        lost >= 0.5 * design.mass_of(&self.parts)
    }
}

/// A rigid body at one instant, from which pieces leave without a push.
#[derive(Clone, Copy)]
struct Whole {
    center_m: Point,
    r_m: Vec3,
    v_m_s: Vec3,
    turn: Rotation,
    spin: Vec3,
}
impl Whole {
    /// Motion of the mass around a point of the design.
    fn at(&self, center_m: Point, mass_kg: f64) -> Body {
        let arm = self.turn * (center_m - self.center_m);
        Body {
            r_m: self.r_m + arm,
            v_m_s: self.v_m_s + self.spin.cross(&arm),
            mass_kg,
        }
    }
}

impl<W: Wear> Space<W> {
    /// Hulls that differ from their design. Built again after a restore.
    pub(crate) fn prepare_hulls(&mut self) -> Result<(), String> {
        let Some(all) = self.wear.damage() else {
            return Ok(());
        };
        let mut hulls = BTreeMap::new();
        for (&id, record) in all.ships.iter().filter(|(_, r)| r.broken()) {
            let rig = self.rigs.get(&id).ok_or("damage without a ship")?;
            hulls.insert(id, self.compiled[&rig.hardware].hull(&record.attached())?);
        }
        for (&id, w) in &all.wreckage.wrecks {
            let design = self.compiled.get(&w.hardware).ok_or("unknown wreck")?;
            hulls.insert(id, design.hull(&w.parts)?);
        }
        self.hulls = hulls;
        Ok(())
    }
    pub(crate) fn hull(&self, id: u64) -> &Hull {
        self.hulls
            .get(&id)
            .unwrap_or_else(|| &self.compiled[&self.rigs[&id].hardware].hull)
    }
    pub(crate) fn is_wreck(&self, id: u64) -> bool {
        id >= FIRST_WRECK
            && self
                .wear
                .damage()
                .is_some_and(|d| d.wreckage.wrecks.contains_key(&id))
    }
    fn place(&mut self, id: u64, body: Body, turn: Rotation, spin: Vec3) -> Result<(), String> {
        let origin = self.origin(self.island.at_us())?;
        let (hardware, parts) = match self.wear.damage() {
            Some(d) if self.is_wreck(id) => {
                let w = &d.wreckage.wrecks[&id];
                (w.hardware, Some(w.parts.clone()))
            }
            d => {
                let record = d.and_then(|d| d.ship(id)).filter(|r| r.broken());
                (self.rigs[&id].hardware, record.map(Record::attached))
            }
        };
        let design = &self.compiled[&hardware];
        let hull = *self.hull(id);
        let kg = body.mass_kg.max(hull.dry.mass());
        self.island.insert(
            id,
            Placed {
                center: Motion {
                    frame: FRAME,
                    at_us: self.island.at_us(),
                    position_m: (body.r_m - origin.r_m).into(),
                    velocity_m_s: body.v_m_s - origin.v_m_s,
                },
                attitude: turn,
                spin,
                shape: parts.map_or_else(|| design.shape.clone(), |p| design.shape_of(&p)),
                inertia: self.definitions[&hardware].wet(&hull, kg)?,
                layers: 1,
                sensor: false,
            },
        )
    }
    /// Put a ship into contact, with the hull it has now.
    pub(crate) fn promote_ship(&mut self, id: u64) -> Result<(), String> {
        let rig = &self.rigs[&id];
        let (turn, spin) = (rig.orientation, rig.spin);
        let state = self.fleet.ships[&id].vehicle.state()?;
        self.place(id, state, turn, spin)
    }

    /// All that breaks at this instant, once for each ship.
    pub(crate) fn break_up(&mut self, out: &mut Emit) -> Result<(), String> {
        let Some(all) = self.wear.damage() else {
            return Ok(());
        };
        let ships = all.ships.iter().filter(|(_, r)| r.giving_way());
        for id in ships.map(|(&id, _)| id).collect::<Vec<_>>() {
            if self.is_grounded(id) {
                continue;
            }
            self.split(id, out)?;
            let record = &self.wear.damage().unwrap().ships[&id];
            let rig = self.rigs.get_mut(&id).unwrap();
            if !rig.failed && record.lost(&self.definitions[&rig.hardware]) {
                rig.failed = true;
                let ship = self.fleet.ships.get_mut(&id).unwrap();
                let mut records = vec![];
                ship.vehicle.set_feed(false, &mut records)?;
                out.to(ship.owner, id, "BROKEN_UP", "", b"")?;
                tell(out, ship.owner, id, records)?;
            }
        }
        let spent = self.wear.damage().unwrap().wreckage.wrecks.iter();
        let spent = spent.filter(|(_, w)| w.spent(&self.compiled[&w.hardware]));
        for id in spent.map(|(&id, _)| id).collect::<Vec<_>>() {
            self.drop_wreck(id, Why::Broken, out.at())?;
        }
        self.make_room(out.at())?;
        self.shape_waiting()
    }
    /// Take the loose parts off a ship in one edit.
    fn split(&mut self, id: u64, out: &mut Emit) -> Result<(), String> {
        let hardware = self.rigs[&id].hardware;
        let design = self.compiled[&hardware].clone();
        let record = self.wear.damage().unwrap().ships[&id].clone();
        let sound = |i: u16| !record.is_away(i as usize) && !record.parts[i as usize].destroyed();
        let mut groups = design.groups(sound);
        // The first of the heaviest stays the ship.
        let heaviest = |groups: &[Vec<u16>]| {
            let mass = groups.iter().map(|g| design.mass_of(g)).enumerate();
            mass.reduce(|a, b| if b.1 > a.1 { b } else { a })
                .map(|m| m.0)
        };
        let kept = match heaviest(&groups) {
            Some(i) => groups.remove(i),
            None => {
                // Nothing is sound. One part still stands for the ship.
                let parts = record.attached().into_iter().map(|i| vec![i]);
                let mut parts = parts.collect::<Vec<_>>();
                parts.swap_remove(heaviest(&parts).ok_or("a ship without parts")?)
            }
        };
        let whole = self.whole(id)?;
        let gone = record.attached();
        let gone = gone.into_iter().filter(|i| kept.binary_search(i).is_err());
        let gone = gone.collect::<Vec<_>>();
        let hull = design.hull(&kept)?;
        let load = if kept.binary_search(&design.tank).is_ok() {
            (0, 0)
        } else {
            self.drain(id, &whole, out)?
        };
        let ship = self.fleet.ships.get_mut(&id).unwrap();
        ship.vehicle.keep_dry(hull.dry.mass())?;
        let wet = self.definitions[&hardware].wet(&hull, ship.vehicle.mass_kg())?;
        let body = whole.at(wet.local_com, ship.vehicle.mass_kg());
        ship.vehicle.set_motion(body.r_m, body.v_m_s)?;
        out.to(ship.owner, id, "PARTS_LOST", "", b"")?;
        self.hulls.insert(id, hull);
        self.wear
            .damage_mut()
            .unwrap()
            .ships
            .get_mut(&id)
            .unwrap()
            .keep(&kept);
        self.scatter(
            id,
            hardware,
            whole,
            body.v_m_s,
            &record,
            groups,
            gone,
            load,
            out.at(),
        )?;
        if self.is_active(id) {
            // Its outline follows in turn. Its mass has to be right at once.
            let shape = self.island.shape(id)?;
            self.island.remove(id)?;
            let origin = self.origin(out.at())?;
            self.island.insert(
                id,
                Placed {
                    center: Motion {
                        frame: FRAME,
                        at_us: out.at(),
                        position_m: (body.r_m - origin.r_m).into(),
                        velocity_m_s: body.v_m_s - origin.v_m_s,
                    },
                    attitude: whole.turn,
                    spin: whole.spin,
                    shape,
                    inertia: wet,
                    layers: 1,
                    sensor: false,
                },
            )?;
        }
        Ok(())
    }
    /// Where the center of mass of a ship is in the frame of its design, with its load.
    /// A restored world knows it after its first tick.
    pub fn center_of_mass(&self, id: u64) -> Option<Point> {
        self.compiled.get(&self.rigs.get(&id)?.hardware)?;
        self.whole(id).ok().map(|w| w.center_m)
    }
    fn whole(&self, id: u64) -> Result<Whole, String> {
        let rig = &self.rigs[&id];
        let state = self.fleet.ships[&id].vehicle.state()?;
        let hull = self.hull(id);
        let kg = state.mass_kg.max(hull.dry.mass());
        Ok(Whole {
            center_m: self.definitions[&rig.hardware].wet(hull, kg)?.local_com,
            r_m: state.r_m,
            v_m_s: state.v_m_s,
            turn: rig.orientation,
            spin: rig.spin,
        })
    }
    /// The tank is gone, and all it held with it.
    fn drain(&mut self, id: u64, whole: &Whole, out: &mut Emit) -> Result<(u64, u64), String> {
        let ship = self.fleet.ships.get_mut(&id).unwrap();
        let v = &mut ship.vehicle;
        let mut records = vec![];
        let mut fuel = v.fuel_mg();
        // A burn may have used a fraction of the last unit, which must stay.
        if fuel > 0 && v.post_fuel(-(fuel as i64), &mut records).is_err() {
            fuel -= 1;
            if fuel > 0 {
                v.post_fuel(-(fuel as i64), &mut records)?;
            }
        }
        let cargo = v.cargo_mg;
        if cargo > 0 {
            v.post_cargo(-(cargo as i64), whole.v_m_s)?;
        }
        self.fleet.fuel_endowment_mg = self
            .fleet
            .fuel_endowment_mg
            .checked_sub(fuel)
            .ok_or("fuel endowment underflow")?;
        tell(out, ship.owner, id, records)?;
        Ok((fuel, cargo))
    }
    /// Turn what left a ship into solid wrecks, heaviest first, and debris.
    #[allow(clippy::too_many_arguments)]
    fn scatter(
        &mut self,
        id: u64,
        hardware: u64,
        whole: Whole,
        ship_m_s: Vec3,
        record: &Record,
        mut groups: Vec<Vec<u16>>,
        gone: Vec<u16>,
        (fuel_mg, cargo_mg): (u64, u64),
        at_us: i64,
    ) -> Result<(), String> {
        let design = self.compiled[&hardware].clone();
        let all = self.wear.damage_mut().unwrap();
        let wreckage = &mut all.wreckage;
        let present = wreckage
            .wrecks
            .values()
            .filter(|w| w.ship == Some(id))
            .count();
        // A stable sort, so equals stay in the order of their lowest part.
        groups.sort_by(|a, b| design.mass_of(b).total_cmp(&design.mass_of(a)));
        wreckage.wait(id);
        let mut rest = gone;
        // A scrapped ship is one of its own pieces.
        let own = usize::from(self.rigs.contains_key(&id));
        let mut room = PIECES.saturating_sub(own + present);
        for parts in groups {
            if room == 0 || design.mass_of(&parts) < SOLID * design.mass_kg {
                break;
            }
            let hull = design.hull(&parts)?;
            let body = whole.at(hull.dry.local_com, hull.dry.mass());
            if (body.v_m_s - ship_m_s).norm() > LEAVE_M_S {
                continue;
            }
            // Without a number it is debris, like a piece that finds no room.
            let Some(wreck) = wreckage.number() else {
                break;
            };
            room -= 1;
            rest.retain(|i| parts.binary_search(i).is_err());
            wreckage.wait(wreck);
            self.hulls.insert(wreck, hull);
            wreckage.wrecks.insert(
                wreck,
                Wreck {
                    ship: Some(id),
                    hardware,
                    born_us: at_us,
                    levels: parts.iter().map(|&i| record.parts[i as usize]).collect(),
                    marks: record
                        .marks
                        .iter()
                        .filter(|m| parts.binary_search(&m.part).is_ok())
                        .copied()
                        .collect(),
                    parts,
                    body,
                    orientation: whole.turn,
                    spin: whole.spin,
                    center_m: hull.dry.local_com,
                    radius_m: hull.bound_m,
                    handle: imprint(&body, whole.spin, at_us),
                    solid: false,
                },
            );
        }
        let load_kg = (fuel_mg as f64 + cargo_mg as f64) / 1e6;
        let mut lumps = design.lump(&rest).into_iter().collect::<Vec<_>>();
        if load_kg > 0. {
            let radius = self.definitions[&hardware].tank_radius_m;
            lumps.push(Lump::ball(design.hull.tank_m, load_kg, radius));
        }
        if let Some(lump) = Lump::sum(&lumps) {
            let dry_kg = design.mass_of(&rest);
            let debris = Debris {
                from: id,
                hardware,
                why: Why::Broken,
                at_us,
                parts: rest,
                body: whole.at(lump.center_m, lump.mass_kg),
                center_m: lump.center_m,
                orientation: whole.turn,
                spin: whole.spin,
                fuel_mg,
                cargo_mg,
                seed: 0,
            };
            wreckage.throw(debris, dry_kg);
        }
        Ok(())
    }
    /// A wreck stops being solid. Its mass and motion leave with the message.
    pub(crate) fn drop_wreck(&mut self, id: u64, why: Why, at_us: i64) -> Result<(), String> {
        let wreckage = &mut self.wear.damage_mut().ok_or("no wreckage")?.wreckage;
        let w = wreckage.wrecks.remove(&id).ok_or("unknown wreck")?;
        wreckage.waiting.retain(|&k| k != id);
        self.hulls.remove(&id);
        if w.solid {
            self.island.remove(id)?;
        }
        let debris = Debris {
            from: id,
            hardware: w.hardware,
            why,
            at_us,
            parts: w.parts,
            body: w.body,
            center_m: w.center_m,
            orientation: w.orientation,
            spin: w.spin,
            fuel_mg: 0,
            cargo_mg: 0,
            seed: 0,
        };
        wreckage.throw(debris, w.body.mass_kg);
        Ok(())
    }
    /// A wreck from another region. If its contact came along it keeps its shape. If not
    /// it waits for a new one, after those before it.
    pub(crate) fn enter_wreck(&mut self, id: u64, mut w: Wreck) -> Result<(), String> {
        let hull = self.compiled[&w.hardware].hull(&w.parts)?;
        let stays = w.solid && self.is_active(id);
        let wreckage = &mut self.wear.damage_mut().ok_or("no wreckage")?.wreckage;
        if w.solid && !stays {
            wreckage.wait(id);
        }
        w.solid = stays;
        if wreckage.wrecks.insert(id, w).is_some() {
            return Err("two wrecks with one number".into());
        }
        self.hulls.insert(id, hull);
        Ok(())
    }
    pub(crate) fn make_room(&mut self, at_us: i64) -> Result<(), String> {
        let Some(all) = self.wear.damage() else {
            return Ok(());
        };
        let wrecks = &all.wreckage.wrecks;
        let over = wrecks.len().saturating_sub(WRECKS);
        if over == 0 {
            return Ok(());
        }
        // Oldest first, and the lightest of the same age.
        let mut order = wrecks.iter().collect::<Vec<_>>();
        order.sort_by(|(_, a), (_, b)| {
            let age = a.born_us.cmp(&b.born_us);
            age.then(a.body.mass_kg.total_cmp(&b.body.mass_kg))
        });
        let order = order.into_iter().take(over).map(|(&id, _)| id);
        for id in order.collect::<Vec<_>>() {
            self.drop_wreck(id, Why::Crowded, at_us)?;
        }
        Ok(())
    }
    /// Build new contact shapes, a fixed amount of work at each instant. A ship is
    /// always ahead of what broke off it, so they never overlap.
    fn shape_waiting(&mut self) -> Result<(), String> {
        let mut left = SHAPED;
        loop {
            let all = self.wear.damage().unwrap();
            let Some(&id) = all.wreckage.waiting.front() else {
                return Ok(());
            };
            let wreck = all.wreckage.wrecks.get(&id);
            let parts = match wreck {
                Some(w) => w.parts.len(),
                None => all.ship(id).map_or(0, Record::held),
            };
            if parts > left && left < SHAPED {
                return Ok(());
            }
            left = left.saturating_sub(parts);
            if let Some(w) = wreck {
                let (body, turn, spin) = (w.body, w.orientation, w.spin);
                self.place(id, body, turn, spin)?;
            } else if self.is_active(id) {
                self.island.remove(id)?;
                self.promote_ship(id)?;
            }
            let wreckage = &mut self.wear.damage_mut().unwrap().wreckage;
            wreckage.waiting.pop_front();
            if let Some(w) = wreckage.wrecks.get_mut(&id) {
                w.solid = true;
            }
        }
    }
    /// Move the wrecks that still wait for a shape.
    pub(crate) fn coast_wrecks(&mut self, dt_s: f64) -> Result<(), String> {
        let mu = self.reference.mu;
        let from = self.island.at_us();
        let body = self.wear.body().cloned();
        let Some(all) = self.wear.damage_mut() else {
            return Ok(());
        };
        for w in all.wreckage.wrecks.values_mut().filter(|w| !w.solid) {
            if let Some(body) = &body {
                w.body = body.coast(from, w.body, dt_s)?;
            } else {
                let (r, v) = coast(mu, w.body.r_m.into(), w.body.v_m_s.into(), dt_s)?;
                (w.body.r_m, w.body.v_m_s) = (r.into(), v.into());
            }
            w.orientation = Rotation::from_scaled_axis(w.spin * dt_s) * w.orientation;
            w.orientation.renormalize();
        }
        Ok(())
    }
}

impl<W: Wear> Space<W> {
    /// Take a lost ship out of the world, so that its pilot can have another. What
    /// is left of its hull stays behind as wreckage. Call it between ticks.
    pub fn scrap(&mut self, id: u64) -> Result<Ship, String> {
        self.compile()?;
        let rig = self.rigs.get(&id).ok_or("unknown vehicle")?;
        if !rig.failed || self.failures.contains_key(&id) {
            return Err("only a lost ship can be scrapped".into());
        }
        let hardware = rig.hardware;
        let at_us = self.island.at_us();
        let whole = self.whole(id)?;
        let grounded = self.is_grounded(id);
        let design = self.compiled[&hardware].clone();
        let ship = &self.fleet.ships[&id];
        let v = &ship.vehicle;
        let (fuel, cargo) = (v.fuel_mg(), v.cargo_mg);
        let endowment = self
            .fleet
            .fuel_endowment_mg
            .checked_sub(fuel)
            .and_then(|f| f.checked_sub(v.spent_mg()))
            .ok_or("fuel endowment underflow")?;
        let damage = self.wear.damage().ok_or("no damage record")?;
        let exhaust = v.engine.exhaust_m_s;
        let record = match damage.ship(id) {
            Some(r) => r.clone(),
            None => Record::new(design.len(), exhaust),
        };
        if self.is_active(id) {
            self.island.remove(id)?;
            self.retirements += 1;
        }
        self.incident.retain(|pair| !pair.contains(&id));
        self.fleet.fuel_endowment_mg = endowment;
        let ship = self.fleet.ships.remove(&id).unwrap();
        self.rigs.remove(&id);
        self.hulls.remove(&id);
        let all = self.wear.damage_mut().ok_or("no damage record")?;
        all.ships.remove(&id);
        let gone = record.attached();
        let sound = |i: u16| !record.is_away(i as usize) && !record.parts[i as usize].destroyed();
        // Nothing on the ground flies on.
        let groups = if grounded {
            vec![]
        } else {
            design.groups(sound)
        };
        self.scatter(
            id,
            hardware,
            whole,
            whole.v_m_s,
            &record,
            groups,
            gone,
            (fuel, cargo),
            at_us,
        )?;
        let all = self.wear.damage_mut().ok_or("no damage record")?;
        all.wreckage.waiting.retain(|&k| k != id);
        for w in all.wreckage.wrecks.values_mut() {
            w.ship = w.ship.filter(|&ship| ship != id);
        }
        self.make_room(at_us)?;
        Ok(ship)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Damaged, Physical, fixture, rig::beam};
    use gravity_authority::{Domain, Model};
    use gravity_fleet::Access;
    use nalgebra::Matrix3;

    const E: i64 = 9_007_199_254_740_993;

    /// One spinning, turned ship with propellant, in contact or in free flight.
    fn lone(parts: u32, active: bool, spin: Vec3) -> Domain<Damaged> {
        let base = fixture(E, 1, 1, parts, Access::Isolated).unwrap();
        let hull = beam(parts, 960.).unwrap();
        let mut rig = hull.install(1, active).unwrap();
        rig.orientation = Rotation::from_scaled_axis(Vec3::new(0.4, -1.1, 0.7));
        rig.spin = spin;
        let rigs = [(1, rig)].into();
        let world = Physical::new(base.fleet, base.reference, [(1, hull)].into(), rigs).unwrap();
        assert_eq!(world.is_active(1), active);
        Domain::new(E, 60, world.with_damage()).unwrap()
    }
    /// Mass, momentum, angular momentum and energy, seen from `eye`.
    #[derive(Default, Debug)]
    struct Sum(f64, Vec3, Vec3, f64);
    impl Sum {
        fn add(&mut self, eye: &Body, b: &Body, turn: Rotation, spin: Vec3, inertia: Matrix3<f64>) {
            let (r, v) = (b.r_m - eye.r_m, b.v_m_s - eye.v_m_s);
            let turn = turn.to_rotation_matrix();
            let own = turn * inertia * turn.transpose() * spin;
            self.0 += b.mass_kg;
            self.1 += v * b.mass_kg;
            self.2 += r.cross(&v) * b.mass_kg + own;
            self.3 += 0.5 * (v.norm_squared() * b.mass_kg + spin.dot(&own));
        }
    }
    fn sum(world: &Damaged, eye: &Body) -> Sum {
        let mut all = Sum::default();
        let design = &world.compiled[&1];
        let def = &world.definitions[&1];
        for (id, rig) in &world.rigs {
            let b = world.fleet.ships[id].vehicle.state().unwrap();
            let wet = def.wet(world.hull(*id), b.mass_kg).unwrap();
            let inertia = wet.reconstruct_inertia_matrix();
            all.add(eye, &b, rig.orientation, rig.spin, inertia);
        }
        let wreckage = world.damage().wreckage();
        for w in wreckage.wrecks().values() {
            let inertia = design.lump(&w.parts).unwrap().inertia;
            all.add(eye, &w.body, w.orientation, w.spin, inertia);
        }
        for d in wreckage.debris(E) {
            let mut lumps = design.lump(&d.parts).into_iter().collect::<Vec<_>>();
            if d.fuel_mg > 0 {
                let kg = d.fuel_mg as f64 / 1e6;
                lumps.push(Lump::ball(design.hull.tank_m, kg, def.tank_radius_m));
            }
            let inertia = Lump::sum(&lumps).unwrap().inertia;
            all.add(eye, &d.body, d.orientation, d.spin, inertia);
        }
        all
    }
    fn destroy(world: &mut Domain<Damaged>, parts: &[usize]) {
        let count = world.model.rigs[&1].cells.len();
        let record = world.model.wear.open(1, count, 3_000.);
        parts.iter().for_each(|&i| record.burn_through(i));
    }

    /// However craft split up and meet again, no two regions give out one number.
    #[test]
    fn no_two_regions_share_a_number() {
        let mut all = vec![Wreckage::default()];
        let mut used = BTreeSet::new();
        for turn in 0..400_usize {
            let from = turn * 7 % all.len();
            let last = turn % 5 == 0;
            let load = all[from].part(&BTreeSet::new(), last);
            if turn % 3 == 0 {
                let to = turn * 11 % all.len();
                all[to].join(&load);
            } else {
                let mut new = Wreckage::elsewhere();
                new.join(&load);
                all.push(new);
            }
            for region in &mut all {
                used.extend(region.number().inspect(|n| assert!(!used.contains(n))));
                region.validate(|_| None, |_| false, |_| false).unwrap();
            }
        }
        assert!(used.len() > 10_000);
        let mut end = Wreckage::elsewhere();
        (end.next, end.limit) = (FIRST_WRECK + BLOCK, FIRST_WRECK + BLOCK + 2);
        assert!(end.number().is_some() && end.number().is_none());
    }

    /// The first region keeps its wrecks and its limit, whatever comes back to it.
    #[test]
    fn a_full_sky_takes_back_every_ship() {
        let mut sky = lone(16, false, Vec3::zeros());
        destroy(&mut sky, &[7, 8]);
        let mut sky = sky.propose(&[]).unwrap().0.model;
        let now = sky.now();
        let crowd = |world: &mut Damaged, count: usize, born_us: i64| {
            let all = &mut world.wear.wreckage;
            let w = all.wrecks.values().next().unwrap().clone();
            while all.wrecks.len() < count {
                let id = all.number().unwrap();
                all.wait(id);
                all.wrecks.insert(
                    id,
                    Wreck {
                        born_us,
                        solid: false,
                        ..w.clone()
                    },
                );
            }
            world.hulls.clear();
            world.prepare_hulls().unwrap();
        };
        let origin = sky.centre(&[1]).unwrap();
        let mut near = sky.along(now, origin).unwrap();
        let kg = |w: &Damaged| {
            let all = &w.wear.wreckage;
            let wrecks = all.wrecks.values().map(|w| w.body.mass_kg);
            let ships = w.fleet.ships.values().map(|s| s.vehicle.dry_kg);
            all.shed.dry_kg + wrecks.sum::<f64>() + ships.sum::<f64>()
        };
        // Older pieces for the sky, once the ship took the first one along.
        let spare = sky.clone();
        let load = sky.depart(&[1], false).unwrap().0;
        near.admit(&load, now, now).unwrap();
        crowd(&mut near, 40, now);
        let theirs = near.wear.wreckage.wrecks.keys().copied();
        let theirs = theirs.collect::<Vec<_>>();
        let (id, w) = spare.wear.wreckage.wrecks.iter().next().unwrap();
        sky.wear.wreckage.wrecks.insert(
            id + 1_000,
            Wreck {
                solid: false,
                ..w.clone()
            },
        );
        sky.wear.wreckage.next = id + 1_001;
        sky.wear.wreckage.wait(id + 1_000);
        crowd(&mut sky, 40, now - 5);
        let before = kg(&sky) + kg(&near);

        let load = near.depart(&[1], false).unwrap().0;
        sky.admit(&load, now, now).unwrap();
        let all = &sky.wear.wreckage;
        assert_eq!(all.wrecks.len(), WRECKS);
        // The oldest made room.
        assert!(theirs.iter().all(|id| all.wrecks.contains_key(id)));
        let crowded = all.debris(now - 1).filter(|d| d.why == Why::Crowded);
        assert_eq!(crowded.count(), 80 - WRECKS);
        assert!((kg(&sky) - before).abs() < 1e-6);
        sky.validate(now).unwrap();
    }

    /// A ship of about 1000 t whose first part is light.
    fn heavy(small_kg: f64) -> Domain<Damaged> {
        let base = fixture(E, 1, 0, 16, Access::Isolated).unwrap();
        let mut hull = beam(16, 960.).unwrap();
        let mut parts = hull.dry.parts().values().cloned().collect::<Vec<_>>();
        for p in &mut parts {
            let odd = (p.id as f64 * 12.9898 + small_kg).sin().abs();
            p.mass_kg = if p.id == 1 {
                small_kg
            } else {
                66_666.7 + 9_000. * odd
            };
        }
        let links = hull.dry.links().copied().collect::<Vec<_>>();
        let zero = Vec3::zeros();
        hull.dry = gravity_assembly::Cluster::compile(parts, links, zero, zero).unwrap();
        let mut fleet = base.fleet;
        let v = &mut fleet.ships.get_mut(&1).unwrap().vehicle;
        let mut body = v.state().unwrap();
        body.mass_kg = hull.dry.mass_properties().unwrap().mass() + v.fuel_mg() as f64 / 1e6;
        let (engine, fuel) = (v.engine.clone(), v.fuel_mg());
        *v = gravity_flight::Vehicle::new(&v.frame, v.mu_m3_s2, v.now(), body, engine, fuel)
            .unwrap();
        let rigs = [(1, hull.install(1, false).unwrap())].into();
        let world = Physical::new(fleet, base.reference, [(1, hull)].into(), rigs).unwrap();
        Domain::new(E, 60, world.with_damage()).unwrap()
    }
    #[test]
    fn a_light_rest_of_a_heavy_ship_can_be_saved() {
        let opens = |world: &Domain<Damaged>| {
            let bytes = bincode::serialize(world).unwrap();
            let back: Domain<Damaged> = bincode::deserialize(&bytes).unwrap();
            back.propose(&[]).map(|_| ())
        };
        for small in (0..40).map(|i| 1. + i as f64 * 0.137) {
            let mut world = heavy(small);
            destroy(&mut world, &(1..16).collect::<Vec<_>>());
            opens(&world.propose(&[]).unwrap().0).unwrap();
        }
        for small in [1., 20., 1_000.] {
            let mut world = heavy(small);
            for i in (1..16).rev() {
                destroy(&mut world, &[i]);
                world = world.propose(&[]).unwrap().0;
            }
            opens(&world).unwrap();
        }
    }

    #[test]
    fn a_split_keeps_mass_momentum_spin_and_energy() {
        let spin = Vec3::new(0.3, -0.8, 1.2);
        for active in [true, false] {
            // The tank is in one of the two middle parts.
            for parts in [&[3][..], &[7, 8], &[2, 3, 11, 12], &[0, 15]] {
                let whole = lone(16, active, spin);
                let mut cut = whole.clone();
                destroy(&mut cut, parts);
                let whole = whole.propose(&[]).unwrap().0;
                let (cut, effects) = cut.propose(&[]).unwrap();
                assert!(effects.events.iter().any(|e| e.kind == "PARTS_LOST"));
                let eye = whole.model.fleet.ships[&1].vehicle.state().unwrap();
                let (a, b) = (sum(&whole.model, &eye), sum(&cut.model, &eye));
                assert!((a.0 - b.0).abs() < 2e-6, "{parts:?} {a:?} {b:?}");
                assert!((a.1 - b.1).norm() < 1e-5, "{parts:?} {a:?} {b:?}");
                assert!((a.2 - b.2).norm() < 1e-5, "{parts:?} {a:?} {b:?}");
                assert!((a.3 - b.3).abs() < 1e-5, "{parts:?} {a:?} {b:?}");
                let lost = parts.contains(&7);
                assert_eq!(cut.model.damage().wreckage().shed().fuel_mg > 0, lost);
                assert_eq!(
                    cut.model.damage().wreckage().wrecks().len(),
                    match parts {
                        [0, 15] => 0,
                        [2, 3, 11, 12] => 2,
                        _ => 1,
                    }
                );
            }
        }
    }
    #[test]
    fn a_ship_leaves_few_solid_pieces_and_none_is_fast() {
        // Every other part goes, which leaves 32 equal single parts.
        let every = (0..64).step_by(2).collect::<Vec<_>>();
        let mut slow = lone(64, false, Vec3::z() * 0.5);
        destroy(&mut slow, &every);
        let slow = slow.propose(&[]).unwrap().0;
        let wreckage = slow.model.damage().wreckage();
        assert_eq!(wreckage.wrecks().len(), PIECES - 1);
        assert_eq!(wreckage.debris(E).count(), 1);
        assert!(slow.model.rigs[&1].failed);
        // Around 30 rad/s the ends are quicker than the limit.
        let mut fast = lone(64, false, Vec3::new(0., 20., 25.));
        destroy(&mut fast, &[8, 55]);
        let fast = fast.propose(&[]).unwrap().0;
        let ship = fast.model.fleet.ships[&1].vehicle.state().unwrap();
        let wreckage = fast.model.damage().wreckage();
        assert_eq!(wreckage.wrecks().len(), 0);
        let debris = wreckage.debris(E).next().unwrap();
        assert_eq!(debris.parts.len(), 18);
        for w in slow.model.damage().wreckage().wrecks().values() {
            assert!((w.body.v_m_s - ship.v_m_s).norm() < LEAVE_M_S);
        }
    }
    #[test]
    fn a_ship_without_a_sound_part_keeps_one() {
        let mut world = lone(16, true, Vec3::x());
        destroy(&mut world, &(0..16).collect::<Vec<_>>());
        let (world, effects) = world.propose(&[]).unwrap();
        let record = world.model.damage().ship(1).unwrap();
        assert_eq!(record.held(), 1);
        assert!(world.model.rigs[&1].failed);
        assert_eq!(world.model.damage().wreckage().shed().parts, 15);
        assert!(effects.events.iter().any(|e| e.kind == "BROKEN_UP"));
        let again = world.propose(&[]).unwrap();
        assert!(again.1.events.is_empty());
    }
    #[test]
    fn wrecks_make_room_and_scrapped_ships_leave_theirs() {
        let mut world = lone(64, false, Vec3::z() * 0.2);
        let owner = world.model.fleet.ships[&1].owner;
        let mut sound = world.clone();
        destroy(&mut world, &(0..64).step_by(2).collect::<Vec<_>>());
        for round in 0..14 {
            world = world.propose(&[]).unwrap().0;
            let count = world.model.damage().wreckage().wrecks().len();
            assert_eq!(
                count,
                WRECKS.min((PIECES - 1) + round * PIECES),
                "round {round}"
            );
            // Its hull is one more wreck, and it gives its number to a new ship.
            let mut ship = world.model.scrap(1).unwrap();
            assert_eq!(ship.owner, owner);
            sound = sound.propose(&[]).unwrap().0;
            ship.vehicle = sound.model.fleet.ships[&1].vehicle.clone();
            let b = ship.vehicle.state().unwrap();
            let up = Vec3::z() * (20. * (round + 1) as f64);
            ship.vehicle.set_motion(b.r_m + up, b.v_m_s).unwrap();
            let rig = world.model.definitions[&1].install(1, false).unwrap();
            world.model.install(1, ship, rig).unwrap();
            world.validate().unwrap();
            destroy(&mut world, &(0..64).step_by(2).collect::<Vec<_>>());
        }
        let shed = world.model.damage().wreckage().shed();
        assert!(shed.parts > 0 && shed.dry_kg > 0.);
    }
}
