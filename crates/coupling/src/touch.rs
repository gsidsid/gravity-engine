//! Which craft could touch each other soon, and what to do about it.
//!
//! [`touch`] sorts craft into groups that can't meet within the time looked ahead,
//! whatever their pilots do. [`decide`] turns groups and measured load into orders to
//! split and merge regions. Both are pure. See `docs/design/regions.md`.
//!
//! # Why no contact is missed
//!
//! Every craft has a path, on which it would fall without thrust or contact. A bound on
//! how far it can be from that path makes a ball around it, and two craft are in one group
//! as soon as their balls meet.
//!
//! - Gravity outside the primary changes by at most `2 mu / R^3` per metre. So two falling
//!   paths leave the straight line between them by no more than `cosh` and `sinh` allow.
//! - Before its first contact, only thrust takes a craft off its path.
//! - Contact and fuel transfer keep momentum and never add energy. So the root of the sum
//!   of `m v^2` of a group, seen from its falling centre, grows by thrust and tides alone.
//!   It limits the speed of each member after any chain of collisions.
//! - A piece may leave its craft faster than that. The caller says by how much at most.
//!
//! The time ahead is cut into slices. Craft that meet in one share their energy from its
//! start on, which only makes their balls larger.
use super::*;
use damage::Wear;

/// Room to spare. It covers fuel transfer, which also changes speeds, and the few metres
/// at which the contact solver wakes. The solver may also hold craft farther off, because
/// it takes in everybody that a chain of impacts could reach by its own, wider rule.
const CLOSE_M: f64 = 20.;
const SLICES: u32 = 16;

/// How far to look.
#[derive(Clone, Copy, Debug)]
pub struct Ahead {
    pub seconds: f64,
    /// The fastest that a piece can leave the craft it breaks off, seen from that craft.
    pub fragment_m_s: f64,
}
/// The body that every craft falls around.
#[derive(Clone, Copy, Debug)]
pub struct Primary {
    pub mu_m3_s2: f64,
    pub radius_m: f64,
}
/// One craft as far as contact is concerned. To compare craft of several regions, bring
/// them to one time with [`Region::craft`], as if they already shared a clock. A view for
/// a pilot, such as [`Region::sees`], is not meant for this.
#[derive(Clone, Copy, Debug)]
pub struct Craft {
    pub id: u64,
    /// With the mass of its fuel.
    pub body: Body,
    pub dry_kg: f64,
    /// Everything of the craft is this close to its centre of mass.
    pub radius_m: f64,
    /// The most that its engine can do, also with fuel it does not have yet.
    pub thrust_m_s2: f64,
    /// How fast its rim turns.
    pub rim_m_s: f64,
    /// It touches another craft or a wreck.
    pub touches: bool,
    /// It is in contact with another ship, also through wrecks. So it can only leave with
    /// all that touch, for a new region.
    pub held: bool,
    /// It rests on the primary, out of reach of any contact.
    pub grounded: bool,
    /// It has no pilot and no engine.
    pub wreck: bool,
    /// Whose heat is computed.
    pub parts: usize,
    /// Convex shapes that the contact solver sees, and half the thickness of the thinnest.
    pub shapes: usize,
    pub thin_m: f64,
}
/// Craft that no other craft can touch within the time looked ahead.
#[derive(Clone, Debug, PartialEq)]
pub struct Group {
    /// In ascending order.
    pub ids: Vec<u64>,
    /// Those of them in a contact between ships.
    pub held: Vec<u64>,
    /// Those of them that are wrecks.
    pub wrecks: Vec<u64>,
    /// Estimated time that these craft take in one tick now, and when all of them touch.
    pub now_us: f64,
    pub touching_us: f64,
}
impl Group {
    /// A contact in progress is never cut, and nothing with a history lets it in.
    pub fn in_contact(&self) -> bool {
        !self.held.is_empty()
    }
    fn ships(&self, ids: &[u64]) -> usize {
        ids.iter().filter(|id| !self.wrecks.contains(id)).count()
    }
}

