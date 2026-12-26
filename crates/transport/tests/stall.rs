//! What a pause of the whole server does to a world. The tests need a private database:
//! apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-transport \
//!   --all-features --test stall -- --ignored
#![cfg(all(unix, feature = "server"))]
use anyhow::{Context, Result, ensure};
use gravity_authority::{Actor, Call, Domain, Emit, Model, Op, Permit, Slot};
use gravity_store::{Journal, Key};
use gravity_transport::{
    Adapter, Sections,
    server::{self, STALL_LIMIT, Settings},
    wire,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    io::{BufRead, BufReader, Read},
    process::{Command, Stdio},
    time::Duration,
};

const RULES: &str = "empty-1";
/// Names the case for the copy of this program that runs the world.
const CASE: &str = "GRAVITY_TEST_CASE";
const END: u64 = 240;

/// A world with nothing in it, so that a pause never falls into a step.
#[derive(Clone, Serialize, Deserialize)]
struct Empty;
impl Model for Empty {
    type Action = u8;
    type Control = u8;
    fn validate(&self, _: i64) -> Result<(), String> {
        Ok(())
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<u8>) -> Option<Permit> {
        None
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
        Ok(())
    }
    fn apply(&mut self, _: Call<u8>, _: &u8, _: &mut Emit) -> Result<&'static str, String> {
        Ok("DONE")
    }
    fn neutral(value: &u8) -> bool {
        *value == 0
    }
    fn control(&mut self, _: Slot, _: Option<&u8>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
}
impl Adapter for Empty {
    type Simulation = Self;
    type Outline = ();
    fn features(&self) -> &[&str] {
        &[]
    }
    fn rules(&self) -> &str {
        RULES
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
        Ok(BTreeMap::new())
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "run by the tests below"]
async fn paused_world() -> Result<()> {
    let Ok(case) = std::env::var(CASE) else {
        return Ok(());
    };
    let mut settings = Settings {
        stop_at_tick: Some(END),
        metrics_interval: 30,
        recover_stalls: case == "held",
        ..Default::default()
    };
    if case == "long" {
        settings.stall_limit = Duration::from_secs(5);
    }
    let genesis = Domain::new(0, 60, Empty).map_err(anyhow::Error::msg)?;
    let pool = gravity_store::connect().await?;
    let journal = Journal::acquire(pool, Key::new(&case, "main")?, RULES, genesis).await?;
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await?;
    server::run(listener, journal, Empty, settings).await
}
/// Runs a world in a copy of this program and stops the whole process for a while.
/// Returns whether the world reached its end, and everything the process printed.
fn pause(case: &str, time: Duration) -> Result<(bool, String)> {
    let mut server = Command::new(std::env::current_exe()?)
        .args(["paused_world", "--exact", "--ignored", "--nocapture"])
        .env(CASE, case)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    let id = server.id().to_string();
    let signal = |name: &str| -> Result<()> {
        let sent = Command::new("kill").args([name, &id]).status()?;
        ensure!(sent.success(), "kill {name}");
        Ok(())
    };
    let mut output = BufReader::new(server.stdout.take().context("output")?);
    let mut text = String::new();
    // The first report comes after half a second.
    while !text.contains("\"tick\":30}") {
        ensure!(output.read_line(&mut text)? > 0, "no world: {text}");
    }
    signal("-STOP")?;
    std::thread::sleep(time);
    signal("-CONT")?;
    output.read_to_string(&mut text)?;
    server
        .stderr
        .take()
        .context("errors")?
        .read_to_string(&mut text)?;
    Ok((server.wait()?.success(), text))
}
/// Replays the whole world. This compares the hash of every tick.
#[tokio::main]
async fn replayed(case: &str) -> Result<u64> {
    let (pool, key) = (gravity_store::connect().await?, Key::new(case, "main")?);
    Ok(gravity_store::audit::<Empty>(&pool, &key, RULES)
        .await?
        .replayed)
}

#[test]
#[ignore = "private postgres"]
fn a_pause_stops_a_world() -> Result<()> {
    let (done, text) = pause("usual", Duration::from_millis(1500))?;
    assert!(
        !done && text.contains("safe frontier lag exceeded"),
        "{text}"
    );
    assert!(replayed("usual")? < END);
    Ok(())
}
#[test]
#[ignore = "private postgres"]
fn a_world_that_may_hold_goes_on_after_a_pause() -> Result<()> {
    let (done, text) = pause("held", Duration::from_secs(1))?;
    assert!(done && text.contains("\"hold\""), "{text}");
    assert_eq!(replayed("held")?, END);
    Ok(())
}
#[test]
#[ignore = "private postgres"]
fn a_world_with_the_limit_for_tests_catches_up() -> Result<()> {
    let (done, text) = pause("long", Duration::from_millis(1500))?;
    assert!(done && !text.contains("\"hold\""), "{text}");
    assert_eq!(replayed("long")?, END);
    Ok(())
}
#[test]
fn only_a_test_on_this_machine_may_wait_longer() {
    let local = "127.0.0.1".parse().unwrap();
    let change = |change: fn(&mut Settings)| {
        let mut settings = Settings {
            stall_limit: Duration::from_secs(5),
            ..Default::default()
        };
        change(&mut settings);
        settings.check(local, None).map_err(|e| e.to_string())
    };
    // Every real server has this limit.
    assert_eq!(STALL_LIMIT, Duration::from_millis(500));
    assert_eq!(Settings::default().stall_limit, STALL_LIMIT);
    change(|_| ()).unwrap();
    let refused = |why: &str, f| {
        let error = change(f).unwrap_err();
        assert!(error.contains(why), "{error}");
    };
    refused("500 to 10000", |s| {
        s.stall_limit = Duration::from_millis(499)
    });
    refused("500 to 10000", |s| {
        s.stall_limit = Duration::from_millis(10_001)
    });
    refused("recovering", |s| s.recover_stalls = true);
    refused("only for tests", |s| s.public = true);
    refused("only for tests", |s| s.operator_public = true);
    // A proxy on this machine makes a local server public.
    refused("only for tests", |s| {
        s.origins = vec!["https://play.example.org".into()];
        s.keys = [(1, "k".repeat(40))].into();
    });
}
