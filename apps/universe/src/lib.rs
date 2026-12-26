//! One application composition. All knowledge of orbital messages stays here.
use anyhow::{Context, Result, bail, ensure};
use flight::v1::Vec3;
use gravity_authority::{Actor, Domain};
use gravity_fleet::{Access, Action, Fleet, Manual, flight_slot, formation};
use gravity_flight::{Burn, Plan, Power, Record, Vector};
pub use gravity_foresight::{flight, orbit, vector};
use gravity_transport::{Adapter, Sections, foresight::Foresight, payload, valid_id, wire};
use orbit::v1::{self as api, action::Operation};
use prost::Message;

pub const EPOCH: i64 = 9_007_199_254_740_993;
pub const FEATURE: &str = "flight.v1";
pub const RULES: &str = "gravity.fleet.1.1.0";
pub const CONTENT: &str = "formation.1";
pub const DOMAIN: &str = "main";
pub fn build_world(count: u32, access: Access) -> Result<Domain<Fleet>> {
    let fleet = formation(EPOCH, count, access).map_err(anyhow::Error::msg)?;
    Domain::new(EPOCH, 60, fleet).map_err(anyhow::Error::msg)
}
pub fn join(grant: String, last_event: u64) -> wire::Join {
    wire::Join {
        grant,
        min_major: 1,
        max_major: 1,
        features: vec![FEATURE.into()],
        rules: RULES.into(),
        content: CONTENT.into(),
        last_event,
    }
}
fn power(axis: Option<Vec3>, throttle: Option<u32>) -> Result<Power> {
    let (
        Some(Vec3 {
            x: Some(x),
            y: Some(y),
            z: Some(z),
        }),
        Some(throttle_ppm),
    ) = (axis, throttle)
    else {
        bail!("incomplete power")
    };
    let mut p = Power {
        axis: Vector::new(x, y, z),
        throttle_ppm,
    };
    ensure!(p.valid(), "invalid force");
    // Negative zero and positive zero are one semantic value.
    p.axis
        .iter_mut()
        .filter(|x| **x == 0.)
        .for_each(|x| *x = 0.);
    Ok(p)
}
#[derive(Clone, Copy, Default)]
pub struct Orbital;
impl Adapter for Orbital {
    type Simulation = Fleet;
    type Outline = ();
    fn features(&self) -> &[&str] {
        &[FEATURE]
    }
    fn rules(&self) -> &str {
        RULES
    }
    fn content(&self) -> &str {
        CONTENT
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        ensure!(
            p.feature == FEATURE && p.data.len() <= 8192,
            "unsupported action"
        );
        let a = api::Action::decode(p.data.as_slice())?;
        Ok(match a.operation.context("empty operation")? {
            Operation::Arm(plan) => {
                ensure!(
                    valid_id(&plan.plan) && (1..=16).contains(&plan.burns.len()),
                    "plan budget"
                );
                let frame = plan.burns[0].frame_id.clone();
                let engine = plan.burns[0].engine_group_id.clone();
                ensure!(
                    valid_id(&frame) && valid_id(&engine),
                    "invalid frame or engine"
                );
                let mut legs = std::collections::VecDeque::new();
                for burn in plan.burns {
                    ensure!(
                        burn.frame_id == frame
                            && burn.engine_group_id == engine
                            && valid_id(&burn.burn_id),
                        "invalid group"
                    );
                    let b = Burn {
                        id: burn.burn_id,
                        start_us: burn.start_us.context("start")?,
                        duration_us: burn.duration_us.context("duration")?,
                        reserve_mg: burn.reserve_mg.context("reserve")?,
                        power: power(burn.thrust_axis, burn.throttle_ppm)?,
                    };
                    ensure!(
                        (1..=600_000_000).contains(&b.duration_us) && b.end().is_some(),
                        "invalid burn time"
                    );
                    legs.push_back(b);
                }
                Action::Arm {
                    frame,
                    engine,
                    plan: Plan {
                        id: plan.plan,
                        legs,
                    },
                }
            }
            Operation::Cancel(plan) if valid_id(&plan) => Action::Cancel { plan },
            Operation::Takeover(true) => Action::Takeover,
            Operation::OpenFeed(open) => Action::Valve { open },
            Operation::Donate(d) if d.recipient != 0 && d.amount_mg > 0 => Action::Donate {
                to: d.recipient,
                recipient_epoch: d.recipient_epoch,
                amount_mg: d.amount_mg,
            },
            _ => bail!("invalid intent"),
        })
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        ensure!(
            p.feature == FEATURE && p.data.len() <= 128,
            "unsupported control"
        );
        let m = api::Manual::decode(p.data.as_slice())?;
        Ok(Manual(
            if m.throttle_ppm == Some(0) && m.inertial_axis.is_none() {
                None
            } else {
                Some(power(m.inertial_axis, m.throttle_ppm)?)
            },
        ))
    }
    fn project(&self, world: &Domain<Fleet>, actor: Actor) -> Result<Sections> {
        project_fleet(&world.model, world.now, &world.leases, actor)
    }
    fn foresight(&self) -> &'static dyn Foresight {
        &gravity_foresight::Orbit
    }
    fn survey(&self, world: &Domain<Fleet>, actor: Actor) -> Result<Sections> {
        survey_fleet(&world.model, world.now, &world.leases, actor, IN_SIGHT)
    }
    fn event(&self, event: &gravity_authority::Event) -> Result<wire::Event> {
        let detail = if matches!(
            event.kind.as_str(),
            "IGNITED" | "FINISHED" | "SKIPPED" | "CANCELLED" | "INTERRUPTED"
        ) {
            let record: Record = gravity_store::decode(&event.detail)?;
            flight::v1::BurnOutcome {
                event_id: event.seq.to_string(),
                ship_id: event.subject.to_string(),
                plan_id: record.plan,
                burn_id: record.burn,
                t_us: Some(record.at_us),
                outcome: record.state,
                reason: record.reason,
                trajectory_rev: Some(record.revision),
                consumed_mg: Some(record.spent_mg),
            }
            .encode_to_vec()
        } else {
            event.detail.clone()
        };
        Ok(wire::Event {
            seq: event.seq,
            at_us: event.at_us,
            subject: event.subject,
            kind: event.kind.clone(),
            cause: event.cause.clone(),
            detail,
        })
    }
    fn query(&self, view: &Sections, p: &wire::Payload) -> Result<wire::Payload> {
        ensure!(p.feature == FEATURE && p.data.len() <= 64, "query budget");
        let key = std::str::from_utf8(&p.data)?;
        view.get(key).cloned().context("unavailable")
    }
}
pub mod pilot;