impl<W: Wear> Space<W> {
    /// Every ship and every wreck.
    pub fn craft(&self) -> Result<Vec<Craft>, String> {
        // A world that was just loaded has nothing compiled yet.
        let mut designs = BTreeMap::new();
        for (&id, hardware) in &self.definitions {
            let compiled = match self.compiled.get(&id) {
                Some(compiled) => compiled.clone(),
                None => Arc::new(hardware.compile()?),
            };
            let parts = hardware.dry.parts().values();
            let thin_m = parts.map(|p| p.half_extents_m.min()).collect::<Vec<_>>();
            designs.insert(id, (compiled, thin_m));
        }
        // Size, shapes and half thickness of what is left of a design.
        let left = |id: u64, hardware: u64, parts: Option<&[u16]>| {
            let (design, thin) = designs.get(&hardware).ok_or("missing hull definition")?;
            let least = |all: &mut dyn Iterator<Item = f64>| all.fold(f64::MAX, f64::min);
            let Some(parts) = parts else {
                let shapes = design.shape.as_compound().map_or(1, |c| c.shapes().len());
                let thin_m = least(&mut thin.iter().copied());
                return Ok::<_, String>((design.hull.bound_m, shapes, thin_m));
            };
            let radius_m = match self.hulls.get(&id) {
                Some(hull) => hull.bound_m,
                None => design.hull(parts)?.bound_m,
            };
            let thin_m = least(&mut parts.iter().map(|&i| thin[usize::from(i)]));
            Ok((radius_m, parts.len(), thin_m))
        };
        let touches: BTreeSet<u64> = self.incident.iter().flatten().copied().collect();
        let fights = self.fights();
        let wear = self.wear.damage();
        let mut all = Vec::with_capacity(self.rigs.len());
        for (&id, rig) in &self.rigs {
            let v = &self.fleet.ships.get(&id).ok_or("missing hull")?.vehicle;
            let record = wear.and_then(|d| d.ship(id)).filter(|r| r.broken());
            let attached = record.map(|r| r.attached());
            let (radius_m, shapes, thin_m) = left(id, rig.hardware, attached.as_deref())?;
            // A failed craft never thrusts again. Any other may be given fuel.
            let thrust_m_s2 = if rig.failed {
                0.
            } else {
                v.engine.exhaust_m_s * v.engine.flow_mg_s as f64 / (1e6 * v.dry_kg)
            };
            all.push(Craft {
                id,
                body: v.state()?,
                dry_kg: v.dry_kg,
                radius_m,
                thrust_m_s2,
                rim_m_s: rig.spin.norm() * radius_m,
                touches: touches.contains(&id),
                held: fights.contains(&id),
                grounded: self.is_grounded(id),
                wreck: false,
                parts: rig.cells.len(),
                shapes,
                thin_m,
            });
        }
        for (&id, w) in wear.iter().flat_map(|d| d.wreckage().wrecks()) {
            let (radius_m, shapes, thin_m) = left(id, w.hardware, Some(&w.parts))?;
            all.push(Craft {
                id,
                body: w.body,
                dry_kg: w.body.mass_kg,
                radius_m,
                thrust_m_s2: 0.,
                rim_m_s: w.spin.norm() * radius_m,
                touches: touches.contains(&id),
                held: fights.contains(&id),
                grounded: false,
                wreck: true,
                // Its parts have no heat to compute.
                parts: 0,
                shapes,
                thin_m,
            });
        }
        Ok(all)
    }
    /// How far to look. In a world with damage, pieces can break off.
    pub fn ahead(&self, seconds: f64) -> Ahead {
        let breaks = self.wear.damage().is_some();
        Ahead {
            seconds,
            fragment_m_s: if breaks { breakup::LEAVE_M_S } else { 0. },
        }
    }
    pub fn primary(&self) -> Primary {
        Primary {
            mu_m3_s2: self.reference.mu,
            radius_m: self.fleet.primary_radius_m,
        }
    }
    /// The groups of this world. Every craft is in exactly one.
    pub fn groups(&self, ahead: Ahead) -> Result<Vec<Group>, String> {
        touch(&self.craft()?, self.primary(), ahead)
    }
}
impl Region<'_> {
    /// The craft of `world`, its state, at this time of the universe, as if they had always shared its clock. So
    /// craft of several regions can be compared.
    pub fn craft<W: Wear>(&self, world: &Space<W>, universe_us: i64) -> Result<Vec<Craft>, String> {
        let on = ((universe_us - self.universe_us) as f64 * self.rate.clamp(0., 1.)).round();
        let guide = self.orbit;
        let way = Way::along(guide, self.now + on as i64, universe_us)?;
        let mut all = world.craft()?;
        for c in all.iter_mut().filter(|c| !c.grounded) {
            let (r, v) = (c.body.r_m, c.body.v_m_s);
            let (r, v) = coast(guide.mu, r.into(), v.into(), on / 1e6)?;
            (c.body.r_m, c.body.v_m_s) = (r.into(), v.into());
            if !self.sky {
                c.body = way.body(&c.body);
            }
        }
        Ok(all)
    }
}

