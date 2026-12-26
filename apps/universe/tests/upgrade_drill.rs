//! Rehearse docs/deploy.md on a world with pilots in it: back up, stop, upgrade, start,
//! reconnect, then go back to the backup with the older build.
//!
//!   apps/host/disposable.sh cargo test --release --locked -j 2 -p gravity-universe \
//!     --test upgrade_drill -- --ignored --nocapture
//!
//! The older build is the real server program. The newer one is this test program,
//! started again as a server whose rules and saved state differ.
use anyhow::{Context, Result, bail, ensure};
use gravity_authority::{Actor, Call, Domain, Emit, Event, Model, Op, Permit, Slot};
use gravity_fleet::{Access, Action, Fleet, Manual};
use gravity_runtime::Phase;
use gravity_store::{Journal, Key, Managed, Plan, audit, inspect, upgrade};
use gravity_transport::{
    Adapter, Sections,
    client::Client,
    server::{self, Settings},
    wire::{self, packet::Body},
};
use gravity_universe::{
    CONTENT, DOMAIN, FEATURE, Orbital, RULES, build_world, flight, join,
    orbit::v1::{self as api, action::Operation},
    pilot::{claim, invoke, local_grant, order, own},
    project_fleet, vector,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::BTreeMap,
    io::{BufRead, BufReader},
    process::{Child, Command, Stdio},
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};
use tokio::{task::JoinSet, time::sleep};

const WORLD: &str = "drill";
const PILOTS: u32 = 8;
/// The server ends a connection that sends more than 20 commands in a second.
const PACE: Duration = Duration::from_millis(70);
const PARCEL_MG: u64 = 1000;
const NEXT: &str = "gravity.fleet.drill";

