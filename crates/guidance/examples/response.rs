//! Response groups sent to authored incidents through the encounter director.
//! No graphics, physics or wall clock. Every rule about who responds lives here,
//! in the consumer. The director only bounds and orders what is proposed.
//! See docs/response.md.
use gravity_forecast::Source;
use gravity_guidance::{
    Controller, Cut, Outcome, Trigger as Cadence,
    director::{
        Action, Candidate, Director, Encounter, Limits, MAX_SPAN_US, Notice, Phase, Reason, Rules,
        Settled, State, Ticket, Trigger, View,
    },
};
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};

const SCOPE: &str = "response.watch";
const DAY_US: i64 = 86_400_000_000;
const REACH_M: i64 = 1_000_000_000_000;

// ---- Authored input. Every instant except the epoch is relative to it. ------------

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Scenario {
    version: u32,
    #[serde(with = "gravity_runtime::instant")]
    epoch_us: i64,
    /// The run observes `[0, window_us)`.
    window_us: i64,
    cadence_us: i64,
    /// An observation supports a decision for this long.
    fresh_us: i64,
    /// An incident older than this no longer gets a response.
    memory_us: i64,
    /// Most incidents that may wait at once.
    queue: usize,
    regions: BTreeMap<Id, Region>,
    groups: BTreeMap<Id, Group>,
    incidents: BTreeMap<Id, Incident>,
    recalls: Vec<Recall>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Region {
    name: String,
    /// False when this observer has no sensors there.
    covered: bool,
    policy: Policy,
    capacity: u16,
    cooldown_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Policy {
    /// Civilian: the open civilian group that arrives first.
    Nearest,
    /// Theater: the weakest theater group that matches the threat and is in reach.
    Measured { max_travel_us: i64 },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Role {
    Civilian,
    Theater,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Group {
    name: String,
    roles: BTreeSet<Role>,
    strength: u32,
    speed_m_s: u32,
    home_m: [i64; 3],
    closed: Option<Closure>,
}
/// The origin stops launching at `at_us`. The observer learns it at `reported_us`.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Closure {
    at_us: i64,
    reported_us: i64,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Incident {
    region: Id,
    at_us: i64,
    /// Null when nothing ever detects it.
    reported_us: Option<i64>,
    /// Lower is more urgent.
    urgency: u32,
    threat: u32,
    /// Time needed on scene. The observer is not told.
    work_us: i64,
    position_m: [i64; 3],
}
/// An order that reaches the group `delay_us` later.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Recall {
    incident: Id,
    ordered_us: i64,
    delay_us: i64,
}

impl Scenario {
    fn load(json: &str) -> Result<Self, String> {
        let s: Self = serde_json::from_str(json).map_err(|e| e.to_string())?;
        s.check()?;
        Ok(s)
    }
    fn check(&self) -> Result<(), String> {
        let span = |t: i64| (1..=DAY_US).contains(&t);
        let near = |p: &[i64; 3]| p.iter().all(|x| (-REACH_M..=REACH_M).contains(x));
        let require = |ok: bool, what: String| if ok { Ok(()) } else { Err(what) };
        require(self.version == 1, "scenario version".into())?;
        require(
            [
                self.window_us,
                self.cadence_us,
                self.fresh_us,
                self.memory_us,
            ]
            .into_iter()
            .all(span)
                && self.epoch_us.checked_add(1_000 * DAY_US).is_some(),
            "scenario times".into(),
        )?;
        require((1..=64).contains(&self.queue), "queue limit".into())?;
        // The director states its own limits, at both ends of the window.
        for at_us in [self.epoch_us, self.epoch_us + self.window_us] {
            Director::new(SCOPE, self.rules(), at_us)?;
        }
        for (id, g) in &self.groups {
            let closure = g
                .closed
                .is_none_or(|c| (-DAY_US..=c.reported_us).contains(&c.at_us));
            require(
                g.speed_m_s > 0 && near(&g.home_m) && closure,
                format!("group {}", id.0),
            )?;
        }
        for (id, i) in &self.incidents {
            require(
                self.regions.contains_key(&i.region)
                    && (0..=DAY_US).contains(&i.at_us)
                    && i.reported_us.is_none_or(|t| span(t) && t >= i.at_us)
                    && (0..=DAY_US).contains(&i.work_us)
                    && near(&i.position_m),
                format!("incident {}", id.0),
            )?;
        }
        let mut recalled = BTreeSet::new();
        for r in &self.recalls {
            let known = self.reported(r.incident).is_some_and(|t| t <= r.ordered_us);
            require(
                known
                    && span(r.ordered_us)
                    && (0..=DAY_US).contains(&r.delay_us)
                    && recalled.insert(r.incident),
                format!("recall {}", r.incident.0),
            )?;
        }
        Ok(())
    }
    /// When the observer learns of an incident, if it ever does.
    fn reported(&self, id: Id) -> Option<i64> {
        let i = self.incidents.get(&id)?;
        i.reported_us.filter(|_| self.regions[&i.region].covered)
    }
    fn rules(&self) -> Rules {
        Rules {
            regions: self
                .regions
                .iter()
                .map(|(&id, r)| {
                    let limits = Limits {
                        capacity: r.capacity,
                        cooldown_us: r.cooldown_us,
                    };
                    (id, limits)
                })
                .collect(),
            confirm_us: self.cadence_us,
            memory_us: self.memory_us,
        }
    }
    fn digest(&self) -> String {
        let bytes = serde_json::to_vec(self).expect("a scenario is plain data");
        Sha256::digest(bytes)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }
}
/// Straight line at constant speed, rounded up to a whole microsecond.
fn travel_us(from: [i64; 3], to: [i64; 3], speed_m_s: u32) -> i64 {
    let square: u128 = (0..3)
        .map(|k| u128::from(to[k].abs_diff(from[k])).pow(2))
        .sum();
    let speed = u128::from(speed_m_s);
    // Smallest t with (speed * t)^2 >= distance^2, in micrometres.
    let square = square * 1_000_000_000_000;
    let root = square.isqrt();
    let reach = root + u128::from(root * root < square);
    reach.div_ceil(speed) as i64
}

// ---- What the dispatcher may know -------------------------------------------------

/// The permitted projection. Policies receive this and nothing else.
struct Sight {
    regions: BTreeMap<Id, Policy>,
    waiting: BTreeMap<Id, Report>,
    groups: BTreeMap<Id, Origin>,
}
struct Report {
    region: Id,
    at_us: i64,
    urgency: u32,
    threat: u32,
    position_m: [i64; 3],
}
struct Origin {
    roles: BTreeSet<Role>,
    strength: u32,
    speed_m_s: u32,
    home_m: [i64; 3],
    closed: bool,
    away: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Verdict {
    Chosen,
    Eligible,
    /// Reported closed, or it has refused a request. The host may know of a closure
    /// that the dispatcher has not met either way.
    Closed,
    /// Still out on another response.
    Away,
    WrongRole,
    TooWeak,
    TooFar,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Choice {
    group: Id,
    travel_us: i64,
    verdict: Verdict,
}
/// Judge every known group for one report, in group order.
fn assess(sight: &Sight, report: &Report) -> Vec<Choice> {
    let policy = sight.regions[&report.region];
    let mut choices: Vec<Choice> = sight
        .groups
        .iter()
        .map(|(&group, o)| {
            let travel_us = travel_us(o.home_m, report.position_m, o.speed_m_s);
            let (role, weak, far) = match policy {
                Policy::Nearest => (Role::Civilian, false, travel_us > MAX_SPAN_US),
                Policy::Measured { max_travel_us } => (
                    Role::Theater,
                    o.strength < report.threat,
                    travel_us > max_travel_us.min(MAX_SPAN_US),
                ),
            };
            let verdict = if !o.roles.contains(&role) {
                Verdict::WrongRole
            } else if o.closed {
                Verdict::Closed
            } else if o.away {
                Verdict::Away
            } else if weak {
                Verdict::TooWeak
            } else if far {
                Verdict::TooFar
            } else {
                Verdict::Eligible
            };
            Choice {
                group,
                travel_us,
                verdict,
            }
        })
        .collect();
    let best = choices
        .iter_mut()
        .filter(|c| c.verdict == Verdict::Eligible)
        .min_by_key(|c| {
            let strength = match policy {
                Policy::Nearest => 0,
                Policy::Measured { .. } => sight.groups[&c.group].strength,
            };
            (strength, c.travel_us, c.group)
        });
    if let Some(best) = best {
        best.verdict = Verdict::Chosen;
    }
    choices
}

// ---- Records ----------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq, Serialize)]
struct Record {
    /// Relative to the epoch.
    t_us: i64,
    #[serde(flatten)]
    event: Event,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "event", rename_all = "snake_case")]
enum Event {
    Reported {
        incident: Id,
    },
    /// The queue was full and this incident was the least urgent.
    TurnedAway {
        incident: Id,
    },
    /// It waited longer than the scenario's memory.
    Lapsed {
        incident: Id,
    },
    /// Written when an incident's assessment changes.
    Assessed {
        incident: Id,
        outcome: Ruling,
        groups: Vec<Choice>,
    },
    Dispatched {
        incident: Id,
        group: Id,
        ticket: Ticket,
        arrive_us: i64,
        /// When the observation behind this decision stops being valid.
        observed_until_us: i64,
    },
    /// The host refused a proposal because the origin had in fact closed.
    Declined {
        incident: Id,
        group: Id,
    },
    Arrived {
        incident: Id,
        group: Id,
    },
    Cleared {
        incident: Id,
        group: Id,
    },
    RecallOrdered {
        incident: Id,
    },
    /// Recalled before anyone was sent.
    Withdrawn {
        incident: Id,
    },
    TurnedBack {
        incident: Id,
        group: Id,
        home_us: i64,
    },
    /// The recall found nobody still on the way.
    RecallTooLate {
        incident: Id,
    },
    /// The group is home. Its claim and the region's slot are free again.
    Home {
        incident: Id,
        group: Id,
    },
    /// Still running when the observation window ends.
    StillOut {
        incident: Id,
        group: Id,
        stage: Stage,
    },
    StillWaiting {
        incident: Id,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Ruling {
    Proposed,
    NoGroup,
    Held(Reason),
}

// ---- Host -------------------------------------------------------------------------

/// Waiting order: urgency, then age, then ID.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
struct Place {
    urgency: u32,
    at_us: i64,
    incident: Id,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Stage {
    Outbound { arrive_us: i64 },
    OnScene { until_us: i64 },
    Returning { home_us: i64 },
}
impl Stage {
    fn due_us(self) -> i64 {
        match self {
            Self::Outbound { arrive_us: t }
            | Self::OnScene { until_us: t }
            | Self::Returning { home_us: t } => t,
        }
    }
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Mission {
    ticket: Ticket,
    group: Id,
    left_us: i64,
    travel_us: i64,
    stage: Stage,
}
/// Everything needed to continue. It holds host truth, so no observer gets it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Save {
    /// Digest of the scenario. A save continues only the scenario it came from.
    scenario: String,
    controller: Controller,
    director: State,
    live: Live,
}
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Live {
    /// Last instant processed, relative to the epoch.
    now_us: i64,
    decisions: u64,
    waiting: BTreeSet<Place>,
    missions: BTreeMap<Id, Mission>,
    /// Recalls ordered but not delivered.
    recalls: BTreeSet<Id>,
    /// Origins that refused a request. Closures are final, so they stay here.
    refused: BTreeSet<Id>,
    /// Last assessment written for each waiting incident.
    shown: BTreeMap<Id, (Ruling, Vec<Choice>)>,
}
struct Host<'a> {
    scenario: &'a Scenario,
    controller: Controller,
    director: Director,
    live: Live,
    records: Vec<Record>,
}
impl<'a> Host<'a> {
    fn new(scenario: &'a Scenario) -> Result<Self, String> {
        scenario.check()?;
        Ok(Self {
            scenario,
            controller: Controller::new(Cadence::Periodic {
                next_us: scenario.epoch_us + scenario.cadence_us,
                period_us: scenario.cadence_us,
            })?,
            director: Director::new(SCOPE, scenario.rules(), scenario.epoch_us)?,
            live: Live::default(),
            records: vec![],
        })
    }
    fn save(&self) -> Save {
        Save {
            scenario: self.scenario.digest(),
            controller: self.controller.clone(),
            director: self.director.state().clone(),
            live: self.live.clone(),
        }
    }
    /// Records start empty: the earlier ones are already published.
    fn restore(scenario: &'a Scenario, save: Save) -> Result<Self, String> {
        scenario.check()?;
        if save.scenario != scenario.digest() {
            return Err("the save belongs to another scenario".into());
        }
        let host = Self {
            scenario,
            controller: save.controller,
            director: Director::restore(SCOPE, &scenario.rules(), save.director)?,
            live: save.live,
            records: vec![],
        };
        // The director and the host must agree on which responses are open.
        let regions = scenario.regions.keys().copied().collect();
        let open = host.director.open(&regions).collect::<Vec<_>>();
        let agrees = |e: &&Encounter| {
            let incident = e.proposal.candidate.trigger.id;
            let Some(m) = host.live.missions.get(&incident) else {
                return false;
            };
            let same_phase = match e.phase {
                Phase::Proposed => false,
                Phase::Transit { .. } => !matches!(m.stage, Stage::OnScene { .. }),
                Phase::Present { .. } => !matches!(m.stage, Stage::Outbound { .. }),
            };
            same_phase
                && m.ticket == e.proposal.ticket
                && e.proposal.candidate.claims == BTreeSet::from([m.group])
        };
        if host.director.now_us() != scenario.epoch_us + host.live.now_us
            || open.len() != host.live.missions.len()
            || !open.iter().all(agrees)
        {
            return Err("the save disagrees with its director".into());
        }
        Ok(host)
    }
    fn say(&mut self, event: Event) {
        self.records.push(Record {
            t_us: self.live.now_us,
            event,
        });
    }
    fn decision_us(&self) -> Option<i64> {
        match self.controller.trigger() {
            Cadence::Periodic { next_us, .. } => Some(next_us - self.scenario.epoch_us),
            _ => None,
        }
    }
    /// Next instant inside the window at which anything can happen.
    fn next_us(&self) -> Option<i64> {
        let s = self.scenario;
        let reports = s.incidents.keys().filter_map(|&id| s.reported(id));
        let orders = s
            .recalls
            .iter()
            .flat_map(|r| [r.ordered_us, r.ordered_us + r.delay_us]);
        self.decision_us()
            .into_iter()
            .chain(self.live.missions.values().map(|m| m.stage.due_us()))
            .chain(reports)
            .chain(orders)
            .filter(|t| (self.live.now_us + 1..s.window_us).contains(t))
            .min()
    }
    /// Run to the end of the window.
    fn run(&mut self) -> Result<(), String> {
        while let Some(t) = self.next_us() {
            self.step(t)?;
        }
        self.live.now_us = self.scenario.window_us;
        self.director
            .advance(self.scenario.epoch_us + self.scenario.window_us)?;
        for (incident, m) in self.live.missions.clone() {
            self.say(Event::StillOut {
                incident,
                group: m.group,
                stage: m.stage,
            });
        }
        for p in self.live.waiting.clone() {
            self.say(Event::StillWaiting {
                incident: p.incident,
            });
        }
        Ok(())
    }
    /// The only place where time moves. Both policies, every group and every order
    /// share this instant. Work due at it always happens in the order below.
    fn step(&mut self, t: i64) -> Result<(), String> {
        if t <= self.live.now_us || self.next_us().is_some_and(|next| t > next) {
            return Err("an instant was skipped".into());
        }
        // The host answers proposals in the instant they are made, so none expire.
        if !self
            .director
            .advance(self.scenario.epoch_us + t)?
            .is_empty()
        {
            return Err("a proposal was left unanswered".into());
        }
        self.live.now_us = t;
        self.move_groups()?;
        self.deliver_recalls();
        self.take_reports();
        if self.decision_us() == Some(t) {
            self.decide()?;
        }
        Ok(())
    }
    fn settle(&mut self, ticket: Ticket, notice: Notice) -> Result<(), String> {
        match self.director.settle(ticket, notice)? {
            Settled::Applied => Ok(()),
            Settled::Unchanged => Err("the director had already settled this".into()),
        }
    }
    fn move_groups(&mut self) -> Result<(), String> {
        let now = self.live.now_us;
        for incident in self.live.missions.keys().copied().collect::<Vec<_>>() {
            // More than one stage can end at one instant.
            while let Some(m) = self.live.missions.get(&incident).cloned()
                && m.stage.due_us() <= now
            {
                let group = m.group;
                let next = match m.stage {
                    Stage::Outbound { .. } => {
                        self.settle(m.ticket, Notice::Arrive)?;
                        self.say(Event::Arrived { incident, group });
                        let work_us = self.scenario.incidents[&incident].work_us;
                        Stage::OnScene {
                            until_us: now + work_us,
                        }
                    }
                    Stage::OnScene { .. } => {
                        self.say(Event::Cleared { incident, group });
                        Stage::Returning {
                            home_us: now + m.travel_us,
                        }
                    }
                    Stage::Returning { .. } => {
                        self.settle(m.ticket, Notice::Close)?;
                        self.say(Event::Home { incident, group });
                        self.live.missions.remove(&incident);
                        break;
                    }
                };
                self.live.missions.get_mut(&incident).unwrap().stage = next;
            }
        }
        Ok(())
    }
    fn deliver_recalls(&mut self) {
        let now = self.live.now_us;
        for r in &self.scenario.recalls {
            let incident = r.incident;
            if r.ordered_us == now {
                self.say(Event::RecallOrdered { incident });
                if self.drop_waiting(incident) {
                    self.say(Event::Withdrawn { incident });
                } else {
                    self.live.recalls.insert(incident);
                }
            }
            if r.ordered_us + r.delay_us != now || !self.live.recalls.remove(&incident) {
                continue;
            }
            // The group keeps its claim and slot until it is home again.
            let turned = self.live.missions.get_mut(&incident).and_then(|m| {
                matches!(m.stage, Stage::Outbound { .. }).then(|| {
                    let home_us = now + (now - m.left_us);
                    m.stage = Stage::Returning { home_us };
                    (m.group, home_us)
                })
            });
            self.say(match turned {
                Some((group, home_us)) => Event::TurnedBack {
                    incident,
                    group,
                    home_us,
                },
                None => Event::RecallTooLate { incident },
            });
        }
    }
    fn drop_waiting(&mut self, incident: Id) -> bool {
        let before = self.live.waiting.len();
        self.live.waiting.retain(|p| p.incident != incident);
        self.live.shown.remove(&incident);
        self.live.waiting.len() < before
    }
    fn take_reports(&mut self) {
        for (&incident, i) in &self.scenario.incidents {
            if self.scenario.reported(incident) == Some(self.live.now_us) {
                self.live.waiting.insert(Place {
                    urgency: i.urgency,
                    at_us: i.at_us,
                    incident,
                });
                self.say(Event::Reported { incident });
            }
        }
        while self.live.waiting.len() > self.scenario.queue {
            let last = self.live.waiting.last().unwrap().incident;
            self.drop_waiting(last);
            self.say(Event::TurnedAway { incident: last });
        }
    }
    /// Build the projection. This is the only reader of truth for the dispatcher.
    fn observe(&self) -> Sight {
        let s = self.scenario;
        let away: BTreeSet<Id> = self.live.missions.values().map(|m| m.group).collect();
        Sight {
            regions: s
                .regions
                .iter()
                .filter(|(_, r)| r.covered)
                .map(|(&id, r)| (id, r.policy))
                .collect(),
            waiting: self
                .live
                .waiting
                .iter()
                .map(|p| {
                    let i = &s.incidents[&p.incident];
                    let report = Report {
                        region: i.region,
                        at_us: i.at_us,
                        urgency: i.urgency,
                        threat: i.threat,
                        position_m: i.position_m,
                    };
                    (p.incident, report)
                })
                .collect(),
            groups: s
                .groups
                .iter()
                .map(|(&id, g)| {
                    let reported = g.closed.is_some_and(|c| c.reported_us <= self.live.now_us);
                    let origin = Origin {
                        roles: g.roles.clone(),
                        strength: g.strength,
                        speed_m_s: g.speed_m_s,
                        home_m: g.home_m,
                        closed: reported || self.live.refused.contains(&id),
                        away: away.contains(&id),
                    };
                    (id, origin)
                })
                .collect(),
        }
    }
    fn decide(&mut self) -> Result<(), String> {
        let (epoch, now) = (self.scenario.epoch_us, self.live.now_us);
        for p in self.live.waiting.clone() {
            if p.at_us + self.scenario.memory_us <= now {
                self.drop_waiting(p.incident);
                self.say(Event::Lapsed {
                    incident: p.incident,
                });
            }
        }
        let sight = self.observe();
        let mut view = View {
            regions: sight.regions.keys().copied().collect(),
            candidates: BTreeSet::new(),
        };
        let mut rulings = BTreeMap::new();
        for (&incident, report) in &sight.waiting {
            let choices = assess(&sight, report);
            if let Some(best) = choices.iter().find(|c| c.verdict == Verdict::Chosen) {
                view.candidates.insert(Candidate {
                    rank: report.urgency,
                    trigger: Trigger {
                        at_us: epoch + report.at_us,
                        id: incident,
                    },
                    region: report.region,
                    action: Action::Dispatch {
                        origin: best.group,
                        travel_us: best.travel_us,
                    },
                    brief: best.group,
                    claims: BTreeSet::from([best.group]),
                });
            }
            rulings.insert(incident, (Ruling::NoGroup, choices));
        }

        // One observation cut and one job cover both policies.
        self.live.decisions += 1;
        let until_us = now + self.scenario.fresh_us;
        let source = Source {
            scope: SCOPE.into(),
            generation: Id(1),
            subject: Id(1),
            owner_epoch: Id(1),
            config: Id(1),
            revision: Id(self.live.decisions),
            rules: "response.1".into(),
            content: "response.1".into(),
            at_us: epoch + now,
            valid_until_us: epoch + until_us,
        };
        let cut = Cut::new(source, &view)?;
        let job = self
            .controller
            .issue(cut.clone(), epoch + now, None, view.cost())?
            .ok_or("no decision is due")?;
        let decision = self.director.plan(&job, &view);
        let plan = match self.controller.accept(decision, &cut, epoch + now) {
            Some(Outcome::Ready(plan)) => plan,
            Some(Outcome::Hold) => Default::default(),
            other => return Err(format!("decision failed: {other:?}")),
        };
        self.director.reserve(&plan)?;
        for h in &plan.held {
            let id = h.candidate.trigger.id;
            rulings.get_mut(&id).unwrap().0 = Ruling::Held(h.reason);
        }
        for p in &plan.proposals {
            rulings.get_mut(&p.candidate.trigger.id).unwrap().0 = Ruling::Proposed;
        }
        for (incident, ruling) in rulings {
            if self.live.shown.get(&incident) != Some(&ruling) {
                self.live.shown.insert(incident, ruling.clone());
                self.say(Event::Assessed {
                    incident,
                    outcome: ruling.0,
                    groups: ruling.1,
                });
            }
        }
        for p in plan.proposals {
            let incident = p.candidate.trigger.id;
            let Action::Dispatch { origin, travel_us } = p.candidate.action else {
                return Err("only dispatches are proposed".into());
            };
            // The host checks the origin as it is, not as it was reported.
            let closed = self.scenario.groups[&origin].closed;
            if closed.is_some_and(|c| c.at_us <= now) {
                self.settle(p.ticket, Notice::Decline)?;
                self.live.refused.insert(origin);
                self.say(Event::Declined {
                    incident,
                    group: origin,
                });
                continue;
            }
            let arrive_us = now + travel_us;
            let notice = Notice::Accept {
                arrive_us: epoch + arrive_us,
            };
            self.settle(p.ticket, notice)?;
            self.drop_waiting(incident);
            self.live.missions.insert(
                incident,
                Mission {
                    ticket: p.ticket,
                    group: origin,
                    left_us: now,
                    travel_us,
                    stage: Stage::Outbound { arrive_us },
                },
            );
            self.say(Event::Dispatched {
                incident,
                group: origin,
                ticket: p.ticket,
                arrive_us,
                observed_until_us: until_us,
            });
        }
        Ok(())
    }
}

/// Run a scenario, then run it again from its first active response.
fn report(scenario: &Scenario) -> Result<String, String> {
    let mut host = Host::new(scenario)?;
    let mut saved = None;
    while let Some(t) = host.next_us() {
        host.step(t)?;
        if saved.is_none() && !host.live.missions.is_empty() {
            let json = serde_json::to_string(&host.save()).map_err(|e| e.to_string())?;
            saved = Some((t, host.records.len(), json));
        }
    }
    host.run()?;
    let mut lines = vec![];
    for r in &host.records {
        lines.push(serde_json::to_string(r).map_err(|e| e.to_string())?);
    }
    if let Some((t, published, json)) = saved {
        let save = serde_json::from_str(&json).map_err(|e| e.to_string())?;
        let mut again = Host::restore(scenario, save)?;
        again.run()?;
        let same = again.records == host.records[published..] && again.save() == host.save();
        lines.push(
            serde_json::json!({"replayed_from_us": t, "records": again.records.len(), "identical": same})
                .to_string(),
        );
    }
    Ok(lines.join("\n") + "\n")
}

fn main() -> Result<(), String> {
    let path = std::env::args().nth(1).unwrap_or_else(|| {
        concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../examples/response/incidents.json"
        )
        .into()
    });
    let json = std::fs::read_to_string(&path).map_err(|e| format!("{path}: {e}"))?;
    print!("{}", report(&Scenario::load(&json)?)?);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const INPUT: &str = include_str!("../../../examples/response/incidents.json");
    const OUTPUT: &str = include_str!("../../../examples/response/expected.jsonl");
    const S: i64 = 1_000_000;

    fn authored() -> Scenario {
        Scenario::load(INPUT).unwrap()
    }
    fn fly(s: &Scenario) -> Vec<Record> {
        let mut host = Host::new(s).unwrap();
        host.run().unwrap();
        host.records
    }
    fn at(records: &[Record], t_us: i64) -> Vec<Event> {
        let same = records.iter().filter(|r| r.t_us == t_us);
        same.map(|r| r.event.clone()).collect()
    }
    fn verdicts(records: &[Record], t_us: i64, id: u64) -> (Ruling, Vec<(u64, Verdict)>) {
        at(records, t_us)
            .into_iter()
            .find_map(|e| match e {
                Event::Assessed {
                    incident,
                    outcome,
                    groups,
                } if incident == Id(id) => Some((
                    outcome,
                    groups.iter().map(|c| (c.group.0, c.verdict)).collect(),
                )),
                _ => None,
            })
            .unwrap()
    }
    fn hidden(s: &Scenario) -> Vec<Id> {
        let ids = s.incidents.keys().copied();
        ids.filter(|&id| s.reported(id).is_none()).collect()
    }

    #[test]
    fn the_authored_run_matches_the_published_records() {
        assert_eq!(report(&authored()).unwrap(), OUTPUT);
    }

    #[test]
    fn travel_rounds_up_to_the_microsecond() {
        assert_eq!(travel_us([0; 3], [3, 4, 0], 1), 5 * S);
        assert_eq!(travel_us([1, 0, 0], [0; 3], 3), 333_334);
        assert_eq!(travel_us([7; 3], [7; 3], 1), 0);
        // The square root of 2 seconds is 1.41421356 s.
        assert_eq!(travel_us([0; 3], [0, 1, -1], 1), 1_414_214);
        let far = travel_us([-REACH_M; 3], [REACH_M; 3], 1);
        assert_eq!(far, 3_464_101_615_137_754_588);
    }

    #[test]
    fn each_policy_picks_its_own_group() {
        use Verdict::*;
        let r = fly(&authored());
        // Alder is 10 s away but closed. Birch needs 42.4 s and Cedar 66.7 s.
        assert_eq!(
            verdicts(&r, 60 * S, 101),
            (
                Ruling::Proposed,
                vec![
                    (11, Closed),
                    (12, Chosen),
                    (13, Eligible),
                    (14, WrongRole),
                    (15, WrongRole)
                ]
            )
        );
        // Cedar arrives first but is too weak. Elm is closer than Dogwood but
        // stronger than the threat needs.
        assert_eq!(
            verdicts(&r, 120 * S, 102),
            (
                Ruling::Proposed,
                vec![
                    (11, WrongRole),
                    (12, WrongRole),
                    (13, TooWeak),
                    (14, Chosen),
                    (15, Eligible)
                ]
            )
        );
        // Dogwood needs 1,200 s, so a shorter reach leaves only Elm.
        let mut s = authored();
        s.regions.get_mut(&Id(2)).unwrap().policy = Policy::Measured {
            max_travel_us: 1_200 * S - 1,
        };
        let (_, near) = verdicts(&fly(&s), 120 * S, 102);
        assert_eq!(near[3..], [(14, TooFar), (15, Chosen)]);
    }

    #[test]
    fn an_unreported_closure_is_declined_and_then_avoided() {
        let r = fly(&authored());
        let declined = Event::Declined {
            incident: Id(104),
            group: Id(12),
        };
        // Birch closed at 215 s. The report arrives at 290 s.
        assert!(at(&r, 240 * S).contains(&declined));
        assert_eq!(r.iter().filter(|r| r.event == declined).count(), 1);
        let (ruling, groups) = verdicts(&r, 300 * S, 104);
        assert_eq!(ruling, Ruling::NoGroup);
        assert_eq!(groups[1], (12, Verdict::Closed));
        // The declined incident is still waiting, and Cedar takes it at 360 s.
        assert!(at(&r, 360 * S).iter().any(|e| matches!(
            e,
            Event::Dispatched {
                incident: Id(104),
                group: Id(13),
                ..
            }
        )));
    }

    #[test]
    fn a_refused_group_is_not_asked_again() {
        let mut s = authored();
        s.groups
            .get_mut(&Id(12))
            .unwrap()
            .closed
            .as_mut()
            .unwrap()
            .reported_us = 1_100 * S;
        let r = fly(&s);
        let declined = r
            .iter()
            .filter(|r| matches!(r.event, Event::Declined { .. }));
        assert_eq!(declined.map(|r| r.t_us).collect::<Vec<_>>(), [240 * S]);
        // The refusal teaches the same as the report did, so the run is the same.
        assert_eq!(r, fly(&authored()));
        replays(&s);

        // With another group free, the next decision sends it.
        s.incidents.remove(&Id(103));
        s.recalls.clear();
        let r = fly(&s);
        assert!(
            at(&r, 240 * S)
                .iter()
                .any(|e| matches!(e, Event::Declined { .. }))
        );
        assert!(at(&r, 300 * S).iter().any(|e| matches!(
            e,
            Event::Dispatched {
                incident: Id(104),
                group: Id(13),
                ..
            }
        )));
    }

    #[test]
    fn an_incident_out_of_reach_stops_nobody_else() {
        let known = fly(&authored());
        let mut s = authored();
        s.incidents.get_mut(&Id(105)).unwrap().position_m = [0, REACH_M, 0];
        let r = fly(&s);
        let (ruling, groups) = verdicts(&r, 240 * S, 105);
        assert_eq!(ruling, Ruling::NoGroup);
        assert_eq!(groups[1], (12, Verdict::TooFar));
        // Every record about the other incidents is unchanged.
        let others = |r: &[Record]| {
            let line = |r: &Record| serde_json::to_string(r).unwrap();
            let lines = r.iter().map(line);
            lines
                .filter(|l| !l.contains(r#""incident":"105""#))
                .collect::<Vec<_>>()
        };
        assert_eq!(others(&r), others(&known));

        // The longest trip the director takes is sent, and one metre more is not.
        let edge = |policy: Policy, extra_m: i64| {
            let speed_m_s = 1_000;
            let sight = Sight {
                regions: BTreeMap::from([(Id(1), policy)]),
                waiting: BTreeMap::new(),
                groups: BTreeMap::from([(
                    Id(1),
                    Origin {
                        roles: BTreeSet::from([Role::Civilian, Role::Theater]),
                        strength: 0,
                        speed_m_s,
                        home_m: [0; 3],
                        closed: false,
                        away: false,
                    },
                )]),
            };
            let days_m = i64::from(speed_m_s) * (MAX_SPAN_US / S);
            let report = Report {
                region: Id(1),
                at_us: 0,
                urgency: 0,
                threat: 0,
                position_m: [days_m + extra_m, 0, 0],
            };
            assess(&sight, &report)[0].verdict
        };
        let endless = Policy::Measured {
            max_travel_us: i64::MAX,
        };
        for policy in [Policy::Nearest, endless] {
            assert_eq!(edge(policy, 0), Verdict::Chosen);
            assert_eq!(edge(policy, 1), Verdict::TooFar);
        }
    }

    #[test]
    fn hidden_incidents_change_nothing() {
        let s = authored();
        let known = fly(&s);
        assert_eq!(hidden(&s), [Id(201), Id(301)]);
        let mut without = s.clone();
        without.incidents.retain(|id, _| s.reported(*id).is_some());
        assert_eq!(fly(&without), known);
        // Many more, all of them the most urgent and next to a group. The region
        // that is not covered also changes its rules.
        let mut crowded = s.clone();
        for i in 0..200 {
            let mut extra = s.incidents[&[Id(201), Id(301)][i % 2]].clone();
            extra.at_us = i as i64 % 50 * S;
            extra.position_m = [40_000 - i as i64, 30_000, 0];
            crowded.incidents.insert(Id(1_000 + i as u64), extra);
        }
        let reach = crowded.regions.get_mut(&Id(3)).unwrap();
        (reach.capacity, reach.cooldown_us) = (0, 77 * S);
        assert_eq!(fly(&crowded), known);

        // They do matter once they are seen.
        let mut seen = s.clone();
        seen.incidents.get_mut(&Id(201)).unwrap().reported_us = Some(25 * S);
        assert_ne!(fly(&seen), known);
        let mut covered = s;
        covered.regions.get_mut(&Id(3)).unwrap().covered = true;
        assert_ne!(fly(&covered), known);
    }

    #[test]
    fn a_recall_takes_effect_when_it_arrives() {
        let r = fly(&authored());
        // Sent at 180 s, ordered back at 240 s, told at 270 s: 90 s out, 90 s home.
        assert_eq!(
            at(&r, 270 * S),
            [Event::TurnedBack {
                incident: Id(103),
                group: Id(13),
                home_us: 360 * S
            }]
        );
        // Until then Cedar cannot be sent anywhere else.
        for t in [240, 300] {
            let (_, groups) = verdicts(&r, t * S, 104);
            assert_eq!(groups[2], (13, Verdict::Away));
        }
        // The second order is given at 400 s and would arrive after the group does.
        assert_eq!(
            at(&r, 430 * S),
            [Event::RecallTooLate { incident: Id(104) }]
        );
        assert_eq!(
            at(&r, 480 * S)[0],
            Event::Cleared {
                incident: Id(104),
                group: Id(13)
            }
        );
        // Arrival at 420 s wins over a recall that lands in the same instant. One
        // microsecond earlier the group still turns back.
        for (delay_us, late) in [(20 * S, true), (20 * S - 1, false)] {
            let mut s = authored();
            s.recalls[1].delay_us = delay_us;
            let r = fly(&s);
            let late_seen = r
                .iter()
                .any(|r| r.event == Event::RecallTooLate { incident: Id(104) });
            assert_eq!(late_seen, late);
        }
        // An order for an incident that is still waiting needs no signal.
        let mut s = authored();
        s.recalls[1].ordered_us = 210 * S;
        assert_eq!(
            at(&fly(&s), 210 * S),
            [
                Event::RecallOrdered { incident: Id(104) },
                Event::Withdrawn { incident: Id(104) }
            ]
        );
    }

    #[test]
    fn a_response_can_outlast_the_window() {
        let s = authored();
        let short = fly(&s);
        let out = Event::StillOut {
            incident: Id(102),
            group: Id(14),
            stage: Stage::Outbound {
                arrive_us: 1_320 * S,
            },
        };
        assert!(at(&short, s.window_us).contains(&out));
        // A longer window has the same records so far, then the promised arrival.
        let mut long = s.clone();
        long.window_us = 1_400 * S;
        let long = fly(&long);
        let published = short.iter().filter(|r| r.t_us < s.window_us).count();
        assert_eq!(long[..published], short[..published]);
        assert_eq!(
            at(&long, 1_320 * S)[0],
            Event::Arrived {
                incident: Id(102),
                group: Id(14)
            }
        );
    }

    #[test]
    fn one_clock_drives_both_policies() {
        let s = authored();
        let known = fly(&s);
        // Moving the epoch moves everything together.
        for epoch_us in [0, -7, 1 << 54] {
            let moved = Scenario {
                epoch_us,
                ..s.clone()
            };
            assert_eq!(fly(&moved), known);
        }
        // Waking the host when nothing is due changes neither records nor state.
        let mut plain = Host::new(&s).unwrap();
        plain.run().unwrap();
        let mut busy = Host::new(&s).unwrap();
        let mut d = Dice(7);
        while let Some(next) = busy.next_us() {
            let now = busy.live.now_us;
            let early = now + 1 + d.roll(next - now);
            busy.step(early).unwrap();
        }
        busy.run().unwrap();
        assert_eq!(
            (busy.records.as_slice(), busy.save()),
            (&*known, plain.save())
        );
        // Time cannot repeat, reverse or jump over due work.
        let mut host = Host::new(&s).unwrap();
        host.step(45 * S).unwrap();
        for t in [45 * S, 44 * S, 60 * S + 1] {
            let before = host.save();
            assert!(host.step(t).is_err());
            assert_eq!(host.save(), before);
        }
    }

    /// Save after every instant, through JSON and through bincode.
    fn replays(s: &Scenario) -> usize {
        let mut host = Host::new(s).unwrap();
        let mut saves = vec![];
        while let Some(t) = host.next_us() {
            host.step(t).unwrap();
            saves.push((host.records.len(), host.live.missions.len(), host.save()));
        }
        host.run().unwrap();
        let mut active = 0;
        for (published, missions, save) in saves {
            let json = serde_json::to_string(&save).unwrap();
            let bytes = bincode::serialize(&save).unwrap();
            assert_eq!(serde_json::from_str::<Save>(&json).unwrap(), save);
            let mut again = Host::restore(s, bincode::deserialize(&bytes).unwrap()).unwrap();
            again.run().unwrap();
            assert_eq!(again.records, host.records[published..]);
            assert_eq!(again.save(), host.save());
            active += usize::from(missions > 0);
        }
        active
    }

    #[test]
    fn every_active_response_can_be_replayed() {
        let s = authored();
        assert!(replays(&s) > 20);

        let mut host = Host::new(&s).unwrap();
        while host.live.missions.is_empty() {
            let t = host.next_us().unwrap();
            host.step(t).unwrap();
        }
        let good = host.save();
        assert!(Host::restore(&s, good.clone()).is_ok());
        let mut other = s.clone();
        other.window_us += 1;
        assert!(Host::restore(&other, good.clone()).is_err());
        let refuse = |edit: &dyn Fn(&mut Live)| {
            let mut bad = good.clone();
            edit(&mut bad.live);
            assert!(Host::restore(&s, bad).is_err());
        };
        refuse(&|l| l.missions.clear());
        refuse(&|l| l.now_us += 1);
        refuse(&|l| l.missions.get_mut(&Id(101)).unwrap().group = Id(13));
        refuse(&|l| {
            l.missions.get_mut(&Id(101)).unwrap().stage = Stage::OnScene { until_us: 200 * S }
        });
    }

    #[test]
    fn a_malformed_scenario_is_refused() {
        let refuse = |old: &str, new: &str| {
            assert!(INPUT.contains(old), "{old}");
            let text = INPUT.replacen(old, new, 1);
            assert!(Scenario::load(&text).is_err(), "{new}");
        };
        refuse("\"version\": 1", "\"version\": 2");
        refuse("\"queue\": 3", "\"queue\": 0");
        refuse("\"capacity\": 2", "\"capacity\": 65");
        refuse("\"cooldown_us\": 60000000", "\"cooldown_us\": -1");
        refuse("\"queue\": 3", "\"queue\": 3, \"speed\": 1");
        refuse("\"cadence_us\": 60000000", "\"cadence_us\": 0");
        refuse("\"speed_m_s\": 1000", "\"speed_m_s\": 0");
        refuse("\"region\": \"1\"", "\"region\": \"9\"");
        refuse("\"reported_us\": 45000000", "\"reported_us\": 29999999");
        // A recall of something the observer never saw would reveal it.
        refuse("{\"incident\": \"103\"", "{\"incident\": \"201\"");
        refuse("{\"incident\": \"103\"", "{\"incident\": \"301\"");
        refuse("{\"incident\": \"103\"", "{\"incident\": \"104\"");
    }

    struct Dice(u64);
    impl Dice {
        fn roll(&mut self, n: i64) -> i64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            (self.0 % n as u64) as i64
        }
    }
    fn random(seed: u64) -> Scenario {
        let mut dice = Dice(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15));
        let mut roll = |n: i64| dice.roll(n);
        let mut s = authored();
        s.queue = 1 + roll(6) as usize;
        s.memory_us = (100 + roll(600)) * S;
        for r in s.regions.values_mut() {
            r.capacity = roll(4) as u16;
            r.cooldown_us = roll(3) * 45 * S;
            r.covered = roll(4) != 0;
        }
        let place = |roll: &mut dyn FnMut(i64) -> i64| {
            // A few places are years away.
            let scale = if roll(12) == 0 { 4_000_000_000 } else { 1_000 };
            [0; 3].map(|_: i64| (roll(400) - 200) * scale + roll(1_000))
        };
        for g in s.groups.values_mut() {
            g.home_m = place(&mut roll);
            g.speed_m_s = 500 + roll(2_000) as u32;
            g.strength = roll(6) as u32;
            let at_us = roll(1_500) * S;
            g.closed = (roll(3) == 0).then(|| Closure {
                at_us,
                reported_us: at_us + roll(200) * S,
            });
        }
        s.incidents.clear();
        s.recalls.clear();
        for i in 0..30 {
            let at_us = roll(1_000) * S;
            let reported_us = (roll(5) != 0).then(|| at_us + 1 + roll(60 * S));
            let incident = Incident {
                region: Id(1 + roll(3) as u64),
                at_us,
                reported_us,
                urgency: roll(4) as u32,
                threat: roll(6) as u32,
                work_us: roll(3) * 20 * S,
                position_m: place(&mut roll),
            };
            s.incidents.insert(Id(i), incident);
            if let Some(t) = s.reported(Id(i))
                && roll(3) == 0
            {
                s.recalls.push(Recall {
                    incident: Id(i),
                    ordered_us: t + roll(150) * S,
                    delay_us: roll(40) * S,
                });
            }
        }
        s
    }

    /// Recheck a run from its records and the scenario alone.
    fn audit(s: &Scenario, records: &[Record], tally: &mut BTreeMap<&'static str, u32>) {
        let mut waiting = BTreeSet::new();
        let mut out = BTreeMap::<Id, (Id, i64)>::new();
        let mut last_sent = BTreeMap::<Id, i64>::new();
        let mut refused = BTreeSet::new();
        let mut fates = BTreeMap::<Id, u32>::new();
        let mut count = |name| *tally.entry(name).or_default() += 1;
        for (i, r) in records.iter().enumerate() {
            let t = r.t_us;
            let mut leave = |waiting: &mut BTreeSet<Id>, id: &Id| {
                assert!(waiting.remove(id));
                *fates.entry(*id).or_default() += 1;
            };
            match &r.event {
                Event::Reported { incident } => {
                    assert_eq!(s.reported(*incident), Some(t));
                    waiting.insert(*incident);
                }
                Event::TurnedAway { incident } => {
                    let least = |id: &Id| (s.incidents[id].urgency, s.incidents[id].at_us, *id);
                    assert_eq!(waiting.iter().max_by_key(|id| least(id)), Some(incident));
                    assert!(waiting.len() > s.queue);
                    leave(&mut waiting, incident);
                    count("turned away");
                }
                Event::Lapsed { incident } => {
                    leave(&mut waiting, incident);
                    count("lapsed");
                }
                Event::Withdrawn { incident } => {
                    leave(&mut waiting, incident);
                    count("withdrawn");
                }
                Event::StillWaiting { incident } => leave(&mut waiting, incident),
                Event::Dispatched {
                    incident,
                    group,
                    arrive_us,
                    ..
                } => {
                    leave(&mut waiting, incident);
                    let i = &s.incidents[incident];
                    let region = &s.regions[&i.region];
                    assert_eq!(t % s.cadence_us, 0);
                    assert!(arrive_us - t <= MAX_SPAN_US);
                    if let Policy::Measured { max_travel_us } = region.policy {
                        assert!(s.groups[group].strength >= i.threat);
                        assert!(arrive_us - t <= max_travel_us);
                    }
                    // Floating point is enough to check an exact choice to 1 us.
                    let time = |g: &Group| {
                        let square: f64 = (0..3)
                            .map(|k| ((i.position_m[k] - g.home_m[k]) as f64).powi(2))
                            .sum();
                        square.sqrt() / f64::from(g.speed_m_s) * 1e6
                    };
                    let free = |id: &Id, g: &Group| {
                        !out.values().any(|(busy, _)| busy == id)
                            && g.closed.is_none_or(|c| c.reported_us > t)
                            && !refused.contains(id)
                    };
                    let sent = &s.groups[group];
                    assert!(free(group, sent) && sent.closed.is_none_or(|c| c.at_us > t));
                    assert!(((arrive_us - t) as f64 - time(sent)).abs() <= 1.001);
                    // No other group that was free and allowed would have been better.
                    for (id, g) in &s.groups {
                        if id == group || !free(id, g) {
                            continue;
                        }
                        match region.policy {
                            Policy::Nearest => assert!(
                                !g.roles.contains(&Role::Civilian) || time(g) + 1. >= time(sent)
                            ),
                            Policy::Measured { max_travel_us } => assert!(
                                !g.roles.contains(&Role::Theater)
                                    || g.strength < i.threat
                                    || time(g) > max_travel_us as f64
                                    || g.strength > sent.strength
                                    || g.strength == sent.strength && time(g) + 1. >= time(sent)
                            ),
                        }
                    }
                    let same = |id: &Id| s.incidents[id].region == i.region;
                    assert!(out.keys().filter(|id| same(id)).count() < region.capacity as usize);
                    if let Some(before) = last_sent.insert(i.region, t) {
                        assert!(t - before >= region.cooldown_us);
                    }
                    out.insert(*incident, (*group, *arrive_us));
                    count(match region.policy {
                        Policy::Nearest => "civilian",
                        Policy::Measured { .. } => "theater",
                    });
                }
                Event::Arrived { incident, group } => assert_eq!(out[incident], (*group, t)),
                Event::TurnedBack {
                    incident, home_us, ..
                } => {
                    assert!(t < out[incident].1);
                    let sent = records[..i].iter().find(|r| {
                        matches!(&r.event, Event::Dispatched { incident: id, .. } if id == incident)
                    });
                    assert_eq!(home_us - t, t - sent.unwrap().t_us);
                    count("turned back");
                }
                Event::Home { incident, .. } => {
                    out.remove(incident).unwrap();
                }
                Event::Declined { group, .. } => {
                    let c = s.groups[group].closed.unwrap();
                    assert!(c.at_us <= t && t < c.reported_us);
                    assert!(refused.insert(*group), "asked twice");
                    count("declined");
                }
                Event::RecallTooLate { .. } => count("too late"),
                Event::StillOut { incident, .. } => {
                    out.remove(incident).unwrap();
                    count("still out");
                }
                Event::Assessed { groups, .. } => {
                    for c in groups {
                        if c.verdict == Verdict::TooFar {
                            count("too far");
                        }
                        let open = [Verdict::Chosen, Verdict::Eligible].contains(&c.verdict);
                        assert!(!open || !refused.contains(&c.group));
                    }
                }
                Event::Cleared { .. } | Event::RecallOrdered { .. } => {}
            }
            // The queue is bounded once the reports of an instant are in.
            if records.get(i + 1).is_none_or(|next| next.t_us > t) {
                assert!(waiting.len() <= s.queue);
            }
        }
        assert!(waiting.is_empty() && out.is_empty());
        // Every report the observer received has exactly one fate.
        let known = s
            .incidents
            .keys()
            .filter(|&&id| s.reported(id).is_some_and(|t| t < s.window_us));
        assert!(known.map(|id| (*id, 1)).eq(fates));
    }

    #[test]
    fn random_scenarios_pass_an_independent_audit() {
        let mut tally = BTreeMap::new();
        for seed in 1..=300 {
            let s = random(seed);
            s.check().unwrap();
            let records = fly(&s);
            audit(&s, &records, &mut tally);
            let mut without = s.clone();
            for id in hidden(&s) {
                without.incidents.remove(&id);
            }
            assert_eq!(fly(&without), records, "seed {seed}");
            if seed % 20 == 0 {
                replays(&s);
            }
        }
        println!("{tally:?}");
        assert_eq!(tally.len(), 10);
        assert!(tally.values().all(|n| *n >= 20), "{tally:?}");
    }
}
