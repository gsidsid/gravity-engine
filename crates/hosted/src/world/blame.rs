//! Runs a tick without whatever breaks it, and finds out whose fault that was.
//!
//! Only the pilot who caused a failure may notice it. So everything that a pilot started
//! is removed together, and nothing of another pilot goes before that pilot is found.
//! The search has a limit. Beyond it others lose something too, but they need not wait.
use super::*;

/// Actions and stops that one tick may run.
pub(super) const BUDGET: usize = 4096;
/// What the runtime says when a tick needs more.
const EXHAUSTED: &str = "step budget exhausted";
/// Actions that one pilot may run in a tick.
pub(super) const STEPS: usize = 1024;
/// Attempts in one tick after which everything still suspected is removed together. An
/// error that names an action costs one. Without a name, a search for one pilot of 256
/// takes at most twelve, and is always finished.
const TRIALS: u32 = 24;
/// Instants to search one by one for a failure that is no pilot's.
const SEARCH: u32 = 32;
/// Failing actions of one pilot in a tick before all that are due are dropped.
const FAILURES: u32 = 2;

/// What a pilot has in a tick: new orders, and actions that earlier orders left.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Part {
    Orders,
    Actions,
}
/// Everything that happened in a tick because of a pilot, by the action that did it. The
/// number is the place of the order, if it was one of this tick's.
type Led = BTreeMap<Id, (Actor, Option<usize>)>;
/// How many actions of each pilot ran, from new orders and from waiting actions.
type Steps = BTreeMap<Actor, [usize; 2]>;

struct Attempt {
    /// The numbers of the orders, when they got that far.
    ids: Vec<Id>,
    result: Result<Machine, String>,
}
/// Whose things to remove so that the tick can run.
struct Suspects {
    actors: Vec<Actor>,
    parts: Vec<Part>,
    /// The pilot who caused it, if known.
    found: Option<Actor>,
}
impl Suspects {
    fn found(actor: Actor, parts: Vec<Part>) -> Self {
        Self {
            actors: vec![actor],
            parts,
            found: Some(actor),
        }
    }
}
/// What is known so far about a tick that fails.
#[derive(Default)]
struct Trial {
    dropped: BTreeSet<Id>,
    count: u32,
    /// The tick runs without the pilots.
    sound: bool,
    failures: BTreeMap<Actor, u32>,
    /// Failing actions that are no pilot's.
    others: u32,
}
/// A waiting action that an order led to.
struct Owned {
    id: Id,
    actor: Actor,
    /// Queued in this tick, by the order at this position if it was one of this tick's.
    new: bool,
    order: Option<usize>,
}