type Leases = std::collections::BTreeMap<gravity_authority::Slot, gravity_authority::Lease>;
/// The most contacts a sensor can report. The connection decides how fast they arrive.
pub const IN_SIGHT: usize = 1024;
pub fn project_fleet(fleet: &Fleet, now: i64, leases: &Leases, actor: Actor) -> Result<Sections> {
    survey_fleet(fleet, now, leases, actor, 10)
}
pub fn survey_fleet(
    fleet: &Fleet,
    now: i64,
    leases: &Leases,
    actor: Actor,
    cap: usize,
) -> Result<Sections> {
    survey_among(fleet, now, leases, actor, cap, &Default::default())
}
/// Like [`survey_fleet`], with craft that are in other regions of the world.
pub fn survey_among(
    fleet: &Fleet,
    now: i64,
    leases: &Leases,
    actor: Actor,
    cap: usize,
    others: &std::collections::BTreeMap<u64, gravity_fleet::Outside>,
) -> Result<Sections> {
    let mut view = Sections::new();

    let Some(subject) = fleet.subject(actor) else {
        return Ok(view);
    };
    let observation = fleet
        .observe_among(actor, subject, cap, others)
        .map_err(anyhow::Error::msg)?;
    let ship = observation.ship;
    let mut own = api::OwnShip {
        subject,
        owner_epoch: observation.epoch,
        valid_until_us: observation.valid_until,
        contact_limit: observation.truncated,
        manual_deadline_us: leases.get(&flight_slot(subject)).and_then(|l| l.deadline),
        ..Default::default()
    };
    gravity_foresight::describe(&mut own, &ship).map_err(anyhow::Error::msg)?;
    own.observed_us = now;
    view.insert("ship".into(), payload(FEATURE, &own));
    for c in observation.contacts {
        view.insert(
            format!("contact.{}", c.handle),
            payload(
                FEATURE,
                &api::Measurement {
                    handle: c.handle,
                    position_m: Some(vector(c.r_m)),
                    velocity_m_s: Some(vector(c.v_m_s)),
                    flux_w_m2: c.flux_w_m2,
                    observed_us: now,
                    valid_until_us: observation.valid_until,
                    frame: ship.frame.clone(),
                    uncertainty_m: 0.001,
                    ..Default::default()
                },
            ),
        );
    }
    if fleet.access == Access::SharedService {
        for (&entity, s) in &fleet.ships {
            if s.service.contains(&actor) {
                view.insert(
                    format!("service.{entity}"),
                    payload(
                        FEATURE,
                        &api::ServiceLink {
                            subject: entity,
                            owner_epoch: s.epoch,
                            config: s.vehicle.config,
                            open: s.vehicle.connected(),
                        },
                    ),
                );
            }
        }
    }
    Ok(view)
}
#[cfg(feature = "physical")]
pub mod physical;
