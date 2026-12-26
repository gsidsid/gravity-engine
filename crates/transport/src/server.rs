//! Bounded session server. Sockets share immutable committed cuts. A dedicated
//! writer thread reuses Tokio's asynchronous I/O for PostgreSQL, never for physics.
//! It stays on loopback unless [`Settings::public`] is set. It has no TLS of its own:
//! a public server belongs behind a proxy that terminates TLS and limits what each
//! address may open. See [`gate`] for what the server itself does about a flood.
use super::{
    wire::{self, packet::Body},
    *,
};
use anyhow::{Context, bail};
use axum::{
    Router,
    extract::{
        ConnectInfo, Path, State, WebSocketUpgrade,
        ws::{Message as Frame, WebSocket},
    },
    http::{HeaderMap, StatusCode, header},
    middleware,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use gravity_authority::{Event, Input, Receipt, Request, Sample, Session, WINDOW_US};
use gravity_store::Journal;
use replication::Publisher;
use std::{
    collections::VecDeque,
    net::IpAddr,
    ops::Deref,
    sync::{
        Arc, Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::Duration,
};
use tokio::{
    net::TcpListener,
    sync::{Semaphore, mpsc, oneshot, watch},
    time::{Instant, sleep_until, timeout},
};
use uuid::Uuid;

mod end;
mod gate;
mod mesh;
use end::End;
pub use mesh::{Mesh, Secret};
use mesh::{Outlines, Peers};
mod operator;
mod pace;
mod plan;
mod regions;
pub use regions::{Control, Orders, control};
use regions::{Entry, Hub, Open, Passed, Passing, Post, Region, Time};
mod stream;
mod writer;
const TIMEOUT: Duration = Duration::from_secs(2);
/// Unused join grants one pilot may hold. Each lasts ten seconds.
const GRANTS_EACH: usize = 16;
fn token() -> String {
    Uuid::new_v4().to_string()
}
/// A pause of the host or the database that puts a world this far behind stops it.
pub const STALL_LIMIT: Duration = Duration::from_millis(500);
/// Tests set this many milliseconds instead, so that a busy machine can't fail them.
const TEST_STALL: &str = "GRAVITY_TEST_STALL_MS";

#[derive(Clone)]
pub struct Settings {
    pub actors: u32,
    pub max_sessions: usize,
    pub origins: Vec<String>,
    pub stop_at_tick: Option<u64>,
    pub metrics_interval: u64,
    /// Only for an isolated single-domain universe. At the safety limit,
    /// commit a hold barrier before resuming with all manual controls neutral.
    pub recover_stalls: bool,
    /// [`STALL_LIMIT`], or up to 10 s in a test that is not about pauses. The world then
    /// catches up instead of stopping. Refused for a server that others can reach.
    pub stall_limit: Duration,
    /// Aggregate timings for (after_tick, through_tick], independent of reporting intervals.
    pub measure: Option<(u64, u64)>,
    /// Optional, server-side per-actor credentials. Empty is local development only.
    pub keys: BTreeMap<Actor, String>,
    /// Let the world's planner open and close regions. Off with `recover_stalls`.
    pub regions: bool,
    /// Accept a pilot listener that other machines can reach. Needs keys, and origins
    /// that all use https.
    pub public: bool,
    /// Accept an operator listener that other machines can reach. It has no
    /// credentials, so only a private network should.
    pub operator_public: bool,
}
impl Default for Settings {
    fn default() -> Self {
        Self {
            actors: 2,
            max_sessions: 64,
            origins: vec![ORIGIN.into(), "http://localhost:5173".into()],
            stop_at_tick: None,
            metrics_interval: 3600,
            recover_stalls: false,
            stall_limit: STALL_LIMIT,
            measure: None,
            keys: Default::default(),
            regions: true,
            public: false,
            operator_public: false,
        }
    }
}
impl Settings {
    /// Takes the pause limit from the environment, for tests that start a server program.
    pub fn read_test_limit(&mut self) -> Result<()> {
        if let Some(text) = std::env::var_os(TEST_STALL) {
            let ms = text.to_str().and_then(|t| t.parse().ok());
            self.stall_limit = Duration::from_millis(
                ms.with_context(|| format!("{TEST_STALL} is not a number of milliseconds"))?,
            );
        }
        Ok(())
    }
    /// The pause limit in milliseconds, if it is not the usual one.
    pub fn test_limit(&self) -> Option<u64> {
        (self.stall_limit != STALL_LIMIT).then_some(self.stall_limit.as_millis() as u64)
    }
    /// Whether these settings may serve on these addresses. [`run`] asks this too. A
    /// host should ask first, before it takes a world over from a running writer.
    pub fn check(&self, pilots: IpAddr, operator: Option<IpAddr>) -> Result<()> {
        ensure!(
            (1..=256).contains(&self.actors)
                && (1..=512).contains(&self.max_sessions)
                && self.metrics_interval > 0
                && self.measure.is_none_or(|(from, to)| from < to),
            "server settings"
        );
        ensure!(
            operator.is_none_or(|ip| ip.is_loopback()) || self.operator_public,
            "the operator listener stays on loopback unless it is made public explicitly"
        );
        let remote = self.origins.iter().any(|o| !local_origin(o));
        if self.stall_limit != STALL_LIMIT {
            ensure!(
                (STALL_LIMIT..=Duration::from_secs(10)).contains(&self.stall_limit),
                "a test may wait for a pause of 500 to 10000 ms"
            );
            ensure!(
                !(self.public || self.operator_public || remote) && pilots.is_loopback(),
                "a longer pause limit is only for tests on this machine"
            );
            ensure!(
                !self.recover_stalls,
                "a longer pause limit does not go together with recovering from stalls"
            );
        }
        ensure!(
            self.origins
                .iter()
                .all(|o| local_origin(o) || secure_origin(o)),
            "an origin must be https://host or https://host:port, or http on this machine"
        );
        if !pilots.is_loopback() {
            ensure!(
                self.public,
                "the pilot listener stays on loopback unless it is made public explicitly"
            );
            ensure!(
                !self.origins.is_empty() && self.origins.iter().all(|o| secure_origin(o)),
                "a public listener needs explicit https origins"
            );
        }
        if remote || !pilots.is_loopback() {
            ensure!(
                !self.keys.is_empty(),
                "a public listener or origin needs pilot keys"
            );
            let distinct: std::collections::BTreeSet<_> = self.keys.values().collect();
            ensure!(
                distinct.len() == self.keys.len()
                    && self
                        .keys
                        .values()
                        .all(|k| k.len() >= 32 && k.bytes().all(|b| b.is_ascii_graphic())),
                "each pilot key must be different and have 32 or more printable characters"
            );
        }
        Ok(())
    }
}
/// A browser sends an origin as scheme, lower-case host and any unusual port.
fn origin_host<'a>(origin: &'a str, scheme: &str) -> Option<&'a str> {
    let rest = origin.strip_prefix(scheme)?;
    let (host, port) = match rest.rsplit_once(':') {
        Some((host, port)) if !port.ends_with(']') => (host, Some(port)),
        _ => (rest, None),
    };
    let usual = if scheme == "https://" { "443" } else { "80" };
    port.is_none_or(|p| {
        let digits = p.bytes().all(|b| b.is_ascii_digit());
        digits && p != usual && !p.starts_with('0') && p.parse::<u16>().is_ok()
    })
    .then_some(host)
}
fn local_origin(origin: &str) -> bool {
    origin_host(origin, "http://").is_some_and(|h| matches!(h, "127.0.0.1" | "localhost" | "[::1]"))
}
fn secure_origin(origin: &str) -> bool {
    origin_host(origin, "https://").is_some_and(|h| {
        let name = h
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b"-.".contains(&b));
        let v6 = h.strip_prefix('[').and_then(|h| h.strip_suffix(']'));
        !h.is_empty() && name || v6.is_some_and(|h| h.parse::<std::net::Ipv6Addr>().is_ok())
    })
}
/// Compares digests, and always all of them, so the time taken says nothing about a key.
fn same_key(known: &str, given: &str) -> bool {
    let (a, b) = (
        gravity_store::digest(known.as_bytes()),
        gravity_store::digest(given.as_bytes()),
    );
    let different = a.iter().zip(&b).fold(0, |all, (x, y)| all | (x ^ y));
    std::hint::black_box(different) == 0
}
/// Where to serve. A lone pilot listener converts into this.
pub struct Listeners {
    pub pilots: TcpListener,
    /// Health, readiness and metrics, see [`run`].
    pub operator: Option<TcpListener>,
}
impl From<TcpListener> for Listeners {
    fn from(pilots: TcpListener) -> Self {
        Self {
            pilots,
            operator: None,
        }
    }
}
/// An event count. The writer's periodic report takes and clears the interval, which
/// is what this dereferences to. The operator endpoint reads the total.
#[derive(Default)]
struct Count {
    interval: AtomicU64,
    total: AtomicU64,
}
impl Count {
    fn add(&self, n: u64) {
        self.interval.fetch_add(n, Ordering::Relaxed);
        self.total.fetch_add(n, Ordering::Relaxed);
    }
    fn peak(&self, n: u64) {
        self.interval.fetch_max(n, Ordering::Relaxed);
        self.total.fetch_max(n, Ordering::Relaxed);
    }
    fn total(&self) -> u64 {
        self.total.load(Ordering::Relaxed)
    }
}
impl Deref for Count {
    type Target = AtomicU64;
    fn deref(&self) -> &AtomicU64 {
        &self.interval
    }
}
#[derive(Default)]
struct Counters {
    bytes: Count,
    frames: Count,
    keys: Count,
    event_bytes: Count,
    sent_events: Count,
    omitted: Count,
    peak_pending: Count,
    joins: Count,
    closed: Count,
    rejected: Count,
    /// Orders to split and merge that were done, and those that could not be.
    splits: Count,
    merges: Count,
    unmoved: Count,
    /// Grants and sockets turned away. Only the operator endpoint reports it.
    refused: Count,
    /// Why connections ended, in the order of [`End::ALL`].
    ends: [Count; End::ALL.len()],
}
impl Counters {
    fn moved(&self, done: &Count, ok: bool) {
        if ok { done } else { &self.unmoved }.add(1);
    }
}
struct View<M> {
    state: Domain<M>,
    history: BTreeMap<Actor, VecDeque<Event>>,
    sessions: BTreeMap<Actor, String>,
    fence: u64,
    /// The time of the universe when this state was due.
    universe_us: i64,
    /// How fast the clock of this region runs, where 1 is as fast as the universe.
    rate: f64,
    work: pace::Work,
}
impl<M: Model> View<M> {
    fn seen(&self, sky: bool) -> Seen<'_, Domain<M>> {
        Seen {
            state: &self.state,
            universe_us: self.universe_us,
            rate: self.rate,
            sky,
            ahead_us: 0,
            only: None,
        }
    }
}
/// Where a pilot is served.
enum Place<M: Model> {
    Here(Arc<Region<M>>),
    /// On another machine. The flag is set if the pilot's own entity is there.
    There(String, bool),
}
enum Ingress<M: Model> {
    /// The flag is set for a pilot who comes from another region of this server.
    Join(Session, bool),
    Leave(Session),
    Action(Request<M::Action>, oneshot::Sender<Receipt>),
    Sample(Sample<M::Control>),
    Lookup(Session, String, oneshot::Sender<Option<Receipt>>),
    /// Send these entities, or all, to another region. Answers when they left, on the clock
    /// of this one, or nothing if there were none.
    Depart {
        ids: Option<Vec<u64>>,
        target: String,
        /// Nobody has been in the target yet.
        fresh: bool,
        done: oneshot::Sender<Result<Option<i64>>>,
    },
    /// Something is on its way here. Answers when all of it has entered.
    Expect(oneshot::Sender<()>),
}
struct Queued<M: Model> {
    received: Instant,
    body: Ingress<M>,
}
struct App<A: Adapter> {
    adapter: A,
    settings: Settings,
    universe: String,
    /// The region whose clock is that of the universe. It can run on another machine.
    domain: String,
    grants: Mutex<BTreeMap<String, (Actor, Instant)>>,
    capacity: Arc<Semaphore>,
    tx: mpsc::Sender<Queued<A::Simulation>>,
    view: watch::Receiver<Arc<View<A::Simulation>>>,
    regions: watch::Receiver<Open<A::Simulation>>,
    entered: watch::Receiver<u64>,
    outlines: Outlines<A>,
    /// The other machines, if there can be any.
    peers: Option<Arc<Peers<A>>>,
    holding: Option<gravity_store::Holding>,
    time: Arc<Time>,
    passing: Arc<Passing<A::Simulation, A::Outline>>,
    stats: Arc<Counters>,
}
impl<A: Adapter> App<A> {
    /// The region that holds this pilot's own entity, if any does.
    fn home(&self, actor: Actor) -> Option<Arc<Region<A::Simulation>>> {
        let open = self.regions.borrow().clone();
        let here = |r: &&Arc<Region<_>>| self.adapter.home(&r.view.borrow().state, actor);
        open.iter().find(here).cloned()
    }
    /// Where the pilot's own entity is, if any machine has it.
    fn place(&self, actor: Actor) -> Option<Place<A::Simulation>> {
        if let Some(region) = self.home(actor) {
            return Some(Place::Here(region));
        }
        let machine = self.peers.as_ref()?.home(actor)?;
        Some(Place::There(machine, true))
    }
    /// Waits for the pilot's own entity, which should be here or arrive soon.
    async fn arrival(&self, actor: Actor) -> Result<Place<A::Simulation>> {
        let wait = async {
            loop {
                // Look at this server first. What others have told can be a moment old.
                if let Some(region) = self.home(actor) {
                    return Place::Here(region);
                }
                tokio::time::sleep(Duration::from_millis(20)).await;
                if self.home(actor).is_none()
                    && let Some(place) = self.place(actor)
                {
                    return place;
                }
            }
        };
        Ok(timeout(TIMEOUT, wait).await.map_err(|_| End::Late)?)
    }
    fn sky_here(&self) -> Option<Arc<Region<A::Simulation>>> {
        let open = self.regions.borrow();
        open.iter().find(|r| r.domain == self.domain).cloned()
    }
    /// Where pilots without an entity look on.
    fn sky(&self) -> Option<Place<A::Simulation>> {
        if let Some(region) = self.sky_here() {
            return Some(Place::Here(region));
        }
        let machine = self.peers.as_ref()?.runs(&self.domain)?;
        Some(Place::There(machine, false))
    }
    fn origin<'a>(&self, headers: &'a HeaderMap) -> Option<&'a str> {
        let s = headers.get(header::ORIGIN)?.to_str().ok()?;
        self.settings.origins.iter().any(|o| o == s).then_some(s)
    }
}
fn refuse<A: Adapter>(app: &App<A>, status: StatusCode) -> Response {
    app.stats.refused.add(1);
    status.into_response()
}
/// A browser asks this before it sends a key to another host than the page's own.
async fn preflight<A: Adapter>(State(app): State<Arc<App<A>>>, headers: HeaderMap) -> Response {
    let Some(origin) = app.origin(&headers) else {
        return refuse(&app, StatusCode::FORBIDDEN);
    };
    (
        StatusCode::NO_CONTENT,
        [
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, origin),
            (header::ACCESS_CONTROL_ALLOW_METHODS, "POST"),
            (header::ACCESS_CONTROL_ALLOW_HEADERS, "authorization"),
            (header::VARY, "origin"),
        ],
    )
        .into_response()
}
/// A connection carries one request. Kept open, it would only use up its time as a
/// visitor and might close under the next one.
async fn finish(mut response: Response) -> Response {
    if response.status() != StatusCode::SWITCHING_PROTOCOLS {
        let close = header::HeaderValue::from_static("close");
        response.headers_mut().insert(header::CONNECTION, close);
    }
    response
}
async fn grant<A: Adapter>(
    State(app): State<Arc<App<A>>>,
    Path(actor): Path<Actor>,
    headers: HeaderMap,
) -> Response {
    let Some(origin) = app.origin(&headers) else {
        return refuse(&app, StatusCode::FORBIDDEN);
    };
    if actor == 0 || actor > app.settings.actors {
        return refuse(&app, StatusCode::FORBIDDEN);
    }
    if !app.settings.keys.is_empty() {
        let authorization = headers
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.strip_prefix("Bearer "));
        if app
            .settings
            .keys
            .get(&actor)
            .zip(authorization)
            .is_none_or(|(known, given)| !same_key(known, given))
        {
            return refuse(&app, StatusCode::FORBIDDEN);
        }
    }
    let now = Instant::now();
    let mut grants = app.grants.lock().unwrap();
    grants.retain(|_, (_, until)| *until > now);
    // One pilot must not use up the grants of the others.
    let own = grants.values().filter(|(holder, _)| *holder == actor);
    if own.count() >= GRANTS_EACH || grants.len() >= 256 {
        return refuse(&app, StatusCode::TOO_MANY_REQUESTS);
    }
    let key = token();
    grants.insert(key.clone(), (actor, now + Duration::from_secs(10)));
    (
        [
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, origin),
            (header::CACHE_CONTROL, "no-store"),
            (header::VARY, "origin"),
        ],
        key,
    )
        .into_response()
}
async fn socket<A: Adapter>(
    State(app): State<Arc<App<A>>>,
    ConnectInfo(pass): ConnectInfo<gate::Pass>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> Response {
    if app.origin(&headers).is_none() {
        return refuse(&app, StatusCode::FORBIDDEN);
    }
    ws.max_frame_size(FRAME_LIMIT)
        .max_message_size(FRAME_LIMIT)
        .write_buffer_size(0)
        .max_write_buffer_size(1_048_576)
        .on_upgrade(move |socket| async move {
            stream::join(socket, pass, app.clone()).await;
            app.stats.closed.add(1);
        })
}
/// Resolves when the process is asked to stop, by Ctrl+C or by a service manager.
/// Requests count from the moment this is made, also while nothing waits on it.
#[cfg(unix)]
fn stop_signal() -> Result<impl Future<Output = ()>> {
    use tokio::signal::unix::{SignalKind, signal};
    let mut interrupt = signal(SignalKind::interrupt())?;
    let mut terminate = signal(SignalKind::terminate())?;
    Ok(async move {
        tokio::select! {
            _ = interrupt.recv() => {}
            _ = terminate.recv() => {}
        }
    })
}
#[cfg(not(unix))]
fn stop_signal() -> Result<impl Future<Output = ()>> {
    Ok(async {
        let _ = tokio::signal::ctrl_c().await;
    })
}
/// Serves one world until its stop tick, a stop signal or a failure. A signal stops new
/// work, then waits for the last commit and for committed events to be delivered. Regions
/// that were open when the world was saved go on, each at its own time.
///
/// The optional operator listener answers `GET /healthz`, `/readyz` and `/metrics`.
pub async fn run<A: Adapter>(
    listeners: impl Into<Listeners>,
    journal: Journal<A::Simulation>,
    adapter: A,
    settings: Settings,
) -> Result<()> {
    serve(listeners.into(), journal, adapter, settings, None, None).await
}
/// Like [`run`], for a world that can be divided into regions while it runs.
pub async fn run_regions<A: Adapter>(
    listeners: impl Into<Listeners>,
    journal: Journal<A::Simulation>,
    adapter: A,
    settings: Settings,
    orders: Orders,
) -> Result<()> {
    serve(
        listeners.into(),
        journal,
        adapter,
        settings,
        Some(orders),
        None,
    )
    .await
}
/// Like [`run_regions`], for a server that runs one region of a universe next to other
/// machines. The journal comes from a [`gravity_store::Host`], and so does the
/// [`Mesh::holding`], which the caller has to keep. Regions that other machines had are
/// not taken over yet.
pub async fn run_mesh<A: Adapter>(
    listeners: impl Into<Listeners>,
    journal: Journal<A::Simulation>,
    adapter: A,
    settings: Settings,
    orders: Orders,
    mesh: Mesh,
) -> Result<()> {
    serve(
        listeners.into(),
        journal,
        adapter,
        settings,
        Some(orders),
        Some(mesh),
    )
    .await
}
async fn serve<A: Adapter>(
    listeners: Listeners,
    mut journal: Journal<A::Simulation>,
    adapter: A,
    settings: Settings,
    orders: Option<Orders>,
    mesh: Option<Mesh>,
) -> Result<()> {
    let Listeners { pilots, operator } = listeners;
    let operator_ip = operator.as_ref().map(TcpListener::local_addr).transpose()?;
    settings.check(pilots.local_addr()?.ip(), operator_ip.map(|a| a.ip()))?;
    ensure!(journal.rules() == adapter.rules(), "server settings");
    if let Some(mesh) = &mesh {
        Peers::<A>::check(mesh)?;
    }
    let stop = stop_signal()?;
    ensure!(
        settings
            .stop_at_tick
            .is_none_or(|t| t > journal.state().tick),
        "stop tick already reached"
    );
    if journal.state().tick > 0 {
        journal.commit(&[Input::Resume]).await?;
        if settings.stop_at_tick == Some(journal.state().tick) {
            journal.maintenance().drain("recorder").await?;
            journal.maintenance().compact().await?;
            return Ok(());
        }
    }
    let (tx, rx) = mpsc::channel(1024);
    let stats = Arc::new(Counters::default());
    let time = Arc::new(Time::new(Instant::now(), journal.state().now));
    let passing = Arc::new(Passing::default());
    let (enter, entered) = watch::channel(0);
    let entered_tx = Arc::new(enter);
    let universe = journal.key().universe.clone();
    let mut domain = journal.key().domain.clone();
    let mut lag_us = 0;
    // Everything for the other machines ends with this.
    let mut meshed = tokio::task::JoinSet::new();
    let peers = mesh.as_ref().map(|mesh| {
        let leads = mesh.sky == domain;
        let (time, entered) = (time.clone(), entered_tx.clone());
        let peers = Peers::new(mesh, &universe, &adapter, time, leads, entered);
        let peers = Arc::new(peers);
        meshed.spawn(peers.clone().search(journal.pool().clone()));
        domain.clone_from(&mesh.sky);
        peers
    });
    let leads = domain == journal.key().domain;
    if let Some(peers) = peers.as_ref().filter(|_| !leads) {
        let universe_us = match peers.universe_us(TIMEOUT).await {
            Some(at_us) => at_us,
            None => {
                // Nobody has the clock now. Go on from where it was saved last.
                let sky = gravity_store::Key::new(&universe, &domain)?;
                let at_us = gravity_store::position(journal.pool(), &sky).await?;
                time.set(Instant::now(), at_us);
                at_us
            }
        };
        lag_us = (universe_us - journal.state().now).max(0);
    }
    let opening = regions::opening(&journal, lag_us).await?;
    let (publish, view) = watch::channel(Arc::new(opening));
    let first = Region {
        domain: journal.key().domain.clone(),
        tx: tx.clone(),
        view: view.clone(),
    };
    let (open, regions) = watch::channel(Arc::new(vec![Arc::new(first)]));
    let (failed, mut failures) = mpsc::unbounded_channel();
    let hub = Hub::new(
        journal.pool().clone(),
        journal.key().universe.clone(),
        adapter.clone(),
        &settings,
        stats.clone(),
        time.clone(),
        passing.clone(),
        open,
        entered_tx.clone(),
        failed,
        peers.clone(),
    );
    let orders = orders.unwrap_or_else(|| control().1);
    // Its orders start and end in the sky.
    let planner = (settings.regions && !settings.recover_stalls && leads)
        .then(|| adapter.planner())
        .flatten();
    let (plan_regions, plan_stats) = (regions.clone(), stats.clone());
    let (machines, holding) = mesh.map(|m| (m.listener, m.holding)).unzip();
    let app = Arc::new(App {
        adapter,
        settings: settings.clone(),
        universe,
        domain,
        grants: Default::default(),
        capacity: Arc::new(Semaphore::new(settings.max_sessions)),
        tx,
        view,
        regions,
        entered,
        outlines: Default::default(),
        peers,
        holding,
        time: time.clone(),
        passing: passing.clone(),
        stats: stats.clone(),
    });
    if let Some(listener) = machines {
        meshed.spawn(mesh::run(listener, app.clone()));
    }
    let router = Router::new()
        .route("/grant/{actor}", post(grant::<A>).options(preflight::<A>))
        .route("/ws", get(socket::<A>))
        .layer(middleware::map_response(finish))
        .with_state(app.clone());
    let gate = gate::Gate::new(
        pilots,
        gate::VISITORS,
        settings.max_sessions,
        gate::PATIENCE,
    );
    let capacity = app.capacity.clone();
    let sockets = u32::try_from(settings.max_sessions)?;
    let watch = operator::Operator::new(app, gate.watch());
    let _operator = operator.map(|listener| watch.clone().serve(listener));
    let (done_tx, done_rx) = oneshot::channel();
    let (exit_tx, exit_rx) = oneshot::channel();
    let post = Post {
        sky: leads,
        time,
        lag_us,
        passing,
        first: None,
        entered: entered_tx,
    };
    let join = regions::spawn(journal, settings, stats, rx, publish, exit_rx, post, |r| {
        let _ = done_tx.send(r);
    })?;
    let (hub_exit, hub_exits) = oneshot::channel();
    let planning = planner
        .map(|p| plan::spawn(p, plan_regions, orders.control(), plan_stats))
        .transpose()?;
    let hub = tokio::spawn(hub.obey(orders, hub_exits));
    let mut done = done_rx;
    // A failure must not skip what has to end below.
    let result = async {
        tokio::select! {
            result=&mut done=>result.context("writer exited")?,
            // A world can't go on without one of its regions.
            Some(error)=failures.recv()=>{
                let _=exit_tx.send(());
                done.await??;Err(error)
            }
            result=axum::serve(gate,router.into_make_service_with_connect_info::<gate::Pass>())=>{
                let _=exit_tx.send(());
                done.await??;Ok(result?)
            }
            _=stop=>{
                watch.stopping();
                let _=exit_tx.send(());
                done.await?
            }
        }
    }
    .await;
    let ended = join.join().map_err(|_| anyhow::anyhow!("writer panic"));
    if let Some(planning) = planning {
        planning.stop().await;
    }
    let _ = hub_exit.send(());
    let _ = hub.await;
    // Every pilot holds a permit until the socket is closed. Give them time to say why.
    let _ = timeout(end::PARTING * 2, capacity.acquire_many(sockets)).await;
    meshed.shutdown().await;
    ended.and(result)
}
