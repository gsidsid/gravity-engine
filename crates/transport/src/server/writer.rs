//! A print must not end the world, so every line goes through [`notice`].
#![deny(clippy::print_stdout, clippy::print_stderr)]
use super::*;
use gravity_authority::MAX_INPUTS;
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::io::Write;
/// Prints one line for the operator. `println!` panics once nobody reads the output any
/// more, for example after a supervisor is gone. The world runs on without its lines.
fn notice(line: &Value) {
    let _ = writeln!(std::io::stdout(), "{line}");
}
#[derive(Default)]
struct Interval {
    sim: Vec<u64>,
    sql: Vec<u64>,
    lag: Vec<u64>,
    queue: Vec<u64>,
    checkpoints: Vec<u64>,
    retries: u64,
    commands: u64,
    samples: u64,
    events: u64,
    packed: u64,
    pack_us: Vec<u64>,
    delivered: u64,
    slowed_us: u64,
    peak_leases: usize,
    peak_queued: usize,
    peak_history: usize,
    peak_listeners: usize,
}
fn dist(samples: &mut [u64]) -> Value {
    if samples.is_empty() {
        return Value::Null;
    }
    samples.sort_unstable();
    let p = |n: usize| samples[(samples.len() * n).div_ceil(100) - 1];
    json!({"n":samples.len(),"p50":p(50),"p95":p(95),"p99":p(99),"max":p(100)})
}
impl Interval {
    fn report(&mut self, tick: u64, sessions: usize, metrics: &Counters) {
        let take = |v: &AtomicU64| v.swap(0, Ordering::Relaxed);
        let report = json!({
            "tick":tick,"sessions":sessions,"simulation_us":dist(&mut self.sim),
            "sql_us":dist(&mut self.sql),"lag_us":dist(&mut self.lag),"slowed_us":self.slowed_us,"queue_us":dist(&mut self.queue),
            "checkpoint_us":dist(&mut self.checkpoints),"bytes":take(&metrics.bytes),
            "frames":take(&metrics.frames),"keyframes":take(&metrics.keys),"event_bytes":take(&metrics.event_bytes),"sent_events":take(&metrics.sent_events), "pack_us":dist(&mut self.pack_us),"max_pending":take(&metrics.peak_pending),"omitted":take(&metrics.omitted),
            "joins":take(&metrics.joins),"closed":take(&metrics.closed),"rejected":take(&metrics.rejected),
            "retries":self.retries,"commands":self.commands,"samples":self.samples,"events":self.events,
            "packed":self.packed,"delivered":self.delivered,
            "bounded":{"leases":self.peak_leases,"inbound":self.peak_queued,
                "recent_events":self.peak_history,"subscribers":self.peak_listeners},
        });
        notice(&report);
        *self = Self::default();
    }
}
/// How late the world may run before slow steps move its clock.
const LATE: Duration = Duration::from_millis(100);
/// The most that steps may add to the lateness that pauses excuse. Without a limit, a
/// crowd and a database that is often slow would add up until the world stops.
const STEPS: Duration = Duration::from_millis(50);
/// Tells steps that take too long from pauses of the host or the database.
///
/// A crowd of touching ships can make every step longer than its tick. Stopping
/// would not help, because the same crowd is there after a restart. So the world
/// runs slowly instead: every tick is still computed and committed in order, and
/// only the wall clock each one is due at moves. Pauses still count as lag, and the
/// world catches up after them. A pause inside a step can't be told from a slow step.
struct Pace {
    /// How much of the lateness comes from pauses.
    pause: Duration,
    /// Time of the steps next to long pauses, at most [`STEPS`]. They delay the world
    /// too, but only for as long as it takes to catch up.
    steps: Duration,
    tick: Duration,
    /// Time given to slow steps since the last report.
    given: Duration,
    /// The last tick that needed more time, while the world is slow.
    slow: Option<u64>,
    /// The mean time between two ticks lately, in seconds.
    mean: f64,
}
impl Pace {
    fn new(hz: u32) -> Self {
        Self {
            pause: Duration::ZERO,
            steps: Duration::ZERO,
            // A tick is one microsecond longer now and then. This is their mean.
            tick: Duration::from_secs(1) / hz,
            given: Duration::ZERO,
            slow: None,
            mean: 1. / f64::from(hz),
        }
    }
    /// How fast the clock runs, from what the last ticks were given.
    fn rate(&mut self, more: Duration) -> f64 {
        let tick = self.tick.as_secs_f64();
        self.mean += ((tick + more.as_secs_f64()) - self.mean) * 0.1;
        (tick / self.mean).min(1.)
    }
    /// Account for one pass of the loop, of which `step` was simulation.
    fn worked(&mut self, pass: Duration, step: Duration) {
        let rest = pass.saturating_sub(step);
        if rest > self.tick {
            self.pause += rest - self.tick;
            self.steps = (self.steps + step.min(self.tick)).min(STEPS);
            return;
        }
        // A world that keeps up works a pause off in the time its steps leave. If they
        // leave less than a tenth of a tick, or it is slow already, they are the reason
        // that it stays late. Otherwise short pauses would add up until it stops.
        let caught_up = if self.slow.is_some() {
            self.tick - rest
        } else {
            self.tick.saturating_sub(pass).max(self.tick / 10)
        };
        let left = caught_up.saturating_sub(self.pause);
        self.pause = self.pause.saturating_sub(caught_up);
        self.steps = self.steps.saturating_sub(left);
    }
    /// The world is `late` for no other reason than a pause, or not late at all.
    fn only_paused(&mut self, late: Duration) {
        self.pause = late;
        self.steps = Duration::ZERO;
    }
    /// How far to move the clock, given how late the next tick is. The pass with the
    /// pause also had a step in it, which takes up to a tick more to work off.
    fn give(&mut self, behind: Duration) -> Duration {
        let more = behind.saturating_sub((self.pause + self.steps + self.tick).max(LATE));
        self.given += more;
        more
    }
    /// True when the world becomes slow, and false when it has kept up for a second.
    fn changed(&mut self, tick: u64, hz: u32, more: Duration) -> Option<bool> {
        if !more.is_zero() {
            return self.slow.replace(tick).is_none().then_some(true);
        }
        let since = self.slow?;
        (tick.saturating_sub(since) >= u64::from(hz)).then(|| {
            self.slow = None;
            false
        })
    }
}
struct Leaving {
    ids: Option<Vec<u64>>,
    target: String,
    /// Nobody has been in the target yet.
    fresh: bool,
    done: oneshot::Sender<Result<Option<i64>>>,
}
/// Entities on their way out of this region and into it. Each step takes one group,
/// checked against the state it starts from. One that can't go now must not stop a world.
struct Crossing<M: Model> {
    leaving: VecDeque<Leaving>,
    /// Something may wait in the database that is not in `waiting`.
    look: bool,
    waiting: VecDeque<(String, Vec<u8>)>,
    expected: Vec<oneshot::Sender<()>>,
    /// What left and has not come back. Its pilots may not have noticed yet.
    gone: BTreeSet<u64>,
    /// Sessions that ended while their leases were on the way.
    orphans: Vec<gravity_authority::Sealed<M>>,
    /// Sessions of leases that came here without their pilot, and how long to wait. A
    /// connection that ended on the way never tells this region.
    unclaimed: Vec<(Session, Instant)>,
}
impl<M: Model> Default for Crossing<M> {
    fn default() -> Self {
        Self {
            leaving: VecDeque::new(),
            look: true,
            waiting: VecDeque::new(),
            expected: vec![],
            gone: BTreeSet::new(),
            orphans: vec![],
            unclaimed: vec![],
        }
    }
}
impl<M: Model> Crossing<M> {
    /// Adds at most one passage to a step, always as its last input. For a group that
    /// leaves with this step, returns who waits to hear of it.
    async fn next(
        &mut self,
        sky: bool,
        journal: &Journal<M>,
        inputs: &mut Vec<gravity_authority::Sealed<M>>,
    ) -> Result<Option<oneshot::Sender<Result<Option<i64>>>>> {
        if std::mem::take(&mut self.look) {
            self.waiting = journal.waiting().await?.into();
            if self.waiting.is_empty() {
                self.entered();
            }
        }
        let state = journal.state();
        if let Some((passage, cargo)) = self.waiting.pop_front() {
            match state.may_arrive(&cargo) {
                Ok(()) => {
                    inputs.push(Input::Arrive { passage, cargo });
                    return Ok(None);
                }
                // Try it again in the next step, after the others.
                Err(_) => self.waiting.push_back((passage, cargo)),
            }
        }
        let Some(next) = self.leaving.pop_front() else {
            return Ok(None);
        };
        // Whoever holds the slow clock sets the way. The first region goes to a region
        // by that region's orbit, and a region goes anywhere by its own.
        let guide = !sky;
        let ids = next.ids.clone();
        let ids = ids.unwrap_or_else(|| state.model.members());
        let free = || {
            if next.fresh {
                state.may_depart(&ids)
            } else {
                state.may_join(&ids)
            }
        };
        let asked = |i: &gravity_authority::Sealed<M>| matches!(i, Input::Command(c) if ids.contains(&c.order.slot.entity));
        if inputs.iter().any(asked) {
            // Its pilot has just asked for something. Do that here first.
            self.leaving.push_front(next);
        } else if ids.is_empty() {
            let _ = next.done.send(Ok(None));
        } else if let Err(error) = free() {
            let _ = next.done.send(Err(anyhow::Error::msg(error)));
        } else {
            inputs.push(Input::Depart {
                passage: token(),
                target: next.target,
                ids,
                guide,
            });
            return Ok(Some(next.done));
        }
        Ok(None)
    }
    fn entered(&mut self) {
        if self.waiting.is_empty() && !self.look {
            for done in self.expected.drain(..) {
                let _ = done.send(());
            }
        }
    }
}
pub(super) async fn run<M: Model>(
    mut journal: Journal<M>,
    settings: Settings,
    stats: Arc<Counters>,
    mut rx: mpsc::Receiver<Queued<M>>,
    publish: watch::Sender<Arc<View<M>>>,
    mut exit: oneshot::Receiver<()>,
    post: Post<M>,
) -> Result<()> {
    let mut sessions = BTreeMap::<Actor, String>::new();
    let mut crossing = Crossing::<M>::default();
    let mut history = publish.borrow().history.clone();
    if let Some(first) = post.first {
        // Nothing happens in a new region until its first cargo has left. A contact goes on
        // in it only from the same moment.
        let left_us = tokio::select! {
            _=&mut exit=>return Ok(()),
            left=first=>left,
        };
        let Ok(left_us) = left_us else { return Ok(()) };
        while journal.state().now < left_us {
            journal.commit(&[]).await?;
        }
    }
    let origin = journal.state().now;
    // That moment has just passed. A new region catches it up.
    let mut start = if post.sky {
        Instant::now()
    } else {
        let due = post.time.when(origin + post.lag_us);
        due.context("region clock out of range")?
    };
    if post.sky {
        post.time.set(start, origin);
    }
    // The time of the universe when the current state was due.
    let mut due_us = origin + post.lag_us;
    let mut last_hold = None;
    let mut pace = Pace::new(journal.state().hz);
    let mut sudden = false;
    let mut last = None;
    let mut work = super::plan::Work::default();
    let mut metrics = Interval::default();
    let mut timings = Timings::default();
    let mut dirty = true;
    let mut dispatch = true;
    let mut jobs = Background::default();
    let maintenance = journal.maintenance();
    if journal.state().tick >= 30 * journal.state().hz as u64 {
        jobs.compact(maintenance.clone(), false)?;
    }
    let mut aggregate_pending = false;
    let mut committed = false;
    loop {
        jobs.collect(false, &mut metrics, &mut timings).await?;
        if aggregate_pending && jobs.archive.is_none() {
            if let Some((lo, hi)) = settings.measure {
                timings.print(lo, hi);
            }
            aggregate_pending = false;
        }
        let next_tick = journal
            .state()
            .tick
            .checked_add(1)
            .context("tick exhaustion")?;
        let boundary = journal
            .state()
            .boundary(next_tick)
            .map_err(anyhow::Error::msg)?;
        let mut wake = start + Duration::from_micros(u64::try_from(boundary - origin)?);
        let ready = Instant::now();
        let early = ready < wake;
        if let Some((before, _)) = last {
            work.add(ready - before);
        }
        tokio::select! {
            _=&mut exit=>break,
            _=sleep_until(wake)=>{}
        }
        // Retain the actual late wake in timing statistics. A stalled
        // clock can only resume after committing an exclusive barrier and
        // invalidating every stream. No old sample can arm that generation.
        let woke = Instant::now();
        let mut behind = wake.elapsed();
        if early {
            // The steps were done in time, so only the host can have been late.
            pace.only_paused(behind);
        } else if let Some((before, step)) = last {
            pace.worked(woke - before, step);
        }
        let prior = last_hold.map_or(u64::MAX, |t| next_tick.saturating_sub(t));
        // One long step after normal ones looks like a pause of the host. Hold for it
        // where that is allowed.
        let hold = sudden
            && settings.recover_stalls
            && (STALL_LIMIT..Duration::from_secs(2)).contains(&behind)
            && prior >= u64::from(journal.state().hz);
        let more = if hold {
            Duration::ZERO
        } else {
            pace.give(behind)
        };
        start = start.checked_add(more).context("pacing range exhausted")?;
        wake += more;
        behind = behind.saturating_sub(more);
        if post.sky && !more.is_zero() {
            post.time.set(start, origin);
        }
        // Everybody else sees this region at the time of the universe when a step is due.
        let mut universe_us = post.time.at(wake);
        if post.sky {
            universe_us = boundary;
        }
        let rate = pace.rate(more);
        if let Some(slow) = pace.changed(next_tick, journal.state().hz, more) {
            notice(
                &json!({"slow":{"world":journal.key().universe,"domain":journal.key().domain,
              "tick":next_tick,"slow":slow,"reason":"step_time"}}),
            );
        }
        let stalled = behind >= settings.stall_limit;
        if stalled {
            ensure!(
                settings.recover_stalls
                    && behind < Duration::from_secs(2)
                    && prior >= u64::from(journal.state().hz),
                "safe frontier lag exceeded at tick {next_tick} ({} us), writer paused",
                behind.as_micros()
            );
        }
        metrics.peak_queued = metrics.peak_queued.max(rx.len());
        let measured = settings
            .measure
            .is_some_and(|(lo, hi)| next_tick > lo && next_tick <= hi);
        let mut inputs = Vec::new();
        let mut waiters = Vec::new();
        let mut in_flight = BTreeMap::new();
        if stalled {
            inputs.push(Input::Hold {
                wall_us: u64::try_from(behind.as_micros())?,
                audience: sessions.keys().copied().collect(),
            });
        }
        if !stalled {
            // A hold has to be the only input of its step.
            inputs.append(&mut crossing.orphans);
            let due = Instant::now();
            crossing.unclaimed.retain(|(session, until)| {
                if sessions.get(&session.actor) == Some(&session.id) {
                    return false;
                }
                if *until <= due {
                    inputs.push(Input::Leave(session.clone()));
                }
                *until > due
            });
        }
        // One message can add a few inputs, and a passage comes last.
        let room = if stalled { 0 } else { MAX_INPUTS - 16 };
        while inputs.len() < room {
            let Ok(queued) = rx.try_recv() else { break };
            let age = queued.received.elapsed().as_micros() as u64;
            if measured {
                timings.queue.add(age);
            }
            metrics.queue.push(age);
            match queued.body {
                Ingress::Join(session, moved) => {
                    let actor = session.actor;
                    dirty = true;
                    // Somebody who joined while this pilot was on the way comes first.
                    if moved && sessions.contains_key(&actor) {
                        continue;
                    }
                    // A lease can have come here without the session that holds it.
                    let leases = journal.state().leases.values();
                    let mut old: BTreeSet<_> = leases
                        .filter(|l| l.session.actor == actor && l.session.id != session.id)
                        .map(|l| l.session.id.clone())
                        .collect();
                    old.extend(sessions.insert(actor, session.id));
                    let leave = |id| Input::Leave(Session { actor, id });
                    inputs.extend(old.into_iter().map(leave));
                }
                Ingress::Depart {
                    ids,
                    target,
                    fresh,
                    done,
                } => crossing.leaving.push_back(Leaving {
                    ids,
                    target,
                    fresh,
                    done,
                }),
                Ingress::Expect(done) => {
                    crossing.look = true;
                    crossing.expected.push(done);
                }
                Ingress::Leave(session) => {
                    if sessions.get(&session.actor) == Some(&session.id) {
                        sessions.remove(&session.actor);
                        inputs.push(Input::Leave(session));
                        dirty = true;
                    }
                }
                Ingress::Action(req, waiter) => {
                    let actor = req.session.actor;
                    if sessions.get(&actor) != Some(&req.session.id) {
                        continue;
                    }
                    if let Some(reply) = journal.lookup(actor, &req.order).await? {
                        let _ = waiter.send(reply);
                        continue;
                    }
                    if crossing.gone.contains(&req.order.slot.entity) {
                        // It is not recorded, so the pilot can send it again there.
                        let _ = waiter.send(Receipt {
                            actor,
                            id: req.order.id,
                            at_us: boundary,
                            earliest_us: 0,
                            outcome: "MOVED".into(),
                        });
                        continue;
                    }
                    let key = (actor, req.order.id.clone());
                    if in_flight.insert(key, ()).is_some() {
                        continue;
                    }
                    waiters.push(waiter);
                    inputs.push(Input::Command(req));
                    metrics.commands += 1;
                }
                Ingress::Lookup(s, id, waiter) => {
                    if sessions.get(&s.actor) == Some(&s.id) {
                        let _ = waiter.send(journal.outcome(s.actor, &id).await?);
                    }
                }
                Ingress::Sample(s) => {
                    if sessions.get(&s.session.actor) == Some(&s.session.id)
                        && age < WINDOW_US as u64
                        && boundary
                            .checked_sub(s.issued_us)
                            .is_some_and(|age| (0..WINDOW_US).contains(&age))
                    {
                        inputs.push(Input::Sample(s));
                        metrics.samples += 1;
                    }
                }
            }
        }
        let mut left = None;
        if !stalled {
            left = crossing.next(post.sky, &journal, &mut inputs).await?;
        }
        let departing = matches!(inputs.last(), Some(Input::Depart { .. }));
        let left_us = departing.then(|| journal.state().now);
        let before = departing.then(|| View {
            state: journal.state().clone(),
            history: Default::default(),
            sessions: Default::default(),
            fence: journal.fence() as u64,
            universe_us: due_us,
            rate,
            work: Default::default(),
        });
        let (effects, timing) = journal.commit_timed(&inputs).await?;
        due_us = universe_us;
        if let (Some(view), Some(Input::Depart { passage, ids, .. })) = (before, inputs.last()) {
            post.passing
                .left(passage.clone(), ids.clone(), Arc::new(view), post.sky);
        }
        let step = Duration::from_micros(timing.simulation_us);
        committed = true;
        let now = journal.state();
        metrics.sim.push(timing.simulation_us);
        metrics.sql.push(timing.storage_us);
        metrics.retries += timing.retries as u64;
        let lag = wake.elapsed().as_micros() as u64;
        if stalled {
            // The mapping moves by the real gap only, *after* a durable
            // commit. The recovery tick and database cost still count.
            start = start
                .checked_add(behind)
                .context("pacing range exhausted")?;
            last_hold = Some(now.tick);
            pace.only_paused(Duration::ZERO);
            if post.sky {
                post.time.set(start, origin);
            }
            dirty = true;
            notice(
                &json!({"hold":{"world":journal.key().universe,"domain":journal.key().domain,
              "tick":now.tick,"through_us":boundary.to_string(),"wall_us":behind.as_micros() as u64,
              "sessions":sessions.len(),"reason":"frontier_lag"}}),
            );
        }
        metrics.lag.push(lag);
        if measured {
            timings.lag.add(lag);
            timings.sql.add(timing.storage_us);
            timings.sim.add(timing.simulation_us);
            timings.sessions.add(sessions.len() as u64);
        }
        metrics.events += effects.events.len() as u64;
        dispatch |= !effects.events.is_empty();
        dirty |= !effects.events.is_empty() || !effects.receipts.is_empty();
        for event in effects.events {
            let queue = history.entry(event.actor).or_default();
            queue.push_back(event);
            if queue.len() > 64 {
                queue.pop_front();
            }
        }
        metrics.peak_leases = metrics.peak_leases.max(now.leases.len());
        metrics.peak_listeners = metrics.peak_listeners.max(publish.receiver_count());
        metrics.peak_history = metrics
            .peak_history
            .max(history.values().map(|events| events.len()).sum());
        let entered = matches!(inputs.last(), Some(Input::Arrive { .. }));
        dirty |= entered || left.is_some();
        if dirty || now.tick.is_multiple_of(3) {
            publish.send_replace(Arc::new(View {
                state: now.clone(),
                history: history.clone(),
                sessions: sessions.clone(),
                fence: journal.fence() as u64,
                universe_us,
                rate,
                work: work.clone(),
            }));
            dirty = false;
        }
        if let Some(done) = left {
            let _ = done.send(Ok(left_us));
        }
        if let Some(Input::Depart { ids, .. }) = inputs.last() {
            crossing.gone.extend(ids);
        }
        if let Some(Input::Arrive { passage, .. }) = inputs.last() {
            post.passing.entered(passage);
            crossing.entered();
            let here = now.model.members();
            crossing.gone.retain(|id| !here.contains(id));
            // A pilot who joined here again no longer has the session of this lease.
            let replaced = now.leases.values().map(|l| &l.session).filter(|s| {
                let current = sessions.get(&s.actor);
                current.is_some_and(|id| *id != s.id)
            });
            crossing.orphans = replaced.cloned().map(Input::Leave).collect();
            // First the pilot looks for the region for up to one timeout, then joins it.
            let until = Instant::now() + TIMEOUT * 2;
            let leases = now.leases.values().map(|l| &l.session);
            let absent = leases.filter(|s| !sessions.contains_key(&s.actor));
            let absent = absent.map(|s| (s.clone(), until));
            crossing.unclaimed.extend(absent);
            post.entered.send_modify(|n| *n += 1);
        }
        for (waiter, reply) in waiters.into_iter().zip(effects.receipts) {
            let _ = waiter.send(reply);
        }
        if dispatch && jobs.delivery.is_none() && now.tick.is_multiple_of(now.hz as u64) {
            let service = maintenance.clone();
            jobs.delivery = Some(tokio::spawn(async move { service.drain("recorder").await }));
            dispatch = false;
        }
        if now.tick.is_multiple_of(30 * now.hz as u64) {
            let checkpoint = timing.simulation_us + timing.storage_us;
            metrics.checkpoints.push(checkpoint);
            if measured {
                timings.checkpoint.add(checkpoint);
            }
            jobs.compact(maintenance.clone(), measured)?;
        }
        if settings.measure.is_some_and(|(_, hi)| next_tick == hi) {
            aggregate_pending = true;
        }
        if settings.stop_at_tick.is_some_and(|t| now.tick >= t) {
            break;
        }
        let before = last.map_or(Duration::ZERO, |(_, step)| step);
        sudden = step >= STALL_LIMIT && before * now.hz <= Duration::from_secs(1);
        last = Some((woke, step));
        if metrics.sim.len() as u64 >= settings.metrics_interval.min(36_000) {
            metrics.slowed_us = std::mem::take(&mut pace.given).as_micros() as u64;
            metrics.report(now.tick, sessions.len(), &stats);
        }
    }
    jobs.collect(true, &mut metrics, &mut timings).await?;
    if aggregate_pending && let Some((lo, hi)) = settings.measure {
        timings.print(lo, hi);
    }
    if committed || dispatch {
        if dispatch {
            metrics.delivered += maintenance.drain("recorder").await?;
        }
        if !metrics.sim.is_empty() || metrics.packed > 0 || metrics.delivered > 0 {
            metrics.slowed_us = std::mem::take(&mut pace.given).as_micros() as u64;
            metrics.report(journal.state().tick, sessions.len(), &stats)
        }
    }
    Ok(())
}

