//! The combined profile is an optional composition. The smaller wire and
//! database packages compile without Rapier or this application root.
use crate::*;
use gravity_coupling::{
    Damaged, Physical, Space,
    breakup::Wreck,
    damage::{Mark, Record, Wear},
    fixture,
    traffic::Survey,
};
use gravity_dynamics::coast;
use gravity_flight::Vector;
use gravity_foresight::{DEBRIS, WRECK, compact};
use gravity_spatial::{Point, Rotation, canonical};
use gravity_transport::SECTION_LIMIT;
use serde_json::{Value, json};

pub const ENGINEERING: &str = "engineering.v1";
pub const PHYSICAL_RULES: &str = "gravity.physical.1.5.0";
/// Lasting damage for each part, sent to every pilot who can see the ship.
pub const DAMAGE: &str = "damage.v1";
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
impl Adapter for Combined {
    type Simulation = Physical;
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
        let fleet = &world.model.fleet;
        let view = project_fleet(fleet, world.now, &world.leases, actor)?;
        Ok(with_systems(view, &world.model, actor))
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
        let fleet = &world.model.fleet;
        let view = survey_fleet(fleet, world.now, &world.leases, actor, IN_SIGHT)?;
        Ok(with_systems(view, &world.model, actor))
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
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
fn marks<'a>(list: impl IntoIterator<Item = &'a Mark>) -> Vec<api::HitMark> {
    let mark = |m: &Mark| api::HitMark {
        part: m.part.into(),
        cause: m.cause as u32,
        at_us: m.at_us,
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
fn damage(record: &Record, lost: bool, center: Option<Point>) -> wire::Payload {
    let all = 0..record.parts.len() as u16;
    // To 1 cm, so that burning fuel does not send all of it again each time.
    let center = center.filter(|_| record.broken());
    let center = center.map(|c| floats(&c.map(|n| (n * 100.).round() / 100.).coords));
    let body = api::ShipDamage {
        parts: record.parts.len() as u32,
        levels: record.parts.iter().flat_map(|p| p.bytes()).collect(),
        marks: marks(&record.marks),
        lost,
        away: runs(all.filter(|&i| record.is_away(i.into()))),
        center_m: center.unwrap_or_default(),
    };
    payload(DAMAGE, &body)
}
/// Damage of the pilot's own ship and of the ships in this view, under the handles
/// this pilot has for them. A ship's own number stays private.
fn with_damage(view: Sections, world: &Damaged, actor: Actor, cap: usize) -> Result<Sections> {
    let mut view = with_systems(view, world, actor);
    let seen = view
        .keys()
        .filter_map(|k| k.strip_prefix("contact.")?.parse().ok());
    let seen = seen.collect::<std::collections::BTreeSet<u64>>();
    let mut show = |key: String, id: u64| {
        if let Some(record) = world.damage().ship(id) {
            view.insert(
                key,
                damage(record, world.rigs[&id].failed, world.center_of_mass(id)),
            );
        }
    };
    if let Some(own) = world.fleet.subject(actor) {
        show("damage".into(), own);
    }
    for (id, handle) in world.fleet.scopes.get(&actor).into_iter().flatten() {
        if seen.contains(&handle.0) {
            show(format!("damage.{}", handle.0), id.0);
        }
    }
    with_wreckage(&mut view, world, actor, cap)?;
    Ok(view)
}
fn drift(r_m: Vector, v_m_s: Vector, turn: &Rotation, spin: Vector) -> Option<api::Drift> {
    Some(api::Drift {
        position_m: Some(vector(r_m)),
        velocity_m_s: Some(vector(v_m_s)),
        orientation_xyzw: compact(turn),
        spin_rad_s: floats(&spin),
    })
}
fn piece(design: u64, parts: &[u16], center_m: Point) -> Option<api::Piece> {
    Some(api::Piece {
        design,
        parts: runs(parts.iter().copied()),
        center_m: floats(&center_m.coords),
    })
}
fn wreck(w: &Wreck) -> [(String, wire::Payload); 2] {
    let motion = api::Wreck {
        drift: drift(w.body.r_m, w.body.v_m_s, &w.orientation, w.spin),
        radius_m: w.radius_m as f32,
    };
    let levels: Vec<u8> = w.levels.iter().flat_map(|l| l.bytes()).collect();
    let harmed = levels.iter().any(|&b| b > 0);
    let hull = api::WreckHull {
        piece: piece(w.hardware, &w.parts, w.center_m),
        levels: if harmed { levels } else { vec![] },
        marks: marks(&w.marks),
        born_us: w.born_us,
    };
    [
        (format!("wreck.{}", w.handle), payload(WRECK, &motion)),
        (format!("hull.{}", w.handle), payload(WRECK, &hull)),
    ]
}
fn nearest<T>(list: &mut Vec<(f64, T)>, cap: usize) {
    list.sort_by(|a, b| a.0.total_cmp(&b.0));
    list.truncate(cap);
}
/// The nearest `cap` wrecks and as many debris messages in sight. A
/// message stays in the view for as long as the world keeps it, about a second. That
/// is enough to send it once, and nobody gets an older one.
fn with_wreckage(view: &mut Sections, world: &Damaged, actor: Actor, cap: usize) -> Result<()> {
    let Some(own) = world.fleet.subject(actor) else {
        return Ok(());
    };
    let vehicle = &world.fleet.ships[&own].vehicle;
    let eye = vehicle.state().map_err(anyhow::Error::msg)?.r_m;
    let wreckage = world.damage().wreckage();
    let seen = wreckage.wrecks().values();
    let seen = seen.filter_map(|w| Some((world.fleet.in_sight(eye, w.body.r_m)?, w)));
    let mut seen = seen.collect::<Vec<_>>();
    nearest(&mut seen, cap);
    for (_, w) in seen {
        if view.len() + 2 <= SECTION_LIMIT {
            view.extend(wreck(w));
        }
    }

    let mu = world.reference.mu;
    let thrown = wreckage.debris(i64::MIN).filter_map(|d| {
        // It is where it drifted since, and not where it broke off.
        let time_s = (vehicle.now() - d.at_us) as f64 / 1e6;
        let (r, _) = coast(mu, d.body.r_m.into(), d.body.v_m_s.into(), time_s).ok()?;
        Some((world.fleet.in_sight(eye, r.into())?, d))
    });
    let mut thrown = thrown.collect::<Vec<_>>();
    nearest(&mut thrown, cap);
    for (_, d) in thrown {
        if view.len() < SECTION_LIMIT {
            let body = api::Debris {
                piece: piece(d.hardware, &d.parts, d.center_m),
                drift: drift(d.body.r_m, d.body.v_m_s, &d.orientation, d.spin),
                at_us: d.at_us,
                why: d.why as u32,
                mass_kg: d.body.mass_kg,
                fuel_mg: d.fuel_mg,
                cargo_mg: d.cargo_mg,
                seed: d.seed,
            };
            view.insert(format!("debris.{}", d.seed), payload(DEBRIS, &body));
        }
    }
    Ok(())
}
impl Adapter for Worn {
    type Simulation = Damaged;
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
        let fleet = &world.model.fleet;
        let view = project_fleet(fleet, world.now, &world.leases, actor)?;
        with_damage(view, &world.model, actor, 10)
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Damaged>, actor: Actor) -> Result<Sections> {
        let fleet = &world.model.fleet;
        let view = survey_fleet(fleet, world.now, &world.leases, actor, IN_SIGHT)?;
        with_damage(view, &world.model, actor, IN_SIGHT)
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
}