/// How far things that fall can drift from a straight line after some time.
#[derive(Clone, Copy)]
struct Tide {
    t: f64,
    /// Per second, the root of the steepest change of gravity.
    rate: f64,
    cosh: f64,
    /// `sinh(rate t) / rate`, a little more than the time.
    sinh: f64,
}
impl Tide {
    fn new(rate: f64, t: f64) -> Self {
        Self {
            t,
            rate,
            cosh: (rate * t).cosh(),
            sinh: (rate * t).sinh() / rate,
        }
    }
    fn bend(&self) -> f64 {
        2. * (self.rate * self.t / 2.).sinh().powi(2)
    }
    /// Between two falling paths that are this far apart and part this fast.
    fn paths(&self, apart_m: f64, speed_m_s: f64) -> f64 {
        apart_m * self.bend() + speed_m_s * (self.sinh - self.t)
    }
    /// From the own falling path under steady thrust.
    fn thrust(&self, m_s2: f64) -> f64 {
        m_s2 * self.bend() / self.rate.powi(2)
    }
}

/// Craft that may have touched. Sums are weighted by mass, and seen from the centre.
#[derive(Clone, Copy)]
struct Cluster {
    kg: f64,
    r_m: Vec3,
    v_m_s: Vec3,
    /// Sums of `m r^2`, of `m v^2` with spin, and of `m a^2` with the thrust `a`.
    spread: f64,
    energy: f64,
    push: f64,
    alone: bool,
}
impl Cluster {
    fn new(c: &Craft) -> Self {
        let kg = c.body.mass_kg.max(c.dry_kg);
        Self {
            kg,
            r_m: c.body.r_m,
            v_m_s: c.body.v_m_s,
            spread: 0.,
            energy: kg * c.rim_m_s.powi(2),
            push: kg * c.thrust_m_s2.powi(2),
            alone: true,
        }
    }
    fn with(&self, other: &Self) -> Self {
        let kg = self.kg + other.kg;
        let (dr, dv) = (other.r_m - self.r_m, other.v_m_s - self.v_m_s);
        let (share, both) = (other.kg / kg, self.kg * other.kg / kg);
        Self {
            kg,
            r_m: self.r_m + dr * share,
            v_m_s: self.v_m_s + dv * share,
            spread: self.spread + other.spread + both * dr.norm_squared(),
            energy: self.energy + other.energy + both * dv.norm_squared(),
            push: self.push + other.push,
            alone: false,
        }
    }
    /// How fast this member, or a piece of it, can go off its own falling path.
    fn stray(&self, c: &Craft, tide: &Tide, fragment_m_s: f64) -> f64 {
        let turn = tide.rate.powi(2) * tide.sinh;
        let all = self.energy.sqrt() * tide.cosh
            + self.spread.sqrt() * turn
            + self.push.sqrt() * tide.sinh;
        let own =
            (c.body.v_m_s - self.v_m_s).norm() * tide.cosh + (c.body.r_m - self.r_m).norm() * turn;
        all / c.dry_kg.sqrt() + own + fragment_m_s * tide.cosh
    }
}

/// Clusters under construction. A member leads to the cluster through its parents.
struct Forest {
    parent: Vec<usize>,
    cluster: Vec<Cluster>,
}
impl Forest {
    fn root(&mut self, mut i: usize) -> usize {
        while self.parent[i] != i {
            self.parent[i] = self.parent[self.parent[i]];
            i = self.parent[i];
        }
        i
    }
    fn join(&mut self, a: usize, b: usize) -> bool {
        let (a, b) = (self.root(a), self.root(b));
        if a != b {
            let (low, high) = (a.min(b), a.max(b));
            self.cluster[low] = self.cluster[low].with(&self.cluster[high]);
            self.parent[high] = low;
        }
        a != b
    }
}

