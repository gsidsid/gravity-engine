//! One server runs a world in two regions, of which one is far too slow for real time.
#![cfg(feature = "physical")]
use anyhow::{Context, Result, ensure};
use gravity_authority::*;
use gravity_coupling::{Physical, fixture};
use gravity_fleet::{Access, Action, Manual, flight_slot};
use gravity_flight::Vector;
use gravity_runtime::Phase;
use gravity_store::{Journal, Key};
use gravity_transport::{
    Adapter, REGIONS, Sections, Seen,
    client::Client,
    server::{self, Control, Settings},
    wire,
};
use gravity_universe::{
    DOMAIN, EPOCH, FEATURE, orbit,
    physical::{Combined, ENGINEERING},
    pilot,
};
use prost::Message;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::Duration;
use tokio::{net::TcpListener, task::JoinHandle, time::Instant};

const RULES: &str = "gravity.tests.heavy.1";
/// A replay should not wait like the server did.
static WAIT: AtomicBool = AtomicBool::new(true);
/// The tests share that switch.
static ONE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
/// Three ticks of real time, for one tick of a region.
const WORK: Duration = Duration::from_millis(50);

/// The real physical world, where a region besides the sky has too much to do.
#[derive(Clone, Serialize, Deserialize)]
struct Heavy {
    world: Physical,
    heavy: bool,
}
type Checked<T> = std::result::Result<T, String>;
impl Model for Heavy {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Checked<()> {
        self.world.validate(at)
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        self.world.permit(actor, slot, op)
    }
    fn phase(a: &Action) -> Phase {
        Physical::phase(a)
    }
    fn next(&self, from: i64, limit: i64) -> Checked<i64> {
        self.world.next(from, limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Checked<()> {
        if self.heavy && WAIT.load(Relaxed) {
            std::thread::sleep(WORK);
        }
        self.world.arrive(from, out)
    }
    fn apply(&mut self, c: Call<Action>, a: &Action, out: &mut Emit) -> Checked<&'static str> {
        self.world.apply(c, a, out)
    }
    fn neutral(value: &Manual) -> bool {
        Physical::neutral(value)
    }
    fn control(&mut self, s: Slot, v: Option<&Manual>, out: &mut Emit) -> Checked<bool> {
        self.world.control(s, v, out)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Checked<()> {
        self.world.resolve(phase, out)
    }
    fn members(&self) -> Vec<u64> {
        self.world.members()
    }
    fn region(&self, now: i64, ids: &[u64]) -> Checked<Self> {
        let world = self.world.region(now, ids)?;
        Ok(Self { world, heavy: true })
    }
    fn depart(&mut self, ids: &[u64], guide: bool) -> Checked<(Vec<u8>, Vec<Actor>)> {
        self.world.depart(ids, guide)
    }
    fn admit(&mut self, body: &[u8], left: i64, now: i64) -> Checked<()> {
        self.world.admit(body, left, now)
    }
}
#[derive(Clone)]
struct Wrapped;
fn plain(d: &Domain<Heavy>) -> Domain<Physical> {
    Domain {
        epoch_us: d.epoch_us,
        hz: d.hz,
        tick: d.tick,
        now: d.now,
        model: d.model.world.clone(),
        leases: d.leases.clone(),
        cursors: d.cursors.clone(),
    }
}
impl Adapter for Wrapped {
    type Simulation = Heavy;
    fn features(&self) -> &[&str] {
        &[FEATURE, ENGINEERING]
    }
    fn rules(&self) -> &str {
        RULES
    }
    fn content(&self) -> &str {
        "heavy.1"
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        Combined::Physical.action(p)
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        Combined::Physical.control(p)
    }
    fn project(&self, d: &Domain<Heavy>, actor: Actor) -> Result<Sections> {
        Combined::Physical.project(&plain(d), actor)
    }
    fn home(&self, d: &Domain<Heavy>, actor: Actor) -> bool {
        d.model.world.fleet.subject(actor).is_some()
    }
    fn look(
        &self,
        own: Seen<Heavy>,
        all: &[Seen<Heavy>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        fn other<'a>(s: &Seen<'a, Heavy>, state: &'a Domain<Physical>) -> Seen<'a, Physical> {
            Seen {
                state,
                universe_us: s.universe_us,
                rate: s.rate,
                sky: s.sky,
                only: s.only,
            }
        }
        let states: Vec<_> = all.iter().map(|s| plain(s.state)).collect();
        let others: Vec<_> = all.iter().zip(&states).map(|(s, d)| other(s, d)).collect();
        let state = plain(own.state);
        Combined::Physical.look(other(&own, &state), &others, actor, ahead)
    }
}

/// Six craft. The first three fly close together.
fn world() -> Result<Domain<Heavy>> {
    let mut p = fixture(EPOCH, 6, 0, 4, Access::SharedService).map_err(anyhow::Error::msg)?;
    let lead = p.fleet.ships[&1]
        .vehicle
        .state()
        .map_err(anyhow::Error::msg)?;
    for (id, at) in [(2, 30.), (3, 60.)] {
        let ship = p.fleet.ships.get_mut(&id).unwrap();
        let place = lead.r_m + Vector::z() * at;
        ship.vehicle
            .set_motion(place, lead.v_m_s)
            .map_err(anyhow::Error::msg)?;
    }
    let model = Heavy {
        world: p,
        heavy: false,
    };
    Domain::new(EPOCH, 60, model).map_err(anyhow::Error::msg)
}
struct Server {
    port: u16,
    control: Control,
    run: JoinHandle<Result<()>>,
}
async fn open(universe: &str) -> Result<Server> {
    let pool = gravity_store::connect().await?;
    let journal = Journal::acquire(pool, Key::new(universe, DOMAIN)?, RULES, world()?).await?;
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let port = listener.local_addr()?.port();
    let settings = Settings {
        actors: 6,
        stall_limit: Duration::from_secs(5),
        ..Default::default()
    };
    let (control, orders) = server::control();
    let run = server::run_regions(listener, journal, Wrapped, settings, orders);
    let run = tokio::spawn(run);
    Ok(Server { port, control, run })
}
async fn enter(port: u16, universe: &str, actor: u32, follows: bool) -> Result<Client> {
    let grant = tokio::task::spawn_blocking(move || pilot::local_grant(port, actor)).await??;
    let mut hello = Combined::Physical.hello(grant, 0);
    hello.rules = RULES.into();
    hello.content = "heavy.1".into();
    if follows {
        hello.features.push(REGIONS.into());
    }
    Client::connect(port, universe, DOMAIN, hello).await
}
/// The saved time of each domain.
async fn clocks(universe: &str, domain: &str) -> Result<(i64, i64)> {
    let pool = gravity_store::connect().await?;
    let mut at = [0; 2];
    for (at, domain) in at.iter_mut().zip([DOMAIN, domain]) {
        let key = Key::new(universe, domain)?;
        *at = gravity_store::position(&pool, &key).await?;
    }
    Ok((at[0], at[1]))
}
/// Follows one contact for a while and returns the largest step that its own speed does
/// not explain, in metres.
async fn jumps(c: &mut Client, wall: Duration) -> Result<f64> {
    let point = |v: &Option<gravity_universe::flight::v1::Vec3>| {
        let v = v.as_ref().unwrap();
        Vector::new(v.x.unwrap(), v.y.unwrap(), v.z.unwrap())
    };
    let end = Instant::now() + wall;
    let mut last: Option<(i64, Vector, Vector)> = None;
    let mut worst = 0f64;
    let mut seen = 0;
    let mut handle = None;
    while Instant::now() < end {
        c.update().await?;
        let Some(p) = nearest(c, |m: &orbit::v1::Measurement| point(&m.position_m)) else {
            continue;
        };
        // It is never out of sight, also not on its way from one region to the other.
        let followed = *handle.get_or_insert(p.handle);
        ensure!(followed == p.handle, "craft {followed} vanished");
        let now = (p.observed_us, point(&p.position_m), point(&p.velocity_m_s));
        if let Some((at, r, v)) = last.replace(now) {
            let dt = (now.0 - at) as f64 / 1e6;
            worst = worst.max((now.1 - r - (v + now.2) * 0.5 * dt).norm());
            seen += 1;
        }
    }
    ensure!(seen > 10, "saw the other region only {seen} times");
    Ok(worst)
}
fn nearest(
    c: &Client,
    at: impl Fn(&orbit::v1::Measurement) -> Vector,
) -> Option<orbit::v1::Measurement> {
    let start = Vector::new(200_000., 0., 0.);
    let all = c
        .replica
        .visible
        .iter()
        .filter(|(k, _)| k.starts_with("contact."));
    let all = all.filter_map(|(_, p)| orbit::v1::Measurement::decode(p.data.as_slice()).ok());
    all.min_by(|a, b| {
        let far = |m| (at(m) - start).norm();
        // Of three close craft always the same one.
        far(a).total_cmp(&far(b)).then(a.handle.cmp(&b.handle))
    })
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_slow_region_holds_nobody_up_and_comes_back_whole() -> Result<()> {
    const NAME: &str = "regions";
    let _one = ONE.lock().await;
    WAIT.store(true, Relaxed);
    let server = open(NAME).await?;
    let mut inside = enter(server.port, NAME, 1, true).await?;
    let mut old = enter(server.port, NAME, 2, false).await?;
    let mut outside = enter(server.port, NAME, 4, true).await?;
    let lease = pilot::claim(&mut inside, "claim-1").await?;
    ensure!(
        server.control.split(vec![99], None).await.is_err(),
        "an unknown craft"
    );
    let region = server.control.split(vec![1, 2, 3], None).await?;

    // The first pilot goes along on the same connection and with the same lease.
    while inside.moves == 0 {
        inside.update().await?;
    }
    let kept = inside.replica.windows.first().context("no window")?;
    ensure!(kept.lease == lease && kept.generation == 2, "{kept:?}");
    // The other pilot's client can't, and joins again.
    let ended = loop {
        if let Err(error) = old.update().await {
            break error.to_string();
        }
    };
    ensure!(ended.contains("moved"), "{ended}");
    let old = enter(server.port, NAME, 2, false).await?;
    ensure!(pilot::own(&old)?.subject == 2);

    // Both clocks, over the same four seconds.
    let before = clocks(NAME, &region).await?;
    let started = Instant::now();
    let reads = async {
        while started.elapsed() < Duration::from_secs(4) {
            inside.update().await?;
        }
        anyhow::Ok(())
    };
    let (jump, reads) = tokio::join!(jumps(&mut outside, Duration::from_secs(4)), reads);
    reads?;
    let jump = jump?;
    let wall = started.elapsed().as_secs_f64();
    let after = clocks(NAME, &region).await?;
    let speed = |from: i64, to: i64| (to - from) as f64 / 1e6 / wall;
    let (sky, slow) = (speed(before.0, after.0), speed(before.1, after.1));
    println!("sky {sky:.2}, region {slow:.2}, largest unexplained step {jump:.3} m");
    ensure!(slow < 0.4 && sky > 2. * slow, "sky {sky}, region {slow}");
    // The curve of the orbit and the speeds in the fight, not the lost time.
    ensure!(jump < 5., "a craft jumped by {jump} m");

    // A restart keeps both clocks.
    drop((inside, old, outside));
    server.run.abort();
    let _ = server.run.await;
    let held = clocks(NAME, &region).await?;
    WAIT.store(false, Relaxed);
    let server = open(NAME).await?;
    let mut inside = enter(server.port, NAME, 1, true).await?;
    // The sky doesn't wait for the region. A pilot who comes before it opens looks on from
    // the sky, and then follows their ship there.
    while pilot::own(&inside).is_err() {
        inside.update().await?;
    }
    let moves = inside.moves;
    WAIT.store(true, Relaxed);
    let mut outside = enter(server.port, NAME, 4, true).await?;
    ensure!(inside.replica.at_us >= held.1 && outside.replica.at_us >= held.0);
    let lag = |a: &Client, b: &Client| b.replica.at_us - a.replica.at_us;
    let lost = lag(&inside, &outside);
    ensure!(
        lost >= held.0 - held.1 - 100_000,
        "lost {lost}, saved {held:?}"
    );

    // Everything returns, at the time of the universe.
    server.control.merge(&region, None).await?;
    while inside.moves == moves {
        inside.update().await?;
    }
    outside.update().await?;
    ensure!(lag(&inside, &outside).abs() < 500_000, "still behind");
    ensure!(server.control.merge(&region, None).await.is_err());
    for _ in 0..20 {
        inside.update().await?;
    }
    drop((inside, outside));
    server.run.abort();
    let _ = server.run.await;

    // Each region computed exactly the saved ticks, and no craft is lost or doubled.
    WAIT.store(false, Relaxed);
    let pool = gravity_store::connect().await?;
    ensure!(gravity_store::regions(&pool, NAME).await?.is_empty());
    let audit = async |domain: &str| {
        let key = Key::new(NAME, domain)?;
        gravity_store::audit::<Heavy>(&pool, &key, RULES).await
    };
    let (main, other) = (audit(DOMAIN).await?, audit(&region).await?);
    ensure!(
        (main.passages, other.passages) == ([1, 1], [1, 1]),
        "{main:?} {other:?}"
    );
    let journal = Journal::<Heavy>::resume(pool, Key::new(NAME, DOMAIN)?, RULES).await?;
    let (end, start) = (&journal.state().model.world, world()?.model.world);
    ensure!(end.fleet.ships.keys().eq(start.fleet.ships.keys()));
    ensure!(end.fleet.accounted_mg() == start.fleet.accounted_mg());
    ensure!(end.fleet.fuel_endowment_mg == start.fleet.fuel_endowment_mg);
    Ok(())
}

/// How many leases a running region has saved.
async fn leases(pool: &gravity_store::Pool, key: &Key) -> Result<usize> {
    let (world, _) = gravity_store::inspect::<Heavy>(pool, key, RULES, false).await?;
    Ok(world.leases.len())
}
/// The server ended after a craft had left one region and before it entered the other.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_restart_finishes_every_crossing() -> Result<()> {
    const NAME: &str = "crossing";
    let _one = ONE.lock().await;
    WAIT.store(false, Relaxed);
    let pool = gravity_store::connect().await?;
    let sky = Key::new(NAME, DOMAIN)?;
    let depart = |passage: &str, target: &str, ids: &[u64], guide| Input::Depart {
        passage: passage.into(),
        target: target.into(),
        ids: ids.into(),
        guide,
    };
    let mut journal = Journal::acquire(pool.clone(), sky.clone(), RULES, world()?).await?;
    let near = journal.state().model.region(EPOCH, &[1, 2, 3]);
    let near = near.map_err(anyhow::Error::msg)?;
    // Two on the way out, one on the way back from a region that is empty now.
    let mut regions = vec![];
    for domain in ["region.out", "region.back"] {
        let world = Domain::new(EPOCH, 60, near.clone()).map_err(anyhow::Error::msg)?;
        let key = Key::new(NAME, domain)?;
        regions.push(Journal::region(pool.clone(), key, RULES, world).await?);
    }
    // The pilot of craft 2 holds a lease and never comes back.
    let claim = Request {
        session: Session {
            actor: 2,
            id: "gone".into(),
        },
        issue: "lease".into(),
        rtt_us: 50_000,
        order: Order {
            id: "claim".into(),
            slot: flight_slot(2),
            epoch: 1,
            config: 1,
            lease: String::new(),
            expires_us: EPOCH + 1_000_000,
            op: Op::Claim,
        },
    };
    let receipts = journal.commit(&[Input::Command(claim)]).await?.receipts;
    ensure!(receipts[0].outcome == "CLAIMED", "{receipts:?}");
    journal
        .commit(&[
            depart("out", "region.out", &[1, 2], false),
            depart("there", "region.back", &[3], false),
        ])
        .await?;
    let back = &mut regions[1];
    let (passage, cargo) = back.waiting().await?.remove(0);
    back.commit(&[Input::Arrive { passage, cargo }]).await?;
    back.commit(&[depart("back", DOMAIN, &[3], true)]).await?;
    drop((journal, regions));

    let server = open(NAME).await?;
    for actor in [1, 3, 4] {
        let mut pilot = enter(server.port, NAME, actor, true).await?;
        // A pilot who joined while the craft was on its way follows it.
        let end = Instant::now() + Duration::from_secs(5);
        while pilot::own(&pilot).is_err() {
            ensure!(Instant::now() < end, "pilot {actor} never found the craft");
            pilot.update().await?;
        }
        ensure!(pilot::own(&pilot)?.subject == u64::from(actor));
    }
    ensure!(gravity_store::regions(&pool, NAME).await? == ["region.out"]);
    let region = Key::new(NAME, "region.out")?;
    ensure!(
        leases(&pool, &region).await? == 1,
        "the lease did not enter"
    );
    tokio::time::sleep(Duration::from_secs(5)).await;
    ensure!(
        leases(&pool, &region).await? == 0,
        "a lease without a pilot"
    );
    server.control.merge("region.out", None).await?;
    drop(server.control);
    server.run.abort();
    let _ = server.run.await;
    ensure!(gravity_store::regions(&pool, NAME).await?.is_empty());
    let audit = async |domain: &str| {
        let key = Key::new(NAME, domain)?;
        anyhow::Ok(
            gravity_store::audit::<Heavy>(&pool, &key, RULES)
                .await?
                .passages,
        )
    };
    ensure!(audit(DOMAIN).await? == [2, 2]);
    ensure!(audit("region.out").await? == [1, 1] && audit("region.back").await? == [1, 1]);
    let journal = Journal::<Heavy>::resume(pool.clone(), sky, RULES).await?;
    let (end, start) = (&journal.state().model.world, world()?.model.world);
    ensure!(end.fleet.ships.keys().eq(start.fleet.ships.keys()));
    ensure!(end.fleet.accounted_mg() == start.fleet.accounted_mg());
    Ok(())
}
