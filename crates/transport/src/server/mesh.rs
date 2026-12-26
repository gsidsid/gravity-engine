//! Machines that run regions of one world and show them to each other.
//!
//! Every machine asks every other one for the outlines of its regions, 20 times a second.
//! The next one is only sent once an earlier one has arrived, so a slow connection gets
//! fewer of them and never old ones. A machine that has been silent for a term is gone.
//!
//! Every machine also accepts every pilot and checks the grant itself. If the pilot's own
//! entity is in a region of another machine, the packets pass through to that machine.
//! See [`stream::relay`].
//!
//! Machines find each other in the `placements` table, where the name of a machine is the
//! address of its [`Mesh::listener`]. Both sides prove that they know the same secret.
//! What follows is neither encrypted nor signed, so machines belong on a private network.
use super::*;
use gravity_store::Holding;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::BTreeSet;
use std::{io, net::SocketAddr, sync::RwLock};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    task::JoinSet,
    time::{MissedTickBehavior, interval},
};

const SECRET: &str = "GRAVITY_MACHINE_SECRET";
const PERIOD: Duration = Duration::from_millis(50);
/// Outlines on their way to one machine. Three keep the rate up to 150 ms of round trip.
const IN_FLIGHT: u64 = 3;
/// How long a published state may be continued while its machine answers.
pub(super) const AHEAD: Duration = Duration::from_millis(200);
/// The same for entities that have entered a region which is still computing its first
/// state with them.
const BETWEEN: Duration = Duration::from_secs(2);
/// How often to look for other machines.
const SEARCH: Duration = Duration::from_millis(500);
/// Connections that have not proved yet that they come from a machine.
const STRANGERS: usize = 32;
const STRANGER_LIMIT: usize = 256;
/// Some 40 000 craft.
const MESSAGE_LIMIT: usize = 4 * 1024 * 1024;

/// What all machines of a universe know and nobody else. It has no way to print it.
#[derive(Clone)]
pub struct Secret(String);
impl std::fmt::Debug for Secret {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("Secret(..)")
    }
}
impl Secret {
    pub fn new(text: &str) -> Result<Self> {
        ensure!(
            text.len() >= 32 && text.bytes().all(|b| b.is_ascii_graphic()),
            "the secret of the machines must have 32 or more printable characters"
        );
        Ok(Self(text.into()))
    }
    /// From `GRAVITY_MACHINE_SECRET`. There is no option for it, because everybody on a
    /// machine can read the command line of a process.
    pub fn from_env() -> Result<Self> {
        let text = std::env::var(SECRET).map_err(|_| anyhow::anyhow!("{SECRET} is not set"))?;
        Self::new(&text)
    }
    fn mac(&self, side: &str, nonces: &[u8]) -> Hmac<Sha256> {
        let key = Hmac::<Sha256>::new_from_slice(self.0.as_bytes());
        key.expect("any key length")
            .chain_update(side)
            .chain_update(nonces)
    }
}

/// How a server takes part in a universe that runs on several machines.
pub struct Mesh {
    /// Where other machines connect.
    pub listener: TcpListener,
    /// The name of this machine in `placements`: the host and port at which others reach
    /// `listener`.
    pub machine: String,
    pub secret: Secret,
    /// The domain whose clock is the time of the universe, on whichever machine it runs.
    pub sky: String,
    /// The right to the first region of this server.
    pub holding: Holding,
    /// How long a machine may be silent. Use the term of the [`gravity_store::Host`].
    pub term: Duration,
    /// Accept a listener that is not on loopback. Only a private network may reach it.
    pub private_network: bool,
}