/// All craft that move, with the size of their balls.
struct Sweep<'a> {
    craft: &'a [Craft],
    /// Position and speed seen from a path that falls among them.
    seen: Vec<(Vec3, Vec3)>,
    axis: usize,
    order: Vec<Span>,
}
/// The box in which a ball stays.
#[derive(Clone, Copy)]
struct Span {
    low: Vec3,
    high: Vec3,
    craft: usize,
    /// Its cluster when the sweep began, and the next span that had another one.
    root: usize,
    next: usize,
}
impl<'a> Sweep<'a> {
    fn new(craft: &'a [Craft]) -> Self {
        let n = craft.len().max(1) as f64;
        let r = craft.iter().map(|c| c.body.r_m).sum::<Vec3>() / n;
        let v = craft.iter().map(|c| c.body.v_m_s).sum::<Vec3>() / n;
        let from = |c: &Craft| (c.body.r_m - r, c.body.v_m_s - v);
        let seen: Vec<_> = craft.iter().map(from).collect();
        let wide: Vec3 = seen.iter().map(|(r, _)| r.component_mul(r)).sum();
        Self {
            craft,
            seen,
            axis: wide.imax(),
            order: (0..craft.len())
                .map(|craft| Span {
                    low: Vec3::zeros(),
                    high: Vec3::zeros(),
                    craft,
                    root: 0,
                    next: 0,
                })
                .collect(),
        }
    }
    /// Joins everything whose balls meet between two times. True if there was any.
    fn join(&mut self, from_s: f64, tide: &Tide, ball: &[f64], forest: &mut Forest) -> bool {
        let axis = self.axis;
        // Their order hardly changes from one slice to the next.
        for span in &mut self.order {
            let i = span.craft;
            let (r, v) = self.seen[i];
            let (a, b) = (r + v * from_s, r + v * tide.t);
            let reach = ball[i] + CLOSE_M / 2. + tide.paths(r.norm(), v.norm());
            span.low = a.inf(&b).add_scalar(-reach);
            span.high = a.sup(&b).add_scalar(reach);
            span.root = forest.root(i);
        }
        self.order
            .sort_by(|a, b| a.low[axis].total_cmp(&b.low[axis]));
        for k in (0..self.order.len()).rev() {
            let after = self.order.get(k + 1);
            let next = after.map_or(k + 1, |after| {
                let same = after.root == self.order[k].root;
                if same { after.next } else { k + 1 }
            });
            self.order[k].next = next;
        }
        let mut any = false;
        for (k, x) in self.order.iter().enumerate() {
            let i = x.craft;
            let mut own = forest.root(i);
            let mut at = k + 1;
            while let Some(y) = self.order.get(at).filter(|y| y.low[axis] <= x.high[axis]) {
                if y.root == x.root {
                    at = y.next;
                    continue;
                }
                at += 1;
                if (0..3).any(|k| y.low[k] > x.high[k] || x.low[k] > y.high[k]) {
                    continue;
                }
                let j = y.craft;
                if forest.root(j) == own {
                    continue;
                }
                let (a, b) = (&self.craft[i].body, &self.craft[j].body);
                let (dr, dv) = (b.r_m - a.r_m, b.v_m_s - a.v_m_s);
                let start = dr + dv * from_s;
                let nearest = (-start.dot(&dv) / dv.norm_squared().max(f64::MIN_POSITIVE))
                    .clamp(0., tide.t - from_s);
                let gap = (start + dv * nearest).norm();
                let reach = ball[i] + ball[j] + CLOSE_M + tide.paths(dr.norm(), dv.norm());
                // Without a number there is no proof that they stay apart.
                if gap > reach {
                    continue;
                }
                any |= forest.join(i, j);
                own = forest.root(i);
            }
        }
        any
    }
}