impl<P: Plugins> World<P> {
    /// One attempt at the whole tick. A failure leaves nothing behind.
    fn attempt(&self, dropped: &BTreeSet<Id>, orders: &[Waiting], at: i64) -> Attempt {
        let mut ids = vec![];
        let result = guard(|| {
            let mut machine = self.machine()?;
            if !dropped.is_empty() {
                machine.revoke_all(dropped.iter().copied())?;
            }
            if !orders.is_empty() {
                let batch = orders.iter().map(|o| o.input.clone()).collect();
                ids = machine.submit_all(batch)?;
            }
            machine.advance(at, BUDGET)?;
            Ok(machine)
        });
        Attempt { ids, result }
    }
    /// Actions that were already waiting and are due by `at`.
    fn due(&self, at: i64) -> impl Iterator<Item = &gravity_composition::Edge> {
        self.image.time.pending().take_while(move |e| e.at <= at)
    }
    /// The due actions of the pilots that `whose` accepts.
    fn owned(&self, at: i64, whose: impl Fn(Actor) -> bool) -> impl Iterator<Item = Id> {
        let due = self.due(at).map(|e| e.id);
        due.filter(move |id| self.owners.get(id).is_some_and(|actor| whose(*actor)))
    }
    /// An attempt with only some of what the pilots have. Returns how much of it ran.
    fn only(
        &self,
        trial: &mut Trial,
        at: i64,
        keep: impl Fn(Actor, Part) -> bool,
    ) -> Option<Steps> {
        trial.count += 1;
        let mut orders = self.orders.clone();
        orders.retain(|o| keep(o.actor, Part::Orders));
        let mut dropped = trial.dropped.clone();
        dropped.extend(self.owned(at, |actor| !keep(actor, Part::Actions)));
        let Attempt { ids, result } = self.attempt(&dropped, &orders, at);
        let machine = result.ok()?;
        Some(self.steps(&machine, &self.led(&machine, &ids, &orders)))
    }
    /// The first instant that fails without the pilots.
    fn broken(&self, dropped: &BTreeSet<Id>, at: i64) -> Option<i64> {
        let mut machine = self.machine().ok()?;
        let pilots = self.owned(at, |_| true);
        machine
            .revoke_all(dropped.iter().copied().chain(pilots))
            .ok()?;
        for _ in 0..SEARCH {
            if machine.time().now() == at {
                return None;
            }
            let next = machine.time().next_boundary(at);
            if guard(|| machine.advance(next, BUDGET)).is_err() {
                return Some(next);
            }
        }
        Some(at)
    }
    /// Runs the tick without whatever breaks it. An order that fails is refused, and an
    /// action that an earlier order left behind is dropped. Only plugins that fail with
    /// nothing to do stop the world, because no input can be blamed for that.
    pub(super) fn tick(
        &mut self,
        at: i64,
        refused: &mut Vec<Refused>,
    ) -> Result<(Machine, Vec<Id>), String> {
        let mut trial = Trial::default();
        loop {
            trial.count += 1;
            let Attempt { ids, result } = self.attempt(&trial.dropped, &self.orders, at);
            let error = match result {
                Ok(mut machine) => {
                    let led = self.led(&machine, &ids, &self.orders);
                    let steps = self.steps(&machine, &led);
                    let busy = steps.iter().find(|(_, n)| n[0] + n[1] > STEPS);
                    if let Some((actor, n)) = busy {
                        let error = format!("more than {STEPS} actions in a tick");
                        let found = Suspects::found(*actor, vec![heavier(n)]);
                        self.remove(&mut trial, &found, at, refused, &error);
                        continue;
                    }
                    let waiting = self.waiting(&machine, &led);
                    let (orders, actions) = excess(&waiting, machine.time().pending().count());
                    if !orders.is_empty() {
                        self.limit(&orders, at, refused);
                        continue;
                    }
                    if !actions.is_empty() {
                        tracing::warn!("dropped {} actions over the limit", actions.len());
                        machine.revoke_all(actions.iter().copied())?;
                    }
                    let kept = waiting.into_iter().filter(|w| !actions.contains(&w.id));
                    self.owners = kept.map(|w| (w.id, w.actor)).collect();
                    return Ok((machine, ids));
                }
                Err(error) => error,
            };
            let named = |kind: &str, id: Id, at: i64| {
                error.starts_with(&format!("{kind} action {} at {at}: ", id.0))
            };
            let mut orders = self.orders.iter().zip(&ids);
            let order = orders.find(|(o, id)| named(&o.input.operation, **id, at));
            if let Some(actor) = order.map(|(o, _)| o.actor) {
                let suspects = self.meant(&trial, actor, Part::Orders, at);
                self.remove(&mut trial, &suspects, at, refused, &error);
                continue;
            }
            let action = self.due(at).find(|e| named(&e.kind, e.id, e.at));
            if let Some(id) = action.map(|e| e.id) {
                let Some(actor) = self.owners.get(&id).copied() else {
                    trial.others += 1;
                    if trial.others >= TRIALS {
                        self.drop_others(&mut trial, None, at, &error)?;
                    } else {
                        tracing::warn!("dropped a waiting action: {error}");
                        trial.dropped.insert(id);
                    }
                    // Only what pilots cause may use up the trials.
                    trial.count -= 1;
                    continue;
                };
                let failures = trial.failures.entry(actor).or_default();
                *failures += 1;
                if *failures < FAILURES && trial.count < TRIALS {
                    tracing::warn!("dropped a waiting action of pilot {actor}: {error}");
                    trial.dropped.insert(id);
                    self.cool([actor].into_iter(), at);
                    continue;
                }
                let suspects = self.meant(&trial, actor, Part::Actions, at);
                self.remove(&mut trial, &suspects, at, refused, &error);
                continue;
            }
            // Nobody is named: a follow-up in the same tick, a plugin's own system, a
            // broken link, a panic, or too much to do.
            match self.search(&mut trial, at, &error) {
                Some(suspects) => self.remove(&mut trial, &suspects, at, refused, &error),
                None => {
                    let instant = self.broken(&trial.dropped, at).unwrap_or(at);
                    self.drop_others(&mut trial, Some(instant), at, &error)?;
                }
            }
        }
    }
    /// The pilot who was found, or everyone once there were too many.
    fn meant(&self, trial: &Trial, actor: Actor, part: Part, at: i64) -> Suspects {
        let mut found = Suspects::found(actor, vec![part]);
        if trial.count > TRIALS {
            found.actors = self.pilots(trial, at);
        }
        found
    }
    fn pilots(&self, trial: &Trial, at: i64) -> Vec<Actor> {
        let due = self.owned(at, |_| true);
        let due = due.filter(|id| !trial.dropped.contains(id));
        let mut all: BTreeSet<Actor> = due.map(|id| self.owners[&id]).collect();
        all.extend(self.orders.iter().map(|o| o.actor));
        all.into_iter().collect()
    }
    /// Finds the pilot without whom the tick runs, or `None` if it fails without any.
    fn search(&self, trial: &mut Trial, at: i64, error: &str) -> Option<Suspects> {
        let all = self.pilots(trial, at);
        if all.is_empty() {
            return None;
        }
        if trial.count > TRIALS {
            // An order can be sent again, so those go first.
            let part = if self.orders.is_empty() {
                Part::Actions
            } else {
                Part::Orders
            };
            return Some(Suspects {
                actors: all,
                parts: vec![part],
                found: None,
            });
        }
        let mut steps = Steps::new();
        if !trial.sound {
            self.only(trial, at, |_, _| false)?;
            trial.sound = true;
        }
        // The tick runs with the first `good` pilots and fails with the first `bad`.
        let (mut good, mut bad) = (0, all.len());
        while bad - good > 1 {
            let half = good.midpoint(bad);
            match self.only(trial, at, |actor, _| actor < all[half]) {
                Some(ran) => (good, steps) = (half, ran),
                None => bad = half,
            }
        }
        let last = all[good];
        if error == EXHAUSTED && self.only(trial, at, |actor, _| actor == last).is_some() {
            // Together they do too much, so it is whoever does most.
            steps.extend(self.only(trial, at, |actor, _| actor == last)?);
            let most = steps.iter().max_by_key(|(_, n)| n[0] + n[1]);
            return most.map(|(actor, n)| Suspects::found(*actor, vec![heavier(n)]));
        }
        let orders = self.orders.iter().any(|o| o.actor == last);
        let mut due = self.owned(at, |actor| actor == last);
        let parts = match (orders, due.any(|id| !trial.dropped.contains(&id))) {
            (true, false) => vec![Part::Orders],
            (false, _) => vec![Part::Actions],
            (true, true) => {
                let mut runs_with = |part: Part| {
                    let keep = |actor, p| actor < last || actor == last && p == part;
                    self.only(trial, at, keep).is_some()
                };
                if runs_with(Part::Actions) {
                    vec![Part::Orders]
                } else if runs_with(Part::Orders) {
                    vec![Part::Actions]
                } else {
                    vec![Part::Orders, Part::Actions]
                }
            }
        };
        Some(Suspects::found(last, parts))
    }
    /// Removes parts of what the suspects have in this tick. Only a pilot who was found
    /// has to wait. The others can send their orders again in the next tick.
    fn remove(
        &mut self,
        trial: &mut Trial,
        suspects: &Suspects,
        at: i64,
        refused: &mut Vec<Refused>,
        error: &str,
    ) {
        let Suspects {
            actors,
            parts,
            found,
        } = suspects;
        self.cool(found.iter().copied(), at);
        if parts.contains(&Part::Actions) {
            let due: Vec<Id> = self.owned(at, |actor| actors.contains(&actor)).collect();
            tracing::warn!("dropped the due actions of pilots {actors:?}: {error}");
            trial.dropped.extend(due);
        }
        if parts.contains(&Part::Orders) {
            self.refuse(actors, refused, error);
        }
    }
    /// Drops due actions that are no pilot's, those of one instant if that is enough.
    fn drop_others(
        &self,
        trial: &mut Trial,
        instant: Option<i64>,
        at: i64,
        error: &str,
    ) -> Result<(), String> {
        let count = trial.dropped.len();
        let others = || self.due(at).filter(|e| !self.owners.contains_key(&e.id));
        let first = others().filter(|e| instant.is_none_or(|i| e.at == i));
        trial.dropped.extend(first.map(|e| e.id));
        if trial.dropped.len() == count {
            // A follow-up of an earlier instant can fail later in the same tick.
            trial.dropped.extend(others().map(|e| e.id));
        }
        let instant = instant.unwrap_or(at);
        if trial.dropped.len() == count {
            return Err(format!("the plugins cannot run past {instant}: {error}"));
        }
        tracing::warn!("dropped the actions waiting for {instant}: {error}");
        Ok(())
    }
    /// Who caused what. An action belongs to the pilot whose order led to it, through any
    /// number of steps. One that a plugin's own system or the start file queued belongs
    /// to nobody.
    fn led(&self, machine: &Machine, ids: &[Id], orders: &[Waiting]) -> Led {
        let earlier = self.owners.iter().map(|(id, actor)| (*id, (*actor, None)));
        let mut led: Led = earlier.collect();
        let orders = ids.iter().zip(orders).enumerate();
        led.extend(orders.map(|(n, (id, order))| (*id, (order.actor, Some(n)))));
        // An action has a higher number than the one that queued it.
        for (id, by) in machine.queued() {
            if let Some(from) = led.get(by).copied() {
                led.insert(*id, from);
            }
        }
        led
    }
    fn steps(&self, machine: &Machine, led: &Led) -> Steps {
        let earlier = self.image.time.facts().len();
        let mut steps = Steps::new();
        for fact in &machine.time().facts()[earlier..] {
            if let Some((actor, order)) = led.get(&fact.cause) {
                steps.entry(*actor).or_default()[usize::from(order.is_none())] += 1;
            }
        }
        steps
    }
    /// The actions that pilots have waiting after a tick.
    fn waiting(&self, machine: &Machine, led: &Led) -> Vec<Owned> {
        let pending = machine.time().pending().map(|e| e.id);
        let owned = pending.filter_map(|id| {
            let (actor, order) = *led.get(&id)?;
            let new = !self.owners.contains_key(&id);
            Some(Owned {
                id,
                actor,
                new,
                order,
            })
        });
        owned.collect()
    }
    pub(super) fn refuse(&mut self, actors: &[Actor], refused: &mut Vec<Refused>, error: &str) {
        if !actors.is_empty() {
            tracing::debug!("refused the orders of pilots {actors:?}: {error}");
        }
        let (bad, good): (Vec<_>, _) = std::mem::take(&mut self.orders)
            .into_iter()
            .partition(|o| actors.contains(&o.actor));
        self.orders = good;
        refused.extend(bad.into_iter().map(|order| (order, "REFUSED")));
    }
}
fn heavier(steps: &[usize; 2]) -> Part {
    if steps[0] >= steps[1] {
        Part::Orders
    } else {
        Part::Actions
    }
}
/// What exceeds the limits, newest first: orders of this tick, or if there are none to
/// blame, actions that an earlier action of the same pilot has just queued.
fn excess(waiting: &[Owned], mut total: usize) -> (BTreeSet<usize>, BTreeSet<Id>) {
    let mut own: BTreeMap<Actor, usize> = BTreeMap::new();
    let mut left: BTreeMap<usize, usize> = BTreeMap::new();
    for w in waiting {
        *own.entry(w.actor).or_default() += 1;
        if let Some(order) = w.order {
            *left.entry(order).or_default() += 1;
        }
    }
    let over = |own: usize, total: usize| own > WAITING || total > CROWDED && own > SHARE;
    let mut new: Vec<&Owned> = waiting.iter().filter(|w| w.new).collect();
    new.sort_by_key(|w| std::cmp::Reverse((w.order, w.id)));
    let (mut orders, mut actions) = (BTreeSet::new(), BTreeSet::new());
    for w in new {
        let mine = own.get_mut(&w.actor).expect("counted above");
        if w.order.is_some_and(|n| orders.contains(&n)) || !over(*mine, total) {
            continue;
        }
        let gone = w.order.map_or(1, |n| left[&n]);
        *mine -= gone;
        total -= gone;
        match w.order {
            Some(n) => orders.insert(n),
            None => actions.insert(w.id),
        };
    }
    (orders, actions)
}
