//! Permanent damage by degrees, one level for each part of a ship.
//!
//! A world opts in with [`Damaged`](crate::Damaged). In a plain
//! [`Physical`](crate::Physical) world one hard hit or one hot part loses the
//! whole ship. That world has no damage record and saves the same bytes as before.
//!
//! Damage only counts up. It never rebuilds a hull and never copies a design, so
//! an unharmed ship costs nothing and a harmed one a few bytes for each part.
//! The rules depend on what a part does, never on the kind of ship.
use crate::breakup::Wreckage;
use crate::rig::{Hardware, Rig};
use gravity_dynamics::irregular::Irregular;
use gravity_spatial::{Point, Vec3};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::collections::{BTreeMap, BTreeSet, VecDeque};

/// Heat wears parts down on this fixed beat of the world's own clock, so the
/// result does not depend on how a tick was divided.
pub const BEAT_US: i64 = 100_000;
/// Recent hits kept for each ship.
pub const MARKS: usize = 16;
/// Share of the hull's impulse limit that does no harm, however often it repeats.
const GRACE: f64 = 0.5;
/// A ship is lost once this share of its mass is destroyed.
const LOST: f64 = 0.5;
/// Temperature rise, as a share of the allowed rise, where parts begin to weaken.
const WEAKENS: f64 = 0.8;
/// The same share where the skin begins to darken.
const DARKENS: f64 = 0.6;
/// Thrust falls in steps of one percent, so slow wear does not change the
/// engine, and with it every forecast, in each tick.
const STEPS: f64 = 100.;
const FULL: f64 = u16::MAX as f64;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[repr(u8)]
pub enum Cause {
    #[default]
    None = 0,
    Impact = 1,
    Heat = 2,
    /// Air pressure above the part's rating. No rule in this package yet.
    AirLoad = 3,
    /// A joint or leg loaded above its strength. No rule in this package yet.
    Overload = 4,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Level {
    damage: u16,
    /// Lead of `cause` over all other causes together.
    lead: u16,
    cause: Cause,
    char: u8,
}
impl Level {
    /// 0 is sound, 1 is destroyed.
    pub fn damage(&self) -> f64 {
        self.damage as f64 / FULL
    }
    /// The cause that did more harm than the others together, if one did.
    pub fn cause(&self) -> Cause {
        self.cause
    }
    /// How far the skin has been scorched, 0 to 1. It never recovers.
    pub fn char(&self) -> f64 {
        self.char as f64 / u8::MAX as f64
    }
    /// Damage in 1/65535 with the low byte first, cause, and char in 1/255.
    pub fn bytes(&self) -> [u8; 4] {
        let [low, high] = self.damage.to_le_bytes();
        [low, high, self.cause as u8, self.char]
    }
    pub fn destroyed(&self) -> bool {
        self.damage == u16::MAX
    }
    /// Returns the share of `amount` that this part could still take.
    fn wear(&mut self, amount: f64, cause: Cause) -> f64 {
        let step = (amount * FULL).round().clamp(0., FULL) as u16;
        let step = step.min(u16::MAX - self.damage);
        self.damage += step;
        if self.cause == cause {
            self.lead += step;
        } else if step > self.lead {
            (self.cause, self.lead) = (cause, step - self.lead);
        } else {
            self.lead -= step;
        }
        step as f64 / FULL
    }
}

/// One hit, in the frame of the part it struck, so that it moves with the part.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Mark {
    pub part: u16,
    pub cause: Cause,
    pub at_us: i64,
    pub point_m: [f32; 3],
    /// Points out of the hull, toward whatever struck it.
    pub normal: [f32; 3],
    pub size_m: f32,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Record {
    /// By ascending part number of the design, like `Rig::cells`.
    pub parts: Vec<Level>,
    /// Oldest first.
    pub marks: VecDeque<Mark>,
    /// Exhaust speed of the undamaged engine.
    pub(crate) exhaust_m_s: f64,
    /// Thrust now in effect, in hundredths of the undamaged engine.
    pub(crate) thrust: u8,
    /// Which parts broke off. Empty until the first does.
    away: Vec<bool>,
}
impl Record {
    pub(crate) fn new(parts: usize, exhaust_m_s: f64) -> Self {
        Self {
            parts: vec![Level::default(); parts],
            marks: VecDeque::new(),
            exhaust_m_s,
            thrust: STEPS as u8,
            away: vec![],
        }
    }
    /// The part broke off. Its level stays as it was then.
    pub fn is_away(&self, part: usize) -> bool {
        self.away.get(part).is_some_and(|&gone| gone)
    }
    /// Whether any part broke off.
    pub fn broken(&self) -> bool {
        !self.away.is_empty()
    }
    /// How many parts the ship still has.
    pub fn held(&self) -> usize {
        self.parts.len() - self.away.iter().filter(|&&gone| gone).count()
    }
    /// The parts the ship still has, ascending.
    pub fn attached(&self) -> Vec<u16> {
        let all = 0..self.parts.len() as u16;
        all.filter(|&i| !self.is_away(i as usize)).collect()
    }
    /// Keep only these parts. Marks stay, also those on a part that is away.
    pub(crate) fn keep(&mut self, parts: &[u16]) {
        self.away = vec![true; self.parts.len()];
        parts.iter().for_each(|&i| self.away[i as usize] = false);
    }
    /// A destroyed part is still on the hull, with something to break off from.
    pub(crate) fn giving_way(&self) -> bool {
        let loose = |(i, p): (usize, &Level)| p.destroyed() && !self.is_away(i);
        self.parts.iter().enumerate().any(loose) && self.held() > 1
    }
    /// The same marks on a clock that is `by_us` ahead.
    pub(crate) fn shift(&mut self, by_us: i64) {
        self.marks.iter_mut().for_each(|m| m.at_us += by_us);
    }
    /// Share of the engine that still works. The engine is where its heat goes.
    pub fn engine(&self, def: &Hardware) -> f64 {
        let parts = self.parts.iter().zip(&def.engine_heat_fraction).enumerate();
        parts
            .filter(|(i, _)| !self.is_away(*i))
            .map(|(_, (p, share))| share * (1. - p.damage()))
            .sum()
    }
    /// Share of the ship's mass that is destroyed or broke off.
    pub fn loss(&self, def: &Hardware) -> f64 {
        let mass = def.dry.parts().values().map(|p| p.mass_kg);
        let (mut lost, mut all) = (0., 0.);
        for (i, (part, kg)) in self.parts.iter().zip(mass).enumerate() {
            lost += if self.is_away(i) { 1. } else { part.damage() } * kg;
            all += kg;
        }
        lost / all
    }
    pub fn lost(&self, def: &Hardware) -> bool {
        self.loss(def) >= LOST
    }
    /// Thrust the engine should have, in hundredths.
    pub(crate) fn thrust_due(&self, def: &Hardware) -> u8 {
        (self.engine(def) * STEPS).round() as u8
    }
}

/// A world's damage records. Ships that were never harmed have none.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Damage {
    pub(crate) ships: BTreeMap<u64, Record>,
    pub(crate) wreckage: Wreckage,
}