/// Sorts craft into groups that can't touch each other within the time looked ahead.
pub fn touch(craft: &[Craft], primary: Primary, ahead: Ahead) -> Result<Vec<Group>, String> {
    let ids: BTreeSet<_> = craft.iter().map(|c| c.id).collect();
    let positive = |x: f64| x > 0. && x.is_finite();
    let known = |x: f64| x >= 0. && x.is_finite();
    let whole = |c: &Craft| {
        let (r, v) = (c.body.r_m, c.body.v_m_s);
        r.iter().chain(v.iter()).all(|x| x.is_finite())
            && positive(c.dry_kg)
            && positive(c.body.mass_kg)
            && known(c.radius_m)
            && known(c.thrust_m_s2)
            && known(c.rim_m_s)
    };
    if ids.len() != craft.len()
        || !craft.iter().all(whole)
        || !positive(primary.mu_m3_s2)
        || !positive(primary.radius_m)
        || !(1e-3..=3600.).contains(&ahead.seconds)
        || !known(ahead.fragment_m_s)
    {
        return Err("invalid craft or time to look ahead".into());
    }
    let (down, moving): (Vec<Craft>, Vec<Craft>) = craft.iter().partition(|c| c.grounded);
    let mut forest = Forest {
        parent: (0..moving.len()).collect(),
        cluster: moving.iter().map(Cluster::new).collect(),
    };
    let rate = (2. * primary.mu_m3_s2 / primary.radius_m.powi(3)).sqrt();
    let mut sweep = Sweep::new(&moving);
    let alone = |tide: &Tide| -> Vec<f64> {
        // Heat alone can break a craft that turns, and its pieces go on like its rim.
        let rim = |c: &Craft| c.rim_m_s.min(ahead.fragment_m_s) * tide.sinh;
        let ball = |c: &Craft| c.radius_m + tide.thrust(c.thrust_m_s2) + rim(c);
        moving.iter().map(ball).collect()
    };
    // Mostly nobody meets at all, which one look at the whole time shows.
    let end = Tide::new(rate, ahead.seconds);
    let mut probe = Forest {
        parent: forest.parent.clone(),
        cluster: forest.cluster.clone(),
    };
    if sweep.join(0., &end, &alone(&end), &mut probe) {
        let mut before = alone(&Tide::new(rate, 0.));
        let mut from_s = 0.;
        for k in 1..=SLICES {
            let tide = Tide::new(rate, ahead.seconds * f64::from(k) / f64::from(SLICES));
            let single = alone(&tide);
            loop {
                let ball: Vec<_> = (0..moving.len())
                    .map(|i| {
                        let root = forest.root(i);
                        let cluster = &forest.cluster[root];
                        if cluster.alone {
                            return single[i];
                        }
                        let speed = cluster.stray(&moving[i], &tide, ahead.fragment_m_s);
                        before[i] + speed * (tide.t - from_s)
                    })
                    .collect();
                if !sweep.join(from_s, &tide, &ball, &mut forest) {
                    before = ball;
                    break;
                }
            }
            if (1..moving.len()).all(|i| forest.root(i) == 0) {
                break;
            }
            from_s = tide.t;
        }
    }
    let mut groups = BTreeMap::<usize, Vec<Craft>>::new();
    for (i, c) in moving.iter().enumerate() {
        groups.entry(forest.root(i)).or_default().push(*c);
    }
    let rest = down.into_iter().map(|c| group(&[c], &Cluster::new(&c)));
    let mut groups: Vec<_> = groups
        .iter()
        .map(|(&root, craft)| group(craft, &forest.cluster[root]))
        .chain(rest)
        .collect();
    groups.sort_unstable_by_key(|g| g.ids[0]);
    Ok(groups)
}

/// The times are fits to `docs/crowding.md`. Another machine, and work that they leave
/// out, change them by a factor that [`decide`] learns.
fn group(craft: &[Craft], cluster: &Cluster) -> Group {
    // A pile has about 1.6 pairs that meet for each craft, and two craft have one.
    let pairs = ((craft.len() - 1) as f64 / 2.).min(1.6);
    // Craft that cross half of their thinnest part in one tick need the swept check, which
    // compares all their shapes. It takes most of the time of a fast meeting.
    let step_m = (cluster.energy / cluster.kg).sqrt() * TICK_US as f64 / 1e6;
    let idle = |c: &Craft| 4. + 0.5 * c.parts as f64;
    let pressed = |c: &Craft| 30. + 5. * c.shapes as f64;
    let swept = |c: &Craft| {
        let fast = step_m > 0.8 * c.thin_m;
        if fast {
            9. * pairs * (c.shapes as f64).powi(2)
        } else {
            0.
        }
    };
    let meets = |c: &Craft| pressed(c) + swept(c);
    // Every craft of a pile is compared with every other a few times.
    let pile = |n: usize| 0.4 * (n as f64).powi(2);
    let mut ids: Vec<_> = craft.iter().map(|c| c.id).collect();
    let mut held: Vec<_> = craft.iter().filter(|c| c.held).map(|c| c.id).collect();
    let mut wrecks: Vec<_> = craft.iter().filter(|c| c.wreck).map(|c| c.id).collect();
    let touching = craft.iter().filter(|c| c.touches);
    ids.sort_unstable();
    held.sort_unstable();
    wrecks.sort_unstable();
    let base = craft.iter().map(idle).sum::<f64>();
    let some = touching.clone().map(meets).sum::<f64>();
    let now_us = base + some + pile(touching.count());
    let touching_us = if craft.len() > 1 {
        base + craft.iter().map(meets).sum::<f64>() + pile(craft.len())
    } else {
        now_us
    };
    Group {
        ids,
        held,
        wrecks,
        now_us,
        touching_us,
    }
}