/// One region as another one sees it.
pub(super) struct Shown<O> {
    pub outline: Arc<O>,
    pub universe_us: i64,
    pub rate: f64,
    pub sky: bool,
    pub ahead_us: i64,
    pub only: Option<Vec<u64>>,
}
impl<O> Shown<O> {
    /// Only these entities, which have left the region since. The orbit of the outline
    /// carries them, and their own time goes on from their entry into the next region.
    fn between(self, ids: Vec<u64>, (universe_us, rate): Entry) -> Self {
        Self {
            universe_us,
            rate,
            ahead_us: BETWEEN.as_micros() as i64,
            sky: false,
            only: Some(ids),
            ..self
        }
    }
    /// For a view at this time of the universe.
    pub fn seen(&self, at_us: i64) -> Seen<'_, O> {
        let outside = self.only.is_some() && at_us < self.universe_us;
        Seen {
            state: &self.outline,
            universe_us: self.universe_us,
            rate: if outside { 0. } else { self.rate },
            sky: self.sky,
            ahead_us: self.ahead_us,
            only: self.only.as_deref(),
        }
    }
}
struct Drawn<A: Adapter> {
    of: Arc<View<A::Simulation>>,
    outline: Arc<A::Outline>,
    /// For other machines, made when the first one asks.
    sent: Option<(Entry, Vec<u8>)>,
}
/// Until they enter somewhere, their time stands still.
fn entry<M, O>(passed: &Passed<M, O>) -> Entry {
    let entry = passed.entry.get().copied();
    entry.unwrap_or((passed.view.universe_us, 0.))
}
/// The outline of each region of this server at its latest state, and of the last state
/// before each passage under the name of that. All pilots share them.
pub(super) struct Outlines<A: Adapter>(Mutex<BTreeMap<String, Drawn<A>>>);
impl<A: Adapter> Default for Outlines<A> {
    fn default() -> Self {
        Self(Mutex::default())
    }
}
impl<A: Adapter> Outlines<A> {
    fn with<T>(
        &self,
        adapter: &A,
        domain: &str,
        view: &Arc<View<A::Simulation>>,
        guide: Option<&A::Outline>,
        read: impl FnOnce(&mut Drawn<A>) -> Result<T>,
    ) -> Result<T> {
        let mut all = self.0.lock().unwrap();
        if let Some(drawn) = all.get_mut(domain).filter(|d| Arc::ptr_eq(&d.of, view)) {
            return read(drawn);
        }
        let mut outline = adapter.outline(&view.state)?;
        if let Some(guide) = guide {
            outline = adapter.guided(outline, guide);
        }
        let drawn = Drawn {
            of: view.clone(),
            outline: Arc::new(outline),
            sent: None,
        };
        all.insert(domain.into(), drawn);
        read(all.get_mut(domain).expect("just added"))
    }
    pub fn of(
        &self,
        adapter: &A,
        domain: &str,
        view: &Arc<View<A::Simulation>>,
        sky: bool,
    ) -> Result<Shown<A::Outline>> {
        self.drawn(adapter, domain, view, sky, None)
    }
    /// What has left a region and has not entered the next one.
    pub fn between(
        &self,
        adapter: &A,
        passed: &Passed<A::Simulation, A::Outline>,
    ) -> Result<Shown<A::Outline>> {
        let guide = passed.guide.as_deref();
        let shown = self.drawn(adapter, &passed.passage, &passed.view, false, guide)?;
        Ok(shown.between(passed.ids.clone(), entry(passed)))
    }
    fn drawn(
        &self,
        adapter: &A,
        name: &str,
        view: &Arc<View<A::Simulation>>,
        sky: bool,
        guide: Option<&A::Outline>,
    ) -> Result<Shown<A::Outline>> {
        let outline = self.with(adapter, name, view, guide, |d| Ok(d.outline.clone()))?;
        Ok(Shown {
            outline,
            universe_us: view.universe_us,
            rate: view.rate,
            sky,
            ahead_us: AHEAD.as_micros() as i64,
            only: None,
        })
    }
    /// Forget regions and passages that have ended.
    pub fn keep(
        &self,
        open: &[Arc<Region<A::Simulation>>],
        passing: &[Arc<Passed<A::Simulation, A::Outline>>],
    ) {
        let mut all = self.0.lock().unwrap();
        all.retain(|domain, _| {
            open.iter().any(|r| r.domain == *domain) || passing.iter().any(|p| p.passage == *domain)
        });
    }
}

