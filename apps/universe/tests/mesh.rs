//! Two processes run one region each of the same universe.
#![cfg(feature = "physical")]
use anyhow::{Context, Result, ensure};
use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture};
use gravity_dynamics::coast;
use gravity_fleet::Access;
use gravity_flight::Vector;
use gravity_store::{Host, Journal, Key};
use gravity_transport::{
    Adapter, REGIONS,
    client::Client,
    server::{self, Listeners, Mesh, Secret, Settings},
};
use gravity_universe::{DOMAIN, EPOCH, orbit, physical::Combined, pilot};
use prost::Message;
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc,
    time::{Duration, Instant},
};
use tokio::net::TcpListener;

const OTHER: &str = "far";
const TERM: Duration = Duration::from_millis(1500);
const LONG: Duration = Duration::from_secs(30);
const MACHINE: &str = "GRAVITY_TEST_MACHINE";
const SECRET: &str = "GRAVITY_MACHINE_SECRET";
type World = Domain<Physical>;

/// Six craft without thrust. The first three fly close together.
fn world() -> Result<World> {
    let mut p = fixture(EPOCH, 6, 0, 4, Access::SharedService).map_err(anyhow::Error::msg)?;
    let lead = p.fleet.ships[&1].vehicle.state();
    let lead = lead.map_err(anyhow::Error::msg)?;
    for (id, at) in [(2, 30.), (3, 60.)] {
        let ship = p.fleet.ships.get_mut(&id).unwrap();
        let place = lead.r_m + Vector::z() * at;
        let moved = ship.vehicle.set_motion(place, lead.v_m_s);
        moved.map_err(anyhow::Error::msg)?;
    }
    Domain::new(EPOCH, 60, p).map_err(anyhow::Error::msg)
}
/// Where a craft is if nothing ever happens to it.
fn truth(id: u64, at_us: i64) -> Result<Vector> {
    let start = world()?.model;
    let body = start.fleet.ships[&id].vehicle.state();
    let body = body.map_err(anyhow::Error::msg)?;
    let after = (at_us - EPOCH) as f64 / 1e6;
    let (r, _) = coast(
        start.reference.mu,
        body.r_m.into(),
        body.v_m_s.into(),
        after,
    )
    .map_err(anyhow::Error::msg)?;
    Ok(r.into())
}