/// What a region holds, and the measured mean time of its ticks with their commits.
#[derive(Clone, Debug, Default)]
pub struct Load {
    pub ids: BTreeSet<u64>,
    pub tick_us: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Rules {
    /// The time a tick may take before its region slows.
    pub tick_us: f64,
    /// How long a group has to be fit to return before it returns to the sky.
    pub wait_us: i64,
}
/// What one decision leaves for the next.
#[derive(Clone, Debug, PartialEq)]
pub struct Memory {
    /// Measured over estimated time.
    pub scale: f64,
    /// Since when the group of each craft outside the sky has been fit to return.
    pub ready_us: BTreeMap<u64, i64>,
}
impl Default for Memory {
    fn default() -> Self {
        Self {
            scale: 1.,
            ready_us: BTreeMap::new(),
        }
    }
}
#[derive(Clone, Debug, PartialEq)]
pub enum Order {
    /// These craft leave the sky for this region, or for a new one.
    Split { ids: Vec<u64>, into: Option<String> },
    /// These craft return to the sky. A region without craft can end.
    Merge { region: String, ids: Vec<u64> },
}

/// What to split and merge now. Ask again when the orders are done.
///
/// - Craft that could touch come together in one region, whatever it costs. They meet in
///   the one with a contact, if there is one, and two regions exchange craft through the sky.
/// - A group leaves the sky when the time measured there, and what the contacts to come
///   would add, no longer fits in a tick. The most expensive leave first. Groups that fit
///   in one tick together share a region.
/// - A group is fit to return when it is not in contact and would fit in half of the time
///   that the sky has left, even if all of it touched. A craft alone always is. It returns
///   after it has been fit for a while. So a group on the edge moves at most once in that
///   time, and one that flies on in formation gets back to the time of the universe.
/// - A group in contact leaves the sky only as a whole and only for a new region. Apart from
///   that a craft in contact never moves. One in none of the regions is on its way, and its
///   group waits for it.
///
/// `now_us` is any clock that all calls share.
pub fn decide(
    memory: &Memory,
    now_us: i64,
    sky: &Load,
    regions: &BTreeMap<String, Load>,
    groups: &[Group],
    rules: &Rules,
) -> Result<(Memory, Vec<Order>), String> {
    let known = |x: f64| x >= 0. && x.is_finite();
    let positive = |x: f64| x > 0. && x.is_finite();
    let valid = known(sky.tick_us)
        && regions.values().all(|r| known(r.tick_us))
        && positive(rules.tick_us)
        && rules.wait_us >= 0
        && positive(memory.scale);
    if !valid {
        return Err("invalid load, rules or memory".into());
    }
    // Without a name, a place is the sky.
    let mut place = BTreeMap::<u64, Option<&String>>::new();
    let all = regions.iter().map(|(name, load)| (Some(name), load));
    for (name, load) in [(None, sky)].into_iter().chain(all.clone()) {
        for &id in &load.ids {
            if place.insert(id, name).is_some() {
                return Err(format!("craft {id} is in two regions"));
            }
        }
    }
    let mut next = Memory {
        scale: memory.scale,
        ready_us: BTreeMap::new(),
    };
    let mut orders = vec![];
    let mut back = BTreeMap::<&String, Vec<u64>>::new();
    let mut estimate = BTreeMap::<Option<&String>, f64>::new();
    let (mut above, mut below) = (vec![], vec![]);
    for g in groups {
        let mut parts = BTreeMap::<Option<&String>, Vec<u64>>::new();
        let places: Option<Vec<_>> = g.ids.iter().map(|id| place.get(id).copied()).collect();
        let Some(places) = places else { continue };
        for (&id, at) in g.ids.iter().zip(places) {
            parts.entry(at).or_default().push(id);
        }
        if parts.len() == 1 {
            let at = *parts.keys().next().unwrap();
            *estimate.entry(at).or_default() += g.now_us;
            match at {
                None => above.push(g),
                Some(region) if !g.in_contact() => below.push((region, g)),
                Some(_) => {}
            }
            continue;
        }
        let holds = |ids: &Vec<u64>| ids.iter().any(|id| g.held.contains(id));
        let mut fixed = parts
            .iter()
            .filter(|(_, ids)| holds(ids))
            .map(|(at, _)| *at);
        let (first, second) = (fixed.next(), fixed.next());
        if second.is_some() {
            // Two contacts that approach each other. Neither can move before it ends.
            continue;
        }
        let largest = || {
            // A wreck in a slow region is no reason to go there. It comes to the sky.
            let with_ships = |(at, ids): &(&Option<_>, &Vec<u64>)| at.is_some() && g.ships(ids) > 0;
            let named = parts.iter().filter(with_ships).rev();
            named
                .max_by_key(|(_, ids)| (g.ships(ids), ids.len()))
                .and_then(|(at, _)| *at)
        };
        let target = first.unwrap_or_else(largest);
        for (at, ids) in parts.iter().filter(|(at, _)| **at != target) {
            match at {
                Some(region) => back.entry(region).or_default().extend(ids),
                None => orders.push(Order::Split {
                    ids: ids.clone(),
                    into: target.cloned(),
                }),
            }
        }
    }
    // Learn only where contact takes much of a tick, not from the commit of a quiet one.
    for (at, load) in [(None, sky)].into_iter().chain(all) {
        let guess = estimate.get(&at).copied().unwrap_or(0.);
        if guess >= rules.tick_us / 4. {
            let seen = (load.tick_us / guess).clamp(0.25, 4.);
            next.scale += (seen - next.scale) * 0.1;
        }
    }
    let cost = |g: &Group| g.touching_us * next.scale;
    // A region is for ships. Wrecks alone stay, so only their measured time counts.
    above.retain(|g| g.ships(&g.ids) > 0);
    // What the measured time already has of it. It can't have more than there is, also when
    // a contact that is cheap so far is about to become a fast one.
    let had = above
        .iter()
        .map(|g| g.now_us.min(g.touching_us) * next.scale);
    let had = had.sum::<f64>().min(sky.tick_us);
    let mut sum = sky.tick_us - had + above.iter().map(|g| cost(g)).sum::<f64>();
    above.retain(|g| g.ids.len() > 1);
    above.sort_by(|a, b| b.touching_us.total_cmp(&a.touching_us));
    let mut fresh = Vec::<(f64, Vec<u64>)>::new();
    for g in above {
        if sum <= rules.tick_us {
            break;
        }
        sum -= cost(g);
        let fits = |(used, _): &&mut (f64, Vec<u64>)| *used + cost(g) <= rules.tick_us;
        if let Some((used, ids)) = fresh.iter_mut().find(fits) {
            *used += cost(g);
            ids.extend(&g.ids);
        } else {
            fresh.push((cost(g), g.ids.clone()));
        }
    }
    // Whoever returns takes from what the sky has left, the cheapest first.
    let mut left = rules.tick_us - sum;
    let half = left / 2.;
    below.sort_by(|a, b| a.1.touching_us.total_cmp(&b.1.touching_us));
    for (region, g) in below {
        let alone = g.ids.len() == 1;
        if !alone && cost(g) > half {
            continue;
        }
        let known = |id| memory.ready_us.get(id).copied().unwrap_or(now_us);
        let since = g.ids.iter().map(known).max().unwrap_or(now_us);
        next.ready_us.extend(g.ids.iter().map(|&id| (id, since)));
        let waited = now_us.saturating_sub(since) >= rules.wait_us;
        if waited && (alone || cost(g) <= left / 2.) {
            left -= cost(g);
            back.entry(region).or_default().extend(&g.ids);
        }
    }
    let sorted = |mut ids: Vec<u64>| {
        ids.sort_unstable();
        ids
    };
    orders.extend(fresh.into_iter().map(|(_, ids)| Order::Split {
        ids: sorted(ids),
        into: None,
    }));
    orders.extend(back.into_iter().map(|(region, ids)| Order::Merge {
        region: region.clone(),
        ids: sorted(ids),
    }));
    Ok((next, orders))
}

#[cfg(test)]
mod tests;