/// What the first message of a connection between two machines asks for.
#[derive(serde::Serialize, serde::Deserialize)]
pub(super) enum Call {
    /// The outlines of all regions, until the connection ends.
    Watch,
    /// Something is on its way to this region. Answers when it has entered.
    Expect(String),
    /// Goes on with a pilot.
    Pass(Box<stream::Onward>),
}
/// Two servers of another universe or build must not mix.
#[derive(PartialEq, serde::Serialize, serde::Deserialize)]
struct Build {
    universe: String,
    rules: String,
    content: String,
    sky: String,
}
#[derive(serde::Serialize, serde::Deserialize)]
struct Sent {
    domain: String,
    /// Two machines can show one region while the old one does not know yet that it has
    /// lost it. The higher fence is right.
    fence: u64,
    universe_us: i64,
    rate: f64,
    sky: bool,
    /// Whose own entity is here.
    pilots: Vec<Actor>,
    outline: Vec<u8>,
    /// Only these entities. They are on their way to another region.
    only: Option<Vec<u64>>,
}
#[derive(serde::Serialize, serde::Deserialize)]
struct Report {
    serial: u64,
    /// The latest answer that has arrived, and how long ago.
    answered: Option<(u64, u64)>,
    /// The time of the universe, from the machine that has its clock.
    universe_us: Option<i64>,
    /// Each one is a [`Sent`].
    regions: Vec<Vec<u8>>,
    /// Each one is a [`Sent`] as well, with the last state before a passage.
    passing: Vec<Vec<u8>>,
}

