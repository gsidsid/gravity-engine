//! The real program: its flags, and a clean stop on either signal. The ignored test
//! needs a private database:
//! apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-universe \
//!   --test operator -- --ignored
use anyhow::{Context, Result, ensure};
use gravity_transport::wire::packet::Body;
use gravity_universe::{DOMAIN, orbit::v1::action::Operation, pilot::*};
use serde_json::Value;
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    process::{Child, Command, Output, Stdio},
    time::{Duration, Instant},
};

const PROGRAM: &str = env!("CARGO_BIN_EXE_gravity-universe");
/// How long a pause of the machine a world may wait out here, in milliseconds.
const LIMIT: (&str, &str) = ("GRAVITY_TEST_STALL_MS", "5000");

fn launch(args: &[&str]) -> Result<Output> {
    launch_with(args, None)
}
fn launch_with(args: &[&str], limit: Option<&str>) -> Result<Output> {
    // No database, so a refused flag must be refused before one is needed.
    Ok(Command::new(PROGRAM)
        .args(args)
        .envs(limit.map(|ms| (LIMIT.0, ms)))
        .env_remove("GRAVITY_PG_DIR")
        .env_remove("GRAVITY_DATABASE_URL")
        .output()?)
}
fn refused(args: &[&str], why: &str) -> Result<()> {
    let output = launch(args)?;
    let text = String::from_utf8(output.stderr)?;
    assert!(!output.status.success() && output.stdout.is_empty());
    assert!(text.contains(why), "{args:?}: {text}");
    Ok(())
}