/// The next build also counts the pilot commands that it carried out.
#[derive(Clone, Serialize, Deserialize)]
struct Counted {
    served: u64,
    fleet: Fleet,
}
impl Model for Counted {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Result<(), String> {
        self.fleet.validate(at)
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        self.fleet.permit(actor, slot, op)
    }
    fn phase(action: &Action) -> Phase {
        Fleet::phase(action)
    }
    fn next(&self, from: i64, limit: i64) -> Result<i64, String> {
        self.fleet.next(from, limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Result<(), String> {
        self.fleet.arrive(from, out)
    }
    fn apply(
        &mut self,
        call: Call<Action>,
        action: &Action,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let code = self.fleet.apply(call, action, out)?;
        self.served += u64::from(done(code));
        Ok(code)
    }
    fn neutral(value: &Manual) -> bool {
        Fleet::neutral(value)
    }
    fn control(
        &mut self,
        slot: Slot,
        value: Option<&Manual>,
        out: &mut Emit,
    ) -> Result<bool, String> {
        self.fleet.control(slot, value, out)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        self.fleet.resolve(phase, out)
    }
}
fn done(code: &str) -> bool {
    matches!(code, "TRANSFERRED" | "FEED_OPEN")
}
#[derive(Clone)]
struct NextBuild;
impl Adapter for NextBuild {
    type Simulation = Counted;
    type Outline = ();
    fn features(&self) -> &[&str] {
        &[FEATURE]
    }
    fn rules(&self) -> &str {
        NEXT
    }
    fn content(&self) -> &str {
        CONTENT
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        Orbital.action(p)
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        Orbital.control(p)
    }
    fn project(&self, world: &Domain<Counted>, actor: Actor) -> Result<Sections> {
        project_fleet(&world.model.fleet, world.now, &world.leases, actor)
    }
    fn event(&self, event: &gravity_authority::Event) -> Result<wire::Event> {
        Orbital.event(event)
    }
}
fn next_world() -> Result<Domain<Counted>> {
    let old = build_world(PILOTS, Access::SharedService)?;
    let fleet = old.model;
    let model = Counted { served: 0, fleet };
    Domain::new(old.epoch_us, old.hz, model).map_err(anyhow::Error::msg)
}

/// Does nothing unless the drill starts it as the next build's server.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "started by the drill"]
async fn next_build_server() -> Result<()> {
    if std::env::var("GRAVITY_DRILL_SERVER").is_err() {
        return Ok(());
    }
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await?;
    let port = listener.local_addr()?.port();
    let pool = gravity_store::connect().await?;
    let key = Key::new(WORLD, DOMAIN)?;
    let journal = Journal::acquire(pool, key, NEXT, next_world()?).await?;
    // The test harness may have left an unfinished line.
    println!(
        "\n{}",
        json!({"port":port,"tick":journal.state().tick,"rules":NEXT})
    );
    let settings = Settings {
        actors: PILOTS,
        recover_stalls: true,
        ..Settings::default()
    };
    server::run(listener, journal, NextBuild, settings).await
}

/// The server signs in as a managed deployment does. `disposable.sh` made the database.
fn url(database: &str) -> Result<String> {
    let socket = std::env::var("GRAVITY_PG_DIR").context("start through disposable.sh")?;
    Ok(format!(
        "postgres://gravity@{}/{database}",
        socket.replace('/', "%2F")
    ))
}
fn program(database: &str) -> Result<Command> {
    let mut command = Command::new(env!("CARGO_BIN_EXE_gravity-universe"));
    command
        .args(["--world", WORLD, "--actors", &PILOTS.to_string()])
        .env_remove("GRAVITY_PG_DIR")
        .env("GRAVITY_DATABASE_URL", url(database)?);
    Ok(command)
}
struct Server {
    child: Child,
    port: u16,
    tick: u64,
    rules: String,
}
impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Server {
    fn older(database: &str) -> Result<Self> {
        let mut command = program(database)?;
        command.args(["--port", "0", "--recover-stalls"]);
        Self::start(command)
    }
    fn newer(database: &str) -> Result<Self> {
        let mut command = Command::new(std::env::current_exe()?);
        command
            .args(["next_build_server", "--exact", "--ignored", "--nocapture"])
            .env("GRAVITY_DRILL_SERVER", "1")
            .env_remove("GRAVITY_PG_DIR")
            .env("GRAVITY_DATABASE_URL", url(database)?);
        Self::start(command)
    }
    fn start(mut command: Command) -> Result<Self> {
        let mut server = Self {
            child: command.stdout(Stdio::piped()).spawn()?,
            port: 0,
            tick: 0,
            rules: String::new(),
        };
        let mut lines = BufReader::new(server.child.stdout.take().unwrap()).lines();
        let ready = loop {
            let line = lines.next().context("the server did not start")??;
            if line.starts_with('{') {
                break serde_json::from_str::<Value>(&line)?;
            }
        };
        // Keep the pipe open and empty.
        std::thread::spawn(move || lines.for_each(drop));
        server.port = ready["port"].as_u64().context("port")? as u16;
        server.tick = ready["tick"].as_u64().context("tick")?;
        server.rules = ready["rules"].as_str().context("rules")?.into();
        Ok(server)
    }
    /// The signal that Docker and systemd send.
    fn stop(mut self) -> Result<Duration> {
        let clock = Instant::now();
        run("kill", &["-TERM", &self.child.id().to_string()])?;
        ensure!(self.child.wait()?.success(), "the server did not end well");
        Ok(clock.elapsed())
    }
}
fn run(command: &str, args: &[&str]) -> Result<String> {
    let out = Command::new(command).args(args).output()?;
    let error = String::from_utf8_lossy(&out.stderr);
    ensure!(out.status.success(), "{command} {args:?}: {error}");
    Ok(String::from_utf8(out.stdout)?)
}
fn restore(database: &str, dump: &str) -> Result<()> {
    run("createdb", &[database])?;
    let flags = ["--exit-on-error", "--single-transaction", "-d", database];
    run("pg_restore", &[&flags[..], &[dump]].concat())?;
    analyze(database)
}
/// Without fresh statistics, PostgreSQL can replay a history many times slower.
fn analyze(database: &str) -> Result<()> {
    run("vacuumdb", &["--analyze-only", "--quiet", "-d", database])?;
    Ok(())
}
/// Every stored row, as text.
fn rows(database: &str) -> Result<Vec<String>> {
    let ask = |sql: &str| run("psql", &["-XAt", "-d", database, "-c", sql]);
    let mut all = Vec::new();
    let tables = ask("SELECT tablename FROM pg_tables WHERE schemaname='gravity' ORDER BY 1")?;
    ensure!(tables.lines().count() >= 9, "missing tables");
    for table in tables.lines() {
        let text = ask(&format!("SELECT t::text FROM gravity.{table} t ORDER BY 1"))?;
        all.extend(text.lines().map(|row| format!("{table} {row}")));
    }
    Ok(all)
}
/// Every event the world ever sent, to all pilots.
fn events(database: &str) -> Result<Vec<Event>> {
    let sql = "SELECT encode(event,'hex') FROM gravity.mail";
    let text = run("psql", &["-XAt", "-d", database, "-c", sql])?;
    text.lines()
        .map(|line| {
            let bytes = (0..line.len()).step_by(2);
            let bytes: Vec<u8> = bytes
                .map(|i| u8::from_str_radix(&line[i..i + 2], 16))
                .collect::<Result<_, _>>()?;
            gravity_store::decode(&bytes)
        })
        .collect()
}
/// The older program replays the whole history.
fn verify(database: &str) -> Result<Value> {
    let out = program(database)?.arg("--verify").output()?;
    let error = String::from_utf8_lossy(&out.stderr);
    ensure!(out.status.success(), "verify: {error}");
    Ok(serde_json::from_slice(&out.stdout)?)
}

/// What one pilot remembers between connections.
struct Pilot {
    actor: u32,
    rules: &'static str,
    cursor: u64,
    connections: u32,
    /// Every command sent, and its receipt if one was read.
    sent: BTreeMap<String, (wire::Command, Option<wire::Receipt>)>,
    events: Vec<wire::Event>,
    gaps: u64,
    /// Repeats whose first receipt was never read, and which had already taken effect.
    recovered: usize,
    last_frame: Option<Instant>,
    last_command: Option<Instant>,
    /// When this pilot could first command its ship after its last reconnection.
    served_at: Option<Instant>,
}
impl Pilot {
    fn new(actor: u32) -> Self {
        Self {
            actor,
            rules: RULES,
            cursor: 0,
            connections: 0,
            sent: BTreeMap::new(),
            events: vec![],
            gaps: 0,
            recovered: 0,
            last_frame: None,
            last_command: None,
            served_at: None,
        }
    }
    async fn connect(&self, port: u16) -> Result<Client> {
        let actor = self.actor;
        let grant = tokio::task::spawn_blocking(move || local_grant(port, actor)).await??;
        let mut hello = join(grant, self.cursor);
        hello.rules = self.rules.into();
        Client::connect(port, WORLD, DOMAIN, hello).await
    }
    fn note(&mut self, c: &mut Client) {
        self.events.append(&mut c.events);
        self.cursor = c.replica.last_event;
        self.last_frame = Some(Instant::now());
    }
    /// Follow the world until another command may be sent.
    async fn pace(&mut self, c: &mut Client) -> Result<()> {
        while self.last_command.is_some_and(|t| t.elapsed() < PACE) {
            match c.read().await? {
                Body::Frame(f) => {
                    c.install(f).await?;
                    self.note(c);
                }
                Body::Receipt(_) => {}
                _ => bail!("unexpected message"),
            }
        }
        self.last_command = Some(Instant::now());
        Ok(())
    }
    /// Send a command and wait for its receipt. Skip receipts that nobody waits for.
    async fn ask(&mut self, c: &mut Client, command: &wire::Command) -> Result<wire::Receipt> {
        self.pace(c).await?;
        c.send(Body::Command(command.clone())).await?;
        loop {
            match c.read().await? {
                Body::Frame(f) => {
                    c.install(f).await?;
                    self.note(c);
                }
                Body::Receipt(r) if r.id == command.id => return Ok(r),
                Body::Receipt(_) => {}
                _ => bail!("unexpected response"),
            }
        }
    }
    /// Repeat everything unanswered, and the newest answered commands. `barrier_us` is
    /// the world time of the upgrade.
    async fn repeat(&mut self, c: &mut Client, barrier_us: i64) -> Result<()> {
        let mut again: Vec<_> = self.sent.values().cloned().collect();
        again.sort_by_key(|(command, _)| command.expires_us);
        let skip = again.iter().filter(|(_, r)| r.is_some()).count();
        let mut answered = 0;
        for (command, first) in again {
            answered += usize::from(first.is_some());
            if first.is_some() && answered + 10 <= skip {
                continue;
            }
            let receipt = self.ask(c, &command).await?;
            match first {
                Some(first) => ensure!(receipt == first, "changed receipt {}", command.id),
                None => self.recovered += usize::from(receipt.effective_us <= barrier_us),
            }
            // And once more, now that the new build has answered it.
            let same = self.ask(c, &command).await?;
            ensure!(same == receipt, "unstable receipt {}", command.id);
            self.sent
                .insert(command.id.clone(), (command, Some(receipt)));
        }
        Ok(())
    }
    /// Fly until the server stops. Pilots 1 and 2 pass fuel to each other. The others
    /// burn slowly and keep opening a feed that is open.
    async fn fly(mut self, port: u16, barrier_us: i64, stopping: Arc<AtomicBool>) -> Result<Self> {
        let mut c = self.connect(port).await?;
        self.note(&mut c);
        self.gaps += c.gaps;
        self.connections += 1;
        let flown = self.session(&mut c, barrier_us).await;
        match flown {
            Err(_) if stopping.load(Ordering::SeqCst) => Ok(self),
            Err(e) => Err(e.context(format!("pilot {}", self.actor))),
            Ok(()) => unreachable!(),
        }
    }
    async fn session(&mut self, c: &mut Client, barrier_us: i64) -> Result<()> {
        let name = format!("p{}.{}", self.actor, self.connections);
        let lease = claim(c, &format!("{name}.claim")).await?;
        self.note(c);
        self.served_at = Some(Instant::now());
        self.repeat(c, barrier_us).await?;
        let ship = own(c)?;
        if self.connections == 1 && self.actor > 2 {
            let burn = flight::v1::Burn {
                burn_id: "long".into(),
                start_us: Some(c.replica.at_us + 1_000_000),
                duration_us: Some(500_000_000),
                engine_group_id: "main".into(),
                thrust_axis: Some(vector(gravity_flight::Vector::z())),
                frame_id: "primary".into(),
                throttle_ppm: Some(1000),
                reserve_mg: Some(0),
            };
            let plan = Operation::Arm(api::Schedule {
                plan: "long".into(),
                burns: vec![burn],
            });
            let id = format!("{name}.arm");
            let at = c.replica.at_us;
            let command = order(&id, ship.subject, at, &lease, invoke(plan));
            let receipt = self.ask(c, &command).await?;
            ensure!(receipt.outcome == "SCHEDULED", "{}", receipt.outcome);
        }
        for n in 0_u32.. {
            let action = if self.actor <= 2 {
                Operation::Donate(api::Donation {
                    recipient: u64::from(3 - self.actor),
                    recipient_epoch: 1,
                    amount_mg: PARCEL_MG,
                })
            } else {
                Operation::OpenFeed(true)
            };
            let id = format!("{name}.{n}");
            let at = c.replica.at_us;
            let command = order(&id, ship.subject, at, &lease, invoke(action));
            // Record it before sending, as a client that repeats commands must.
            self.sent.insert(id.clone(), (command.clone(), None));
            if n % 5 == 4 {
                // The receipt is lost on the way.
                self.pace(c).await?;
                c.send(Body::Command(command)).await?;
            } else {
                let receipt = self.ask(c, &command).await?;
                ensure!(done(&receipt.outcome), "{id}: {}", receipt.outcome);
                self.sent.insert(id, (command, Some(receipt)));
            }
            let next = c.replica.at_us + 100_000;
            while c.replica.at_us < next {
                match c.read().await? {
                    Body::Frame(f) => {
                        c.install(f).await?;
                        self.note(c);
                    }
                    Body::Receipt(_) => {}
                    _ => bail!("unexpected message"),
                }
            }
        }
        unreachable!()
    }
}
/// All pilots in the air for some time. `during` runs halfway, with traffic.
async fn traffic(
    server: Server,
    pilots: Vec<Pilot>,
    seconds: u64,
    barrier_us: i64,
    during: impl FnOnce() -> Result<()> + Send + 'static,
) -> Result<(Vec<Pilot>, Duration)> {
    let stopping = Arc::new(AtomicBool::new(false));
    let mut flying = JoinSet::new();
    for pilot in pilots {
        flying.spawn(pilot.fly(server.port, barrier_us, stopping.clone()));
    }
    let half = Duration::from_millis(seconds * 500);
    let halfway = async {
        sleep(half).await;
        tokio::task::spawn_blocking(during).await??;
        sleep(half).await;
        anyhow::Ok(())
    };
    tokio::select! {
        done = halfway => done?,
        early = flying.join_next() => {
            early.context("no pilots")???;
            bail!("a pilot landed early");
        }
    }
    stopping.store(true, Ordering::SeqCst);
    let took = tokio::task::spawn_blocking(move || server.stop()).await??;
    let mut landed = Vec::new();
    while let Some(pilot) = flying.join_next().await {
        landed.push(pilot??);
    }
    landed.sort_by_key(|p| p.actor);
    Ok((landed, took))
}
/// Every command that says it was carried out has exactly one event, and the events
/// that a pilot received have no hole.
fn carried_out(pilots: &[Pilot]) -> Result<()> {
    for p in pilots {
        ensure!(
            p.events.windows(2).all(|w| w[1].seq == w[0].seq + 1),
            "pilot {} missed an event",
            p.actor
        );
        let mut effects = BTreeMap::<&str, u32>::new();
        for e in &p.events {
            if e.kind == "FUEL_SENT" || e.kind == "FEED_OPEN" {
                *effects.entry(&e.cause).or_default() += 1;
            }
        }
        for (id, (_, receipt)) in &p.sent {
            let effects = effects.get(id.as_str()).copied().unwrap_or(0);
            // The last events may still have been on their way when the server stopped.
            ensure!(effects <= 1, "{id} took effect {effects} times");
            if let Some(r) = receipt
                && r.effective_us < p.events.last().map_or(0, |e| e.at_us)
            {
                ensure!(effects == u32::from(done(&r.outcome)), "{id} {}", r.outcome);
            }
        }
        let burns = p.events.iter().filter(|e| e.kind == "IGNITED").count();
        ensure!(burns == usize::from(p.actor > 2), "ignited {burns} times");
    }
    Ok(())
}
fn ms(d: Duration) -> u64 {
    d.as_millis() as u64
}

#[tokio::test(flavor = "multi_thread", worker_threads = 3)]
#[ignore = "private postgres"]
async fn a_busy_world_is_upgraded_and_rolled_back() -> Result<()> {
    let seconds = std::env::var("GRAVITY_DRILL_SECONDS").map_or(Ok(8), |s| s.parse())?;
    let folder = std::env::var("GRAVITY_PG_DIR").context("start through disposable.sh")?;
    let (live, stopped) = (
        format!("{folder}/live.dump"),
        format!("{folder}/stopped.dump"),
    );
    let key = Key::new(WORLD, DOMAIN)?;
    Managed::parse(&url("postgres")?)?.migrate().await?;

    // The older build, with traffic. One backup is taken while it runs.
    let server = Server::older("postgres")?;
    // The name comes from the server that ran the world, never from the new build.
    let old_rules = server.rules.clone();
    let pilots = (1..=PILOTS).map(Pilot::new).collect();
    let file = live.clone();
    let backup = move || run("pg_dump", &["-Fc", "-f", &file, "postgres"]).map(drop);
    let (mut pilots, stop) = traffic(server, pilots, seconds, 0, backup).await?;
    carried_out(&pilots)?;
    let quiet = pilots.iter().filter_map(|p| p.last_frame).max().unwrap();

    let clock = Instant::now();
    run("pg_dump", &["-Fc", "-f", &stopped, "postgres"])?;
    let backed_up = clock.elapsed();
    let before = rows("postgres")?;

    let clock = Instant::now();
    Managed::parse(&url("postgres")?)?.migrate().await?;
    let migrated = clock.elapsed();
    let clock = Instant::now();
    analyze("postgres")?;
    let analyzed = clock.elapsed();
    let pool = gravity_store::connect().await?;
    let (saved, _) = inspect::<Fleet>(&pool, &key, RULES, false).await?;
    let plan = |from| -> Result<Plan<'_, Counted>> {
        Ok(Plan {
            from,
            to: NEXT,
            tick: saved.tick as i64,
            initial: next_world()?,
        })
    };
    let convert = |old: &Domain<Fleet>| {
        Ok(Counted {
            served: 0,
            fleet: old.model.clone(),
        })
    };
    // A wrong name is refused with the right one, and changes nothing.
    let wrong = upgrade(&pool, &key, plan("gravity.fleet.guess")?, convert).await;
    let why = wrong
        .err()
        .context("a wrong name was accepted")?
        .to_string();
    assert!(why.contains(&format!("runs under {old_rules}")), "{why}");
    ensure!(
        rows("postgres")? == before,
        "a refused upgrade changed the world"
    );
    let clock = Instant::now();
    let done_at = upgrade(&pool, &key, plan(&old_rules)?, convert).await?;
    let upgraded = clock.elapsed();
    ensure!(rows("postgres")? != before);

    let clock = Instant::now();
    let server = Server::newer("postgres")?;
    let started = clock.elapsed();
    assert_eq!(server.tick, saved.tick);
    // A pilot page from the older build is told so. It must load the new one.
    let stale = pilots[0]
        .connect(server.port)
        .await
        .err()
        .context("joined")?;
    assert!(stale.to_string().contains("INCOMPATIBLE"), "{stale}");
    for p in &mut pilots {
        (p.rules, p.served_at) = (NEXT, None);
    }
    let (mut pilots, _) = traffic(server, pilots, seconds, done_at.at_us, || Ok(())).await?;
    carried_out(&pilots)?;
    let back: Vec<_> = pilots
        .iter()
        .map(|p| p.served_at.unwrap() - quiet)
        .collect();
    assert!(pilots.iter().all(|p| p.gaps == 0 && p.connections == 2));
    let recovered: usize = pilots.iter().map(|p| p.recovered).sum();
    ensure!(recovered >= PILOTS as usize, "too few lost receipts");

    // Both parts of the history replay. The new count and the fuel agree with the receipts.
    let old_part = audit::<Fleet>(&pool, &key, RULES).await?;
    let new_part = audit::<Counted>(&pool, &key, NEXT).await?;
    assert_eq!(old_part.tick, saved.tick as i64);
    assert_eq!(new_part.from_tick, old_part.tick);
    assert!(new_part.tick > old_part.tick && old_part.actions > 0 && new_part.actions > 0);
    let (end, _) = inspect::<Counted>(&pool, &key, NEXT, false).await?;
    let carried = events("postgres")?;
    let carried = carried.iter().filter(|e| {
        matches!(e.kind.as_str(), "FUEL_SENT" | "FEED_OPEN") && e.at_us > done_at.at_us
    });
    assert_eq!(end.model.served, carried.count() as u64);
    let fuel = |w: &Fleet, id| w.ships[&id].vehicle.fuel_mg();
    let passed = |actor: usize| {
        let sent = pilots[actor - 1].events.iter();
        sent.filter(|e| e.kind == "FUEL_SENT").count() as u64 * PARCEL_MG
    };
    // An event still on its way at the stop leaves at most one parcel unseen.
    let expected = 40_000_000 + passed(2) - passed(1);
    assert!(fuel(&end.model.fleet, 1).abs_diff(expected) <= 2 * PARCEL_MG);
    assert_eq!(
        fuel(&end.model.fleet, 1) + fuel(&end.model.fleet, 2),
        80_000_000
    );
    for id in 3..=u64::from(PILOTS) {
        let burnt = |w: &Fleet| w.ships[&id].vehicle.spent_mg();
        assert!(burnt(&end.model.fleet) > burnt(&saved.model) && burnt(&saved.model) > 0);
    }

    // The older build refuses the upgraded world, and the backup brings it back exactly.
    let refused = program("postgres")?.args(["--port", "0"]).output()?;
    let why = String::from_utf8_lossy(&refused.stderr).into_owned();
    assert!(
        !refused.status.success() && why.contains("migration required"),
        "{why}"
    );
    let clock = Instant::now();
    restore("restored", &stopped)?;
    let restored = clock.elapsed();
    ensure!(rows("restored")? == before, "the restored rows differ");
    let clock = Instant::now();
    let report = verify("restored")?;
    let verified = clock.elapsed();
    assert_eq!(report["tick"], saved.tick);
    assert_eq!(report["replayed"], saved.tick);
    restore("copy", &live)?;
    let busy = verify("copy")?;
    assert!(busy["tick"].as_u64().unwrap() < saved.tick && busy["tick"] == busy["replayed"]);

    // Pilots come back to the restored world with memories of a future it never had.
    let clock = Instant::now();
    let server = Server::older("restored")?;
    assert_eq!(server.tick, saved.tick);
    for p in &mut pilots {
        (p.rules, p.served_at) = (RULES, None);
        // Only what the restored world knows can still be repeated.
        p.sent
            .retain(|_, (_, r)| r.as_ref().is_some_and(|r| r.effective_us <= saved.now));
        ensure!(!p.sent.is_empty(), "nothing to repeat");
        p.events.clear();
    }
    let (pilots, _) = traffic(server, pilots, 2, saved.now, || Ok(())).await?;
    assert!(pilots.iter().all(|p| p.gaps == 1 && p.connections == 3));
    let returned: Vec<_> = pilots
        .iter()
        .map(|p| p.served_at.unwrap() - clock)
        .collect();
    let after = verify("restored")?;
    assert!(after["tick"].as_u64().unwrap() > saved.tick && after["tick"] == after["replayed"]);
    println!(
        "{}",
        json!({"pilots":PILOTS,"ticks_before":saved.tick,"ticks_after":new_part.tick - new_part.from_tick,
        "commands_before":old_part.actions,"commands_after":new_part.actions,"receipts_recovered":recovered,
        "ms":{"stop":ms(stop),"backup":ms(backed_up),"migrate":ms(migrated),"analyze":ms(analyzed),"upgrade":ms(upgraded),"start":ms(started),
        "first_pilot_back":ms(*back.iter().min().unwrap()),"last_pilot_back":ms(*back.iter().max().unwrap()),
        "restore":ms(restored),"verify_restored":ms(verified),
        "restored_start_to_last_pilot":ms(*returned.iter().max().unwrap())}})
    );
    Ok(())
}
