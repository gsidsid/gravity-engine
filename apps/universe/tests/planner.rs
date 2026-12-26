//! The server itself gives a heavy fight its own clock, and takes everybody back after it.
#![cfg(feature = "physical")]
use anyhow::{Context, Result, ensure};
use gravity_assembly::Cluster;
use gravity_authority::Domain;
use gravity_coupling::{Damaged, Physical, Space, damage::Wear, fixture};
use gravity_fleet::Access;
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_store::{Journal, Key, Pool};
use gravity_transport::{
    Adapter, Move, Place, REGIONS, Seen,
    client::Client,
    server::{self, Listeners, Settings},
};
use gravity_universe::{
    DOMAIN, EPOCH, orbit,
    physical::{Combined, DAMAGE_RULES, PHYSICAL_RULES, Worn},
    pilot,
};
use prost::Message;
use std::{
    collections::BTreeSet,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering::Relaxed},
    },
    time::Duration,
};
use tokio::{net::TcpListener, task::JoinHandle, time::Instant};

const FLEET: u64 = 8;
const DOCKING: [u64; 2] = [17, 18];
/// A pilot sees the ten nearest craft. Craft 1 and the hidden one are always among them.
const BYSTANDER: u64 = 19;
/// Near the fight, and without a beacon nobody can see it.
const HIDDEN: u64 = 21;
const SHIPS: u32 = 21;

/// Two fleets fly at one point, meet there after `meet_s`, and burn away again. Their
/// hulls have boxes that do not line up, which makes the fight far too heavy for a tick.
fn world(meet_s: f64) -> Result<Domain<Physical>> {
    build(meet_s, false)
}
/// If the first fleet is `pressed`, its craft wait in a row and touch from the start, because
/// the outer two push inward. That alone fits in a tick.
fn build(meet_s: f64, pressed: bool) -> Result<Domain<Physical>> {
    let base = fixture(EPOCH, SHIPS, 0, 32, Access::SharedService).map_err(anyhow::Error::msg)?;
    let origin = base.reference.orbit;
    let (mut fleet, mut hardware) = (base.fleet, base.definitions);
    for h in hardware.values_mut() {
        h.impulse_limit_ns = 1e12;
        let mut parts: Vec<_> = h.dry.parts().values().cloned().collect();
        for part in parts.iter_mut().skip(1).step_by(2) {
            part.half_extents_m.y -= 0.01;
            part.half_extents_m.z -= 0.01;
        }
        let links = h.dry.links().copied().collect();
        let dry = Cluster::compile(parts, links, Vector::zeros(), Vector::zeros());
        h.dry = dry.map_err(anyhow::Error::msg)?;
    }
    let mut rigs = base.rigs;
    for (&id, ship) in &mut fleet.ships {
        let v = &mut ship.vehicle;
        let (at, speed) = match id {
            1..=16 => {
                let side = if id <= FLEET { -1. } else { 1. };
                let k = (id - 1) % FLEET;
                let place = Vector::new((k % 2) as f64 - 0.5, 0., (k / 2) as f64 - 1.5) * 12.;
                let away = Vector::y() * side;
                let part = EPOCH + (meet_s * 1e6) as i64 + 500_000;
                let burn = |id: &str, axis, throttle_ppm, start_us, until_us| Burn {
                    id: id.into(),
                    start_us,
                    duration_us: until_us - start_us,
                    reserve_mg: 0,
                    power: Power { axis, throttle_ppm },
                };
                let mut legs = vec![];
                let row = k as f64 - 3.5;
                let waits = pressed && side < 0.;
                if waits && row.abs() > 3. {
                    let inward = Vector::y() * -row.signum();
                    legs.push(burn(
                        "press",
                        inward,
                        100_000,
                        EPOCH + 100_000,
                        part - 100_000,
                    ));
                }
                legs.push(burn("away", away, 1_000_000, part, part + 6_000_000));
                let plan = Plan {
                    id: "home".into(),
                    legs: legs.into(),
                };
                v.arm(plan, EPOCH + 1).map_err(anyhow::Error::msg)?;
                if waits {
                    (Vector::y() * (row * 0.505), Vector::zeros())
                } else if pressed {
                    // One after the other, in formation.
                    let place = Vector::new((k % 3) as f64 * 0.4, k as f64 * 3., 0.1);
                    (place + away * 50. * meet_s, away * -50.)
                } else {
                    rigs.get_mut(&id).unwrap().spin = Vector::new(0.1, 0.2, 0.3) * (k + 1) as f64;
                    (
                        place + away * 25. * meet_s,
                        away * -25. - place * (0.9 / meet_s),
                    )
                }
            }
            17 => (Vector::z() * 3_000., Vector::zeros()),
            18 => (Vector::new(0., 4., 3_000.), Vector::y() * -0.5),
            BYSTANDER => (Vector::y() * -1_500., Vector::zeros()),
            HIDDEN => (Vector::new(400., -800., 0.), Vector::zeros()),
            _ => continue,
        };
        v.set_motion(origin.r_m + at, origin.v_m_s + speed)
            .map_err(anyhow::Error::msg)?;
    }
    fleet.ships.get_mut(&HIDDEN).unwrap().beacon_w = 0.;
    let model = Physical::new(fleet, base.reference, hardware, rigs);
    Domain::new(EPOCH, 60, model.map_err(anyhow::Error::msg)?).map_err(anyhow::Error::msg)
}

