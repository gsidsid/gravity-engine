//! The combined profile is an optional composition. The smaller wire and
//! database packages compile without Rapier or this application root.
use crate::*;
use gravity_coupling::{
    Damaged, Outline, Physical, Region, Space,
    breakup::Wreck,
    damage::{Mark, Wear},
    fixture,
    outside::{Fragment, Harm, Piece, Pose},
    touch::{self, Load, Memory, Rules},
    traffic::Survey,
};
use gravity_fleet::Outside;
use gravity_foresight::{DEBRIS, WRECK, compact, facing, turning};
use gravity_spatial::{Point, canonical};
use gravity_transport::{Move, Place, Planner, SECTION_LIMIT, Seen};
use serde_json::{Value, json};
use std::time::Duration;

pub const ENGINEERING: &str = "engineering.v1";
pub const PHYSICAL_RULES: &str = "gravity.physical.1.5.0";
/// Lasting damage for each part, sent to every pilot who can see the ship.
pub const DAMAGE: &str = gravity_foresight::DAMAGE;
/// The rules of [`Worn`] worlds. A saved physical world stays under
/// [`PHYSICAL_RULES`] until its operator upgrades it.
pub const DAMAGE_RULES: &str = "gravity.physical.1.6.0";
#[derive(Clone, Debug)]
pub enum Combined {
    Physical,
    Mixed,
    Authored { rules: String, genesis: String },
}
impl Combined {
    pub fn new(mixed: bool) -> Self {
        if mixed { Self::Mixed } else { Self::Physical }
    }
    pub fn authored(genesis: &str) -> Result<Self> {
        ensure!(
            genesis.len() == 64
                && genesis
                    .bytes()
                    .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()),
            "invalid genesis"
        );
        Ok(Self::Authored {
            rules: format!("{PHYSICAL_RULES}.workshop.1.{genesis}"),
            genesis: genesis.into(),
        })
    }
    pub fn model(&self, actors: u32, access: Access) -> Result<Domain<Physical>> {
        ensure!(
            !matches!(self, Self::Authored { .. }),
            "provide the authored genesis"
        );
        let mut p =
            fixture(EPOCH, actors, actors.min(24), 32, access).map_err(anyhow::Error::msg)?;
        if matches!(self, Self::Mixed) {
            p.survey = Some(
                Survey::new(EPOCH, 2000, 200, p.reference.mu, 7e6).map_err(anyhow::Error::msg)?,
            )
        }
        Domain::new(EPOCH, 60, p).map_err(anyhow::Error::msg)
    }
    pub fn hello(&self, grant: String, last_event: u64) -> wire::Join {
        wire::Join {
            features: self.features().iter().map(|s| s.to_string()).collect(),
            rules: self.rules().into(),
            content: self.content().into(),
            ..join(grant, last_event)
        }
    }
}
pub fn report<W: Wear>(d: &Domain<Space<W>>) -> Result<Value> {
    let p = &d.model;
    let total = p.fleet.accounted_mg().map_err(anyhow::Error::msg)?;
    let power = p.rigs.values().map(|r| r.consumed_mj as u128).sum::<u128>();
    let initial = p
        .rigs
        .values()
        .map(|r| {
            let def = &p.definitions[&r.hardware];
            def.bus.ports[&def.source].units as u128
        })
        .sum::<u128>();
    let stock = p
        .rigs
        .values()
        .map(|r| {
            let def = &p.definitions[&r.hardware];
            r.bus.ports[&def.source].units as u128
        })
        .sum::<u128>();
    ensure!(
        power + stock == initial && total == p.fleet.fuel_endowment_mg,
        "ledger mismatch"
    );
    Ok(
        json!({"active":p.active_count(),"entities":p.fleet.ships.len(),"promotions":p.promotions,"retirements":p.retirements,
        "members":p.rigs.values().map(|r|r.cells.len()).sum::<usize>(),"contacts":p.contacts,
        "power":{"initial_mj":initial.to_string(),"remaining_mj":stock.to_string(),"spent_mj":power.to_string()},
        "fuel":{"initial_mg":total.to_string(),"spent_mg":p.fleet.ships.values().map(|s|s.vehicle.spent_mg()).sum::<u64>().to_string(),
            "remaining_mg":p.fleet.ships.values().map(|s|s.vehicle.fuel_mg()).sum::<u64>().to_string()},
        "survey":p.survey.as_ref().map(|s|json!({"quiet":s.quiet,"pulses":s.pulses,"activations":s.activations,
            "comparisons":s.comparisons,"refreshes":s.refreshes}))}),
    )
}
fn region<'a, W: Wear>(s: &Seen<'a, Domain<Space<W>>>) -> Region<'a> {
    Region {
        now: s.state.now,
        orbit: &s.state.model.reference,
        universe_us: s.universe_us,
        rate: s.rate,
        sky: s.sky,
    }
}
/// How long a group has to be fit to return to the sky before it does.
const WAIT_US: i64 = 3_000_000;
/// Gives a fight that would not fit in a tick a region of its own.
#[derive(Default)]
struct Watch(Memory);
impl<W: Wear> Planner<Space<W>> for Watch {
    fn plan(&mut self, places: &[Place<Space<W>>], ahead: Duration) -> Result<Vec<Move>> {
        let (sky, regions) = places.split_first().context("no sky")?;
        let now_us = sky.seen.universe_us;
        let mut craft = vec![];
        for place in places {
            let world = &place.seen.state.model;
            let seen = region(&place.seen).craft(world, now_us);
            craft.extend(seen.map_err(anyhow::Error::msg)?);
        }
        let world = &sky.seen.state.model;
        let ahead = world.ahead(ahead.as_secs_f64());
        let groups = touch::touch(&craft, world.primary(), ahead).map_err(anyhow::Error::msg)?;
        let load = |p: &Place<Space<W>>| Load {
            ids: gravity_authority::Model::members(&p.seen.state.model)
                .into_iter()
                .collect(),
            tick_us: p.load.as_secs_f64() * 1e6,
        };
        let regions = regions.iter().map(|p| (p.domain.to_owned(), load(p)));
        let rules = Rules {
            tick_us: 1e6 / f64::from(sky.seen.state.hz),
            wait_us: WAIT_US,
        };
        let (memory, orders) = touch::decide(
            &self.0,
            now_us,
            &load(sky),
            &regions.collect(),
            &groups,
            &rules,
        )
        .map_err(anyhow::Error::msg)?;
        self.0 = memory;
        let orders = orders.into_iter().map(|order| match order {
            touch::Order::Split { ids, into } => Move::Split { ids, into },
            touch::Order::Merge { region, ids } => Move::Merge { region, ids },
        });
        Ok(orders.collect())
    }
}
impl Adapter for Combined {
    type Simulation = Physical;
    type Outline = Outline;
    fn features(&self) -> &[&str] {
        &[FEATURE, ENGINEERING]
    }
    fn rules(&self) -> &str {
        match self {
            Self::Authored { rules, .. } => rules,
            _ => PHYSICAL_RULES,
        }
    }
    fn content(&self) -> &str {
        match self {
            Self::Physical => "rigs.1",
            Self::Mixed => "survey.1",
            Self::Authored { genesis, .. } => genesis,
        }
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        Orbital.action(p)
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        Orbital.control(p)
    }
    fn project(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
        sections(world, actor, 10)
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
        sections(world, actor, IN_SIGHT)
    }
    fn home(&self, world: &Domain<Physical>, actor: Actor) -> bool {
        world.model.fleet.subject(actor).is_some()
    }
    fn outline(&self, world: &Domain<Physical>) -> Result<Outline> {
        world.model.outline().map_err(anyhow::Error::msg)
    }
    fn guided(&self, outline: Outline, guide: &Outline) -> Outline {
        outline.guided(guide)
    }
    fn look(
        &self,
        own: Seen<Domain<Physical>>,
        others: &[Seen<Outline>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        look(own, others, actor, ahead)
    }
    fn planner(&self) -> Option<Box<dyn Planner<Physical>>> {
        Some(Box::new(Watch::default()))
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
}

type Others = std::collections::BTreeMap<u64, Outside>;
fn with_systems<W: Wear>(
    mut view: Sections,
    world: &Space<W>,
    actor: Actor,
    others: &Others,
) -> Sections {
    if let Some(id) = world.fleet.subject(actor) {
        let r = &world.rigs[&id];
        let reading = api::Engineering {
            orientation_xyzw: canonical(&r.orientation).into(),
            spin_rad_s: Some(vector(r.spin)),
            members: r.cells.len() as u32,
            constrained: world.is_active(id),
            failed: r.failed,
            peak_core_k: r.core_peak(),
            spent_mj: r.consumed_mj,
            last_contact_us: r.last_hit_us,
            skin_k: r.cells.iter().map(|t| t.skin_k).collect(),
            core_k: r.cells.iter().map(|t| t.core_k).collect(),
            design: r.hardware,
        };
        view.insert("systems".into(), payload(ENGINEERING, &reading));
    }
    for (id, handle) in world.fleet.scopes.get(&actor).into_iter().flatten() {
        if let Some(seen) = view.get_mut(&format!("contact.{}", handle.0)) {
            let (orientation, spin, radius_m, design) =
                match (world.rigs.get(&id.0), others.get(&id.0)) {
                    (Some(r), _) => (r.orientation, r.spin, world.radius_m(id.0), r.hardware),
                    (None, Some(o)) => (o.orientation, o.spin, Some(o.radius_m), o.design),
                    _ => continue,
                };
            let turned = api::Measurement {
                orientation_e6: facing(&orientation),
                spin_e5: turning(spin),
                radius_m: radius_m.unwrap_or_default() as f32,
                design,
                ..Default::default()
            };
            // Encoded messages of one type add up, and these fields come last.
            turned.encode(&mut seen.data).expect("a vector grows");
        }
    }
    view
}
/// What a pilot sees. `cap` limits the contacts.
fn sections<W: Wear>(world: &Domain<Space<W>>, actor: Actor, cap: usize) -> Result<Sections> {
    let view = survey_fleet(&world.model.fleet, world.now, &world.leases, actor, cap)?;
    let view = with_systems(view, &world.model, actor, &Others::new());
    let mut view = with_damage(view, world, &[], actor);
    with_wreckage(&mut view, &world.model, vec![], actor, cap)?;
    Ok(view)
}
/// The same with craft in other regions of the world.
fn look<W: Wear>(
    own: Seen<Domain<Space<W>>>,
    others: &[Seen<Outline>],
    actor: Actor,
    ahead: bool,
) -> Result<Sections> {
    let (state, own) = (own.state, region(&own));
    let mut outside = Others::new();
    let mut pieces = vec![];
    for o in others {
        let seen = own.sees(o.state, o.universe_us, o.rate, o.sky, o.ahead_us);
        let mut seen = seen.map_err(anyhow::Error::msg)?;
        let wreckage = own.sees_wreckage(o.state, o.universe_us, o.rate, o.sky, o.ahead_us);
        let mut wreckage = wreckage.map_err(anyhow::Error::msg)?;
        if let Some(ids) = o.only {
            seen.retain(|id, _| ids.contains(id));
            wreckage.retain(|w| w.id.is_some_and(|id| o.state.follows(id, ids)));
        }
        outside.extend(seen);
        pieces.extend(wreckage);
    }
    let cap = if ahead { IN_SIGHT } else { 10 };
    let fleet = &state.model.fleet;
    let view = survey_among(fleet, state.now, &state.leases, actor, cap, &outside)?;
    let view = with_systems(view, &state.model, actor, &outside);
    let mut view = with_damage(view, state, others, actor);
    with_wreckage(&mut view, &state.model, pieces, actor, cap)?;
    Ok(view)
}
/// Adds the damage of the pilot's own ship and of every contact in the view, under
/// the handle that this pilot has for it. The ship's own number stays private.
fn with_damage<W: Wear>(
    mut view: Sections,
    own: &Domain<Space<W>>,
    others: &[Seen<Outline>],
    actor: Actor,
) -> Sections {
    // A ship is in one region. The last one counts, and the pilot's own before all.
    let find = |id: u64| {
        if own.model.rigs.contains_key(&id) {
            return Some(damage(&own.model.harm(id)?, true));
        }
        let shown =
            |o: &&Seen<Outline>| o.only.is_none_or(|ids| ids.contains(&id)) && o.state.shows(id);
        let other = others.iter().rev().find(shown)?.state;
        Some(damage(other.damage(id)?, false))
    };
    let fleet = &own.model.fleet;
    let scope = fleet.scopes.get(&actor).into_iter().flatten();
    let seen = scope
        .filter(|(_, handle)| view.contains_key(&format!("contact.{}", handle.0)))
        .map(|(id, handle)| (format!("damage.{}", handle.0), id.0));
    let mine = fleet.subject(actor).map(|id| ("damage".into(), id));
    for (key, id) in mine.into_iter().chain(seen).collect::<Vec<_>>() {
        if let Some(shown) = find(id) {
            view.insert(key, shown);
        }
    }
    view
}

/// The same worlds with damage by degrees instead of one failure for the ship.
#[derive(Clone, Debug)]
pub struct Worn {
    base: Combined,
    rules: String,
}
impl Worn {
    pub fn new(base: Combined) -> Self {
        let rules = base.rules().replacen(PHYSICAL_RULES, DAMAGE_RULES, 1);
        Self { base, rules }
    }
    /// The converter for `gravity_store::upgrade`.
    pub fn convert(old: &Domain<Physical>) -> Result<Damaged> {
        Ok(old.model.clone().with_damage())
    }
    /// The tick-0 world of the same content.
    pub fn initial(old: Domain<Physical>) -> Result<Domain<Damaged>> {
        ensure!(old.tick == 0, "not an initial world");
        let model = old.model.with_damage();
        Domain::new(old.epoch_us, old.hz, model).map_err(anyhow::Error::msg)
    }
    pub fn hello(&self, grant: String, last_event: u64) -> wire::Join {
        wire::Join {
            features: self.features().iter().map(|s| s.to_string()).collect(),
            rules: self.rules.clone(),
            ..self.base.hello(grant, last_event)
        }
    }
}
/// `here` is whether it is in the region of the viewer. The clock of another one may run
/// at another rate, so its times would be new in every frame.
fn marks<'a>(list: impl IntoIterator<Item = &'a Mark>, here: bool) -> Vec<api::HitMark> {
    let mark = |m: &Mark| api::HitMark {
        part: m.part.into(),
        cause: m.cause as u32,
        at_us: if here { m.at_us } else { 0 },
        point_m: m.point_m.into(),
        normal: m.normal.into(),
        size_m: m.size_m,
    };
    list.into_iter().map(mark).collect()
}
/// Ascending part numbers as pairs: how many to skip, then how many to take.
fn runs(parts: impl IntoIterator<Item = u16>) -> Vec<u32> {
    let (mut list, mut next) = (vec![], 0);
    for part in parts.into_iter().map(u32::from) {
        match list.last_mut() {
            Some(count) if part == next => *count += 1,
            _ => list.extend([part - next, 1]),
        }
        next = part + 1;
    }
    list
}
fn floats<'a>(v: impl IntoIterator<Item = &'a f64>) -> Vec<f32> {
    v.into_iter().map(|&n| n as f32).collect()
}
fn damage(harm: &Harm, here: bool) -> wire::Payload {
    let record = &harm.record;
    let all = 0..record.parts.len() as u16;
    // To 1 cm, so that burning fuel does not send all of it again each time.
    let center = harm
        .center_m
        .map(|c| floats(&c.map(|n| (n * 100.).round() / 100.).coords));
    let body = api::ShipDamage {
        parts: record.parts.len() as u32,
        levels: record.parts.iter().flat_map(|p| p.bytes()).collect(),
        marks: marks(&record.marks, here),
        lost: harm.lost,
        away: runs(all.filter(|&i| record.is_away(i.into()))),
        center_m: center.unwrap_or_default(),
    };
    payload(DAMAGE, &body)
}
fn drift(at: &Pose) -> Option<api::Drift> {
    Some(api::Drift {
        position_m: Some(vector(at.body.r_m)),
        velocity_m_s: Some(vector(at.body.v_m_s)),
        orientation_xyzw: compact(&at.orientation),
        spin_rad_s: floats(&at.spin),
    })
}
fn piece(design: u64, parts: &[u16], center_m: Point) -> Option<api::Piece> {
    Some(api::Piece {
        design,
        parts: runs(parts.iter().copied()),
        center_m: floats(&center_m.coords),
    })
}
fn wreck(w: &Wreck, at: &Pose, here: bool) -> [(String, wire::Payload); 2] {
    let motion = api::Wreck {
        drift: drift(at),
        radius_m: w.radius_m as f32,
    };
    let levels: Vec<u8> = w.levels.iter().flat_map(|l| l.bytes()).collect();
    let harmed = levels.iter().any(|&b| b > 0);
    let hull = api::WreckHull {
        piece: piece(w.hardware, &w.parts, w.center_m),
        levels: if harmed { levels } else { vec![] },
        marks: marks(&w.marks, here),
        born_us: if here { w.born_us } else { 0 },
    };
    [
        (format!("wreck.{}", w.handle), payload(WRECK, &motion)),
        (format!("hull.{}", w.handle), payload(WRECK, &hull)),
    ]
}
/// The nearest `cap` wrecks and as many debris messages in sight. A
/// message stays in the view for as long as the world keeps it, about a second. That
/// is enough to send it once, and nobody gets an older one.
fn with_wreckage<'a, W: Wear>(
    view: &mut Sections,
    world: &'a Space<W>,
    mut pieces: Vec<Fragment<'a>>,
    actor: Actor,
    cap: usize,
) -> Result<()> {
    let Some(own) = world.fleet.subject(actor) else {
        return Ok(());
    };
    // A piece on its way may still be in both. The pilot's own region counts.
    pieces.extend(world.wreckage());
    let eye = world.fleet.ships[&own].vehicle.state();
    let eye = eye.map_err(anyhow::Error::msg)?.r_m;
    let mut near = std::collections::BTreeMap::new();
    for p in &pieces {
        if let Some(far) = world.fleet.in_sight(eye, p.now.body.r_m) {
            let key = match p.of {
                Piece::Wreck(w) => (0, w.handle),
                Piece::Debris(d) => (1, d.seed),
            };
            near.insert(key, (far, p));
        }
    }
    let mut near = near.into_values().collect::<Vec<_>>();
    near.sort_by(|a, b| a.0.total_cmp(&b.0));
    let of = |solid: bool| near.iter().filter(move |(_, p)| p.id.is_some() == solid);
    for (_, p) in of(true).take(cap).chain(of(false).take(cap)) {
        match p.of {
            Piece::Wreck(w) if view.len() + 2 <= SECTION_LIMIT => {
                view.extend(wreck(w, &p.now, p.here));
            }
            Piece::Debris(d) if view.len() < SECTION_LIMIT => {
                // Elsewhere another clock runs, so it begins where it is now.
                let since = if p.here { Pose::of(d) } else { p.now };
                let body = api::Debris {
                    piece: piece(d.hardware, &d.parts, d.center_m),
                    drift: drift(&since),
                    at_us: if p.here { d.at_us } else { world.now() },
                    why: d.why as u32,
                    mass_kg: d.body.mass_kg,
                    fuel_mg: d.fuel_mg,
                    cargo_mg: d.cargo_mg,
                    seed: d.seed,
                };
                view.insert(format!("debris.{}", d.seed), payload(DEBRIS, &body));
            }
            _ => {}
        }
    }
    Ok(())
}
impl Adapter for Worn {
    type Simulation = Damaged;
    type Outline = Outline;
    fn features(&self) -> &[&str] {
        &[FEATURE, ENGINEERING, DAMAGE, WRECK, DEBRIS]
    }
    fn rules(&self) -> &str {
        &self.rules
    }
    fn content(&self) -> &str {
        self.base.content()
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        Orbital.action(p)
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        Orbital.control(p)
    }
    fn project(&self, world: &Domain<Damaged>, actor: Actor) -> Result<Sections> {
        sections(world, actor, 10)
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Damaged>, actor: Actor) -> Result<Sections> {
        sections(world, actor, IN_SIGHT)
    }
    fn home(&self, world: &Domain<Damaged>, actor: Actor) -> bool {
        world.model.fleet.subject(actor).is_some()
    }
    fn outline(&self, world: &Domain<Damaged>) -> Result<Outline> {
        world.model.outline().map_err(anyhow::Error::msg)
    }
    fn guided(&self, outline: Outline, guide: &Outline) -> Outline {
        outline.guided(guide)
    }
    fn look(
        &self,
        own: Seen<Domain<Damaged>>,
        others: &[Seen<Outline>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        look(own, others, actor, ahead)
    }
    fn planner(&self) -> Option<Box<dyn Planner<Damaged>>> {
        Some(Box::new(Watch::default()))
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
}