struct Remote<O> {
    fence: u64,
    universe_us: i64,
    rate: f64,
    sky: bool,
    pilots: BTreeSet<Actor>,
    outline: Arc<O>,
    only: Option<Vec<u64>>,
}
impl<O: DeserializeOwned> Remote<O> {
    fn read(sent: &[u8]) -> Result<(String, Self)> {
        let sent: Sent = gravity_store::decode(sent)?;
        let region = Self {
            fence: sent.fence,
            universe_us: sent.universe_us,
            rate: sent.rate,
            sky: sent.sky,
            pilots: sent.pilots.into_iter().collect(),
            outline: Arc::new(gravity_store::decode(&sent.outline)?),
            only: sent.only,
        };
        Ok((sent.domain, region))
    }
}
impl<O> Remote<O> {
    fn shown(&self, silent: Duration) -> Shown<O> {
        let shown = Shown {
            outline: self.outline.clone(),
            universe_us: self.universe_us,
            rate: self.rate,
            sky: self.sky,
            // Its craft go on along their orbits until the machine is given up.
            ahead_us: (AHEAD + silent).as_micros() as i64,
            only: None,
        };
        match &self.only {
            Some(ids) => shown.between(ids.clone(), (self.universe_us, self.rate)),
            None => shown,
        }
    }
}
/// The last that was heard of one machine.
struct Peer<O> {
    heard: Instant,
    regions: BTreeMap<String, Remote<O>>,
    passing: Vec<Remote<O>>,
}
/// The other machines.
pub(super) struct Peers<A: Adapter> {
    machine: String,
    secret: Secret,
    build: Build,
    term: Duration,
    known: RwLock<BTreeMap<String, Peer<A::Outline>>>,
    time: Arc<Time>,
    /// This server has the clock of the universe itself.
    leads: bool,
    /// Set once the time of the universe is known.
    timed: watch::Sender<bool>,
    entered: Arc<watch::Sender<u64>>,
}
impl<A: Adapter> Peers<A> {
    pub fn new(
        mesh: &Mesh,
        universe: &str,
        adapter: &A,
        time: Arc<Time>,
        leads: bool,
        entered: Arc<watch::Sender<u64>>,
    ) -> Self {
        Self {
            machine: mesh.machine.clone(),
            secret: mesh.secret.clone(),
            build: Build {
                universe: universe.into(),
                rules: adapter.rules().into(),
                content: adapter.content().into(),
                sky: mesh.sky.clone(),
            },
            term: mesh.term,
            known: RwLock::default(),
            time,
            leads,
            timed: watch::channel(false).0,
            entered,
        }
    }
    pub fn check(mesh: &Mesh) -> Result<()> {
        ensure!(
            mesh.listener.local_addr()?.ip().is_loopback() || mesh.private_network,
            "the listener for machines stays on loopback unless its network is private"
        );
        Ok(())
    }
    /// Calls `read` for every region of a machine that still answers, once each.
    fn each<T>(
        &self,
        mut read: impl FnMut(&str, &str, &Remote<A::Outline>, Duration) -> Option<T>,
    ) -> Vec<T> {
        let known = self.known.read().unwrap();
        let mut best = BTreeMap::new();
        for (machine, peer) in &*known {
            let silent = peer.heard.elapsed();
            if silent >= self.term {
                continue;
            }
            for (domain, region) in &peer.regions {
                let place = best.entry(domain).or_insert((machine, region, silent));
                if place.1.fence < region.fence {
                    *place = (machine, region, silent);
                }
            }
        }
        best.into_iter()
            .filter_map(|(domain, (machine, region, silent))| read(machine, domain, region, silent))
            .collect()
    }
    /// The regions of other machines that this server doesn't run itself.
    pub fn others(&self, own: &[Arc<Region<A::Simulation>>]) -> Vec<Shown<A::Outline>> {
        self.each(|_, domain, region, silent| {
            let elsewhere = !own.iter().any(|r| r.domain == domain);
            elsewhere.then(|| region.shown(silent))
        })
    }
    /// What has left a region of another machine. Read [`Self::others`] before this, or an
    /// entity can be in neither.
    pub fn passing(&self) -> Vec<Shown<A::Outline>> {
        let known = self.known.read().unwrap();
        let answers = known.values().map(|p| (p, p.heard.elapsed()));
        let answers = answers.filter(|(_, silent)| *silent < self.term);
        answers
            .flat_map(|(p, silent)| p.passing.iter().map(move |r| r.shown(silent)))
            .collect()
    }
    /// The machine with this pilot's own entity.
    pub fn home(&self, actor: Actor) -> Option<String> {
        let here = |machine: &str, _: &str, region: &Remote<_>, _| {
            region.pilots.contains(&actor).then(|| machine.to_owned())
        };
        self.each(here).pop()
    }
    pub fn runs(&self, domain: &str) -> Option<String> {
        let here = |m: &str, d: &str, _: &Remote<_>, _| (d == domain).then(|| m.to_owned());
        self.each(here).pop()
    }
    /// A region that another machine runs.
    pub fn shown(&self, domain: &str) -> Option<Shown<A::Outline>> {
        let here = |_: &str, d: &str, region: &Remote<A::Outline>, silent| {
            (d == domain).then(|| region.shown(silent))
        };
        self.each(here).pop()
    }
    pub fn sky(&self) -> &str {
        &self.build.sky
    }
    pub fn name(&self) -> &str {
        &self.machine
    }
    pub fn answers(&self, machine: &str) -> bool {
        let known = self.known.read().unwrap();
        known
            .get(machine)
            .is_some_and(|p| p.heard.elapsed() < self.term)
    }
    /// The time of the universe, once another machine has told it.
    pub async fn universe_us(&self, most: Duration) -> Option<i64> {
        let mut timed = self.timed.subscribe();
        let known = timeout(most, timed.wait_for(|known| *known)).await;
        known.is_ok().then(|| self.time.at(Instant::now()))
    }
    /// Something is on its way to a region of another machine. Returns once it is there.
    pub async fn expect(&self, domain: &str) -> Result<()> {
        let machine = self.runs(domain).context("no machine runs this region")?;
        let mut pipe = self.dial(&machine, &Call::Expect(domain.into())).await?;
        let answer = timeout(self.term.max(TIMEOUT), pipe.receive()).await??;
        ensure!(answer.is_some(), "the other machine did not confirm it");
        Ok(())
    }
    /// Like [`Self::expect`], for as long as somebody can still answer. What left is safe
    /// in the database, and whoever takes that region over finds it there.
    pub async fn announce(&self, domain: &str) -> Result<()> {
        let start = Instant::now();
        loop {
            match self.expect(domain).await {
                Err(_) if start.elapsed() < self.term => tokio::time::sleep(PERIOD).await,
                result => return result,
            }
        }
    }
    pub async fn dial(&self, machine: &str, call: &Call) -> Result<Pipe> {
        let open = async {
            let mut pipe = Pipe::new(TcpStream::connect(machine).await?)?;
            pipe.prove(&self.secret, true).await?;
            pipe.send(&gravity_store::encode(&self.build)?).await?;
            pipe.send(&gravity_store::encode(call)?).await?;
            Ok(pipe)
        };
        timeout(TIMEOUT, open).await?
    }
    /// Follows one machine until it is dropped.
    async fn follow(&self, machine: &str) {
        loop {
            if let Err(error) = self.listen(machine).await {
                tracing::debug!("no regions from {machine}: {error:#}");
            }
            tokio::time::sleep(PERIOD * 5).await;
        }
    }
    async fn listen(&self, machine: &str) -> Result<()> {
        let mut pipe = self.dial(machine, &Call::Watch).await?;
        let mut asked = VecDeque::new();
        let mut trips = Trips::default();
        loop {
            let bytes = timeout(self.term, pipe.receive()).await??;
            let heard = Instant::now();
            let report: Report = gravity_store::decode(&bytes.context("it closed")?)?;
            pipe.send(&report.serial.to_le_bytes()).await?;
            asked.push_back((report.serial, Instant::now()));
            if let Some((serial, held_us)) = report.answered {
                asked.retain(|(n, _)| *n >= serial);
                if let Some((n, at)) = asked.front()
                    && *n == serial
                {
                    let trip = (heard - *at).saturating_sub(Duration::from_micros(held_us));
                    if let Some(universe_us) = report.universe_us.filter(|_| !self.leads)
                        && let Some((when, at_us)) = trips.add(trip, heard, universe_us)
                    {
                        self.set_time(when, at_us);
                    }
                }
            }
            let mut regions = BTreeMap::new();
            for sent in report.regions {
                let (domain, region) = Remote::read(&sent)?;
                regions.insert(domain, region);
            }
            let passing = report.passing.iter().map(|sent| Ok(Remote::read(sent)?.1));
            let passing = passing.collect::<Result<_>>()?;
            let peer = Peer {
                heard,
                regions,
                passing,
            };
            let mut known = self.known.write().unwrap();
            let homes = |p: &Peer<_>| -> BTreeSet<Actor> {
                let all = p.regions.values().flat_map(|r| r.pilots.iter());
                all.copied().collect()
            };
            let now = homes(&peer);
            let before = known.insert(machine.into(), peer);
            drop(known);
            if before.is_none_or(|p| homes(&p) != now) {
                self.entered.send_modify(|n| *n += 1);
            }
        }
    }
    /// Another machine has the clock of the universe. Follow it without small steps.
    fn set_time(&self, when: Instant, at_us: i64) {
        let off = at_us - self.time.at(when);
        let step = if *self.timed.borrow() && off.abs() < 250_000 {
            off / 8
        } else {
            off
        };
        self.time.set(when, at_us - off + step);
        self.timed
            .send_if_modified(|known| !std::mem::replace(known, true));
    }
    /// Looks for other machines and follows each of them.
    pub async fn search(self: Arc<Self>, pool: gravity_store::Pool) {
        let mut following = BTreeMap::<String, tokio::task::AbortHandle>::new();
        let mut tasks = JoinSet::new();
        loop {
            match gravity_store::placements(&pool, &self.build.universe).await {
                Ok(placements) => {
                    let found: BTreeSet<_> = placements
                        .into_iter()
                        .filter(|p| p.held && p.machine != self.machine)
                        .map(|p| p.machine)
                        .collect();
                    following.retain(|machine, task| {
                        // The database can be behind a machine that still answers.
                        let keep = found.contains(machine) || self.answers(machine);
                        if !keep {
                            task.abort();
                            self.known.write().unwrap().remove(machine);
                        }
                        keep
                    });
                    for machine in found {
                        following.entry(machine.clone()).or_insert_with(|| {
                            let peers = self.clone();
                            tasks.spawn(async move { peers.follow(&machine).await })
                        });
                    }
                }
                Err(error) => tracing::warn!("cannot look for machines: {error:#}"),
            }
            while tasks.try_join_next().is_some() {}
            tokio::time::sleep(SEARCH).await;
        }
    }
}
/// Finds the moment at which another clock was read from the quickest of the last round
/// trips. One that takes longer was held up on an unknown side.
#[derive(Default)]
struct Trips(VecDeque<(Duration, Instant, i64)>);
impl Trips {
    /// Returns a pair of the two clocks if this is the best one lately.
    fn add(&mut self, trip: Duration, heard: Instant, at_us: i64) -> Option<(Instant, i64)> {
        self.0.push_back((trip, heard, at_us));
        if self.0.len() > 16 {
            self.0.pop_front();
        }
        // A clock that was slowed since makes an old pair wrong, so only use the new one.
        let best = self.0.iter().map(|t| t.0).min()?;
        (trip <= best + Duration::from_millis(1))
            .then(|| (heard, at_us + (trip / 2).as_micros() as i64))
    }
}

