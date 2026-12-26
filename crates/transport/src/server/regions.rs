//! Regions of one world, each with its own writer thread, clock and saved history. The
//! first region is the sky. Its clock is the time of the universe, and it holds every
//! entity that needs no slower one.
//!
//! One task starts and ends regions, one order at a time. Entities change regions through
//! a passage in the database, so a server that ends at any moment loses and doubles none.
use super::*;
use gravity_store::Key;
use std::sync::{OnceLock, RwLock};
use tokio::sync::watch::{Receiver, Sender};

/// Where the pilots of a region and the other regions find it.
pub(super) struct Region<M: Model> {
    pub domain: String,
    pub tx: mpsc::Sender<Queued<M>>,
    pub view: Receiver<Arc<View<M>>>,
}
impl<M: Model> Region<M> {
    pub fn enqueue(&self, stats: &Counters, body: Ingress<M>) -> Result<()> {
        let received = Instant::now();
        self.tx
            .try_send(Queued { received, body })
            .map_err(|refused| match refused {
                mpsc::error::TrySendError::Full(_) => {
                    stats.rejected.add(1);
                    End::Busy.into()
                }
                mpsc::error::TrySendError::Closed(_) => End::Stopping.into(),
            })
    }
    /// Like [`Self::enqueue`], but waits for room. What has left one region must get to
    /// the other, also while that one is busy.
    pub async fn order(&self, body: Ingress<M>) -> Result<()> {
        let received = Instant::now();
        let sent = self.tx.send(Queued { received, body }).await;
        sent.ok().context(GONE)
    }
}
/// All open regions, the sky first.
pub(super) type Open<M> = Arc<Vec<Arc<Region<M>>>>;

