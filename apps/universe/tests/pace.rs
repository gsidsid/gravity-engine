//! How fast the clocks of a real server run while ships are pressed together. Every tick
//! computes real contacts and is saved, so nothing here stands in for the load.
//! Needs a private database:
//! apps/host/disposable.sh cargo test --release --locked -p gravity-universe \
//!   --features physical --test pace -- --ignored --test-threads=1
#![cfg(feature = "physical")]
use anyhow::{Context, Result, ensure};
use gravity_assembly::Cluster;
use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture};
use gravity_fleet::Access;
use gravity_flight::{Power, Vector};
use gravity_store::{Journal, Key};
use gravity_transport::{
    REGIONS,
    client::Client,
    server::{self, Settings},
};
use gravity_universe::{
    DOMAIN, EPOCH,
    orbit::v1::Engineering,
    physical::{Combined, PHYSICAL_RULES},
    pilot::{self, local_grant},
};
use prost::Message;
use std::time::Duration;
use tokio::{net::TcpListener, time::Instant};

const MEMBERS: u32 = 32;

#[derive(Clone, Copy)]
struct Fight {
    ships: u32,
    /// Boxes of different sizes can't be joined into one, which makes contacts costly.
    stepped: bool,
}
/// Hulls stacked like logs. Each thrusts to the middle, so the pile closes in a few
/// seconds and stays pressed together. Returns the place and the push of each.
fn pile(ships: u32) -> Vec<(Vector, Vector)> {
    let across = f64::from(ships).sqrt().ceil() as u32;
    let rows = ships.div_ceil(across);
    let place = |k: u32, n: u32| (f64::from(k) - (f64::from(n) - 1.) * 0.5) * 0.7;
    (0..ships)
        .map(|i| {
            let flat = Vector::new(0., place(i % across, across), place(i / across, rows));
            let along = 0.4 * (f64::from(i) * 2.4).sin();
            (flat + Vector::x() * along, -flat)
        })
        .collect()
}
type World = Domain<Physical>;
/// The sky with two ships that only watch, and fights that are kilometres apart, each in
/// a region of its own. Ships in contact can't change regions, so they start there.
fn worlds(fights: u32, fight: Fight) -> Result<Vec<World>, String> {
    let count = 2 + fights * fight.ships;
    let base = fixture(EPOCH, count, 0, MEMBERS, Access::SharedService)?;
    let mut hardware = base.definitions.clone();
    for h in hardware.values_mut() {
        // Damage would shut engines down and let the pile drift apart.
        h.impulse_limit_ns = 1e12;
        if fight.stepped {
            let mut parts: Vec<_> = h.dry.parts().values().cloned().collect();
            for part in parts.iter_mut().skip(1).step_by(2) {
                part.half_extents_m.y -= 0.01;
                part.half_extents_m.z -= 0.01;
            }
            let links = h.dry.links().copied().collect();
            h.dry = Cluster::compile(parts, links, Vector::zeros(), Vector::zeros())?;
        }
    }
    (0..=fights)
        .map(|n| {
            let ids = if n == 0 {
                1..=2
            } else {
                let last = u64::from(2 + n * fight.ships);
                last - u64::from(fight.ships) + 1..=last
            };
            let mut fleet = base.fleet.clone();
            let mut rigs = base.rigs.clone();
            fleet.ships.retain(|id, _| ids.contains(id));
            rigs.retain(|id, _| ids.contains(id));
            let mut reference = base.reference;
            if n > 0 {
                reference.orbit = fleet.ships[ids.start()].vehicle.state()?;
                let ships = fleet.ships.values_mut().zip(rigs.values_mut());
                for ((ship, rig), (offset, push)) in ships.zip(pile(fight.ships)) {
                    let centre = reference.orbit;
                    ship.vehicle.set_motion(centre.r_m + offset, centre.v_m_s)?;
                    if let Some(axis) = push.try_normalize(1e-6) {
                        let throttle_ppm = 100_000;
                        ship.vehicle
                            .set_manual(Some(Power { axis, throttle_ppm }))?;
                    }
                    rig.hold = true;
                }
            }
            fleet.fuel_endowment_mg = fleet.accounted_mg()?;
            let model = Physical::new(fleet, reference, hardware.clone(), rigs)?;
            Domain::new(EPOCH, 60, model)
        })
        .collect()
}