/// Messages over one connection. Reading can be cancelled at any point.
pub(super) struct Pipe {
    stream: TcpStream,
    buffer: Vec<u8>,
    limit: usize,
}
impl Pipe {
    fn new(stream: TcpStream) -> io::Result<Self> {
        stream.set_nodelay(true)?;
        Ok(Self {
            stream,
            buffer: vec![],
            limit: STRANGER_LIMIT,
        })
    }
    /// The next message, or `None` at the end.
    pub async fn receive(&mut self) -> io::Result<Option<Vec<u8>>> {
        loop {
            if let Some(head) = self.buffer.first_chunk() {
                let size = u32::from_le_bytes(*head) as usize;
                if size > self.limit {
                    return Err(io::ErrorKind::InvalidData.into());
                }
                if self.buffer.len() >= 4 + size {
                    let message = self.buffer[4..4 + size].to_vec();
                    self.buffer.drain(..4 + size);
                    return Ok(Some(message));
                }
            }
            if self.stream.read_buf(&mut self.buffer).await? == 0 {
                return match self.buffer.is_empty() {
                    true => Ok(None),
                    false => Err(io::ErrorKind::UnexpectedEof.into()),
                };
            }
        }
    }
    pub async fn send(&mut self, message: &[u8]) -> io::Result<()> {
        let size = u32::try_from(message.len()).ok();
        let size = size.filter(|n| *n as usize <= MESSAGE_LIMIT);
        let size = size.ok_or(io::ErrorKind::InvalidData)?;
        let mut all = Vec::with_capacity(4 + message.len());
        all.extend(size.to_le_bytes());
        all.extend(message);
        self.stream.write_all(&all).await
    }
    /// Shows the other side that this one knows the secret, and asks the same of it.
    async fn prove(&mut self, secret: &Secret, caller: bool) -> Result<()> {
        let sides = ["gravity caller", "gravity machine"];
        let (own, other) = if caller { (0, 1) } else { (1, 0) };
        let nonce = [Uuid::new_v4(), Uuid::new_v4()]
            .map(Uuid::into_bytes)
            .concat();
        self.send(&nonce).await?;
        let theirs = self.receive().await?.context("it closed")?;
        ensure!(
            theirs.len() == nonce.len() && theirs != nonce,
            "bad greeting"
        );
        // Both sides put the nonces in the same order.
        let nonces = match caller {
            true => [nonce, theirs].concat(),
            false => [theirs, nonce].concat(),
        };
        if caller {
            let proof = secret.mac(sides[own], &nonces).finalize().into_bytes();
            self.send(&proof).await?;
        }
        let proof = self.receive().await?.context("it closed")?;
        let known = secret.mac(sides[other], &nonces).verify_slice(&proof);
        known.map_err(|_| anyhow::anyhow!("it has another secret"))?;
        if !caller {
            let proof = secret.mac(sides[own], &nonces).finalize().into_bytes();
            self.send(&proof).await?;
        }
        self.limit = MESSAGE_LIMIT;
        Ok(())
    }
}