/// The time of the universe on this machine's clock. Only the sky's writer moves it.
pub(super) struct Time(RwLock<(Instant, i64)>);
impl Time {
    pub fn new(start: Instant, origin: i64) -> Self {
        Self(RwLock::new((start, origin)))
    }
    pub fn set(&self, start: Instant, origin: i64) {
        *self.0.write().unwrap() = (start, origin);
    }
    pub fn at(&self, when: Instant) -> i64 {
        let (start, origin) = *self.0.read().unwrap();
        let after = when.saturating_duration_since(start).as_micros() as i64;
        let before = start.saturating_duration_since(when).as_micros() as i64;
        origin + after - before
    }
    /// When the universe reaches or reached this time, if this machine ran then.
    pub fn when(&self, at_us: i64) -> Option<Instant> {
        let (start, origin) = *self.0.read().unwrap();
        let span = Duration::from_micros(at_us.abs_diff(origin));
        if at_us >= origin {
            start.checked_add(span)
        } else {
            start.checked_sub(span)
        }
    }
}
/// Entities between two regions. Nobody computes them for a moment, and without this they
/// would vanish from every view until they enter.
///
/// Their own time stands still until they enter. The region that sets their way carries them
/// to the time of the universe, as before and after. `O` is the outline of that region.
pub(super) struct Passing<M, O> {
    all: RwLock<Vec<Arc<Passed<M, O>>>>,
    /// What is known of the regions that somebody is about to leave for.
    ahead: RwLock<BTreeMap<String, Ahead<O>>>,
}
struct Ahead<O> {
    guide: Option<Arc<O>>,
    /// The speed of a region in which their time goes on from the moment they leave. A new
    /// region begins at that moment, and another machine can't tell in time when they enter.
    at_once: Option<f64>,
}
/// When entities entered a region, in the time of the universe, and the speed of its clock.
/// It is known before the first state with them, which can take long to compute.
pub(super) type Entry = (i64, f64);
pub(super) struct Passed<M, O> {
    pub passage: String,
    pub ids: Vec<u64>,
    /// The last state with them, in the region they left.
    pub view: Arc<View<M>>,
    /// The region they enter, if its orbit carries them. Otherwise it is that of the
    /// region they left.
    pub guide: Option<Arc<O>>,
    pub entry: OnceLock<Entry>,
    entered: OnceLock<Instant>,
}
impl<M, O> Passed<M, O> {
    fn over(&self) -> bool {
        self.entered.get().is_some_and(|t| t.elapsed() > KEPT)
    }
}
/// How long an entity that has entered is kept here, for views that are not that new yet.
const KEPT: Duration = Duration::from_secs(1);
impl<M, O> Default for Passing<M, O> {
    fn default() -> Self {
        Self {
            all: RwLock::default(),
            ahead: RwLock::default(),
        }
    }
}
impl<M, O> Passing<M, O> {
    /// Call it before anything leaves for `target`.
    fn toward(&self, target: &str, ahead: Ahead<O>) {
        self.ahead.write().unwrap().insert(target.into(), ahead);
    }
    /// Nothing else leaves for `target` now.
    fn done(&self, target: &str) {
        self.ahead.write().unwrap().remove(target);
    }
    /// Call it before the first state without them is published.
    pub fn left(&self, passage: String, target: &str, ids: Vec<u64>, view: Arc<View<M>>) {
        let ahead = self.ahead.read().unwrap();
        let ahead = ahead.get(target);
        let guide = ahead.and_then(|a| a.guide.clone());
        // Two machines take some milliseconds, which is less than it takes to hear of it.
        let entry = ahead.and_then(|a| a.at_once);
        let entry = entry.map(|rate| (view.universe_us, rate));
        let mut all = self.all.write().unwrap();
        all.retain(|p| !p.over());
        all.push(Arc::new(Passed {
            passage,
            ids,
            view,
            guide,
            entry: entry.map_or_else(OnceLock::new, OnceLock::from),
            entered: OnceLock::new(),
        }));
    }
    /// They enter with the step that comes now.
    pub fn enters(&self, passage: &str, entry: Entry) {
        let all = self.all.read().unwrap();
        if let Some(p) = all.iter().find(|p| p.passage == passage) {
            let _ = p.entry.set(entry);
        }
    }
    /// Call it after the first state with them is published.
    pub fn entered(&self, passage: &str) {
        let mut all = self.all.write().unwrap();
        all.retain(|p| !p.over());
        if let Some(p) = all.iter().find(|p| p.passage == passage) {
            let _ = p.entered.set(Instant::now());
        }
    }
    /// Another machine has them now. The hub sends one group after the other.
    fn over_there(&self) {
        for p in &*self.all.read().unwrap() {
            p.entered.get_or_init(Instant::now);
        }
    }
    /// The oldest first. Read the regions before this, or an entity can be in neither.
    pub fn all(&self) -> Vec<Arc<Passed<M, O>>> {
        let all = self.all.read().unwrap();
        all.iter().filter(|p| !p.over()).cloned().collect()
    }
}
/// What a writer has to know about the region it runs.
pub(super) struct Post<M, O> {
    pub sky: bool,
    pub time: Arc<Time>,
    pub passing: Arc<Passing<M, O>>,
    /// In a new region, tells when its first cargo left where it comes from.
    pub first: Option<oneshot::Receiver<i64>>,
    /// How far the clock of this region is behind that of the universe.
    pub lag_us: i64,
    /// Counts entities that have entered a region, so that their pilots follow them.
    pub entered: Arc<Sender<u64>>,
}

enum Order {
    Split(Vec<u64>, Option<String>, oneshot::Sender<Result<String>>),
    Merge(String, Option<Vec<u64>>, oneshot::Sender<Result<()>>),
    Pass(
        String,
        Option<Vec<u64>>,
        String,
        oneshot::Sender<Result<()>>,
    ),
}
/// Moves entities between the regions of a running server.
#[derive(Clone)]
pub struct Control(mpsc::Sender<Order>);
/// The other end of a [`Control`], for [`run_regions`].
pub struct Orders(mpsc::Receiver<Order>, mpsc::Sender<Order>);
impl Orders {
    pub(super) fn control(&self) -> Control {
        Control(self.1.clone())
    }
}
pub fn control() -> (Control, Orders) {
    let (tx, rx) = mpsc::channel(16);
    (Control(tx.clone()), Orders(rx, tx))
}
impl Control {
    /// Moves these entities of the sky to an open region, or to a new one of their own,
    /// and returns its name. It fails, and changes nothing, while one of them touches a
    /// craft that would stay, or any craft if the region is not new.
    pub async fn split(&self, ids: Vec<u64>, into: Option<String>) -> Result<String> {
        let (tx, rx) = oneshot::channel();
        self.0
            .send(Order::Split(ids, into, tx))
            .await
            .ok()
            .context(GONE)?;
        rx.await.context(GONE)?
    }
    /// Puts these entities of a region, or all, back into the sky, at the sky's time. The
    /// region ends when it has none left.
    pub async fn merge(&self, domain: &str, ids: Option<Vec<u64>>) -> Result<()> {
        let (tx, rx) = oneshot::channel();
        let order = Order::Merge(domain.into(), ids, tx);
        self.0.send(order).await.ok().context(GONE)?;
        rx.await.context(GONE)?
    }
    /// Sends entities from a region of this server to one on whichever machine runs it.
    /// One of the two has to be the sky. `ids` names those that leave the sky. Any other
    /// region sends everything it has, and `ids` is `None`.
    pub async fn pass(&self, from: &str, ids: Option<Vec<u64>>, to: &str) -> Result<()> {
        let (tx, rx) = oneshot::channel();
        let order = Order::Pass(from.into(), ids, to.into(), tx);
        self.0.send(order).await.ok().context(GONE)?;
        rx.await.context(GONE)?
    }
}
const GONE: &str = "the server has stopped";
const NOWHERE: &str = "no such region";
const ELSEWHERE: &str = "the first region runs on another machine";