async fn enter(port: u16, universe: &str, actor: u32) -> Result<Client> {
    let grant = tokio::task::spawn_blocking(move || local_grant(port, actor)).await??;
    let mut hello = Combined::Physical.hello(grant, 0);
    hello.features.push(REGIONS.into());
    Client::connect(port, universe, DOMAIN, hello).await
}
struct Clock {
    /// World time over real time.
    speed: f64,
    /// The speeds that the frames named, in percent.
    shown: Vec<u32>,
    /// The longest that the watching ship was without a contact.
    apart_us: i64,
}
impl Clock {
    /// The mean of the speeds that the frames named.
    fn said(&self) -> f64 {
        let percent = |&s: &u32| if s == 0 { 1. } else { f64::from(s) / 100. };
        self.shown.iter().map(percent).sum::<f64>() / self.shown.len() as f64
    }
}
/// When the ship of this pilot last touched another.
fn touched(c: &Client) -> Result<Option<i64>> {
    let systems = c.replica.visible.get("systems").context("no systems")?;
    Ok(Engineering::decode(systems.data.as_slice())?.last_contact_us)
}
/// Reads frames, and measures from `settle` on for `wall`.
async fn watch(mut c: Client, settle: Duration, wall: Duration) -> Result<Clock> {
    let begin = Instant::now() + settle;
    // A very slow fight takes longer to close in. Its ships must touch first.
    let fights = pilot::own(&c)?.subject > 2;
    while Instant::now() < begin || fights && touched(&c)?.is_none() {
        c.update().await?;
    }
    let (from, started) = (c.replica.at_us, Instant::now());
    let (mut shown, mut apart_us) = (vec![], 0);
    while started.elapsed() < wall {
        c.update().await?;
        shown.push(c.replica.speed);
        apart_us = apart_us.max(touched(&c)?.map_or(i64::MAX, |at| c.replica.at_us - at));
    }
    let speed = (c.replica.at_us - from) as f64 / started.elapsed().as_micros() as f64;
    Ok(Clock {
        speed,
        shown,
        apart_us,
    })
}
/// Runs each fight in a region of its own. Returns the clock of the sky, then theirs.
async fn measure(universe: &str, fights: u32, fight: Fight, wall: Duration) -> Result<Vec<Clock>> {
    let mut worlds = worlds(fights, fight).map_err(anyhow::Error::msg)?;
    let pool = gravity_store::connect().await?;
    for (n, world) in worlds.drain(1..).enumerate() {
        let key = Key::new(universe, &format!("fight.{n}"))?;
        // The server finds them as it would after a restart.
        Journal::region(pool.clone(), key, PHYSICAL_RULES, world).await?;
    }
    let sky = worlds.pop().context("no sky")?;
    let key = Key::new(universe, DOMAIN)?;
    let journal = Journal::acquire(pool, key, PHYSICAL_RULES, sky).await?;
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let port = listener.local_addr()?.port();
    // The usual limit for pauses stays in force: a slow fight must not come near it.
    let settings = Settings {
        actors: 2 + fights * fight.ships,
        metrics_interval: 60,
        ..Default::default()
    };
    let (_control, orders) = server::control();
    let app = Combined::Physical;
    let run = tokio::spawn(server::run_regions(
        listener, journal, app, settings, orders,
    ));
    let settle = Duration::from_secs(6);
    let mut watching = vec![];
    for n in 0..=fights {
        let actor = if n == 0 { 1 } else { 2 + n * fight.ships };
        let pilot = enter(port, universe, actor).await?;
        watching.push(tokio::spawn(watch(pilot, settle, wall)));
    }
    // One more in the sky, so that reports tell it from a fight by its sessions.
    let extra = enter(port, universe, 2).await?;
    let extra = tokio::spawn(watch(extra, settle, wall));
    let mut clocks = vec![];
    for w in watching {
        clocks.push(w.await?.context("a watcher lost its server")?);
    }
    extra.await??;
    ensure!(!run.is_finished(), "the server ended: {:?}", run.await);
    run.abort();
    let _ = run.await;
    // The piles really were under pressure all the time.
    for c in &clocks[1..] {
        ensure!(c.apart_us < 1_000_000, "no contact for {} us", c.apart_us);
    }
    Ok(clocks)
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_pile_whose_ticks_fit_never_slows() -> Result<()> {
    let fight = Fight {
        ships: 48,
        stepped: false,
    };
    let clocks = measure("fits", 1, fight, Duration::from_secs(8)).await?;
    for (n, c) in clocks.iter().enumerate() {
        println!("region {n}: {:.3}", c.speed);
        ensure!(c.shown.iter().all(|&s| s == 0), "region {n}: {:?}", c.shown);
        ensure!((0.98..1.02).contains(&c.speed), "region {n}: {}", c.speed);
    }
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_slow_fight_leaves_the_sky_at_full_speed() -> Result<()> {
    let fight = Fight {
        ships: 64,
        stepped: true,
    };
    let clocks = measure("slow", 1, fight, Duration::from_secs(8)).await?;
    let (sky, slow) = (&clocks[0], &clocks[1]);
    println!("sky {:.3}, fight {:.3}", sky.speed, slow.speed);
    ensure!(sky.speed >= 0.95, "the sky ran at {}", sky.speed);
    ensure!(slow.speed < 0.9, "the fight ran at {}", slow.speed);
    let said = slow.said();
    ensure!(
        (said - slow.speed).abs() < 0.05,
        "said {said}, ran at {}",
        slow.speed
    );
    Ok(())
}

/// For measuring by hand: GRAVITY_FIGHTS=FIGHTS_SHIPS_even|stepped_SECONDS.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "for measuring by hand"]
async fn fights_from_the_environment() -> Result<()> {
    let Ok(text) = std::env::var("GRAVITY_FIGHTS") else {
        return Ok(());
    };
    let words: Vec<_> = text.split('_').collect();
    let &[fights, ships, hull, seconds] = words.as_slice() else {
        anyhow::bail!("four words");
    };
    let fight = Fight {
        ships: ships.parse()?,
        stepped: hull == "stepped",
    };
    let wall = Duration::from_secs(seconds.parse()?);
    let name = format!("by-hand-{}", std::process::id());
    let clocks = measure(&name, fights.parse()?, fight, wall).await?;
    let rows: Vec<_> = clocks
        .iter()
        .map(|c| serde_json::json!({"speed":c.speed,"said":c.said(),"frames":c.shown.len()}))
        .collect();
    println!("{}", serde_json::json!({"clocks":rows}));
    Ok(())
}