#[test]
fn help_lists_every_flag_the_program_reads() -> Result<()> {
    let output = launch(&["--help"])?;
    assert!(output.status.success());
    let help = String::from_utf8(output.stdout)?;
    let source = include_str!("../src/main.rs");
    let (_, parser) = source.split_once("match flag.as_str() {").unwrap();
    let (parser, _) = parser.split_once("unknown argument").unwrap();
    let read: Vec<_> = parser
        .split('"')
        .filter(|s| s.starts_with("--") && !s.contains(' '))
        .collect();
    assert!(read.len() >= 20, "{read:?}");
    let listed: Vec<_> = help
        .lines()
        .filter_map(|l| l.trim_start().split(' ').next())
        .filter(|w| w.starts_with("--"))
        .collect();
    for flag in &read {
        assert!(listed.contains(flag), "{flag} is not in --help");
    }
    for flag in &listed {
        assert!(read.contains(flag), "{flag} does nothing");
    }
    Ok(())
}
#[test]
fn an_unsafe_listener_is_refused_before_anything_is_opened() -> Result<()> {
    let dir = std::env::temp_dir().join(format!("gravity-keys-{}", std::process::id()));
    std::fs::write(&dir, r#"{"1":"0123456789abcdef0123456789abcdef"}"#)?;
    let keys = dir.to_str().unwrap();
    let result = (|| {
        let site = "https://play.example.org";
        refused(&["--listen", "0.0.0.0"], "needs --origin")?;
        refused(&["--listen", "0.0.0.0", "--keys", keys], "needs --origin")?;
        refused(
            &["--listen", "0.0.0.0", "--origin", site],
            "needs pilot keys",
        )?;
        refused(&["--origin", site], "needs pilot keys")?;
        refused(
            &["--origin", "http://play.example.org", "--keys", keys],
            "an origin must be",
        )?;
        refused(&["--operator-listen", "0.0.0.0"], "--operator-port")?;
        refused(&["--listen"], "needs a value")?;
        refused(&["--unknown"], "see --help")?;
        // With everything in place, the next thing missing is the database.
        let ready = ["--listen", "0.0.0.0", "--origin", site, "--keys", keys];
        refused(&ready, "disposable.sh")?;
        // The longer pause limit is for tests on this machine only.
        for (args, ms, why) in [
            (&ready[..], LIMIT.1, "only for tests"),
            (&["--recover-stalls"], LIMIT.1, "recovering"),
            (&[], "60000", "500 to 10000"),
            (&[], "soon", LIMIT.0),
            (&[], LIMIT.1, "disposable.sh"),
        ] {
            let output = launch_with(args, Some(ms))?;
            let text = String::from_utf8(output.stderr)?;
            assert!(!output.status.success() && text.contains(why), "{text}");
        }
        Ok(())
    })();
    std::fs::remove_file(dir)?;
    result
}

struct Host(Child);
impl Host {
    fn signal(&self, name: &str) -> Result<()> {
        let sent = Command::new("kill")
            .args([&format!("-{name}"), &self.0.id().to_string()])
            .status()?;
        ensure!(sent.success(), "kill -{name} failed");
        Ok(())
    }
}
impl Drop for Host {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}
fn status(port: u16, path: &str) -> Result<u16> {
    let mut socket = TcpStream::connect(("127.0.0.1", port))?;
    write!(
        socket,
        "GET {path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n"
    )?;
    let mut reply = String::new();
    socket.read_to_string(&mut reply)?;
    Ok(reply[9..12].parse()?)
}
/// Events committed for this world, and how many of them reached the recorder.
fn events(world: &str) -> Result<(u64, u64)> {
    let count = |table: &str| -> Result<u64> {
        let query = format!("SELECT count(*) FROM gravity.{table} WHERE universe='{world}'");
        let output = Command::new("psql").args(["-XAtc", &query]).output()?;
        ensure!(output.status.success(), "psql failed");
        Ok(String::from_utf8(output.stdout)?.trim().parse()?)
    };
    Ok((count("mail")?, count("deliveries")?))
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn both_signals_commit_deliver_and_exit_cleanly() -> Result<()> {
    for signal in ["INT", "TERM"] {
        let world = format!("stop_{}", signal.to_lowercase());
        let args = ["--world", &world, "--port", "0", "--operator-port", "0"];
        let mut host = Host(
            Command::new(PROGRAM)
                .args(args)
                .env(LIMIT.0, LIMIT.1)
                .stdout(Stdio::piped())
                .spawn()?,
        );
        let mut output = BufReader::new(host.0.stdout.take().unwrap());
        let mut line = String::new();
        output.read_line(&mut line)?;
        let opened: Value = serde_json::from_str(&line).context("the world did not open")?;
        assert_eq!(opened["domain"], DOMAIN);
        assert_eq!(opened["test_stall_ms"], 5000);
        let port = opened["port"].as_u64().unwrap() as u16;
        let operator = opened["operator_port"].as_u64().unwrap() as u16;

        let mut pilot = connect(port, &world, 1, 0).await?;
        assert_eq!(status(operator, "/readyz")?, 200);
        // With the limit for tests, a pause of the whole server ends nothing.
        host.signal("STOP")?;
        std::thread::sleep(Duration::from_millis(1500));
        host.signal("CONT")?;
        pilot.until(pilot.replica.at_us + 1_600_000).await?;
        let lease = claim(&mut pilot, "claim").await?;
        // Just past the once a second delivery, so that the event below has to wait for it.
        let second = pilot.replica.at_us - gravity_universe::EPOCH;
        pilot
            .until(pilot.replica.at_us + 1_100_000 - second.rem_euclid(1_000_000))
            .await?;
        let shut = order(
            "shut",
            1,
            pilot.replica.at_us,
            &lease,
            invoke(Operation::OpenFeed(false)),
        );
        let receipt = pilot.request(Body::Command(shut)).await?;
        assert_eq!(receipt.outcome, "FEED_CLOSED");
        let (made, delivered) = events(&world)?;
        println!("{signal}: {made} events, {delivered} delivered before the stop");

        let asked = Instant::now();
        host.signal(signal)?;
        let exit = loop {
            if let Some(exit) = host.0.try_wait()? {
                break exit;
            }
            ensure!(asked.elapsed() < Duration::from_secs(10), "did not stop");
            tokio::time::sleep(Duration::from_millis(5)).await;
        };
        assert_eq!(exit.code(), Some(0), "{signal}");
        assert!(TcpStream::connect(("127.0.0.1", port)).is_err());

        let (made, delivered) = events(&world)?;
        assert!(made > 0);
        assert_eq!(made, delivered, "{signal}");
        // The journal holds the acknowledged command and replays to its last tick.
        let audit = Command::new(PROGRAM)
            .args(["--world", &world, "--verify"])
            .output()?;
        ensure!(audit.status.success(), "the journal does not replay");
        let audit: Value = serde_json::from_slice(&audit.stdout)?;
        assert_eq!(audit["tick"], audit["replayed"]);
        let last = gravity_universe::EPOCH + audit["tick"].as_i64().unwrap() * 1_000_000 / 60;
        assert!(last + 20_000 >= receipt.effective_us);
    }
    Ok(())
}