struct Running {
    exit: oneshot::Sender<()>,
    thread: std::thread::JoinHandle<()>,
}
/// Starts and ends the regions besides the sky.
pub(super) struct Hub<A: Adapter> {
    pub pool: gravity_store::Pool,
    pub universe: String,
    pub adapter: A,
    pub settings: Settings,
    pub stats: Arc<Counters>,
    pub time: Arc<Time>,
    pub passing: Arc<Passing<A::Simulation, A::Outline>>,
    pub open: Sender<Open<A::Simulation>>,
    pub entered: Arc<Sender<u64>>,
    /// The end of a writer that nobody asked to end.
    pub failed: mpsc::UnboundedSender<anyhow::Error>,
    running: BTreeMap<String, Running>,
    peers: Option<Arc<Peers<A>>>,
}
impl<A: Adapter> Hub<A> {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        pool: gravity_store::Pool,
        universe: String,
        adapter: A,
        settings: &Settings,
        stats: Arc<Counters>,
        time: Arc<Time>,
        passing: Arc<Passing<A::Simulation, A::Outline>>,
        open: Sender<Open<A::Simulation>>,
        entered: Arc<Sender<u64>>,
        failed: mpsc::UnboundedSender<anyhow::Error>,
        peers: Option<Arc<Peers<A>>>,
    ) -> Self {
        Self {
            pool,
            universe,
            adapter,
            // These two are about a whole run, which the sky counts.
            settings: Settings {
                stop_at_tick: None,
                measure: None,
                ..settings.clone()
            },
            stats,
            time,
            passing,
            open,
            entered,
            failed,
            running: BTreeMap::new(),
            peers,
        }
    }
    fn sky(&self) -> Arc<Region<A::Simulation>> {
        self.open.borrow()[0].clone()
    }
    /// Opens the regions that were open when the last server ended, each at its own time.
    /// They compute their last steps again side by side, and the sky doesn't wait for them.
    async fn reopen(&mut self) -> Result<()> {
        let mut resumed = tokio::task::JoinSet::new();
        for domain in gravity_store::regions(&self.pool, &self.universe).await? {
            let (pool, universe) = (self.pool.clone(), self.universe.clone());
            let rules = self.adapter.rules().to_owned();
            let rt = tokio::runtime::Handle::current();
            let resume = async move {
                let key = Key::new(&universe, &domain)?;
                let mut journal =
                    Journal::<A::Simulation>::resume(pool.clone(), key, &rules).await?;
                if journal.state().model.members().is_empty() && journal.waiting().await?.is_empty()
                {
                    // The last server ended just before it could close this one.
                    gravity_store::close_region(&pool, &universe, &domain).await?;
                    return Ok(None);
                }
                if journal.state().tick > 0 {
                    journal.commit(&[Input::Resume]).await?;
                }
                anyhow::Ok(Some(journal))
            };
            // The steps would hold up a thread that serves the sockets and the database.
            resumed.spawn_blocking(move || rt.block_on(resume));
        }
        while let Some(journal) = resumed.join_next().await {
            if let Some(journal) = journal?? {
                let lag = self.sky().view.borrow().state.now - journal.state().now;
                self.start(journal, lag.max(0), None).await?;
                // Its pilots look on from the sky until now.
                self.entered.send_modify(|n| *n += 1);
            }
        }
        Ok(())
    }
    async fn start(
        &mut self,
        journal: Journal<A::Simulation>,
        lag_us: i64,
        first: Option<oneshot::Receiver<i64>>,
    ) -> Result<()> {
        let domain = journal.key().domain.clone();
        let post = Post {
            sky: false,
            time: self.time.clone(),
            passing: self.passing.clone(),
            first,
            lag_us,
            entered: self.entered.clone(),
        };
        let (tx, rx) = mpsc::channel(1024);
        let (publish, view) = watch::channel(Arc::new(opening(&journal, lag_us).await?));
        let (exit, exits) = oneshot::channel();
        let failed = self.failed.clone();
        let (settings, stats) = (self.settings.clone(), self.stats.clone());
        let ended = domain.clone();
        let thread = spawn(
            journal,
            settings,
            stats,
            rx,
            publish,
            exits,
            post,
            move |r| {
                if let Err(error) = r {
                    let _ = failed.send(error.context(format!("region {ended} stopped")));
                }
            },
        )?;
        self.running
            .insert(domain.clone(), Running { exit, thread });
        self.open.send_modify(|open| {
            Arc::make_mut(open).push(Arc::new(Region { domain, tx, view }));
        });
        Ok(())
    }
    /// Works until `exit`. That may come in the middle of an order, because the database has
    /// every passage and the next server finishes it.
    pub async fn obey(mut self, orders: Orders, exit: oneshot::Receiver<()>) {
        tokio::select! {
            _ = exit => {}
            _ = self.work(orders) => {}
        }
        for (_, region) in self.running {
            let _ = region.exit.send(());
            let _ = tokio::task::spawn_blocking(|| region.thread.join()).await;
        }
    }
    async fn work(&mut self, orders: Orders) {
        // Another machine may run them, or be about to.
        if self.peers.is_none()
            && let Err(error) = self.reopen().await
        {
            let _ = self
                .failed
                .send(error.context("a region could not be opened again"));
            return;
        }
        // What the last server left on its way takes room too.
        self.settled().await;
        let Orders(mut orders, _open) = orders;
        while let Some(order) = orders.recv().await {
            match order {
                Order::Split(ids, into, done) => {
                    let split = self.split(ids, into).await;
                    self.stats.moved(&self.stats.splits, split.is_ok());
                    let _ = done.send(split);
                }
                Order::Merge(domain, ids, done) => {
                    let merged = self.merge(&domain, ids).await;
                    self.stats.moved(&self.stats.merges, merged.is_ok());
                    let _ = done.send(merged);
                }
                Order::Pass(from, ids, to, done) => {
                    let _ = done.send(self.send(&from, ids, &to).await);
                }
            }
        }
    }
    /// Returns when nothing is on its way.
    async fn settled(&self) {
        let regions = self.open.borrow().clone();
        for region in regions.iter() {
            let (tx, entered) = oneshot::channel();
            if region.order(Ingress::Expect(tx)).await.is_ok() {
                let _ = entered.await;
            }
        }
    }
    fn region(&self, domain: &str) -> Result<Arc<Region<A::Simulation>>> {
        let open = self.open.borrow();
        let region = open.iter().skip(1).find(|r| r.domain == domain);
        region.cloned().context(NOWHERE)
    }
    /// The region whose clock is that of the universe.
    fn sky_name(&self) -> String {
        match &self.peers {
            Some(peers) => peers.sky().to_owned(),
            None => self.sky().domain.clone(),
        }
    }
    async fn send(&self, from: &str, mut ids: Option<Vec<u64>>, to: &str) -> Result<()> {
        let sky = self.sky_name();
        ensure!(
            ids.is_some() == (from == sky) && (from == sky) != (to == sky),
            "entities leave the sky by name, and other regions all at once for the sky"
        );
        if let Some(ids) = &mut ids {
            ids.sort_unstable();
            ids.dedup();
        }
        let open = self.open.borrow().clone();
        let from = open.iter().find(|r| r.domain == from);
        self.pass(from.context("no such region here")?, ids, to, None)
            .await
    }
    async fn split(&mut self, mut ids: Vec<u64>, into: Option<String>) -> Result<String> {
        ids.sort_unstable();
        ids.dedup();
        let sky = self.sky();
        ensure!(sky.domain == self.sky_name(), ELSEWHERE);
        if let Some(domain) = into {
            self.region(&domain)?;
            self.pass(&sky, Some(ids), &domain, None).await?;
            return Ok(domain);
        }
        let mut view = sky.view.clone();
        // The sky can't publish while its view is borrowed, and this takes a while.
        let now = view.borrow().clone();
        now.state
            .may_depart(&ids, false)
            .map_err(anyhow::Error::msg)?;
        // Its ticks end at the same microseconds as those of the sky only if it begins at
        // one that is not rounded.
        let whole = |s: &Domain<A::Simulation>| (s.tick * 1_000_000).is_multiple_of(s.hz.into());
        let view = view.wait_for(|v| whole(&v.state)).await?.clone();
        let model = view.state.model.region(view.state.now, &ids);
        let world = Domain::new(
            view.state.now,
            view.state.hz,
            model.map_err(anyhow::Error::msg)?,
        )
        .map_err(anyhow::Error::msg)?;
        let domain = format!("region.{}", token());
        let key = Key::new(&self.universe, &domain)?;
        let rules = self.adapter.rules().to_owned();
        let journal = Journal::region(self.pool.clone(), key, &rules, world).await?;
        let (first, begins) = oneshot::channel();
        self.start(journal, 0, Some(begins)).await?;
        let moved = self.pass(&sky, Some(ids), &domain, Some(first)).await;
        if moved.is_err() {
            self.close(&domain).await?;
        }
        moved.map(|_| domain)
    }
    async fn merge(&mut self, domain: &str, ids: Option<Vec<u64>>) -> Result<()> {
        let sky = self.sky();
        ensure!(sky.domain == self.sky_name(), ELSEWHERE);
        let region = self.region(domain)?;
        self.pass(&region, ids, &sky.domain, None).await?;
        // The last state came before the answer that they have left.
        if region.view.borrow().state.model.members().is_empty() {
            self.close(domain).await?;
        }
        Ok(())
    }
    /// Sends entities on their way and returns when they have entered. `first` starts a new
    /// region.
    ///
    /// Only this puts entities into a region, one group at a time, so the room that it sees
    /// is still there when they come. Whoever adds ships to the sky in another way has to
    /// leave room for all that are away. It can't see the room on another machine.
    async fn pass(
        &self,
        from: &Region<A::Simulation>,
        ids: Option<Vec<u64>>,
        target: &str,
        first: Option<oneshot::Sender<i64>>,
    ) -> Result<()> {
        let open = self.open.borrow().clone();
        let to = open.iter().find(|r| r.domain == target);
        let machine = self.peers.as_ref().and_then(|p| p.runs(target));
        ensure!(to.is_some() || machine.is_some(), NOWHERE);
        if let Some(to) = to {
            let model = &from.view.borrow().clone().state.model;
            let count = match &ids {
                Some(ids) => model.size(ids),
                None => model.size(&model.members()),
            };
            let view = to.view.borrow().clone();
            // A full region lets nobody in for as long as it stays that slow.
            let full = view.work.full && target != self.sky_name();
            ensure!(count <= view.state.model.room() && !full, "no room");
        }
        let there = match (to, &self.peers) {
            (None, Some(peers)) => Some(peers.shown(target).context(NOWHERE)?),
            _ => None,
        };
        // Whoever has the slow clock sets the way. See `Crossing::next`.
        let guide = match (to, &there) {
            _ if target == self.sky_name() => None,
            (Some(to), _) => {
                let view = to.view.borrow().clone();
                Some(Arc::new(self.adapter.outline(&view.state)?))
            }
            (None, there) => there.as_ref().map(|t| t.outline.clone()),
        };
        let at_once = match &first {
            Some(_) => Some(1.),
            None => there.map(|t| t.rate),
        };
        self.passing.toward(target, Ahead { guide, at_once });
        let (left_tx, left) = oneshot::channel();
        let depart = Ingress::Depart {
            ids,
            target: target.into(),
            fresh: first.is_some(),
            done: left_tx,
        };
        let left = async {
            from.order(depart).await?;
            left.await.context(GONE)?
        };
        let left = left.await;
        self.passing.done(target);
        if let Some(left_us) = left? {
            if let Some(first) = first {
                let _ = first.send(left_us);
            }
            if let Some(to) = to {
                let (tx, entered) = oneshot::channel();
                to.order(Ingress::Expect(tx)).await?;
                entered.await.context(GONE)?;
            } else if let Some(peers) = &self.peers {
                let entered = peers.announce(target).await;
                // Also if that machine is gone. Then so are the entities, for now.
                self.passing.over_there();
                entered?;
            }
        }
        Ok(())
    }
    async fn close(&mut self, domain: &str) -> Result<()> {
        let region = self
            .open
            .borrow()
            .iter()
            .find(|r| r.domain == domain)
            .cloned();
        self.open
            .send_modify(|open| Arc::make_mut(open).retain(|r| r.domain != domain));
        self.entered.send_modify(|n| *n += 1);
        if let Some(region) = region {
            // Its pilots have followed their craft. Let the last of them leave.
            let mut view = region.view.clone();
            let _ = timeout(TIMEOUT, view.wait_for(|v| v.sessions.is_empty())).await;
        }
        if let Some(region) = self.running.remove(domain) {
            let _ = region.exit.send(());
            tokio::task::spawn_blocking(|| region.thread.join())
                .await?
                .map_err(|_| anyhow::anyhow!("writer panic"))?;
        }
        gravity_store::close_region(&self.pool, &self.universe, domain).await
    }
}
/// The view of a region before its first step on this server.
pub(super) async fn opening<M: Model>(journal: &Journal<M>, lag_us: i64) -> Result<View<M>> {
    let mut history = BTreeMap::new();
    for actor in journal.state().cursors.keys() {
        let rows = journal.recent(*actor, 64).await?;
        if !rows.is_empty() {
            history.insert(*actor, VecDeque::from(rows));
        }
    }
    Ok(View {
        state: journal.state().clone(),
        history,
        sessions: Default::default(),
        fence: journal.fence() as u64,
        universe_us: journal.state().now + lag_us,
        rate: 1.,
        work: Default::default(),
    })
}
/// Lets the sky go first when there are more regions than processors. On Linux this is
/// about the calling thread alone, and no rights are needed to ask for less. Elsewhere it
/// would slow the whole server, so all threads stay equal there.
fn step_back() {
    #[cfg(target_os = "linux")]
    if let Err(error) = rustix::process::nice(5) {
        tracing::warn!("a region runs with the priority of the sky: {error}");
    }
}
/// Runs the writer of one region on a thread of its own.
#[allow(clippy::too_many_arguments)]
pub(super) fn spawn<M: Model, O: Send + Sync + 'static>(
    journal: Journal<M>,
    settings: Settings,
    stats: Arc<Counters>,
    rx: mpsc::Receiver<Queued<M>>,
    publish: Sender<Arc<View<M>>>,
    exit: oneshot::Receiver<()>,
    post: Post<M, O>,
    done: impl FnOnce(Result<()>) + Send + 'static,
) -> Result<std::thread::JoinHandle<()>> {
    let rt = tokio::runtime::Handle::current();
    Ok(std::thread::Builder::new()
        .name("gravity-writer".into())
        .spawn(move || {
            if !post.sky {
                step_back();
            }
            // Pilots learn that the writer ended when the last sender is gone. Log the
            // cause first, because the process may not live long after that.
            let last = publish.clone();
            let run = writer::run(journal, settings, stats, rx, publish, exit, post);
            let result = rt.block_on(run);
            if let Err(error) = &result {
                tracing::error!("writer stopped: {error:#}");
            }
            drop(last);
            done(result);
        })?)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_time_of_the_universe_runs_both_ways() {
        let start = Instant::now();
        let time = Time::new(start, 1_000_000);
        let later = start + Duration::from_millis(250);
        assert_eq!(time.at(later), 1_250_000);
        assert_eq!(time.when(1_250_000), Some(later));
        assert_eq!(time.at(time.when(990_000).unwrap()), 990_000);
        // The sky gave a slow step 40 ms.
        time.set(start + Duration::from_millis(40), 1_000_000);
        assert_eq!(time.at(later), 1_210_000);
    }
}