struct Server {
    port: u16,
    operator: u16,
    run: JoinHandle<Result<()>>,
}
async fn open(pool: &Pool, universe: &str, start: Domain<Physical>) -> Result<Server> {
    serve(pool, universe, Combined::Physical, start).await
}
async fn serve<A: Adapter>(
    pool: &Pool,
    universe: &str,
    app: A,
    start: Domain<A::Simulation>,
) -> Result<Server>
where
    A::Simulation: serde::Serialize + serde::de::DeserializeOwned,
{
    let key = Key::new(universe, DOMAIN)?;
    let journal = Journal::acquire(pool.clone(), key, app.rules(), start).await?;
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: Some(TcpListener::bind("127.0.0.1:0").await?),
    };
    let port = listeners.pilots.local_addr()?.port();
    let operator = listeners.operator.as_ref().unwrap().local_addr()?.port();
    let settings = Settings {
        actors: SHIPS,
        stall_limit: Duration::from_secs(5),
        ..Default::default()
    };
    let run = tokio::spawn(server::run(listeners, journal, app, settings));
    Ok(Server {
        port,
        operator,
        run,
    })
}
async fn stop(server: Server) {
    server.run.abort();
    let _ = server.run.await;
}
async fn enter(port: u16, universe: &str, actor: u64) -> Result<Client> {
    let actor = actor as u32;
    let grant = tokio::task::spawn_blocking(move || pilot::local_grant(port, actor)).await??;
    let mut hello = Combined::Physical.hello(grant, 0);
    hello.features.push(REGIONS.into());
    Client::connect(port, universe, DOMAIN, hello).await
}
async fn metrics(port: u16) -> Result<String> {
    let url = format!("http://127.0.0.1:{port}/metrics");
    let args = ["--disable", "--noproxy", "*", "--fail", "--silent", &url];
    let out = std::process::Command::new("curl").args(args).output()?;
    Ok(String::from_utf8(out.stdout)?)
}
async fn members(pool: &Pool, universe: &str, domain: &str) -> Result<BTreeSet<u64>> {
    let world = inspect::<()>(pool, universe, domain).await?;
    Ok(world.model.rigs.keys().copied().collect())
}
async fn inspect<W: Wear>(pool: &Pool, universe: &str, domain: &str) -> Result<Domain<Space<W>>> {
    let key = Key::new(universe, domain)?;
    // It computes a fight again, which would hold up a thread of the server under test.
    let (pool, rt) = (pool.clone(), tokio::runtime::Handle::current());
    let read = move || {
        let rules = match W::empty().map_err(anyhow::Error::msg)?.damage() {
            Some(_) => DAMAGE_RULES,
            None => PHYSICAL_RULES,
        };
        let world = gravity_store::inspect::<Space<W>>(&pool, &key, rules, false);
        rt.block_on(world)
    };
    let (world, _) = tokio::task::spawn_blocking(read).await??;
    Ok(world)
}
#[derive(Debug, Default)]
struct Watched {
    /// All craft that were in some region, and the most that were in one together.
    left: BTreeSet<u64>,
    together: usize,
    /// The speed of the sky over each second or more in which a region was open, and the
    /// tick at its end.
    sky: Vec<(f64, i64)>,
    /// The most that a region was behind the sky, in seconds.
    behind_s: f64,
    regions: BTreeSet<String>,
}
/// Follows the saved regions until `end` says so.
async fn follow(
    pool: &Pool,
    universe: &str,
    seen: &mut Watched,
    end: impl Fn(&Watched, usize) -> bool,
) -> Result<()> {
    let sky = Key::new(universe, DOMAIN)?;
    let limit = Instant::now() + Duration::from_secs(60);
    let mut since = (
        Instant::now(),
        gravity_store::position(pool, &sky).await?,
        gravity_store::regions(pool, universe).await?.len(),
    );
    loop {
        ensure!(Instant::now() < limit, "too late: {seen:?}");
        let open = gravity_store::regions(pool, universe).await?;
        let now = gravity_store::position(pool, &sky).await?;
        let wall = since.0.elapsed().as_secs_f64();
        if wall > 1. {
            if since.2 > 0 && !open.is_empty() {
                let speed = (now - since.1) as f64 / 1e6 / wall;
                seen.sky.push((speed, (now - EPOCH) * 60 / 1_000_000));
            }
            since = (Instant::now(), now, open.len());
        }
        for domain in &open {
            let inside = members(pool, universe, domain).await?;
            let clock = gravity_store::position(pool, &Key::new(universe, domain)?).await?;
            seen.behind_s = seen.behind_s.max((now - clock) as f64 / 1e6);
            seen.together = seen.together.max(inside.len());
            seen.left.extend(inside);
            seen.regions.insert(domain.clone());
        }
        if end(seen, open.len()) {
            return Ok(());
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}
fn check(seen: &Watched) -> Result<()> {
    println!("{seen:#?}");
    // Only the fleets went, and both to one place.
    ensure!(seen.left == (1..=16).collect(), "{seen:?}");
    ensure!(seen.together == 16, "{seen:?}");
    let slowest = seen.sky.iter().map(|s| s.0).reduce(f64::min);
    let slowest = slowest.context("no region was open for a second")?;
    ensure!(slowest > 0.95, "everybody else ran at {:?}", seen.sky);
    Ok(())
}
/// Replays every region and checks that nothing was lost or doubled.
async fn whole(pool: &Pool, universe: &str, seen: &Watched, meet_s: f64) -> Result<()> {
    let sky = members(pool, universe, DOMAIN).await?;
    ensure!(sky == (1..=u64::from(SHIPS)).collect(), "{sky:?}");
    let mut passages = [0; 2];
    for domain in [DOMAIN]
        .into_iter()
        .chain(seen.regions.iter().map(|d| &**d))
    {
        let key = Key::new(universe, domain)?;
        let audit = gravity_store::audit::<Physical>(pool, &key, PHYSICAL_RULES).await?;
        passages[0] += audit.passages[0];
        passages[1] += audit.passages[1];
    }
    ensure!(
        passages[0] == passages[1] && passages[0] >= 2,
        "{passages:?}"
    );
    let key = Key::new(universe, DOMAIN)?;
    let (end, _) = gravity_store::inspect::<Physical>(pool, &key, PHYSICAL_RULES, false).await?;
    ensure!(end.model.fleet.accounted_mg() == world(meet_s)?.model.fleet.accounted_mg());
    let dock = DOCKING.map(|id| end.model.rigs[&id].last_hit_us.is_some());
    ensure!(dock == [true; 2], "the two never docked");
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_heavy_fight_slows_only_itself_and_comes_back() -> Result<()> {
    const NAME: &str = "planner";
    let pool = gravity_store::connect().await?;
    let server = open(&pool, NAME, world(6.)?).await?;
    let mut hidden = enter(server.port, NAME, HIDDEN).await?;
    let mut bystander = enter(server.port, NAME, BYSTANDER).await?;
    let mut fighter = enter(server.port, NAME, 1).await?;
    let read = tokio::spawn(async move {
        let handle = world(6.)?.model.fleet.scopes[&(BYSTANDER as u32)]
            .iter()
            .find(|(id, _)| id.0 == HIDDEN)
            .context("no handle")?
            .1
            .0;
        let key = format!("contact.{handle}");
        loop {
            tokio::select! {
                r = hidden.update() => r?,
                r = fighter.update() => r?,
                r = bystander.update() => {
                    r?;
                    let view = &bystander.replica.visible;
                    ensure!(view.keys().any(|k| k.starts_with("contact.")), "sees nobody");
                    ensure!(!view.contains_key(&key), "sees the hidden craft");
                }
            }
        }
        #[allow(unreachable_code)]
        anyhow::Ok(())
    });
    let mut seen = Watched::default();
    follow(&pool, NAME, &mut seen, |s, open| {
        open > 0 && s.together == 16
    })
    .await?;
    let page = metrics(server.operator).await?;
    ensure!(
        page.contains("gravity_region_speed{region=\"1\"}"),
        "{page}"
    );
    follow(&pool, NAME, &mut seen, |_, open| open == 0).await?;
    ensure!(!read.is_finished(), "{:?}", read.await?);
    read.abort();
    // Docking goes on in the sky.
    tokio::time::sleep(Duration::from_secs(3)).await;
    let page = metrics(server.operator).await?;
    let counts = page.lines().filter(|l| l.starts_with("gravity_region"));
    println!("{}", counts.collect::<Vec<_>>().join("\n"));
    stop(server).await;
    check(&seen)?;
    whole(&pool, NAME, &seen, 6.).await
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_restart_in_the_fight_changes_nothing() -> Result<()> {
    const NAME: &str = "planner-restart";
    let pool = gravity_store::connect().await?;
    let server = open(&pool, NAME, world(6.)?).await?;
    let mut seen = Watched::default();
    // The fight is on when its clock has fallen behind.
    let fighting = |s: &Watched, open| open > 0 && s.together == 16 && s.behind_s > 1.;
    follow(&pool, NAME, &mut seen, fighting).await?;
    stop(server).await;
    let open_then = gravity_store::regions(&pool, NAME).await?;
    ensure!(!open_then.is_empty(), "the fight was over");
    let sky = Key::new(NAME, DOMAIN)?;
    let ended = gravity_store::position(&pool, &sky).await?;
    let server = open(&pool, NAME, world(6.)?).await?;
    // Every second counts from the first new tick of the sky, also while the new server
    // computes the fight again.
    let limit = Instant::now() + Duration::from_secs(20);
    while gravity_store::position(&pool, &sky).await? == ended {
        ensure!(Instant::now() < limit, "the sky did not go on");
        tokio::time::sleep(Duration::from_millis(5)).await;
    }
    follow(&pool, NAME, &mut seen, |_, open| open == 0).await?;
    tokio::time::sleep(Duration::from_secs(3)).await;
    stop(server).await;
    check(&seen)?;
    whole(&pool, NAME, &seen, 6.).await
}

/// Follows one craft in the updates of a pilot until `stop`. Returns the largest step that
/// its own speeds don't explain, in metres, before the others arrive and in all, and the
/// number of steps.
async fn jumps(mut c: Client, key: String, stop: Arc<AtomicBool>) -> Result<([f64; 2], usize)> {
    let point = |v: Option<gravity_universe::flight::v1::Vec3>| {
        let v = v.context("no vector")?;
        anyhow::Ok(Vector::new(
            v.x.context("no x")?,
            v.y.context("no y")?,
            v.z.context("no z")?,
        ))
    };
    let mut last: Option<(i64, Vector, Vector)> = None;
    let (mut worst, mut steps) = ([0f64; 2], 0);
    while !stop.load(Relaxed) {
        c.update().await?;
        let Some(p) = c.replica.visible.get(&key) else {
            ensure!(last.is_none(), "{key} vanished");
            continue;
        };
        let data = p.data.as_slice();
        let (at, r, v) = if key == "ship" {
            let own = orbit::v1::OwnShip::decode(data)?;
            (own.observed_us, own.position_m, own.velocity_m_s)
        } else {
            let seen = orbit::v1::Measurement::decode(data)?;
            (seen.observed_us, seen.position_m, seen.velocity_m_s)
        };
        let now = (at, point(r)?, point(v)?);
        if last.is_some_and(|l| l.0 == at) {
            continue;
        }
        if let Some((at, r, v)) = last.replace(now) {
            let dt = (now.0 - at) as f64 / 1e6;
            let step = (now.1 - r - (v + now.2) * 0.5 * dt).norm();
            worst[1] = worst[1].max(step);
            if now.0 < EPOCH + 5_500_000 {
                worst[0] = worst[0].max(step);
            }
            steps += 1;
        }
    }
    Ok((worst, steps))
}
/// Its first ships touch in the sky from the start. Only the others make it expensive.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_fight_leaves_while_it_goes_on_and_nobody_jumps() -> Result<()> {
    const NAME: &str = "planner-contact";
    let pool = gravity_store::connect().await?;
    let start = build(6., true)?;
    let handle = start.model.fleet.scopes[&(BYSTANDER as u32)].iter();
    let mut handle = handle.filter(|(id, _)| id.0 == 1);
    let contact = format!("contact.{}", handle.next().context("no handle")?.1.0);
    let server = open(&pool, NAME, start).await?;
    let fighter = enter(server.port, NAME, 1).await?;
    let watcher = enter(server.port, NAME, BYSTANDER).await?;
    let stop = Arc::new(AtomicBool::new(false));
    let own = tokio::spawn(jumps(fighter, "ship".into(), stop.clone()));
    let seen_by = tokio::spawn(jumps(watcher, contact, stop.clone()));
    let mut seen = Watched::default();
    follow(&pool, NAME, &mut seen, |s, _| s.together > 0).await?;
    // The solver went with them. A new one would have had to take them in.
    let region = seen.regions.first().context("no region")?;
    let key = Key::new(NAME, region)?;
    let (near, _) = gravity_store::inspect::<Physical>(&pool, &key, PHYSICAL_RULES, false).await?;
    let solver = (near.model.active_count(), near.model.promotions);
    ensure!(solver == (16, 0), "{solver:?} at tick {}", near.tick);
    follow(&pool, NAME, &mut seen, |s, _| s.behind_s > 1.).await?;
    stop.store(true, Relaxed);
    let (own, other) = (own.await??, seen_by.await??);
    println!("largest unexplained step: own {own:?}, seen {other:?}");
    ensure!(own.1 > 10 && other.1 > 10, "too few steps");
    let calm = own.0[0] < 0.05 && other.0[0] < 0.05;
    ensure!(calm && own.0[1] < 5. && other.0[1] < 5., "a craft jumped");
    follow(&pool, NAME, &mut seen, |_, open| open == 0).await?;
    tokio::time::sleep(Duration::from_secs(1)).await;
    self::stop(server).await;
    check(&seen)?;
    whole(&pool, NAME, &seen, 6.).await
}

fn place(world: &Domain<Physical>) -> Place<'_, Physical> {
    Place {
        domain: DOMAIN,
        seen: seen(world),
        load: Duration::from_millis(3),
    }
}
fn seen(world: &Domain<Physical>) -> Seen<'_, Domain<Physical>> {
    Seen {
        state: world,
        universe_us: world.now,
        rate: 1.,
        sky: true,
        ahead_us: 0,
        only: None,
    }
}
/// No other pilot receives a different byte, and no fight is planned differently.
#[test]
fn a_hidden_watcher_changes_nothing_for_others() -> Result<()> {
    let with = world(1.)?;
    let mut without = with.clone();
    without.model.withdraw(HIDDEN).map_err(anyhow::Error::msg)?;
    let app = Combined::Physical;
    for actor in (1..=SHIPS).filter(|a| u64::from(*a) != HIDDEN) {
        for ahead in [false, true] {
            let [a, b] = [&with, &without].map(|w| app.look(seen(w), &[], actor, ahead));
            ensure!(a? == b?, "pilot {actor}");
        }
    }
    let [a, b] = [&with, &without].map(|w| {
        let mut planner = app.planner().context("no planner")?;
        planner.plan(&[place(w)], Duration::from_millis(1_300))
    });
    let (a, b) = (a?, b?);
    let fight = Move::Split {
        ids: (1..=16).collect(),
        into: None,
    };
    ensure!(a == b && a == [fight], "{a:?} {b:?}");
    Ok(())
}
/// Craft of two regions are compared at one time, however far their clocks are apart.
#[test]
fn a_visitor_joins_the_fight_of_a_slow_region() -> Result<()> {
    let start = world(1.)?;
    let ids: Vec<_> = (1..=16).collect();
    let msg = anyhow::Error::msg::<String>;
    let depart = |ids: &[u64]| gravity_authority::Input::Depart {
        passage: "p".into(),
        target: "r".into(),
        ids: ids.into(),
        guide: false,
    };
    let near = gravity_authority::Model::region(&start.model, start.now, &ids).map_err(msg)?;
    let near = Domain::new(start.now, 60, near).map_err(msg)?;
    let step = start.compute(&[depart(&ids)]).map_err(msg)?;
    let arrive = gravity_authority::Input::Arrive {
        passage: "p".into(),
        cargo: step.cargo[0].clone(),
    };
    let near = near.compute(&[arrive]).map_err(msg)?.next;
    // The sky goes on for ten seconds, in which the region stands still.
    let mut sky = step.next;
    for _ in 0..600 {
        sky = sky.compute(&[]).map_err(msg)?.next;
    }
    let later = sky.now;
    let slow = || Seen {
        universe_us: later,
        sky: false,
        rate: 0.01,
        ..seen(&near)
    };
    let guide = &near.model.reference;
    let way = gravity_coupling::Way::along(guide, near.now, sky.now).map_err(msg)?;
    let plan = |sky: &Domain<Physical>| -> Result<Vec<Move>> {
        let region = Place {
            domain: "r",
            seen: slow(),
            load: Duration::from_millis(50),
        };
        let mut planner = Combined::Physical.planner().context("no planner")?;
        planner.plan(&[place(sky), region], Duration::from_millis(1_300))
    };
    ensure!(plan(&sky)?.is_empty());
    let craft = near.model.fleet.ships[&1].vehicle.state().map_err(msg)?;
    let there = way.body(&craft);
    let visitor = sky.model.fleet.ships.get_mut(&20).unwrap();
    let place = there.r_m - Vector::x() * 30.;
    visitor
        .vehicle
        .set_motion(place, there.v_m_s)
        .map_err(msg)?;
    let joins = Move::Split {
        ids: vec![20],
        into: Some("r".into()),
    };
    ensure!(plan(&sky)? == [joins], "{:?}", plan(&sky)?);
    Ok(())
}

/// Two fleets break each other up. Their fight gets its own clock, and at the end every
/// ship and what is left of the wrecks are back in the sky.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn ships_that_break_up_leave_and_come_back() -> Result<()> {
    const NAME: &str = "planner-damage";
    let pool = gravity_store::connect().await?;
    let mut start = world(6.)?;
    for h in start.model.definitions.values_mut() {
        h.impulse_limit_ns = 3e4;
    }
    let start = Worn::initial(start)?;
    let whole = dry(&[&start]);
    let server = serve(&pool, NAME, Worn::new(Combined::Physical), start).await?;
    let sky = Key::new(NAME, DOMAIN)?;
    let limit = Instant::now() + Duration::from_secs(90);
    let (mut regions, mut wrecks, mut most) = (BTreeSet::new(), 0, 0);
    loop {
        ensure!(
            Instant::now() < limit,
            "too late: {regions:?} {wrecks} {most}"
        );
        let open = gravity_store::regions(&pool, NAME).await?;
        for domain in &open {
            let inside = inspect::<gravity_coupling::damage::Damage>(&pool, NAME, domain).await?;
            most = most.max(inside.model.rigs.len());
            wrecks = wrecks.max(inside.model.damage().wreckage().wrecks().len());
        }
        regions.extend(open.iter().cloned());
        if !regions.is_empty() && open.is_empty() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    println!("{} regions, {most} ships, {wrecks} wrecks", regions.len());
    tokio::time::sleep(Duration::from_secs(1)).await;
    ensure!(!server.run.is_finished(), "the server ended");
    let page = metrics(server.operator).await?;
    let counts = page.lines().filter(|l| l.starts_with("gravity_region"));
    println!("{}", counts.collect::<Vec<_>>().join("\n"));
    stop(server).await;
    ensure!(most >= 2 && wrecks > 0, "{most} ships, {wrecks} wrecks");
    let end: Domain<Damaged> = inspect(&pool, NAME, DOMAIN).await?;
    ensure!(end.model.rigs.len() == SHIPS as usize);
    let mut lost = dry(&[&end]) - whole;
    for domain in &regions {
        let key = Key::new(NAME, domain)?;
        gravity_store::audit::<Damaged>(&pool, &key, DAMAGE_RULES).await?;
        lost += inspect(&pool, NAME, domain)
            .await
            .map_or(0., |w: Domain<Damaged>| dry(&[&w]));
    }
    ensure!(lost.abs() < 1e-3, "{lost} kg");
    gravity_store::audit::<Damaged>(&pool, &sky, DAMAGE_RULES).await?;
    Ok(())
}
/// Dry mass of ships and wrecks, with what was shed.
fn dry(worlds: &[&Domain<Damaged>]) -> f64 {
    let all = worlds.iter().map(|w| {
        let wreckage = w.model.damage().wreckage();
        let ships = w.model.fleet.ships.values().map(|s| s.vehicle.dry_kg);
        let wrecks = wreckage.wrecks().values().map(|w| w.body.mass_kg);
        ships.chain(wrecks).sum::<f64>() + wreckage.shed().dry_kg
    });
    all.sum()
}