/// What a world keeps about damage: nothing, or [`Damage`].
pub trait Wear: Clone + Serialize + DeserializeOwned + Send + Sync + 'static {
    fn damage(&self) -> Option<&Damage>;
    fn damage_mut(&mut self) -> Option<&mut Damage>;
    /// The same kind of record for a new region or a passage, without any harm in it.
    /// An error where craft cannot cross between regions.
    fn empty() -> Result<Self, String>;
    /// The primary, if it is not round.
    fn body(&self) -> Option<&Irregular> {
        None
    }
}
/// Takes no bytes in a save.
impl Wear for () {
    fn empty() -> Result<Self, String> {
        Ok(())
    }
    fn damage(&self) -> Option<&Damage> {
        None
    }
    fn damage_mut(&mut self) -> Option<&mut Damage> {
        None
    }
}
impl Wear for Damage {
    fn empty() -> Result<Self, String> {
        Ok(Self::default())
    }
    fn damage(&self) -> Option<&Damage> {
        Some(self)
    }
    fn damage_mut(&mut self) -> Option<&mut Damage> {
        Some(self)
    }
}

/// Where and how hard a ship was struck, in the frame of its hull.
pub(crate) struct Blow {
    pub point_m: Point,
    pub normal: Vec3,
    pub impulse_ns: f64,
    pub at_us: i64,
}
impl Blow {
    /// Share of the ship that this blow can destroy.
    pub fn severity(impulse_ns: f64, def: &Hardware) -> f64 {
        let over = (impulse_ns / def.impulse_limit_ns - GRACE) / (1. - GRACE);
        over.max(0.).powi(2)
    }
}

