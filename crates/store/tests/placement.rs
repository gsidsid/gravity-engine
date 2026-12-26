//! Several processes run the regions of one universe. Any of them can be killed or can
//! stop for a while at any moment. No ship may be lost or exist twice.
use anyhow::{Context, Result, bail, ensure};
use gravity_authority::*;
use gravity_store::*;
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    io::{BufRead, BufReader},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicU64, Ordering::Relaxed},
        mpsc,
    },
    time::{Duration, Instant},
};

const E: i64 = 1_000_000_000;
const RULES: &str = "gravity.tests.harbor.1";
const SHIPS: u64 = 6;
/// Real time that one tick takes, in ms, for the test of a long replay.
static WORK: AtomicU64 = AtomicU64::new(0);

/// Ships that can only change regions. Each one counts the ticks it has lived.
#[derive(Clone, Default, Serialize, Deserialize)]
struct Harbor {
    ships: BTreeMap<u64, u64>,
}
type Checked<T> = std::result::Result<T, String>;
impl Model for Harbor {
    type Action = ();
    type Control = ();
    fn validate(&self, _: i64) -> Checked<()> {
        Ok(())
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<()>) -> Option<Permit> {
        None
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Checked<()> {
        std::thread::sleep(Duration::from_millis(WORK.load(Relaxed)));
        self.ships.values_mut().for_each(|age| *age += 1);
        Ok(())
    }
    fn apply(&mut self, _: Call<()>, _: &(), _: &mut Emit) -> Checked<&'static str> {
        Err("no actions".into())
    }
    fn neutral(_: &()) -> bool {
        true
    }
    fn control(&mut self, _: Slot, _: Option<&()>, _: &mut Emit) -> Checked<bool> {
        Ok(true)
    }
    fn members(&self) -> Vec<u64> {
        self.ships.keys().copied().collect()
    }
    fn depart(&mut self, ids: &[u64], _: bool) -> Checked<(Vec<u8>, Vec<Actor>)> {
        let take = |id| self.ships.remove(id).map(|age| (*id, age));
        let gone: Option<Vec<_>> = ids.iter().map(take).collect();
        let body = encode(&gone.ok_or("no such ship")?).map_err(|e| e.to_string())?;
        Ok((body, vec![]))
    }
    fn admit(&mut self, body: &[u8], _: i64, _: i64) -> Checked<()> {
        let ships: Vec<(u64, u64)> = decode(body).map_err(|e| e.to_string())?;
        for (id, age) in ships {
            if self.ships.insert(id, age).is_some() {
                return Err("a ship exists twice".into());
            }
        }
        Ok(())
    }
}
fn world(ships: impl IntoIterator<Item = u64>) -> Domain<Harbor> {
    let ships = ships.into_iter().map(|id| (id, 0)).collect();
    Domain::new(E, 60, Harbor { ships }).unwrap()
}
fn key(universe: &str, domain: &str) -> Key {
    Key::new(universe, domain).unwrap()
}
async fn host(db: &Pool, name: &str, term_ms: u64) -> Result<Host> {
    Host::new(db, name, Duration::from_millis(term_ms)).await
}

/// Where a machine process stops by itself and waits for its end.
#[derive(Clone, Copy, PartialEq, Debug)]
enum Fault {
    None,
    /// The step that takes ships out is written and not committed.
    Departing,
    /// It is committed, and the ships are in no region.
    Departed,
    /// The step that puts ships in is written and not committed.
    Arriving,
}
impl Fault {
    const ALL: [Self; 4] = [Self::None, Self::Departing, Self::Departed, Self::Arriving];
}