/// One server in a process of its own. The tests below start it. Without their setting it
/// does nothing.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn machine() -> Result<()> {
    let Ok(setting) = std::env::var(MACHINE) else {
        return Ok(());
    };
    let (universe, domain) = setting.split_once(' ').context("setting")?;
    let machines = TcpListener::bind("127.0.0.1:0").await?;
    let name = machines.local_addr()?.to_string();
    let host = Host::new(&gravity_store::connect().await?, &name, TERM).await?;
    let adapter = Combined::Physical;
    let key = Key::new(universe, domain)?;
    let claimed = host.claim(key, adapter.rules()).await?;
    let (journal, holding) = claimed.context("it is held")?;
    let keeper = holding.clone();
    tokio::spawn(async move { keeper.keep().await });
    let pilots = TcpListener::bind("127.0.0.1:0").await?;
    println!("pilots {}", pilots.local_addr()?.port());
    let (control, orders) = server::control();
    let (tx, mut lines) = tokio::sync::mpsc::unbounded_channel();
    std::thread::spawn(move || {
        for line in std::io::stdin().lines().map_while(|l| l.ok()) {
            let _ = tx.send(line);
        }
    });
    tokio::spawn(async move {
        while let Some(line) = lines.recv().await {
            let words: Vec<&str> = line.split(' ').collect();
            let ids = words[2].split(',').map(|n| n.parse().ok()).collect();
            let done = control.pass(words[0], ids, words[1]).await;
            println!("passed {:?}", done.map_err(|e| format!("{e:#}")));
        }
    });
    let mesh = Mesh {
        listener: machines,
        machine: name,
        secret: Secret::from_env()?,
        sky: DOMAIN.into(),
        holding,
        term: TERM,
        private_network: false,
    };
    let settings = Settings {
        actors: 6,
        stall_limit: Duration::from_secs(5),
        ..Default::default()
    };
    server::run_mesh(
        Listeners::from(pilots),
        journal,
        adapter,
        settings,
        orders,
        mesh,
    )
    .await
}
struct Machine {
    child: Child,
    orders: ChildStdin,
    lines: mpsc::Receiver<String>,
    port: u16,
}
impl Machine {
    fn start(universe: &str, domain: &str, secret: &str) -> Result<Self> {
        let mut child = Command::new(std::env::current_exe()?)
            .args(["machine", "--exact", "--ignored", "--nocapture"])
            .env(MACHINE, format!("{universe} {domain}"))
            .env(SECRET, secret.repeat(32))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()?;
        let output = BufReader::new(child.stdout.take().unwrap());
        let (tx, lines) = mpsc::channel();
        let name = domain.to_owned();
        std::thread::spawn(move || {
            for line in output.lines().map_while(|l| l.ok()) {
                println!("{name}: {line}");
                let _ = tx.send(line);
            }
        });
        let orders = child.stdin.take().unwrap();
        let mut machine = Self {
            child,
            orders,
            lines,
            port: 0,
        };
        machine.port = machine.wait("pilots ")?.parse()?;
        Ok(machine)
    }
    /// The rest of the next line that starts like this.
    fn wait(&self, start: &str) -> Result<String> {
        loop {
            let line = self.lines.recv_timeout(LONG);
            let line = line.with_context(|| format!("it never said {start:?}"))?;
            // The test runner writes in front of the first line.
            if let Some((_, rest)) = line.split_once(start) {
                return Ok(rest.into());
            }
        }
    }
    fn order(&mut self, from: &str, to: &str, ids: &str) -> Result<()> {
        writeln!(self.orders, "{from} {to} {ids}")?;
        Ok(())
    }
}
impl Drop for Machine {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
/// The first machine has every craft. The other one has an empty region.
async fn prepare(universe: &str) -> Result<()> {
    let pool = gravity_store::connect().await?;
    let rules = Combined::Physical;
    let world = world()?;
    let empty = world.model.region_for(&[1, 2, 3])?;
    let host = Host::new(&pool, "nobody", TERM).await?;
    Journal::acquire(pool, Key::new(universe, DOMAIN)?, rules.rules(), world).await?;
    let (_, holding) = host
        .region(Key::new(universe, OTHER)?, rules.rules(), empty)
        .await?;
    holding.release().await
}
trait Region {
    fn region_for(&self, ids: &[u64]) -> Result<World>;
}
impl Region for Physical {
    fn region_for(&self, ids: &[u64]) -> Result<World> {
        let model = gravity_authority::Model::region(self, EPOCH, ids);
        Domain::new(EPOCH, 60, model.map_err(anyhow::Error::msg)?).map_err(anyhow::Error::msg)
    }
}
async fn enter(port: u16, universe: &str, actor: u32, follows: bool) -> Result<Client> {
    let grant = tokio::task::spawn_blocking(move || pilot::local_grant(port, actor)).await??;
    let mut hello = Combined::Physical.hello(grant, 0);
    if follows {
        hello.features.push(REGIONS.into());
    }
    let client = Client::connect(port, universe, DOMAIN, hello).await?;
    ensure!(pilot::own(&client)?.subject == u64::from(actor));
    Ok(client)
}
/// What this client sees, by distance from a place.
fn contacts(c: &Client, near: Vector) -> Vec<f64> {
    let all = c.replica.visible.iter();
    let all = all.filter(|(key, _)| key.starts_with("contact."));
    let mut far: Vec<f64> = all
        .map(|(_, p)| {
            let m = orbit::v1::Measurement::decode(p.data.as_slice()).unwrap();
            let v = m.position_m.unwrap();
            let at = Vector::new(v.x.unwrap(), v.y.unwrap(), v.z.unwrap());
            (at - near).norm()
        })
        .collect();
    far.sort_by(f64::total_cmp);
    far
}
async fn follow(c: &mut Client, moves: u64) -> Result<()> {
    let start = Instant::now();
    while c.moves < moves {
        c.update().await?;
        ensure!(start.elapsed() < LONG, "the pilot never followed");
    }
    c.update().await
}
/// Reads the frames that are waiting, until one has to be waited for.
async fn catch_up(c: &mut Client) -> Result<()> {
    loop {
        let asked = Instant::now();
        c.update().await?;
        if asked.elapsed() > Duration::from_millis(5) {
            return Ok(());
        }
    }
}
/// Reads on several connections at once, since each has to answer in time.
async fn read(clients: &mut [&mut Client], wall: Duration) -> Result<()> {
    let end = Instant::now() + wall;
    while Instant::now() < end {
        for c in clients.iter_mut() {
            c.update().await?;
        }
    }
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn two_machines_show_one_world_and_one_can_die() -> Result<()> {
    const NAME: &str = "mesh";
    prepare(NAME).await?;
    let mut sky = Machine::start(NAME, DOMAIN, "s")?;
    let mut far = Machine::start(NAME, OTHER, "s")?;

    // Pilots of craft that are all on the first machine, connected to either.
    let mut one = enter(sky.port, NAME, 1, true).await?;
    let mut two = enter(far.port, NAME, 2, true).await?;
    let mut old = enter(sky.port, NAME, 3, false).await?;
    let mut four = enter(sky.port, NAME, 4, true).await?;
    let mut five = enter(far.port, NAME, 5, true).await?;
    let sessions = [one.session.clone(), two.session.clone()];
    let lease = pilot::claim(&mut one, "claim-1").await?;

    // Three of them change machines, and their pilots stay connected.
    // The first machine finds the other one within a second.
    while one.moves == 0 {
        sky.order(DOMAIN, OTHER, "1,2,3")?;
        let done = sky.wait("passed ")?;
        if done == "Ok(())" {
            break;
        }
        ensure!(done.contains("no such region"), "{done}");
        read(
            &mut [&mut one, &mut two, &mut old, &mut four, &mut five],
            Duration::from_millis(100),
        )
        .await?;
    }
    follow(&mut one, 1).await?;
    follow(&mut two, 1).await?;
    let kept = one.replica.windows.first().context("no window")?;
    ensure!(kept.lease == lease && kept.generation == 2, "{kept:?}");
    ensure!([&one.session, &two.session] == [&sessions[0], &sessions[1]]);
    ensure!(pilot::own(&one)?.subject == 1 && pilot::own(&two)?.subject == 2);
    let ended = loop {
        if let Err(error) = old.update().await {
            break error.to_string();
        }
    };
    ensure!(ended.contains("moved"), "{ended}");
    // Without following, they join again on the same machine and find their craft.
    let mut old = enter(sky.port, NAME, 3, false).await?;

    // Everybody sees everybody, in the right place. Only on their way are the three nowhere,
    // since they leave and arrive in two commits.
    let mut worst = 0f64;
    let mut frames = 0;
    let mut away: Option<(i64, i64)> = None;
    let end = Instant::now() + Duration::from_secs(3);
    while Instant::now() < end {
        for c in [&mut one, &mut two, &mut old, &mut five] {
            c.update().await?;
        }
        four.update().await?;
        let seen = contacts(&four, truth(1, four.replica.at_us)?);
        if seen.len() == 2 {
            let now = four.replica.at_us;
            let (from, to) = *away.get_or_insert((now, now));
            ensure!(now - to < 100_000, "the craft left the view twice");
            ensure!(now - from < 250_000, "the craft are away for too long");
            away = Some((from, now));
            continue;
        }
        ensure!(seen.len() == 5, "pilot 4 sees {} craft", seen.len());
        worst = worst.max(seen[0]);
        frames += 1;
    }
    ensure!(frames > 40, "only {frames} frames");
    for c in [&one, &two, &old, &five] {
        ensure!(contacts(c, Vector::zeros()).len() == 5);
    }
    // Craft 4 is in its place from the other machine too.
    let error = contacts(&one, truth(4, one.replica.at_us)?)[0];
    let late_ms = (four.replica.at_us - one.replica.at_us) / 1000;
    println!("{frames} frames, off by {worst:.4} m and {error:.4} m, clocks {late_ms} ms apart");
    ensure!(worst < 1. && error < 1., "off by {worst} m and {error} m");

    // Commands reach the other machine too, and their receipts come back.
    ensure!(pilot::claim(&mut five, "claim-5").await.is_ok());
    ensure!(pilot::claim(&mut two, "claim-2").await.is_ok());

    // There and back again.
    far.order(OTHER, DOMAIN, "all")?;
    follow(&mut one, 2).await?;
    follow(&mut two, 2).await?;
    ensure!(far.wait("passed ")? == "Ok(())");
    sky.order(DOMAIN, OTHER, "1,2,3")?;
    follow(&mut one, 3).await?;
    follow(&mut two, 3).await?;
    ensure!(sky.wait("passed ")? == "Ok(())");
    let own = one.replica.windows.first().context("no window")?;
    ensure!(own.lease == lease && one.session == sessions[0]);
    read(
        &mut [&mut one, &mut two, &mut four, &mut five],
        Duration::from_millis(500),
    )
    .await?;

    // The other machine dies. Its craft fly on for a term and are gone after it.
    catch_up(&mut four).await?;
    ensure!(contacts(&four, Vector::zeros()).len() == 5);
    far.child.kill()?;
    let died = Instant::now();
    let (mut gap, mut last) = (Duration::ZERO, Instant::now());
    let mut gone = None;
    while died.elapsed() < TERM * 2 {
        four.update().await?;
        gap = gap.max(last.elapsed());
        last = Instant::now();
        let seen = contacts(&four, truth(1, four.replica.at_us)?);
        match gone {
            None if seen.len() == 5 => ensure!(seen[0] < 1., "a craft stopped: {} m", seen[0]),
            None => gone = Some(died.elapsed()),
            Some(_) => ensure!(seen.len() == 2, "sees {} craft", seen.len()),
        }
    }
    let gone = gone.context("craft of a dead machine are still shown")?;
    println!("gone after {gone:?}, longest wait for a frame {gap:?}");
    ensure!(gone > TERM / 2 && gone < TERM * 3 / 2, "{gone:?}");
    ensure!(gap < Duration::from_millis(500) && four.moves == 0);
    ensure!(pilot::claim(&mut four, "claim-4").await.is_ok());
    // The pilot of a craft that was there is told so.
    let ended = loop {
        if let Err(error) = one.update().await {
            break error.to_string();
        }
    };
    ensure!(ended.contains("stopping"), "{ended}");
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_machine_with_another_secret_stays_alone() -> Result<()> {
    const NAME: &str = "strangers";
    prepare(NAME).await?;
    let mut sky = Machine::start(NAME, DOMAIN, "s")?;
    let far = Machine::start(NAME, OTHER, "t")?;
    let four = enter(sky.port, NAME, 4, true).await?;
    // It has nobody to pass a pilot to, and nobody passes craft to it.
    ensure!(enter(far.port, NAME, 5, true).await.is_err());
    sky.order(DOMAIN, OTHER, "1,2,3")?;
    let refused = sky.wait("passed ")?;
    ensure!(refused.contains("no such region"), "{refused}");
    ensure!(contacts(&four, Vector::zeros()).len() == 5);
    Ok(())
}