impl Damage {
    /// `None` for a ship that was never harmed.
    pub fn ship(&self, id: u64) -> Option<&Record> {
        self.ships.get(&id)
    }
    /// Pieces that broke off and are still solid, and what left as debris.
    pub fn wreckage(&self) -> &Wreckage {
        &self.wreckage
    }
    pub(crate) fn open(&mut self, id: u64, parts: usize, exhaust_m_s: f64) -> &mut Record {
        self.ships
            .entry(id)
            .or_insert_with(|| Record::new(parts, exhaust_m_s))
    }
    pub(crate) fn validate(
        &self,
        rigs: &BTreeMap<u64, Rig>,
        exhaust_m_s: impl Fn(u64) -> f64,
    ) -> Result<(), String> {
        for (id, r) in &self.ships {
            let cells = rigs.get(id).ok_or("damage without a ship")?.cells.len();
            let speed = exhaust(r.exhaust_m_s, r.thrust);
            if r.parts.len() != cells
                || !(r.away.is_empty() || r.away.len() == cells)
                || r.held() == 0
                || r.marks.len() > MARKS
                || r.marks.iter().any(|m| m.part as usize >= cells)
                || r.parts.iter().any(|p| p.lead > p.damage)
                || f64::from(r.thrust) > STEPS
                || speed != exhaust_m_s(*id)
            {
                return Err("inconsistent damage record".into());
            }
        }
        Ok(())
    }
}
/// A worn engine burns the same propellant for less thrust. The propellant
/// balance and the ends of planned burns therefore stay as they are. An engine
/// without thrust keeps its last speed, and its feed is closed instead.
pub(crate) fn exhaust(full_m_s: f64, thrust: u8) -> f64 {
    full_m_s * f64::from(thrust.max(1)) / STEPS
}

impl Record {
    /// Give a blow to the part it struck. What that part cannot take goes on to
    /// its neighbours, nearest first, so a harder blow never does less harm.
    pub(crate) fn strike(&mut self, def: &Hardware, blow: &Blow) {
        let mut left = Blow::severity(blow.impulse_ns, def);
        if left <= 0. {
            return;
        }
        let parts = def.dry.parts();
        let total = parts.values().map(|p| p.mass_kg).sum::<f64>();
        let ids = parts.keys().copied().collect::<Vec<_>>();
        let struck = nearest(def, &blow.point_m, |i| !self.is_away(i));
        let first = left;
        for index in spread(def, &ids, struck, |i| !self.is_away(i)) {
            let share = parts[&ids[index]].mass_kg / total;
            left -= self.parts[index].wear(left / share, Cause::Impact) * share;
            if left * FULL < share {
                break;
            }
        }
        let part = &parts[&ids[struck]];
        let half = part.half_extents_m;
        let share = part.mass_kg / total;
        let point = part.pose.inverse_transform_point(&blow.point_m);
        let normal = part.pose.inverse_transform_vector(&blow.normal);
        if self.marks.len() == MARKS {
            self.marks.pop_front();
        }
        self.marks.push_back(Mark {
            part: struck as u16,
            cause: Cause::Impact,
            at_us: blow.at_us,
            point_m: [point.x as f32, point.y as f32, point.z as f32],
            normal: [normal.x as f32, normal.y as f32, normal.z as f32],
            size_m: ((first / share).min(1.).sqrt() * half.max()) as f32,
        });
    }
    /// The ship hit the ground at orbital speed.
    pub(crate) fn crush(&mut self) {
        for part in &mut self.parts {
            part.wear(1., Cause::Impact);
        }
    }
    pub(crate) fn burn_through(&mut self, part: usize) {
        self.parts[part].wear(1., Cause::Heat);
        self.parts[part].char = u8::MAX;
    }
}