// Exact microsecond ranks in the admitted timing range. Cap bucket cardinality
// under overload and preserve the true maximum separately.
#[derive(Default)]
struct Histogram {
    bins: BTreeMap<u64, u64>,
    max: u64,
    n: u64,
}
impl Histogram {
    fn add(&mut self, us: u64) {
        self.n += 1;
        self.max = self.max.max(us);
        *self.bins.entry(us.min(1_000_000)).or_default() += 1;
    }
    fn report(&self) -> Value {
        if self.n == 0 {
            return Value::Null;
        }
        let mut pct = [0; 3];
        let mut left = 0;
        for (&us, &count) in &self.bins {
            for (i, p) in [50, 95, 99].into_iter().enumerate() {
                let rank = (self.n * p).div_ceil(100);
                if left < rank && rank <= left + count {
                    pct[i] = us;
                }
            }
            left += count;
        }
        json!({"n":self.n, "min":self.bins.first_key_value().unwrap().0,"p50":pct[0],"p95":pct[1],"p99":pct[2],"max":self.max})
    }
}
#[derive(Default)]
struct Timings {
    sessions: Histogram,
    sim: Histogram,
    sql: Histogram,
    lag: Histogram,
    queue: Histogram,
    checkpoint: Histogram,
    pack: Histogram,
}
impl Timings {
    fn print(&self, from: u64, to: u64) {
        notice(
            &json!({"aggregate":{"after":from,"through":to,"sessions":self.sessions.report(),"simulation_us":self.sim.report(),
           "sql_us":self.sql.report(),"lag_us":self.lag.report(),"queue_us":self.queue.report(),
           "checkpoint_us":self.checkpoint.report(),"pack_us":self.pack.report()}}),
        );
    }
}

