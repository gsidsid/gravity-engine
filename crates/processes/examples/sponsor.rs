//! Earned access to a catalog item. The game policy and the script are authored
//! data. `Input::Client` is all that a remote player may send.
use gravity_processes::{Actor, Error, Id, Result, objectives::*};
use gravity_runtime::instant;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Goal {
    kind: String,
    subject: Option<Id>,
    target: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Route {
    require: Require,
    goals: Vec<Goal>,
    #[serde(with = "instant")]
    window_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct FactKind {
    id: KindId,
    max: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    facts: BTreeMap<String, FactKind>,
    routes: BTreeMap<String, Route>,
    /// Each item lists the routes that authorize it. Any one is enough.
    items: BTreeMap<String, BTreeSet<String>>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
enum Request {
    Enroll { route: String },
    Access { item: String },
}
/// A committed world event credited to one actor. Times count from the epoch.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Observed {
    id: Id,
    actor: Actor,
    kind: String,
    subject: Option<Id>,
    #[serde(with = "instant")]
    after_us: i64,
    amount: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
enum Input {
    /// Untrusted. The host supplies the authenticated actor.
    Client { actor: Actor, request: Request },
    /// Authority only: every event up to the cut.
    Observe {
        #[serde(with = "instant")]
        through_us: i64,
        events: Vec<Observed>,
    },
    /// Authority only: a receipt delivered again, for example after a retry.
    Redeem(Receipt),
    /// Operator only: withdraw what one route earned.
    Revoke { actor: Actor, route: String },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Award {
    actor: Actor,
    route: String,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
enum Reply {
    Enrolled,
    AlreadyEnrolled,
    /// This route was revoked for this actor and cannot be earned again.
    Barred,
    Allowed,
    Denied,
    Granted(Vec<Award>),
    Duplicate,
    Forged,
    Revoked,
    NotHeld,
    Unknown,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Desk {
    policy: Policy,
    #[serde(with = "instant")]
    epoch_us: i64,
    objectives: Objectives,
    /// The route behind each objective.
    missions: BTreeMap<Id, String>,
    /// Redeemed objectives, and whether the grant still stands.
    grants: BTreeMap<Id, bool>,
    /// Every event seen. The evaluator would count one resent with a new time.
    events: BTreeMap<Id, Observed>,
}
impl Policy {
    fn definition(&self, route: &Route, actor: Actor, now: i64) -> Result<Definition> {
        let counters = route
            .goals
            .iter()
            .map(|g| {
                Ok(Counter {
                    kind: self.facts.get(&g.kind).ok_or(Error::Unit)?.id,
                    subject: g.subject,
                    target: g.target,
                })
            })
            .collect::<Result<_>>()?;
        Ok(Definition {
            holder: actor,
            scope: Id(actor.into()),
            require: route.require,
            counters,
            expires_us: now.checked_add(route.window_us).ok_or(Error::Clock)?,
        })
    }
}
impl Desk {
    fn new(policy: Policy, epoch_us: i64) -> Result<Self> {
        let kinds: BTreeMap<_, _> = policy
            .facts
            .iter()
            .map(|(symbol, f)| {
                let (symbol, max) = (symbol.clone(), f.max);
                (f.id, Kind { symbol, max })
            })
            .collect();
        if kinds.len() != policy.facts.len() {
            return Err(Error::Conflict);
        }
        let objectives = Objectives::new(epoch_us, kinds)?;
        // Refuse unusable policy now, not when a player enrolls.
        for route in policy.routes.values() {
            let definition = policy.definition(route, 1, epoch_us)?;
            objectives.clone().open(Id(1), definition)?;
        }
        if policy.items.values().any(|routes| {
            routes.is_empty() || routes.iter().any(|r| !policy.routes.contains_key(r))
        }) {
            return Err(Error::Unknown);
        }
        Ok(Self {
            policy,
            epoch_us,
            objectives,
            missions: BTreeMap::new(),
            grants: BTreeMap::new(),
            events: BTreeMap::new(),
        })
    }
    fn holder(&self, id: Id) -> Option<Actor> {
        Some(self.objectives.get(id).ok()?.definition.holder)
    }
    /// The one decision about a candidate copy. The host saves it with the reply.
    fn apply(&mut self, input: &Input) -> Result<Reply> {
        let mut next = self.clone();
        let reply = match input {
            Input::Client { actor, request } => next.client(*actor, request)?,
            Input::Observe { through_us, events } => next.observe(*through_us, events)?,
            Input::Redeem(receipt) => next.redeem(receipt),
            Input::Revoke { actor, route } => next.revoke(*actor, route),
        };
        next.validate()?;
        *self = next;
        Ok(reply)
    }
    fn client(&mut self, actor: Actor, request: &Request) -> Result<Reply> {
        match request {
            Request::Enroll { route: name } => {
                let Some(route) = self.policy.routes.get(name) else {
                    return Ok(Reply::Unknown);
                };
                for (&id, _) in self.missions.iter().filter(|(_, r)| *r == name) {
                    if self.holder(id) != Some(actor) {
                        continue;
                    }
                    match self.objectives.get(id)?.status {
                        Status::Completed(_) if self.grants.get(&id) == Some(&false) => {
                            return Ok(Reply::Barred);
                        }
                        Status::Completed(_) | Status::Active => return Ok(Reply::AlreadyEnrolled),
                        Status::Expired | Status::Cancelled { .. } => (),
                    }
                }
                let definition = self
                    .policy
                    .definition(route, actor, self.objectives.now())?;
                // Closed objectives are retained, so this never repeats.
                let id = Id(self.missions.len() as u64 + 1);
                self.objectives.open(id, definition)?;
                self.missions.insert(id, name.clone());
                Ok(Reply::Enrolled)
            }
            Request::Access { item } => {
                let Some(routes) = self.policy.items.get(item) else {
                    return Ok(Reply::Unknown);
                };
                let allowed = self.grants.iter().any(|(id, &stands)| {
                    stands && self.holder(*id) == Some(actor) && routes.contains(&self.missions[id])
                });
                Ok(if allowed {
                    Reply::Allowed
                } else {
                    Reply::Denied
                })
            }
        }
    }
    fn observe(&mut self, through_us: i64, events: &[Observed]) -> Result<Reply> {
        for e in events {
            if self
                .events
                .insert(e.id, e.clone())
                .is_some_and(|old| old != *e)
            {
                return Err(Error::Conflict);
            }
        }
        let at = |after: i64| self.epoch_us.checked_add(after).ok_or(Error::Clock);
        let facts = events
            .iter()
            .map(|e| {
                Ok(Fact {
                    id: e.id,
                    scope: Id(e.actor.into()),
                    kind: self.policy.facts.get(&e.kind).ok_or(Error::Unit)?.id,
                    subject: e.subject,
                    at_us: at(e.after_us)?,
                    amount: e.amount,
                })
            })
            .collect::<Result<Vec<_>>>()?;
        let report = self.objectives.commit(at(through_us)?, &facts)?;
        let mut awards = vec![];
        for receipt in &report.receipts {
            if let Reply::Granted(new) = self.redeem(receipt) {
                awards.extend(new);
            }
        }
        Ok(Reply::Granted(awards))
    }
    /// Only a receipt that the evaluator itself retains is worth anything.
    fn redeem(&mut self, receipt: &Receipt) -> Reply {
        if self.objectives.receipt(receipt.objective) != Ok(Some(receipt)) {
            return Reply::Forged;
        }
        if self.grants.contains_key(&receipt.objective) {
            return Reply::Duplicate;
        }
        self.grants.insert(receipt.objective, true);
        Reply::Granted(vec![Award {
            actor: receipt.holder,
            route: self.missions[&receipt.objective].clone(),
        }])
    }
    fn revoke(&mut self, actor: Actor, route: &str) -> Reply {
        let objectives = &self.objectives;
        let held = self.grants.iter_mut().find(|(id, stands)| {
            **stands
                && self.missions[*id] == route
                && objectives
                    .get(**id)
                    .is_ok_and(|o| o.definition.holder == actor)
        });
        match held {
            Some((_, stands)) => {
                *stands = false;
                Reply::Revoked
            }
            None => Reply::NotHeld,
        }
    }
    /// Every grant has a receipt and every receipt has been redeemed.
    fn validate(&self) -> Result<()> {
        self.objectives.validate()?;
        let entries = self.objectives.entries();
        let earned = entries
            .iter()
            .filter(|(_, o)| matches!(o.status, Status::Completed(_)))
            .map(|(id, _)| id);
        if !self.missions.keys().eq(entries.keys())
            || self
                .missions
                .values()
                .any(|r| !self.policy.routes.contains_key(r))
            || !self.grants.keys().eq(earned)
        {
            return Err(Error::State);
        }
        Ok(())
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
enum Step {
    Do { input: Input, expect: Reply },
    Restart,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Scenario {
    #[serde(with = "instant")]
    epoch_us: i64,
    policy: Policy,
    steps: Vec<Step>,
}
/// Everything a host must save together.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Saved {
    desk: Desk,
    journal: Vec<Input>,
}
impl Saved {
    /// Decode a save, then rebuild it from its journal and require equality.
    fn restart(&self, scenario: &Scenario) -> std::result::Result<Self, String> {
        let bytes = bincode::serialize(self).map_err(|e| e.to_string())?;
        let saved: Self = bincode::deserialize(&bytes).map_err(|e| e.to_string())?;
        saved.desk.validate().map_err(|e| e.to_string())?;
        let mut replay =
            Desk::new(scenario.policy.clone(), scenario.epoch_us).map_err(|e| e.to_string())?;
        for input in &saved.journal {
            replay.apply(input).map_err(|e| e.to_string())?;
        }
        if replay != saved.desk {
            return Err("replay differs from the saved state".into());
        }
        Ok(saved)
    }
}
fn run(scenario: &Scenario) -> std::result::Result<(Saved, usize), String> {
    let mut saved = Saved {
        desk: Desk::new(scenario.policy.clone(), scenario.epoch_us).map_err(|e| e.to_string())?,
        journal: vec![],
    };
    let mut restarts = 0;
    for (i, step) in scenario.steps.iter().enumerate() {
        match step {
            Step::Restart => {
                saved = saved.restart(scenario)?;
                restarts += 1;
            }
            Step::Do { input, expect } => {
                let reply = saved
                    .desk
                    .apply(input)
                    .map_err(|e| format!("step {i}: {e}"))?;
                if &reply != expect {
                    return Err(format!("step {i}: expected {expect:?}, received {reply:?}"));
                }
                saved.journal.push(input.clone());
            }
        }
    }
    Ok((saved, restarts))
}
fn main() -> std::result::Result<(), Box<dyn std::error::Error>> {
    let text = match std::env::args_os().nth(1) {
        Some(path) => std::fs::read_to_string(path)?,
        None => include_str!("../../../examples/sponsorship/scenario.json").into(),
    };
    let scenario: Scenario = serde_json::from_str(&text)?;
    let (saved, restarts) = run(&scenario)?;
    let desk = &saved.desk;
    let grants: Vec<_> = desk
        .grants
        .iter()
        .map(|(id, stands)| {
            let receipt = desk.objectives.receipt(*id).ok().flatten();
            serde_json::json!({"route": desk.missions[id], "stands": stands, "receipt": receipt})
        })
        .collect();
    let report = serde_json::json!({
        "steps": scenario.steps.len(), "restarts_replayed": restarts, "grants": grants,
    });
    println!("{}", serde_json::to_string_pretty(&report)?);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scenario() -> Scenario {
        serde_json::from_str(include_str!("../../../examples/sponsorship/scenario.json")).unwrap()
    }
    fn desk() -> Desk {
        Desk::new(scenario().policy, scenario().epoch_us).unwrap()
    }
    fn client(actor: Actor, request: Request) -> Input {
        Input::Client { actor, request }
    }
    fn enroll(d: &mut Desk, actor: Actor, route: &str) -> Reply {
        let route = route.into();
        d.apply(&client(actor, Request::Enroll { route })).unwrap()
    }
    fn access(d: &mut Desk, actor: Actor) -> Reply {
        let item = "expedition-hull".into();
        d.apply(&client(actor, Request::Access { item })).unwrap()
    }
    fn events(route: &str, actor: Actor) -> Vec<Observed> {
        let event = |id, kind: &str, subject, amount| Observed {
            id: Id(id),
            actor,
            kind: kind.into(),
            subject: Some(Id(subject)),
            after_us: 5,
            amount,
        };
        match route {
            "survey" => vec![event(1, "scan", 501, 2), event(2, "scan", 502, 1)],
            _ => vec![event(3, "beacon", 601, 1)],
        }
    }
    fn earn(d: &mut Desk, route: &str) -> Receipt {
        assert_eq!(enroll(d, 7, route), Reply::Enrolled);
        let events = events(route, 7);
        let through_us = 10;
        let reply = d.apply(&Input::Observe { through_us, events }).unwrap();
        let route = route.to_string();
        assert_eq!(reply, Reply::Granted(vec![Award { actor: 7, route }]));
        d.objectives.receipt(Id(1)).unwrap().unwrap().clone()
    }

    #[test]
    fn supplied_scenario_matches_and_survives_a_restart_after_every_step() {
        let base = scenario();
        let (want, restarts) = run(&base).unwrap();
        assert!(restarts > 0);
        let mut every = base.clone();
        every.steps = base
            .steps
            .iter()
            .flat_map(|s| [s.clone(), Step::Restart])
            .collect();
        assert_eq!(run(&every).unwrap().0, want);
        // A crash before the save: the lost step runs again from the old state.
        let mut retried = desk();
        for input in &want.journal {
            let mut lost = retried.clone();
            let first = lost.apply(input).unwrap();
            assert_eq!(retried.apply(input).unwrap(), first);
        }
        assert_eq!(retried, want.desk);
    }
    #[test]
    fn either_route_alone_is_enough_and_a_receipt_pays_once() {
        for route in ["survey", "recovery"] {
            let mut d = desk();
            assert_eq!(access(&mut d, 7), Reply::Denied);
            let receipt = earn(&mut d, route);
            assert_eq!(access(&mut d, 7), Reply::Allowed);
            assert_eq!(access(&mut d, 8), Reply::Denied);
            let before = d.clone();
            let again = Input::Redeem(receipt.clone());
            assert_eq!(d.apply(&again).unwrap(), Reply::Duplicate);
            assert_eq!(d, before);
            let revoke = Input::Revoke {
                actor: 7,
                route: route.into(),
            };
            assert_eq!(d.apply(&revoke).unwrap(), Reply::Revoked);
            assert_eq!(d.apply(&revoke).unwrap(), Reply::NotHeld);
            assert_eq!(d.apply(&again).unwrap(), Reply::Duplicate);
            assert_eq!(access(&mut d, 7), Reply::Denied);
            assert_eq!(enroll(&mut d, 7, route), Reply::Barred);
        }
    }
    #[test]
    fn revocation_withdraws_only_the_named_actor_and_route() {
        let mut d = desk();
        for (actor, route) in [(7, "survey"), (7, "recovery"), (8, "survey")] {
            assert_eq!(enroll(&mut d, actor, route), Reply::Enrolled);
        }
        let mut all = events("survey", 7);
        all.extend(events("recovery", 7));
        all.extend(events("survey", 8).into_iter().map(|mut e| {
            e.id.0 += 10;
            e
        }));
        let input = Input::Observe {
            through_us: 10,
            events: all,
        };
        assert!(matches!(d.apply(&input), Ok(Reply::Granted(a)) if a.len() == 3));
        let revoke = |d: &mut Desk, actor, route: &str| {
            let route = route.into();
            d.apply(&Input::Revoke { actor, route }).unwrap()
        };
        let stands = |d: &Desk| d.grants.values().copied().collect::<Vec<_>>();
        // Actor 7 opened first, so a match on route alone would find actor 7.
        assert_eq!(revoke(&mut d, 8, "survey"), Reply::Revoked);
        assert_eq!(stands(&d), [true, true, false]);
        assert_eq!(access(&mut d, 8), Reply::Denied);
        // The survey opened first, so a match on actor alone would find the survey.
        assert_eq!(revoke(&mut d, 7, "recovery"), Reply::Revoked);
        assert_eq!(stands(&d), [true, false, false]);
        assert_eq!(access(&mut d, 7), Reply::Allowed);
        // Nothing left to withdraw under these names, although a grant stands.
        assert_eq!(revoke(&mut d, 8, "survey"), Reply::NotHeld);
        assert_eq!(revoke(&mut d, 7, "recovery"), Reply::NotHeld);
        assert_eq!(stands(&d), [true, false, false]);
    }
    #[test]
    fn players_share_one_limit_on_active_enrollments() {
        let mut d = desk();
        for actor in 1..=128 {
            assert_eq!(enroll(&mut d, actor, "survey"), Reply::Enrolled);
        }
        let before = d.clone();
        let route = "survey".to_string();
        let late = client(129, Request::Enroll { route });
        assert_eq!(d.apply(&late), Err(Error::Limit));
        assert_eq!(d, before);
        // Players already in are unaffected.
        assert_eq!(enroll(&mut d, 1, "survey"), Reply::AlreadyEnrolled);
        // One completion frees one place.
        let events = events("survey", 1);
        let through_us = 10;
        d.apply(&Input::Observe { through_us, events }).unwrap();
        assert_eq!(access(&mut d, 1), Reply::Allowed);
        assert_eq!(d.apply(&late), Ok(Reply::Enrolled));
        let late = client(
            130,
            Request::Enroll {
                route: "survey".into(),
            },
        );
        assert_eq!(d.apply(&late), Err(Error::Limit));
        // So does expiry, once the authority commits a cut that reaches it.
        let through_us = scenario().policy.routes["survey"].window_us;
        let events = vec![];
        d.apply(&Input::Observe { through_us, events }).unwrap();
        assert_eq!(d.apply(&late), Ok(Reply::Enrolled));
    }
    #[test]
    fn altered_receipts_and_client_grants_are_refused() {
        let mut d = desk();
        let receipt = earn(&mut d, "survey");
        assert_eq!(enroll(&mut d, 8, "survey"), Reply::Enrolled);
        let before = d.clone();
        let edits: [fn(&mut Receipt); 6] = [
            |r| r.holder = 8,
            |r| r.serial += 1,
            |r| r.objective = Id(2),
            |r| r.objective = Id(99),
            |r| r.fact = Id(77),
            |r| r.at_us += 1,
        ];
        for edit in edits {
            let mut forged = receipt.clone();
            edit(&mut forged);
            assert_eq!(d.apply(&Input::Redeem(forged)).unwrap(), Reply::Forged);
            assert_eq!(d, before);
        }
        // The client's own vocabulary has no way to say these.
        for text in [
            r#"{"Grant":{"item":"expedition-hull"}}"#,
            r#"{"Redeem":{"serial":1}}"#,
            r#"{"Revoke":{"actor":7,"route":"survey"}}"#,
            r#"{"Access":{"item":"expedition-hull","granted":true}}"#,
        ] {
            assert!(serde_json::from_str::<Request>(text).is_err(), "{text}");
        }
    }
    #[test]
    fn tampered_saves_bad_events_and_bad_policy_are_refused() {
        let mut d = desk();
        assert_eq!(enroll(&mut d, 7, "survey"), Reply::Enrolled);
        let mut granted = d.clone();
        granted.grants.insert(Id(1), true);
        assert_eq!(granted.validate(), Err(Error::State));
        let before = d.clone();
        let mut bad = events("survey", 7);
        bad[1].kind = "rumor".into();
        let input = Input::Observe {
            through_us: 10,
            events: bad,
        };
        assert_eq!(d.apply(&input), Err(Error::Unit));
        assert_eq!(d, before);
        // A journal that does not explain the save is refused too.
        let forged = Saved {
            desk: before,
            journal: vec![],
        };
        assert!(forged.restart(&scenario()).is_err());

        type Edit = fn(&mut Policy);
        let edits: [(Edit, Error); 4] = [
            (
                |p| p.items.get_mut("expedition-hull").unwrap().clear(),
                Error::Unknown,
            ),
            (|p| p.routes.retain(|k, _| k != "survey"), Error::Unknown),
            (|p| p.facts.retain(|k, _| k != "scan"), Error::Unit),
            (
                |p| p.routes.get_mut("survey").unwrap().window_us = 0,
                Error::Clock,
            ),
        ];
        for (edit, error) in edits {
            let mut p = scenario().policy;
            edit(&mut p);
            assert_eq!(Desk::new(p, 0).err(), Some(error));
        }
    }
    #[test]
    fn an_event_resent_with_a_new_time_is_refused() {
        let mut d = desk();
        assert_eq!(enroll(&mut d, 7, "survey"), Reply::Enrolled);
        let mut events = events("survey", 7);
        events[0].amount = 1;
        let observe = |d: &mut Desk, through_us, events: &[Observed]| {
            let events = events.to_vec();
            d.apply(&Input::Observe { through_us, events })
        };
        let none = Ok(Reply::Granted(vec![]));
        assert_eq!(observe(&mut d, 10, &events), none);
        // The same event is harmless. Moved to a later time it would finish the survey.
        assert_eq!(observe(&mut d, 20, &events), none);
        let before = d.clone();
        events[0].after_us = 25;
        assert_eq!(observe(&mut d, 30, &events[..1]), Err(Error::Conflict));
        assert_eq!(d, before);
        assert_eq!(access(&mut d, 7), Reply::Denied);
    }
    #[test]
    fn policy_is_data() {
        // Recovery stops authorizing the hull. No code changes.
        let mut p = scenario().policy;
        p.items
            .get_mut("expedition-hull")
            .unwrap()
            .remove("recovery");
        let mut d = Desk::new(p, 0).unwrap();
        earn(&mut d, "recovery");
        assert_eq!(access(&mut d, 7), Reply::Denied);
    }
}