/// Wear and scorching from heat over `beats` beats. `None` leaves a cool ship
/// without a record.
pub(crate) fn heat(rig: &Rig, def: &Hardware, beats: i64) -> Option<Vec<(f64, u8)>> {
    let rise = |k: f64, from: f64| (k - from) / (def.failure_k - from);
    let seconds = beats as f64 * BEAT_US as f64 / 1e6;
    let list = rig.cells.iter().map(|c| {
        let core = rise(c.core_k, def.heat.core_k);
        // At 90% of the allowed rise a part loses a twentieth of its strength
        // each second, the rule of the browser sandbox.
        let rate = ((core - WEAKENS).max(0.) * 5.).powi(2) / 5.;
        let scorch = (rise(c.skin_k, def.heat.skin_k) - DARKENS) / (1. - DARKENS);
        (
            (rate * seconds).min(1.),
            (scorch.clamp(0., 1.) * 255.) as u8,
        )
    });
    let list = list.collect::<Vec<_>>();
    list.iter().any(|&(w, c)| w > 0. || c > 0).then_some(list)
}
impl Record {
    pub(crate) fn cook(&mut self, list: &[(f64, u8)]) {
        for (i, &(wear, char)) in list.iter().enumerate() {
            if self.is_away(i) {
                continue;
            }
            let part = &mut self.parts[i];
            if wear > 0. {
                part.wear(wear, Cause::Heat);
            }
            part.char = part.char.max(char);
        }
    }
}

/// Index of the part whose box is closest to a point of the hull.
pub(crate) fn nearest(def: &Hardware, point: &Point, held: impl Fn(usize) -> bool) -> usize {
    let mut best = (f64::MAX, 0);
    for (index, part) in def.dry.parts().values().enumerate() {
        if !held(index) {
            continue;
        }
        let at = part.pose.inverse_transform_point(point).coords.abs();
        let away = (at - part.half_extents_m).map(|v| v.max(0.)).norm();
        // Inside two parts, or just as far from both, the lower number is hit.
        if away < best.0 - 1e-9 {
            best = (away, index);
        }
    }
    best.1
}
/// All parts of a hull in the order a blow reaches them: by joints from the struck part,
/// then by part number. A hull is one connected assembly.
fn spread(def: &Hardware, ids: &[u64], struck: usize, held: impl Fn(usize) -> bool) -> Vec<usize> {
    let index = |id: u64| ids.binary_search(&id).ok();
    let mut next = vec![Vec::new(); ids.len()];
    for [a, b] in def.dry.links() {
        if let (Some(a), Some(b)) = (index(a.0), index(b.0))
            && held(a)
            && held(b)
        {
            next[a].push(b);
            next[b].push(a);
        }
    }
    let mut seen = BTreeSet::from([struck]);
    let mut ring = vec![struck];
    let mut order = vec![];
    while !ring.is_empty() {
        let mut outer = BTreeSet::new();
        for part in ring {
            outer.extend(next[part].iter().copied().filter(|p| !seen.contains(p)));
            order.push(part);
        }
        seen.extend(&outer);
        ring = outer.into_iter().collect();
    }
    order
}