// One job per service and domain. The journal can advance under old archive
// locks, and only committed, checkpoint-covered rows are eligible for removal.
#[derive(Default)]
struct Background {
    deferred: Option<(gravity_store::Maintenance, bool)>,
    archive: Option<tokio::task::JoinHandle<Result<(u64, u64, bool)>>>,
    delivery: Option<tokio::task::JoinHandle<Result<u64>>>,
}
impl Background {
    fn compact(&mut self, m: gravity_store::Maintenance, measured: bool) -> Result<()> {
        if self.archive.is_some() {
            ensure!(self.deferred.is_none(), "two pending archive spans");
            self.deferred = Some((m, measured));
            return Ok(());
        }
        self.archive = Some(tokio::spawn(async move {
            let start = Instant::now();
            let rows = m.compact().await?;
            Ok((rows, start.elapsed().as_micros() as u64, measured))
        }));
        Ok(())
    }
    async fn collect(
        &mut self,
        flush: bool,
        interval: &mut Interval,
        timings: &mut Timings,
    ) -> Result<()> {
        while self
            .archive
            .as_ref()
            .is_some_and(|j| flush || j.is_finished())
        {
            let (rows, us, measured) = self.archive.take().unwrap().await??;
            if rows > 0 {
                interval.packed += rows;
                interval.pack_us.push(us);
                if measured {
                    timings.pack.add(us);
                }
            }
            if let Some((service, measured)) = self.deferred.take() {
                self.compact(service, measured)?;
            }
        }
        if self
            .delivery
            .as_ref()
            .is_some_and(|j| flush || j.is_finished())
        {
            interval.delivered += self.delivery.take().unwrap().await??;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const TICK: Duration = Duration::from_micros(16_667);
    fn ms(n: u64) -> Duration {
        Duration::from_millis(n)
    }
    /// Runs `ticks` passes. `pause` is the extra time the database takes in each.
    /// Returns the greatest lateness, the last one, and the time given to slow steps.
    fn run(ticks: u32, step: Duration, rest: Duration, pause: fn(u32) -> u64) -> [Duration; 3] {
        let mut pace = Pace::new(60);
        let (mut behind, mut worst) = <(Duration, Duration)>::default();
        for n in 1..=ticks {
            let more = pace.give(behind);
            pace.changed(n.into(), 60, more);
            behind -= more;
            worst = worst.max(behind);
            let rest = rest + ms(pause(n));
            behind = (behind + step + rest).saturating_sub(TICK);
            if behind.is_zero() {
                pace.only_paused(behind);
            } else {
                pace.worked(step + rest, step);
            }
        }
        [worst, behind, pace.given]
    }
    #[test]
    fn slow_steps_never_reach_the_limit() {
        // At 14 ms neither part fills a tick alone, but together they do. At 12 ms they
        // almost do, so the world can hardly work off the short pauses.
        for step in [12, 14, 16, 17, 20, 50, 400, 3_000] {
            let pause = |n| if n % 100 == 0 { 50 } else { 0 };
            let [worst, _, given] = run(20_000, ms(step), ms(4), pause);
            assert!(worst <= LATE, "{step} ms: {worst:?}");
            assert_eq!(given > Duration::ZERO, step > 12, "{step} ms");
        }
    }
    #[test]
    fn a_crowd_and_frequent_slow_commits_do_not_stop_a_world() {
        let often: [fn(u32) -> u64; 4] = [
            |n| if n % 2 == 0 { 20 } else { 0 },
            |n| if n % 5 < 2 { 20 } else { 0 },
            |n| if n % 5 == 0 { 40 } else { 0 },
            |n| if n % 20 == 0 { 40 } else { 0 },
        ];
        // Steps of 12 ms fit in a tick, but not together with these commits.
        for step in [12, 14, 20, 50] {
            for (kind, pause) in often.into_iter().enumerate() {
                let [worst, ..] = run(20_000, ms(step), ms(3), pause);
                assert!(worst < ms(350), "{step} ms, {kind}: {worst:?}");
            }
        }
    }
    #[test]
    fn a_world_that_keeps_up_catches_up_after_a_pause() {
        for step in [1, 8, 12] {
            let pause = |n| if n % 1_000 == 100 { 450 } else { 0 };
            let [worst, last, given] = run(5_000, ms(step), ms(3), pause);
            assert!(worst > ms(430), "{step} ms: {worst:?}");
            assert_eq!((last, given), Default::default(), "{step} ms");
        }
        // Also after several slow commits in a row.
        let pause = |n| if (100..103).contains(&n) { 100 } else { 0 };
        let [worst, last, given] = run(5_000, ms(8), ms(3), pause);
        assert!(worst > ms(250), "{worst:?}");
        assert_eq!((last, given), Default::default());
    }
    #[test]
    fn pauses_and_a_slow_database_still_count_as_lag() {
        assert!(run(200, ms(4), ms(30), |_| 0)[0] >= ms(500));
        // Also while steps are slow.
        let long = |n| if n == 300 { 700 } else { 0 };
        assert!(run(400, ms(20), ms(3), long)[0] >= ms(500));
    }
    #[test]
    fn being_slow_is_said_once_and_taken_back_once() {
        let mut pace = Pace::new(60);
        let said: Vec<_> = (0..200)
            .filter_map(|t| {
                let more = if (20..60).contains(&t) { ms(1) } else { ms(0) };
                pace.changed(t, 60, more).map(|slow| (t, slow))
            })
            .collect();
        assert_eq!(said, [(20, true), (119, false)]);
    }
}
