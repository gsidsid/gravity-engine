//! The combined profile is an optional composition. The smaller wire and
//! database packages compile without Rapier or this application root.
use crate::*;
use gravity_coupling::{
    Damaged, Outline, Physical, Region, Space,
    damage::{Record, Wear},
    fixture,
    touch::{self, Ahead, Load, Memory, Rules},
    traffic::Survey,
};
use gravity_spatial::canonical;
use gravity_transport::{Move, Place, Planner, Seen};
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
impl Planner<Physical> for Watch {
    fn plan(&mut self, places: &[Place<Physical>], ahead: Duration) -> Result<Vec<Move>> {
        let (sky, regions) = places.split_first().context("no sky")?;
        let now_us = sky.seen.universe_us;
        let mut craft = vec![];
        for place in places {
            let world = &place.seen.state.model;
            let seen = region(&place.seen).craft(world, now_us);
            craft.extend(seen.map_err(anyhow::Error::msg)?);
        }
        let ahead = Ahead {
            seconds: ahead.as_secs_f64(),
            // Nothing breaks off a craft without damage by degrees.
            fragment_m_s: 0.,
        };
        let world = &sky.seen.state.model;
        let groups = touch::touch(&craft, world.primary(), ahead).map_err(anyhow::Error::msg)?;
        let load = |p: &Place<Physical>| Load {
            ids: p.seen.state.model.rigs.keys().copied().collect(),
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

fn with_systems<W: Wear>(mut view: Sections, world: &Space<W>, actor: Actor) -> Sections {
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
        };
        view.insert("systems".into(), payload(ENGINEERING, &reading));
    }
    view
}
/// What a pilot sees. `cap` limits the contacts.
fn sections<W: Wear>(world: &Domain<Space<W>>, actor: Actor, cap: usize) -> Result<Sections> {
    let view = survey_fleet(&world.model.fleet, world.now, &world.leases, actor, cap)?;
    let view = with_systems(view, &world.model, actor);
    Ok(with_damage(view, world, &[], actor))
}
/// The same with craft in other regions of the world.
fn look<W: Wear>(
    own: Seen<Domain<Space<W>>>,
    others: &[Seen<Outline>],
    actor: Actor,
    ahead: bool,
) -> Result<Sections> {
    let (state, own) = (own.state, region(&own));
    let mut outside = std::collections::BTreeMap::new();
    for o in others {
        let seen = own.sees(o.state, o.universe_us, o.rate, o.sky, o.ahead_us);
        let mut seen = seen.map_err(anyhow::Error::msg)?;
        if let Some(ids) = o.only {
            seen.retain(|id, _| ids.contains(id));
        }
        outside.extend(seen);
    }
    let cap = if ahead { IN_SIGHT } else { 10 };
    let fleet = &state.model.fleet;
    let view = survey_among(fleet, state.now, &state.leases, actor, cap, &outside)?;
    let view = with_systems(view, &state.model, actor);
    Ok(with_damage(view, state, others, actor))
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
        if let Some(rig) = own.model.rigs.get(&id) {
            let record = own.model.wear().damage()?.ship(id)?;
            return Some(damage(record, rig.failed, true));
        }
        let shown =
            |o: &&Seen<Outline>| o.only.is_none_or(|ids| ids.contains(&id)) && o.state.shows(id);
        let (record, lost) = others.iter().rev().find(shown)?.state.damage(id)?;
        Some(damage(record, lost, false))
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
/// `here` is whether the ship is in the region of the viewer. The clock of another one may
/// run at another rate, so its times would be new in every frame.
fn damage(record: &Record, lost: bool, here: bool) -> wire::Payload {
    let marks = record.marks.iter().map(|m| api::HitMark {
        part: m.part.into(),
        cause: m.cause as u32,
        at_us: if here { m.at_us } else { 0 },
        point_m: m.point_m.into(),
        normal: m.normal.into(),
        size_m: m.size_m,
    });
    let body = api::ShipDamage {
        parts: record.parts.len() as u32,
        levels: record.parts.iter().flat_map(|p| p.bytes()).collect(),
        marks: marks.collect(),
        lost,
    };
    payload(DAMAGE, &body)
}
impl Adapter for Worn {
    type Simulation = Damaged;
    type Outline = Outline;
    fn features(&self) -> &[&str] {
        &[FEATURE, ENGINEERING, DAMAGE]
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
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
}
