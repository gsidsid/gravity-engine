use super::*;
use gravity_authority::{Input, Request, Session};
use gravity_fleet::Observation;
use gravity_guidance::{
    Controller, Outcome, Trigger,
    fleet::{Rendezvous, order},
};
use gravity_regions::{
    Occluder, Receiver, Signal,
    sensing::{Cone, Emitter, Instrument, Propagation, Scanner, Scene},
};

pub(super) fn command(
    actor: u32,
    view: &Observation,
    id: &str,
    op: Op<Action>,
) -> Result<Sealed<Fleet>, String> {
    let claim = matches!(op, Op::Claim);
    let lease = format!("channel-{actor}");
    Ok(Input::Command(Request {
        session: Session {
            actor,
            id: format!("local-{actor}"),
        },
        order: order(view, id, if claim { "" } else { &lease }, op)?,
        issue: if claim { lease } else { String::new() },
        rtt_us: 30_000,
    }))
}

#[derive(Clone, Serialize, Deserialize)]
struct Delayed {
    delivery: i64,
    revision: Id,
    view: Observation,
}
/// The controller receives no domain reference. Its only input is an authorized
/// pilot projection. The mail slot persists the original sighting and cut.
#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Agent {
    pub actor: u32,
    scanner: Scanner,
    controller: Controller,
    samples_left: u8,
    mail: Option<Delayed>,
    allowance: u32,
    eta_us: i64,
}
/// At delivery the current projection can revoke a stale sample, but may not
/// silently improve that sample with a newer contact position.
pub(super) struct OwnCut {
    subject: u64,
    epoch: u64,
    revision: u64,
    config: u64,
    at_us: i64,
}
impl From<&Observation> for OwnCut {
    fn from(view: &Observation) -> Self {
        Self {
            subject: view.subject,
            epoch: view.epoch,
            revision: view.ship.revision,
            config: view.ship.config,
            at_us: view.ship.now(),
        }
    }
}
impl Agent {
    pub fn new(epoch_us: i64, actor: u32, allowance: u32, reacquire: bool) -> Result<Self, String> {
        let seeker = actor == SEEKER;
        let instrument = Instrument {
            id: Id(1),
            frame: Id(1),
            cone: Cone {
                axis: if seeker { Vec3::y() } else { -Vec3::y() },
                radians: 1.4,
            },
            min_hz: 100,
            max_hz: 120,
            cadence_us: 4 * SECOND,
            propagation: Propagation::Instant,
            release_fraction: 0.8,
            range_resolution_m: 0.002,
            cap: 4,
        };
        Ok(Self {
            actor,
            scanner: Scanner::new(
                instrument,
                Id(actor.into()),
                epoch_us + if seeker { 100_000 } else { 5_300_000 },
            )?,
            controller: Controller::new(Trigger::Event { after: Id(0) })?,
            samples_left: if seeker && reacquire { 2 } else { 1 },
            allowance,
            eta_us: epoch_us + if seeker { 10 * SECOND } else { 7_800_000 },
            mail: None,
        })
    }
    pub fn sample_due(&self, now: i64) -> bool {
        self.samples_left > 0 && self.scanner.next_us() == now
    }
    pub fn delivery_due(&self, now: i64) -> bool {
        self.mail.as_ref().is_some_and(|m| m.delivery == now)
    }
    pub fn sample(
        &mut self,
        latency_ms: u32,
        blocking: &[Occluder],
        mut view: Observation,
    ) -> Result<(), String> {
        let at = view.ship.now();
        let state = view.ship.state()?;
        let scope = view
            .contacts
            .iter()
            .map(|c| (Id(c.handle), Id(c.handle)))
            .collect();
        let receiver = Receiver {
            observer: Id(self.actor.into()),
            position_m: state.r_m,
            channel: 1,
            threshold_w_m2: 1e-8,
            max_m: 1000.,
            scope,
            validity_us: view.valid_until - at,
        };
        // A second instrument can reject visible contacts but cannot create or
        // identify new ones. Its keys are the pilot's already scoped handles.
        let mut emissions = BTreeMap::new();
        for c in &view.contacts {
            let id = Id(c.handle);
            let d = (c.r_m - state.r_m).norm().max(1.);
            let signal = Signal {
                entity: id,
                position_m: c.r_m,
                channel: 1,
                watts: c.flux_w_m2 * 2. * std::f64::consts::TAU * d * d,
            };
            emissions.insert(
                id,
                Emitter {
                    signal,
                    lobe: Cone {
                        axis: Vec3::x(),
                        radians: std::f64::consts::PI,
                    },
                    hz: 110,
                    start_us: at,
                    end_us: view.valid_until,
                },
            );
        }
        let scan = self
            .scanner
            .poll(
                at,
                &receiver,
                Scene {
                    at_us: at,
                    frame: Id(1),
                    emitters: &emissions,
                    blocking,
                },
            )?
            .ok_or("missed observation")?;
        view.contacts.retain_mut(|contact| {
            let Some(reading) = scan.readings.iter().find(|r| r.handle.0 == contact.handle) else {
                return false;
            };
            contact.r_m = state.r_m + reading.direction * reading.distance_m;
            true
        });
        view.truncated |= scan.truncated;
        self.mail = Some(Delayed {
            delivery: at + 1000 * i64::from(latency_ms),
            revision: scan.revision,
            view,
        });
        self.samples_left -= 1;
        Ok(())
    }
    pub fn poll(
        &mut self,
        current: OwnCut,
        out: &mut Vec<DecisionRecord>,
    ) -> Result<Option<Sealed<Fleet>>, String> {
        let now = current.at_us;
        if self.mail.as_ref().is_none_or(|m| m.delivery != now) {
            return Ok(None);
        }
        let message = self.mail.take().ok_or("missing observation")?;
        let view = message.view;
        let mut record = DecisionRecord {
            actor: self.actor,
            sample_us: view.ship.now(),
            delivered_us: now,
            observed: !view.contacts.is_empty(),
            outcome: "no_track".into(),
            work: 0,
            estimated_miss_m: None,
            proposed_mg: None,
        };
        let mut input = None;
        if now + STEP >= view.valid_until
            || view.subject != current.subject
            || view.epoch != current.epoch
            || view.ship.revision != current.revision
            || view.ship.config != current.config
        {
            record.outcome = "stale".into();
        } else if let Some(c) = view.contacts.first() {
            let ctx = context(self.actor);
            let cut = ctx.cut(&view)?;
            let allowance = self.allowance;
            let job = self
                .controller
                .issue(cut.clone(), now, Some(message.revision), allowance)?
                .ok_or("superseded request")?;
            let eta = self.eta_us;
            let goal = Rendezvous {
                handle: Id(c.handle),
                offset_rtn_m: Vec3::zeros(),
                lead_us: 400_000,
                transfer_us: eta - now - 400_000,
                pulse_us: 500_000,
                reserve_mg: 10_000,
                exclusion_m: 100_000.,
                corrections: 4,
            };
            let proposal = goal.flyby(&job, &ctx, &view);
            record.work = proposal.work;
            match self.controller.accept(proposal, &cut, now) {
                Some(Outcome::Ready(solution)) => {
                    let id = format!("pass-{}", message.revision.0);
                    input = Some(command(
                        self.actor,
                        &view,
                        &id,
                        Op::Invoke(solution.action(&view)),
                    )?);
                    record.outcome = "scheduled".into();
                    record.estimated_miss_m = Some(solution.position_error_m);
                    record.proposed_mg = Some(solution.spent_mg.to_string());
                }
                Some(Outcome::Exhausted) => record.outcome = "budget_hold".into(),
                Some(Outcome::Rejected(message)) => record.outcome = format!("hold ({message})"),
                _ => record.outcome = "hold".into(),
            }
        }
        out.push(record);
        Ok(input)
    }
}