/// One machine in a process of its own. The tests below start it. Without their setting
/// it does nothing. It never ends by itself, and a pause longer than any test stands for
/// the moment at which it is killed or stopped.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn machine() -> Result<()> {
    let Ok(setting) = std::env::var("GRAVITY_TEST_MACHINE") else {
        return Ok(());
    };
    let parts: Vec<&str> = setting.split(' ').collect();
    let [universe, name, first, term, fault, stall] = parts[..] else {
        bail!("invalid setting")
    };
    let fault = Fault::ALL[fault.parse::<usize>()?];
    let stall = Duration::from_millis(stall.parse()?);
    let host = host(&connect().await?, name, term.parse()?).await?;
    let mut mine = BTreeMap::new();
    let mut wanted = vec![first.to_owned()];
    loop {
        for domain in std::mem::take(&mut wanted) {
            if let Some((journal, holding)) = host.claim(key(universe, &domain), RULES).await? {
                println!("took {domain}");
                let keeper = holding.clone();
                tokio::spawn(async move { keeper.keep().await });
                mine.insert(domain, (journal, holding));
            }
        }
        wanted = host.free(universe, RULES).await?;
        for domain in Vec::from_iter(mine.keys().cloned()) {
            let (journal, holding) = mine.get_mut(&domain).unwrap();
            if let Err(error) = work(journal, fault, stall).await {
                // A step can fail for many reasons. Only a renewal tells whether the
                // region is lost, and here nothing else goes wrong for longer than a try.
                println!("failed {domain}: {error:#}");
                if work(journal, Fault::None, stall).await.is_err() && !holding.renew().await? {
                    println!("lost {domain}");
                    mine.remove(&domain);
                }
            }
        }
        tokio::time::sleep(Duration::from_millis(2)).await;
    }
}
/// One step of a region that lets in who waits and sends a ship to the other region.
async fn work(journal: &mut Journal<Harbor>, fault: Fault, stall: Duration) -> Result<()> {
    let state = journal.state();
    let mut inputs: Vec<Sealed<Harbor>> = vec![];
    for (passage, cargo) in journal.waiting().await? {
        inputs.push(Input::Arrive { passage, cargo });
    }
    let arrives = !inputs.is_empty();
    let here = &journal.key().domain;
    let ship = state.model.ships.keys().next().copied();
    // Every third step, so that passages of both directions overlap.
    let departs = state.tick % 3 == 2 && ship.is_some();
    if let Some(ship) = ship.filter(|_| departs) {
        inputs.push(Input::Depart {
            passage: format!("{here}-{}-{}", journal.fence(), state.tick),
            target: if here == "a" { "b" } else { "a" }.into(),
            ids: vec![ship],
            guide: false,
        });
    }
    let within = match fault {
        Fault::Departing => departs,
        Fault::Arriving => arrives,
        _ => false,
    };
    journal
        .commit_linked(&inputs, false, async |_, _, _| {
            if within {
                println!("ready");
                tokio::time::sleep(stall).await;
            }
            Ok(())
        })
        .await?;
    if fault == Fault::Departed && departs {
        println!("ready");
        tokio::time::sleep(stall).await;
    }
    Ok(())
}