/// Everything that a server does for the other machines, until it is dropped.
pub(super) async fn run<A: Adapter>(listener: TcpListener, app: Arc<App<A>>) {
    let Some(peers) = app.peers.clone() else {
        return;
    };
    let strangers = Arc::new(Semaphore::new(STRANGERS));
    let mut calls = JoinSet::new();
    loop {
        while calls.try_join_next().is_some() {}
        let Ok(stranger) = strangers.clone().acquire_owned().await else {
            return;
        };
        let (stream, from) = match listener.accept().await {
            Ok(accepted) => accepted,
            Err(_) => {
                tokio::time::sleep(PERIOD).await;
                continue;
            }
        };
        let (app, peers) = (app.clone(), peers.clone());
        calls.spawn(async move {
            let called = async {
                let mut pipe = Pipe::new(stream)?;
                pipe.prove(&peers.secret, false).await?;
                let build = pipe.receive().await?.context("it closed")?;
                let build: Build = gravity_store::decode(&build)?;
                ensure!(build == peers.build, "it has another world or build");
                let call = pipe.receive().await?.context("it closed")?;
                anyhow::Ok((pipe, gravity_store::decode::<Call>(&call)?))
            };
            let called = timeout(TIMEOUT, called).await;
            drop(stranger);
            let result = match called.map_err(anyhow::Error::from).and_then(|r| r) {
                Ok((pipe, call)) => answer(pipe, call, &app).await,
                Err(error) => Err(error),
            };
            if let Err(error) = result {
                log(from, &error);
            }
        });
    }
}
fn log(from: SocketAddr, error: &anyhow::Error) {
    // Anyone on the network can cause this, so it must not fill the log.
    tracing::debug!("connection of machine {from} ended: {error:#}");
}
async fn answer<A: Adapter>(mut pipe: Pipe, call: Call, app: &App<A>) -> Result<()> {
    match call {
        Call::Watch => show(pipe, app).await,
        Call::Expect(domain) => {
            let open = app.regions.borrow().clone();
            let region = open.iter().find(|r| r.domain == domain);
            let (tx, entered) = oneshot::channel();
            let region = region.context("no such region")?;
            region.order(Ingress::Expect(tx)).await?;
            entered.await?;
            Ok(pipe.send(&[]).await?)
        }
        Call::Pass(pilot) => stream::receive(pipe, *pilot, app).await,
    }
}
async fn show<A: Adapter>(mut pipe: Pipe, app: &App<A>) -> Result<()> {
    let mut clock = interval(PERIOD);
    clock.set_missed_tick_behavior(MissedTickBehavior::Delay);
    let (mut serial, mut answered) = (0, None);
    loop {
        let waiting = serial - answered.map_or(0, |(n, _)| n);
        tokio::select! {
            _ = clock.tick(), if waiting < IN_FLIGHT => {
                serial += 1;
                let (regions, passing) = sent(app)?;
                let sky = app.sky_here().is_some();
                let now = Instant::now();
                let report = Report {
                    serial,
                    answered: answered.map(|(n, at): (u64, Instant)| {
                        (n, (now - at).as_micros() as u64)
                    }),
                    universe_us: sky.then(|| app.time.at(now)),
                    regions,
                    passing,
                };
                let report = gravity_store::encode(&report)?;
                timeout(app.peers.as_ref().map_or(TIMEOUT, |p| p.term), pipe.send(&report)).await??;
            }
            message = pipe.receive() => {
                let Some(message) = message? else { return Ok(()) };
                let n = u64::from_le_bytes(message.as_slice().try_into()?);
                ensure!(n <= serial, "an answer to nothing");
                answered = Some((n, Instant::now()));
            }
        }
    }
}
/// The regions of this server and what has left them. Without the right to its regions it
/// shows none.
#[allow(clippy::type_complexity)]
fn sent<A: Adapter>(app: &App<A>) -> Result<(Vec<Vec<u8>>, Vec<Vec<u8>>)> {
    let open = app.regions.borrow().clone();
    if app.holding.as_ref().is_some_and(|h| h.left().is_zero()) {
        return Ok((vec![], vec![]));
    }
    let draw = |name: &str,
                view: &Arc<View<A::Simulation>>,
                sky,
                passed: Option<&Passed<A::Simulation, A::Outline>>| {
        let only = passed.map(|p| &p.ids);
        let guide = passed.and_then(|p| p.guide.as_deref());
        app.outlines.with(&app.adapter, name, view, guide, |drawn| {
            let at = passed.map_or((view.universe_us, view.rate), entry);
            if let Some((_, sent)) = drawn.sent.as_ref().filter(|(of, _)| *of == at) {
                return Ok(sent.clone());
            }
            let home = |a: &Actor| only.is_none() && app.adapter.home(&view.state, *a);
            let sent = gravity_store::encode(&Sent {
                domain: name.into(),
                fence: view.fence,
                universe_us: at.0,
                rate: at.1,
                sky,
                pilots: (1..=app.settings.actors).filter(home).collect(),
                outline: gravity_store::encode(&*drawn.outline)?,
                only: only.cloned(),
            })?;
            drawn.sent = Some((at, sent.clone()));
            Ok(sent)
        })
    };
    let mut regions = Vec::new();
    for region in open.iter() {
        let view = region.view.borrow().clone();
        regions.push(draw(
            &region.domain,
            &view,
            region.domain == app.domain,
            None,
        )?);
    }
    // After the regions, or an entity could be in neither.
    let all = app.passing.all();
    app.outlines.keep(&open, &all);
    let passing = all
        .iter()
        .map(|p| draw(&p.passage, &p.view, false, Some(p)));
    let passing = passing.collect::<Result<_>>()?;
    Ok((regions, passing))
}

