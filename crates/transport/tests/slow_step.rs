//! A world whose steps take longer than a tick runs slowly, and only as slowly as they
//! require. It does not stop, a restart into the same state works, pilots can still end
//! the crowd, and every frame says how fast the world runs. One whose steps fit does not
//! slow at all.
//! Needs a private database:
//! apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-transport \
//!   --features server,client --test slow_step -- --ignored
#![cfg(all(feature = "server", feature = "client"))]
use anyhow::Result;
use gravity_authority::{Actor, Call, Domain, Emit, Model, Op, Permit, Slot};
use gravity_store::{Journal, Key};
use gravity_transport::{
    Adapter, ORIGIN, Sections,
    client::Client,
    server::{self, Listeners, Settings},
    wire::{self, packet::Body},
};
use serde::{Deserialize, Serialize};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Command, Stdio},
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    time::{Duration, Instant},
};

/// Three ticks long, so ten steps fall behind by more than the 500 ms limit allows.
const STEP: Duration = Duration::from_millis(50);
const SLOT: Slot = Slot {
    entity: 1,
    channel: 1,
};

/// Half a tick, which leaves the other half for the database.
const FITS: Duration = Duration::from_millis(8);

/// Stands in for a crowd of ships. The crowd is saved with the world.
#[derive(Clone, Serialize, Deserialize)]
struct Crowd {
    together: bool,
    step: Duration,
}
impl Model for Crowd {
    type Action = u8;
    type Control = u8;
    fn validate(&self, _: i64) -> Result<(), String> {
        Ok(())
    }
    fn permit(&self, _: Actor, slot: Slot, _: &Op<u8>) -> Option<Permit> {
        (slot == SLOT).then_some(Permit {
            epoch: 1,
            config: 1,
            lease_required: false,
        })
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
        if self.together {
            std::thread::sleep(self.step);
        }
        Ok(())
    }
    fn apply(&mut self, _: Call<u8>, _: &u8, _: &mut Emit) -> Result<&'static str, String> {
        self.together = false;
        Ok("PARTED")
    }
    fn neutral(value: &u8) -> bool {
        *value == 0
    }
    fn control(&mut self, _: Slot, _: Option<&u8>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
}
impl Adapter for Crowd {
    type Simulation = Self;
    type Outline = ();
    fn features(&self) -> &[&str] {
        &["crowd/1"]
    }
    fn rules(&self) -> &str {
        "crowd-1"
    }
    fn content(&self) -> &str {
        "none"
    }
    fn action(&self, _: &wire::Payload) -> Result<u8> {
        Ok(0)
    }
    fn control(&self, _: &wire::Payload) -> Result<u8> {
        Ok(0)
    }
    fn project(&self, _: &Domain<Self>, _: Actor) -> Result<Sections> {
        Ok(Default::default())
    }
}

async fn grant(port: u16) -> Result<String> {
    let mut socket = TcpStream::connect(("127.0.0.1", port)).await?;
    let request = format!(
        "POST /grant/1 HTTP/1.1\r\nHost: x\r\nOrigin: {ORIGIN}\r\nConnection: close\r\n\r\n"
    );
    socket.write_all(request.as_bytes()).await?;
    let mut reply = String::new();
    socket.read_to_string(&mut reply).await?;
    Ok(reply.split_once("\r\n\r\n").unwrap().1.into())
}

async fn open(world: &str, step: Duration) -> Result<Journal<Crowd>> {
    let crowd = Crowd {
        together: true,
        step,
    };
    let genesis = Domain::new(0, 60, crowd).map_err(anyhow::Error::msg)?;
    let pool = gravity_store::connect().await?;
    Journal::acquire(pool, Key::new(world, "main")?, "crowd-1", genesis).await
}

