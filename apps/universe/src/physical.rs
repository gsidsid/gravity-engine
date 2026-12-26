//! The combined profile is an optional composition. The smaller wire and
//! database packages compile without Rapier or this application root.
use crate::*;
use gravity_coupling::{Physical, Region, fixture, traffic::Survey};
use gravity_fleet::Outside;
use gravity_foresight::{facing, turning};
use gravity_spatial::canonical;
use gravity_transport::Seen;
use serde_json::{Value, json};

pub const ENGINEERING: &str = "engineering.v1";
pub const PHYSICAL_RULES: &str = "gravity.physical.1.5.0";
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
pub fn report(d: &Domain<Physical>) -> Result<Value> {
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
type Others = std::collections::BTreeMap<u64, Outside>;
fn with_systems(mut view: Sections, world: &Physical, actor: Actor, others: &Others) -> Sections {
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
    for (id, handle) in world.fleet.scopes.get(&actor).into_iter().flatten() {
        if let Some(seen) = view.get_mut(&format!("contact.{}", handle.0)) {
            let (orientation, spin, radius_m) = match (world.rigs.get(&id.0), others.get(&id.0)) {
                (Some(r), _) => (r.orientation, r.spin, world.radius_m(id.0)),
                (None, Some(o)) => (o.orientation, o.spin, Some(o.radius_m)),
                _ => continue,
            };
            let turned = api::Measurement {
                orientation_e6: facing(&orientation),
                spin_e5: turning(spin),
                radius_m: radius_m.unwrap_or_default() as f32,
                ..Default::default()
            };
            // Encoded messages of one type add up, and these fields come last.
            turned.encode(&mut seen.data).expect("a vector grows");
        }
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
        Ok(with_systems(view, &world.model, actor, &Others::new()))
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
        let fleet = &world.model.fleet;
        let view = survey_fleet(fleet, world.now, &world.leases, actor, IN_SIGHT)?;
        Ok(with_systems(view, &world.model, actor, &Others::new()))
    }
    fn home(&self, world: &Domain<Physical>, actor: Actor) -> bool {
        world.model.fleet.subject(actor).is_some()
    }
    fn look(
        &self,
        own: Seen<Physical>,
        others: &[Seen<Physical>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        fn region<'a>(s: &Seen<'a, Physical>) -> Region<'a> {
            Region {
                world: &s.state.model,
                universe_us: s.universe_us,
                rate: s.rate,
                sky: s.sky,
                left: s.only.is_some(),
            }
        }
        let (state, own) = (own.state, region(&own));
        let mut outside = Others::new();
        for other in others {
            let mut seen = own.sees(&region(other)).map_err(anyhow::Error::msg)?;
            if let Some(ids) = other.only {
                seen.retain(|id, _| ids.contains(id));
            }
            outside.extend(seen);
        }
        let cap = if ahead { IN_SIGHT } else { 10 };
        let fleet = &state.model.fleet;
        let view = survey_among(fleet, state.now, &state.leases, actor, cap, &outside)?;
        Ok(with_systems(view, &state.model, actor, &outside))
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(e)
    }
    fn query(&self, s: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        Orbital.query(s, p)
    }
}
