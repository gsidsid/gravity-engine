//! A replaceable convoy policy. The authority and isolated planner communicate
//! exclusively via Fleet::observe and the same typed inputs as a pilot.
use crate::{
    Controller, Outcome, Trigger,
    fleet::{Context, Rendezvous, Solution, order},
};
use gravity_authority::{Domain, Input, Op, Request, Sealed, Session};
use gravity_cosmos::{Address, Generator};
use gravity_dynamics::{Body, basis};
use gravity_fleet::{Access, Action, Fleet, Observation, formation};
use gravity_flight::{Burn, Plan, Power, Vehicle};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Intervention {
    None,
    Disconnect,
    FeedLoss,
    LeaderBurn,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub version: u16,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub system: Address,
    pub seed: u32,
    pub world: u16,
    pub altitude_m: f64,
    pub initial_gap_m: f64,
    pub desired_gap_m: f64,
    pub transfer_s: u32,
    pub pulse_s: u32,
    pub reserve_mg: u32,
    pub work: u32,
    pub intervention: Intervention,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Fact {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub kind: String,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Report {
    pub profile: String,
    pub intervention: Intervention,
    pub surface_gravity_m_s2: f64,
    pub initial_gap_m: f64,
    pub desired_gap_m: f64,
    pub actual_gap_m: f64,
    pub final_position_error_m: f64,
    pub final_velocity_error_m_s: f64,
    pub prediction_error_m: Option<f64>,
    pub spent_mg: String,
    pub remaining_mg: String,
    pub outcome: String,
    pub work: u32,
    pub facts: Vec<Fact>,
    pub ticks: u32,
    pub restored_during_burn: bool,
    pub replayed_from_genesis: bool,
    pub replayed_from_checkpoint: bool,
    pub recording_sha256: String,
}
impl Scenario {
    pub fn world(&self) -> Result<(Domain<Fleet>, f64), String> {
        if self.version != 1
            || !(10_000.0..=1_000_000.).contains(&self.altitude_m)
            || !(1.0..=100_000.).contains(&self.initial_gap_m)
            || !(1.0..=100_000.).contains(&self.desired_gap_m)
            || !(5..=180).contains(&self.transfer_s)
            || !(1..=15).contains(&self.pulse_s)
            || 2 * self.pulse_s >= self.transfer_s
            || self.work > 2_000_000
        {
            return Err("invalid convoy fixture limits".into());
        }
        let generator = Generator::new(
            Sha256::digest(self.seed.to_le_bytes()).into(),
            self.epoch_us,
        );
        let system = generator.propose(self.system)?;
        let primary = system.body(self.world).ok_or("unknown departure world")?;
        let radius = self.altitude_m + primary.radius_m;
        if radius <= primary.exclusion_m() || radius >= primary.reference_m {
            return Err("orbit outside the local vacuum profile".into());
        }
        let mut fleet = formation(self.epoch_us, 2, Access::Isolated)?;
        fleet.primary_radius_m = primary.exclusion_m();
        let speed = (primary.mu_m3_s2 / radius).sqrt();
        for ship in fleet.ships.values_mut() {
            let angle = if ship.owner == 1 {
                0.
            } else {
                self.initial_gap_m / radius
            };
            let (s, c) = angle.sin_cos();
            let state = Body {
                r_m: Vec3::new(c, s, 0.) * radius,
                v_m_s: Vec3::new(-s, c, 0.) * speed,
                mass_kg: ship.vehicle.mass_kg(),
            };
            ship.vehicle = Vehicle::new(
                "primary",
                primary.mu_m3_s2,
                self.epoch_us,
                state,
                ship.vehicle.engine.clone(),
                ship.vehicle.fuel_mg(),
            )?;
        }
        Ok((
            Domain::new(self.epoch_us, 10, fleet)?,
            primary.gravity_m_s2(),
        ))
    }
    pub fn objective(&self, view: &Observation, exclusion_m: f64) -> Result<Rendezvous, String> {
        let contact = view.contacts.first().ok_or("leader not visible")?;
        Ok(Rendezvous {
            handle: Id(contact.handle),
            offset_rtn_m: Vec3::y() * -self.desired_gap_m,
            lead_us: 1_000_000,
            transfer_us: i64::from(self.transfer_s) * 1_000_000,
            pulse_us: i64::from(self.pulse_s) * 1_000_000,
            reserve_mg: self.reserve_mg.into(),
            exclusion_m,
            corrections: 4,
        })
    }
}

pub fn run_json(bytes: &[u8]) -> Result<Report, String> {
    if bytes.len() > 65536 {
        return Err("exploration input budget".into());
    }
    run(&serde_json::from_slice(bytes).map_err(|e| e.to_string())?)
}

fn session(actor: u32) -> Session {
    Session {
        actor,
        id: format!("local-{actor}"),
    }
}
fn command(
    actor: u32,
    view: &Observation,
    id: &str,
    op: Op<Action>,
) -> Result<Sealed<Fleet>, String> {
    let claim = matches!(op, Op::Claim);
    let lease = format!("scope-{actor}");
    Ok(Input::Command(Request {
        session: session(actor),
        order: order(view, id, if claim { "" } else { &lease }, op)?,
        issue: if claim { lease } else { String::new() },
        rtt_us: 10_000,
    }))
}
fn leader_move(view: &Observation, after_us: i64) -> Result<Sealed<Fleet>, String> {
    let plan = Plan {
        id: "divert".into(),
        legs: [Burn {
            id: "alter".into(),
            start_us: view.ship.now() + after_us,
            duration_us: 1_000_000,
            reserve_mg: 0,
            power: Power {
                axis: Vec3::z(),
                throttle_ppm: 300_000,
            },
        }]
        .into(),
    };
    command(
        2,
        view,
        "maneuver",
        Op::Invoke(Action::Arm {
            frame: view.ship.frame.clone(),
            engine: view.ship.engine.id.clone(),
            plan,
        }),
    )
}
fn encode(value: &impl Serialize) -> Result<Vec<u8>, String> {
    bincode::serialize(value).map_err(|e| e.to_string())
}
struct Entry {
    inputs: Vec<Sealed<Fleet>>,
    digest: [u8; 32],
}
#[derive(Default)]
struct Recording {
    entries: Vec<Entry>,
    facts: Vec<Fact>,
    scoped: Sha256,
}
impl Recording {
    fn advance(
        &mut self,
        current: &mut Domain<Fleet>,
        inputs: Vec<Sealed<Fleet>>,
    ) -> Result<(), String> {
        let (next, effects) = current.propose(&inputs)?;
        let digest = Sha256::digest(encode(&(&next, &effects, &inputs))?).into();
        self.scoped.update(encode(&next.model.observe(1, 1)?)?);
        for event in effects.events.iter().filter(|e| e.actor == 1) {
            self.scoped.update(encode(event)?);
            self.facts.push(Fact {
                at_us: event.at_us,
                kind: event.kind.clone(),
            });
        }
        for r in &effects.receipts {
            if !matches!(r.outcome.as_str(), "CLAIMED" | "SCHEDULED" | "FEED_CLOSED") {
                return Err(format!("rejected command {}", r.outcome));
            }
        }
        self.entries.push(Entry { inputs, digest });
        *current = next;
        Ok(())
    }
    fn replay(&self, bytes: &[u8]) -> Result<(), String> {
        let mut d: Domain<Fleet> = bincode::deserialize(bytes).map_err(|e| e.to_string())?;
        d.validate()?;
        for item in &self.entries[d.tick as usize..] {
            let (next, effects) = d.propose(&item.inputs)?;
            let check: [u8; 32] = Sha256::digest(encode(&(&next, &effects, &item.inputs))?).into();
            if item.digest != check {
                return Err(format!("divergent convoy cut at {}", next.tick));
            }
            d = next;
        }
        Ok(())
    }
}

pub fn run(s: &Scenario) -> Result<Report, String> {
    let (mut d, surface_gravity_m_s2) = s.world()?;
    let genesis = encode(&d)?;
    let mut tape = Recording::default();
    let view = |d: &Domain<Fleet>, actor| d.model.observe(actor, u64::from(actor));
    let mut claims = vec![command(1, &view(&d, 1)?, "claim", Op::Claim)?];
    if s.intervention == Intervention::LeaderBurn {
        claims.push(command(2, &view(&d, 2)?, "claim-leader", Op::Claim)?);
    }
    tape.advance(&mut d, claims)?;
    let observed = view(&d, 1)?;
    let target = s.objective(&observed, d.model.primary_radius_m)?;
    let subject = Context {
        actor: 1,
        generation: Id(1),
        rules: "gravity.fleet.1".into(),
        content: "convoy.1".into(),
    };
    let mut controller = Controller::new(Trigger::Once { at_us: d.now })?;
    let job = controller
        .issue(subject.cut(&observed)?, d.now, None, s.work)?
        .ok_or("missing job")?;
    let decision = target.solve(&job, &subject, &observed);
    let work = decision.work;
    let current = subject.cut(&view(&d, 1)?)?;
    let response = controller
        .accept(decision, &current, d.now)
        .ok_or("superseded job")?;
    let mut orders = Vec::new();
    let (outcome, preview) = match response {
        Outcome::Ready(solution) => {
            orders.push(command(
                1,
                &observed,
                "escort",
                Op::Invoke(solution.action(&observed)),
            )?);
            ("scheduled".to_owned(), Some(solution))
        }
        Outcome::Hold => ("hold".to_owned(), None),
        Outcome::Exhausted => ("budget_hold".to_owned(), None),
        Outcome::Rejected(reason) => (format!("hold ({reason})"), None),
    };
    if s.intervention == Intervention::LeaderBurn {
        orders.push(leader_move(&view(&d, 2)?, target.transfer_us / 2)?);
    }
    let depart = d.now + target.lead_us;
    let arrival = depart + target.transfer_us;
    tape.advance(&mut d, orders)?;
    let checkpoint = depart + target.pulse_us / 2;
    let mut saved = None;
    let mut restored_during_burn = false;
    while d.now < arrival {
        let mut batch = vec![];
        if s.intervention == Intervention::Disconnect && d.tick == 2 {
            batch.push(Input::Leave(session(1)));
        }
        if d.now == checkpoint {
            restored_during_burn = view(&d, 1)?.ship.burning();
            let bytes = encode(&d)?;
            d = bincode::deserialize(&bytes).map_err(|e| e.to_string())?;
            d.validate()?;
            saved = Some(bytes);
            if s.intervention == Intervention::FeedLoss {
                batch.push(command(
                    1,
                    &view(&d, 1)?,
                    "cut-feed",
                    Op::Invoke(Action::Valve { open: false }),
                )?);
            }
        }
        tape.advance(&mut d, batch)?;
    }
    tape.replay(&genesis)?;
    tape.replay(&saved.ok_or("missing convoy checkpoint")?)?;
    let final_view = view(&d, 1)?;
    let own = final_view.ship.state()?;
    let measured = final_view
        .contacts
        .iter()
        .find(|hit| hit.handle == target.handle.0)
        .ok_or("lost leader")?;
    let leader = Body {
        r_m: measured.r_m,
        v_m_s: measured.v_m_s,
        mass_kg: 1.,
    };
    let local = basis(&leader, observed.ship.mu_m3_s2).ok_or("singular formation")?;
    let offset = local.transverse * (-s.desired_gap_m);
    let omega = leader.r_m.cross(&leader.v_m_s) / leader.r_m.norm_squared();
    let position = leader.r_m + offset;
    let velocity = leader.v_m_s + omega.cross(&offset);
    let digest = tape.scoped;
    Ok(Report {
        profile: "convoy.fixed-primary.v1".into(),
        intervention: s.intervention,
        surface_gravity_m_s2,
        initial_gap_m: s.initial_gap_m,
        desired_gap_m: s.desired_gap_m,
        actual_gap_m: (own.r_m - leader.r_m).norm(),
        final_position_error_m: (position - own.r_m).norm(),
        final_velocity_error_m_s: (velocity - own.v_m_s).norm(),
        prediction_error_m: preview
            .as_ref()
            .map(|p: &Solution| (own.r_m - p.predicted_m).norm()),
        spent_mg: final_view.ship.spent_mg().to_string(),
        remaining_mg: final_view.ship.fuel_mg().to_string(),
        outcome,
        work,
        facts: tape.facts,
        ticks: d.tick as u32,
        restored_during_burn,
        replayed_from_genesis: true,
        replayed_from_checkpoint: true,
        recording_sha256: format!("{:x}", digest.finalize()),
    })
}