type Running = tokio::task::JoinHandle<Result<()>>;
async fn start(world: &str, step: Duration, stop: u64) -> Result<(u16, Running)> {
    let settings = Settings {
        stop_at_tick: Some(stop),
        ..Default::default()
    };
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: None,
    };
    let port = listeners.pilots.local_addr()?.port();
    let journal = open(world, step).await?;
    let adapter = journal.state().model.clone();
    let run = server::run(listeners, journal, adapter, settings);
    Ok((port, tokio::spawn(run)))
}
async fn join(port: u16, world: &str) -> Result<Client> {
    let hello = wire::Join {
        min_major: 1,
        max_major: 1,
        rules: "crowd-1".into(),
        content: "none".into(),
        grant: grant(port).await?,
        features: vec!["crowd/1".into()],
        ..Default::default()
    };
    Client::connect(port, world, "main", hello).await
}
/// Reads frames for `wall`. Returns world time over real time, and the speeds they named.
async fn clock(pilot: &mut Client, wall: Duration) -> Result<(f64, Vec<u32>)> {
    pilot.update().await?;
    let (from, began) = (pilot.replica.at_us, Instant::now());
    let mut named = vec![];
    while began.elapsed() < wall {
        pilot.update().await?;
        named.push(pilot.replica.speed);
    }
    let passed = (pilot.replica.at_us - from) as f64;
    Ok((passed / began.elapsed().as_micros() as f64, named))
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_crowd_whose_steps_fit_never_slows_a_world() -> Result<()> {
    let (port, server) = start("fits", FITS, 240).await?;
    let mut pilot = join(port, "fits").await?;
    let (speed, named) = clock(&mut pilot, Duration::from_secs(3)).await?;
    assert!((0.97..1.03).contains(&speed), "{speed}");
    assert!(named.iter().all(|&s| s == 0), "{named:?}");
    drop(pilot);
    server.await?
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_crowd_slows_a_world_but_never_stops_it() -> Result<()> {
    // Two seconds behind real time, four times the limit.
    let began = Instant::now();
    let (_, server) = start("crowd", STEP, 60).await?;
    server.await??;
    assert!(began.elapsed() >= STEP * 60);

    // The crowd is still there after a restart. A pilot joins it and ends it.
    let (port, server) = start("crowd", STEP, 300).await?;
    let mut pilot = join(port, "crowd").await?;

    // The clock wastes no time next to the steps, and every frame names its speed.
    let (speed, named) = clock(&mut pilot, Duration::from_secs(2)).await?;
    let fits = 1. / 60. / STEP.as_secs_f64();
    assert!((fits * 0.8..fits * 1.03).contains(&speed), "{speed}");
    let ran = speed * 100.;
    assert!(
        named.iter().all(|&s| (f64::from(s) - ran).abs() < 6.),
        "ran at {ran}, named {named:?}"
    );
    let expires = pilot.replica.at_us + 1_000_000;
    let receipt = pilot
        .request(Body::Command(wire::Command {
            id: "part".into(),
            slot: Some(SLOT.into()),
            owner_epoch: Some(1),
            config: Some(1),
            expires_us: Some(expires),
            op: Some(wire::command::Op::Invoke(wire::Payload {
                feature: "crowd/1".into(),
                data: vec![],
            })),
            ..Default::default()
        }))
        .await?;
    assert_eq!(receipt.outcome, "PARTED");

    // Normal speed returns. At the slow pace two seconds would take six.
    let (from, parted) = (pilot.replica.at_us, Instant::now());
    pilot.until(from + 2_000_000).await?;
    let took = parted.elapsed();
    assert!(took < Duration::from_secs(4), "{took:?}");
    assert_eq!(pilot.replica.speed, 0);
    drop(pilot);
    server.await??;

    // Every tick was committed, in order.
    let end = open("crowd", STEP).await?;
    assert_eq!((end.state().tick, end.state().now), (300, 5_000_000));
    assert!(!end.state().model.together);
    Ok(())
}

/// Set for the copy of this program that runs the world.
const UNREAD: &str = "GRAVITY_TEST_UNREAD";

/// A supervisor can go away while a world runs, and the pipe it read closes.
#[test]
#[ignore = "private postgres"]
fn a_world_runs_on_when_nobody_reads_its_output() -> Result<()> {
    let mut server = Command::new(std::env::current_exe()?)
        .args(["unread_world", "--exact", "--ignored", "--nocapture"])
        .env(UNREAD, "1")
        .stdout(Stdio::piped())
        .spawn()?;
    let mut output = BufReader::new(server.stdout.take().unwrap());
    let mut line = String::new();
    while !line.contains("ready") {
        line.clear();
        assert!(output.read_line(&mut line)? > 0, "no world");
    }
    drop(output);
    assert!(server.wait()?.success(), "the world ended early");
    Ok(())
}
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "run by the test above"]
async fn unread_world() -> Result<()> {
    if std::env::var_os(UNREAD).is_none() {
        return Ok(());
    }
    let mut output = std::io::stdout();
    while writeln!(output, "ready").is_ok() {
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    // This world prints a slow notice, reports, and measured totals.
    let settings = Settings {
        stop_at_tick: Some(30),
        metrics_interval: 5,
        measure: Some((5, 25)),
        ..Default::default()
    };
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: None,
    };
    let journal = open("unread", STEP).await?;
    let crowd = journal.state().model.clone();
    let ran = server::run(listeners, journal, crowd, settings).await;
    let done = ran.is_ok() && open("unread", STEP).await?.state().tick == 30;
    // The test harness would fail to print its own result.
    std::process::exit(if done { 0 } else { 1 })
}