#[cfg(test)]
mod tests {
    use super::*;

    const LIMIT: Duration = Duration::from_secs(5);
    fn secret(letter: &str) -> Secret {
        Secret::new(&letter.repeat(32)).unwrap()
    }
    async fn pair() -> (Pipe, Pipe) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let (caller, machine) = tokio::join!(TcpStream::connect(address), listener.accept());
        let pipe = |stream| Pipe::new(stream).unwrap();
        (pipe(caller.unwrap()), pipe(machine.unwrap().0))
    }
    async fn meet(caller: Secret, machine: Secret) -> (Result<()>, Result<()>) {
        let (mut a, mut b) = pair().await;
        // Whoever refuses hangs up, so the other side never waits for long.
        let a = tokio::spawn(async move { a.prove(&caller, true).await });
        let b = tokio::spawn(async move { b.prove(&machine, false).await });
        let both = async { (a.await.unwrap(), b.await.unwrap()) };
        timeout(LIMIT, both).await.unwrap()
    }
    #[tokio::test]
    async fn only_machines_with_the_same_secret_meet() {
        let (a, b) = meet(secret("a"), secret("a")).await;
        assert!(a.is_ok() && b.is_ok(), "{a:?} {b:?}");
        let (a, b) = meet(secret("a"), secret("b")).await;
        assert!(a.is_err() && b.is_err());
        assert!(Secret::new("short").is_err());
        assert_eq!(format!("{:?}", secret("a")), "Secret(..)");
    }
    /// Someone without the secret sends back what they hear.
    #[tokio::test]
    async fn an_echo_proves_nothing() {
        let (mut a, mut b) = pair().await;
        let echo = async {
            while let Ok(Some(message)) = b.receive().await {
                if b.send(&message).await.is_err() {
                    break;
                }
            }
        };
        let known = secret("a");
        let proof = async { a.prove(&known, true).await };
        let result = timeout(LIMIT, async {
            tokio::select! { result = proof => result, _ = echo => panic!("it hung up") }
        });
        assert!(result.await.unwrap().is_err());
    }
    #[tokio::test]
    async fn a_stranger_cannot_make_the_server_hold_much() {
        let (mut a, mut b) = pair().await;
        a.send(&[0; STRANGER_LIMIT + 1]).await.unwrap();
        let error = b.receive().await.unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
    }
    /// The server reads next to other work and stops reading at any moment.
    #[tokio::test]
    async fn a_message_survives_a_read_that_was_given_up() {
        let (mut a, mut b) = pair().await;
        b.limit = MESSAGE_LIMIT;
        let long: Vec<u8> = (0..100_000u32).map(|n| n as u8).collect();
        let mut raw = (long.len() as u32).to_le_bytes().to_vec();
        raw.extend(&long);
        for part in raw.chunks(9_999) {
            a.stream.write_all(part).await.unwrap();
            let given_up = timeout(Duration::from_millis(2), b.receive()).await;
            if let Ok(message) = given_up {
                assert_eq!(message.unwrap().unwrap(), long);
                return;
            }
        }
        let message = timeout(LIMIT, b.receive()).await.unwrap();
        assert_eq!(message.unwrap().unwrap(), long);
    }
    #[test]
    fn a_slow_round_trip_does_not_move_the_clock() {
        let mut trips = Trips::default();
        let now = Instant::now();
        let ms = Duration::from_millis;
        assert_eq!(trips.add(ms(10), now, 1_000), Some((now, 6_000)));
        assert_eq!(trips.add(ms(80), now, 2_000), None);
        assert_eq!(trips.add(ms(8), now, 3_000), Some((now, 7_000)));
        // The way became longer for good. It is believed once the old ones are gone.
        let moved = (0..20).position(|_| trips.add(ms(40), now, 4_000).is_some());
        assert_eq!(moved, Some(15));
    }
}