/// A machine process, killed at the end of the test at the latest.
struct Machine {
    child: Child,
    lines: mpsc::Receiver<String>,
    name: String,
}
impl Machine {
    fn start(universe: &str, name: &str, first: &str, term: u64, fault: Fault, stall: u64) -> Self {
        let fault = Fault::ALL.iter().position(|f| *f == fault).unwrap();
        let mut child = Command::new(std::env::current_exe().unwrap())
            .args(["machine", "--exact", "--ignored", "--nocapture"])
            .env(
                "GRAVITY_TEST_MACHINE",
                format!("{universe} {name} {first} {term} {fault} {stall}"),
            )
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let (tx, lines) = mpsc::channel();
        let output = BufReader::new(child.stdout.take().unwrap());
        std::thread::spawn(move || {
            for line in output.lines().map_while(|l| l.ok()) {
                let _ = tx.send(line);
            }
        });
        Self {
            child,
            lines,
            name: name.into(),
        }
    }
    /// Waits for a line that contains `text` and returns how long that took.
    fn wait(&self, text: &str, most: Duration) -> Result<Duration> {
        let start = Instant::now();
        loop {
            let left = most.saturating_sub(start.elapsed());
            let line = self.lines.recv_timeout(left);
            let line = line.with_context(|| format!("{} never said {text:?}", self.name))?;
            println!("{}: {line}", self.name);
            if line.contains(text) {
                return Ok(start.elapsed());
            }
        }
    }
    fn signal(&self, name: &str) {
        let done = Command::new("kill")
            .args([name, &self.child.id().to_string()])
            .status();
        assert!(done.unwrap().success());
    }
    fn kill(&mut self) {
        self.child.kill().unwrap();
        self.child.wait().unwrap();
    }
}
impl Drop for Machine {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
const LONG: Duration = Duration::from_secs(20);
/// Longer than any test.
const FOREVER: u64 = 600_000;

/// Two regions with ships, saved and without a machine.
async fn prepare(db: &Pool, universe: &str) -> Result<()> {
    let half = SHIPS / 2;
    for (domain, ships) in [("a", 0..half), ("b", half..SHIPS)] {
        Journal::acquire(db.clone(), key(universe, domain), RULES, world(ships)).await?;
    }
    Ok(())
}
/// Replays both histories in full, then looks for every ship. Returns the ticks of both.
async fn census(db: &Pool, universe: &str) -> Result<[u64; 2]> {
    let mut found: Vec<u64> = vec![];
    let mut ticks = [0; 2];
    for (domain, ticks) in ["a", "b"].iter().zip(&mut ticks) {
        let (state, _) = inspect::<Harbor>(db, &key(universe, domain), RULES, true).await?;
        found.extend(state.model.ships.keys());
        *ticks = state.tick;
    }
    let open: Vec<(String, i64, Vec<u8>)> = sqlx::query_as(
        "SELECT source,departed,cargo FROM passages WHERE universe=$1 AND entered IS NULL",
    )
    .bind(universe)
    .fetch_all(db)
    .await?;
    // Entering an empty world is the simplest way to read a cargo.
    for (source, departed, cargo) in open {
        let arrive = Input::Arrive {
            passage: "census".into(),
            cargo,
        };
        let on_the_way = world([]).propose(&[arrive]).map_err(anyhow::Error::msg)?;
        let ships = on_the_way.0.model.members();
        println!("{ships:?} left {source} at {departed} and are on their way");
        found.extend(ships);
    }
    found.sort_unstable();
    ensure!(
        found == Vec::from_iter(0..SHIPS),
        "ships lost or doubled: {found:?}"
    );
    Ok(ticks)
}
/// Waits until both regions have gone on by this many ticks.
async fn advance(db: &Pool, universe: &str, ticks: i64) -> Result<()> {
    let read = async || -> Result<Vec<i64>> {
        Ok(
            sqlx::query_scalar("SELECT tick FROM frontier WHERE universe=$1 ORDER BY domain")
                .bind(universe)
                .fetch_all(db)
                .await?,
        )
    };
    let from = read().await?;
    let start = Instant::now();
    while read().await?.iter().zip(&from).any(|(n, o)| *n < o + ticks) {
        ensure!(start.elapsed() < LONG, "a region stands still");
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_machine_killed_in_the_middle_of_a_passage_loses_no_ship() -> Result<()> {
    const TERM: u64 = 1000;
    let db = connect().await?;
    for fault in [Fault::Departing, Fault::Departed, Fault::Arriving] {
        let universe = format!("killed-{fault:?}");
        prepare(&db, &universe).await?;
        let other = Machine::start(&universe, "other", "b", TERM, Fault::None, 0);
        other.wait("took b", LONG)?;
        let mut victim = Machine::start(&universe, "victim", "a", TERM, fault, FOREVER);
        victim.wait("ready", LONG)?;
        if fault == Fault::Departed {
            // Nobody may take a region whose machine renews, even if it makes no steps.
            std::thread::sleep(Duration::from_millis(2 * TERM));
            assert!(!other.lines.try_iter().any(|line| line.contains("took a")));
        }
        victim.kill();
        let after = other.wait("took a", LONG)?;
        assert!(after < Duration::from_millis(2 * TERM), "{after:?}");
        advance(&db, &universe, 60).await?;
        drop(other);
        let ticks = census(&db, &universe).await?;
        println!("{fault:?}: taken over after {after:?}, ticks {ticks:?}");
    }
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_machine_that_wakes_up_after_its_deadline_changes_nothing() -> Result<()> {
    const TERM: u64 = 1000;
    let db = connect().await?;
    for fault in [Fault::Departing, Fault::Departed, Fault::Arriving] {
        let universe = format!("paused-{fault:?}");
        prepare(&db, &universe).await?;
        let other = Machine::start(&universe, "other", "b", TERM, Fault::None, 0);
        other.wait("took b", LONG)?;
        // Awake again it finishes the step it was in, as if no time had passed.
        let sleeper = Machine::start(&universe, "sleeper", "a", TERM, fault, 300);
        sleeper.wait("ready", LONG)?;
        sleeper.signal("-STOP");
        // Its connection stays open, and with it the locks of an open transaction.
        let after = other.wait("took a", LONG)?;
        assert!(after < Duration::from_millis(3 * TERM), "{after:?}");
        advance(&db, &universe, 30).await?;
        let fences = "SELECT fence FROM frontier WHERE universe=$1 AND domain='a'";
        let fence: i64 = sqlx::query_scalar(fences)
            .bind(&universe)
            .fetch_one(&db)
            .await?;
        sleeper.signal("-CONT");
        sleeper.wait("lost a", LONG)?;
        advance(&db, &universe, 30).await?;
        let now: i64 = sqlx::query_scalar(fences)
            .bind(&universe)
            .fetch_one(&db)
            .await?;
        assert_eq!(now, fence, "the sleeper took the region back");
        drop((other, sleeper));
        let ticks = census(&db, &universe).await?;
        println!("{fault:?}: taken over after {after:?}, ticks {ticks:?}");
    }
    Ok(())
}

/// Kills at moments that nobody chose, with another machine starting each time.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn ships_survive_one_crash_after_another() -> Result<()> {
    const TERM: u64 = 300;
    let db = connect().await?;
    prepare(&db, "crashes").await?;
    let start =
        |n: usize, first| Machine::start("crashes", &format!("m{n}"), first, TERM, Fault::None, 0);
    let mut running = [start(0, "a"), start(1, "b")];
    for round in 2..12 {
        // A different part of a step each time.
        advance(&db, "crashes", 20).await?;
        std::thread::sleep(Duration::from_micros(3700 * round as u64));
        let [victim, _] = &mut running;
        victim.kill();
        running.rotate_left(1);
        running[1] = start(round, "a");
        advance(&db, "crashes", 20).await?;
    }
    drop(running);
    let ticks = census(&db, "crashes").await?;
    let fences: Vec<i64> =
        sqlx::query_scalar("SELECT fence FROM frontier WHERE universe='crashes' ORDER BY domain")
            .fetch_all(&db)
            .await?;
    let moved: i64 = sqlx::query_scalar("SELECT count(*) FROM passages WHERE universe='crashes'")
        .fetch_one(&db)
        .await?;
    println!("ticks {ticks:?}, writers {fences:?}, {moved} passages");
    assert!(fences.iter().sum::<i64>() >= 10 && moved > 50);
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn exactly_one_of_many_machines_gets_a_free_region() -> Result<()> {
    let db = connect().await?;
    let first = host(&db, "first", 500).await?;
    let at = key("contested", "r");
    let (mut journal, holding) = first.region(at.clone(), RULES, world([1])).await?;
    assert_eq!(regions(&db, "contested").await?, ["r"]);
    let mut hosts = vec![];
    for n in 0..6 {
        hosts.push(host(&db, &format!("h{n}"), 500).await?);
    }
    let race = async || -> Result<Vec<(Journal<Harbor>, Holding)>> {
        let mut tries = vec![];
        for host in &hosts {
            let (host, at) = (host.clone(), at.clone());
            tries.push(tokio::spawn(async move { host.claim(at, RULES).await }));
        }
        let mut won = vec![];
        for one in tries {
            won.extend(one.await??);
        }
        Ok(won)
    };
    // Nobody disturbs the holder.
    assert!(race().await?.is_empty());
    assert!(hosts[0].free("contested", RULES).await?.is_empty());
    journal.commit(&[]).await?;
    // Past the deadline the region is free, and the holder keeps it if it is quicker.
    tokio::time::sleep(Duration::from_millis(600)).await;
    assert!(holding.left().is_zero());
    assert_eq!(hosts[0].free("contested", RULES).await?, ["r"]);
    assert!(hosts[0].free("contested", "others").await?.is_empty());
    assert!(holding.renew().await? && !holding.left().is_zero());
    assert!(race().await?.is_empty());
    journal.commit(&[]).await?;

    tokio::time::sleep(Duration::from_millis(600)).await;
    let mut won = race().await?;
    assert_eq!(won.len(), 1);
    let (mut next, held) = won.remove(0);
    assert_eq!((holding.fence(), held.fence()), (1, 2));
    assert_eq!(next.hash(), journal.hash());
    assert!(!holding.renew().await? && holding.left().is_zero());
    let stale = journal.commit(&[]).await.unwrap_err().to_string();
    assert!(stale.contains("STALE"), "{stale}");
    // The old holder cannot give away what is no longer its own.
    holding.release().await?;
    assert!(race().await?.is_empty());
    next.commit(&[]).await?;
    let shown = placements(&db, "contested").await?;
    assert_eq!((shown.len(), shown[0].fence, shown[0].held), (1, 2, true));
    assert_ne!(shown[0].machine, "first");

    // An orderly end does not make anybody wait, and nobody brings the row back.
    let copy = held.clone();
    held.release().await?;
    assert!(!copy.renew().await?);
    let (_, held) = race().await?.pop().context("still held")?;
    close_region(&db, "contested", "r").await?;
    held.release().await?;
    assert!(race().await?.is_empty());
    assert!(hosts[0].free("contested", RULES).await?.is_empty());
    assert!(placements(&db, "contested").await?.is_empty());
    assert_eq!(audit::<Harbor>(&db, &at, RULES).await?.replayed, 3);
    Ok(())
}

/// A server without a host raises only the fence. The holder has to notice.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_writer_that_ignores_the_rows_still_ends_the_holder() -> Result<()> {
    let db = connect().await?;
    let host = host(&db, "one", 60_000).await?;
    let at = key("ignored", "sky");
    Journal::acquire(db.clone(), at.clone(), RULES, world([1])).await?;
    let missing = host.claim::<Harbor>(at.clone(), "others").await.err();
    assert!(missing.unwrap().to_string().contains("no such domain"));
    let (mut journal, holding) = host
        .claim::<Harbor>(at.clone(), RULES)
        .await?
        .context("held")?;
    assert!(holding.renew().await?);
    let mut other = Journal::<Harbor>::resume(db.clone(), at, RULES).await?;
    assert!(!holding.renew().await?);
    assert!(journal.commit(&[]).await.is_err());
    other.commit(&[]).await?;
    Ok(())
}

/// Otherwise every machine would lose the region in the middle of its own replay.
#[tokio::test]
#[ignore = "private postgres"]
async fn a_replay_longer_than_the_term_keeps_the_region() -> Result<()> {
    let db = connect().await?;
    let at = key("replayed", "slow");
    let mut journal = Journal::acquire(db.clone(), at.clone(), RULES, world([1])).await?;
    for _ in 0..60 {
        journal.commit(&[]).await?;
    }
    let (one, two) = (host(&db, "one", 300).await?, host(&db, "two", 300).await?);
    WORK.store(20, Relaxed);
    let start = Instant::now();
    let claim = tokio::spawn({
        let at = at.clone();
        async move { one.claim::<Harbor>(at, RULES).await }
    });
    tokio::time::sleep(Duration::from_millis(100)).await;
    let mut tries = BTreeSet::new();
    while !claim.is_finished() {
        tries.insert(two.claim::<Harbor>(at.clone(), RULES).await?.is_some());
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    WORK.store(0, Relaxed);
    assert!(start.elapsed() > Duration::from_millis(1200));
    assert_eq!(tries, BTreeSet::from([false]));
    let (mut journal, holding) = claim.await??.context("held")?;
    assert!(holding.renew().await?);
    journal.commit(&[]).await?;
    Ok(())
}

/// The rights that a deployed server gets are enough to start, hold and take over.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_server_role_can_run_and_take_over_a_region() -> Result<()> {
    use sqlx::Executor;
    let db = connect().await?;
    db.execute("CREATE ROLE gravity_runtime LOGIN").await?;
    let grants = include_str!("../../../deploy/grants.sql");
    let grants: Vec<&str> = grants.lines().filter(|l| !l.starts_with('\\')).collect();
    db.execute(grants.join("\n").as_str()).await?;
    let role = db.connect_options().as_ref().clone();
    let role = db
        .options()
        .clone()
        .connect_with(role.username("gravity_runtime"))
        .await?;
    let (one, two) = (
        host(&role, "one", 300).await?,
        host(&role, "two", 300).await?,
    );
    for domain in ["a", "b"] {
        let (mut from, holding) = one.region(key("granted", domain), RULES, world([])).await?;
        from.commit(&[]).await?;
        assert!(holding.renew().await?);
        holding.release().await?;
        let taken = two.claim::<Harbor>(key("granted", domain), RULES).await?;
        let (mut journal, _) = taken.context("held")?;
        journal.commit(&[]).await?;
        assert!(from.commit(&[]).await.is_err());
    }
    Ok(())
}
