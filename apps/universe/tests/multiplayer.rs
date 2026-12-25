use anyhow::{Context, Result, ensure};
use gravity_flight::Vector;
#[cfg(feature = "physical")]
use gravity_transport::foresight::Foresight;
use gravity_transport::wire::{self, packet::Body};
use gravity_universe::{flight::v1::BurnOutcome, orbit::v1::action::Operation, pilot::*, *};
use prost::Message;
use serde_json::{Value, json};
use std::{
    io::{BufRead, BufReader},
    process::{Child, Command, Stdio},
    time::Duration,
};

/// `damage` is the physical profile with damage by degrees.
fn options(profile: &str) -> &[&str] {
    match profile {
        "damage" => &["--profile", "physical", "--damage"],
        "mixed" => &["--profile", "mixed"],
        "physical" => &["--profile", "physical"],
        _ => &["--profile", "fleet"],
    }
}
struct Host {
    child: Child,
    port: u16,
    head: u64,
    profile: &'static str,
}
impl Drop for Host {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Host {
    fn start(name: &str, isolated: bool, profile: &'static str) -> Result<Self> {
        let mut command = Command::new(env!("CARGO_BIN_EXE_gravity-universe"));
        command
            .args(["--world", name, "--port", "0"])
            .args(options(profile))
            .env("GRAVITY_TEST_STALL_MS", "5000")
            .stdout(Stdio::piped());
        if isolated {
            command.arg("--isolated");
        }
        let mut server = Self {
            child: command.spawn()?,
            port: 0,
            head: 0,
            profile,
        };
        let mut line = String::new();
        BufReader::new(server.child.stdout.take().unwrap()).read_line(&mut line)?;
        let status: Value = serde_json::from_str(&line).context("server failed to open world")?;
        server.port = status["port"].as_u64().unwrap() as u16;
        server.head = status["tick"].as_u64().unwrap();
        Ok(server)
    }
    async fn pilot(
        &self,
        name: &str,
        actor: u32,
        cursor: u64,
    ) -> Result<gravity_transport::client::Client> {
        #[cfg(feature = "physical")]
        if self.profile != "fleet" {
            let port = self.port;
            let token = tokio::task::spawn_blocking(move || local_grant(port, actor)).await??;
            let app = physical::Combined::new(self.profile == "mixed");
            let join = match self.profile {
                "damage" => physical::Worn::new(app).hello(token, cursor),
                _ => app.hello(token, cursor),
            };
            // These clients predict. Those of the fleet profile take the older updates.
            let rules = &gravity_foresight::Orbit;
            let c = gravity_transport::client::Client::connect_foreseeing(
                port, name, DOMAIN, join, rules,
            )
            .await?;
            assert!(c.welcome.features.iter().any(|f| f == rules.name()));
            let systems =
                orbit::v1::Engineering::decode(c.replica.visible["systems"].data.as_slice())?;
            assert!(systems.constrained && systems.members == 32 && !systems.failed);
            return Ok(c);
        }
        connect(self.port, name, actor, cursor).await
    }
    fn verify(self, name: &str) -> Result<Value> {
        let profile = self.profile;
        drop(self);
        let output = Command::new(env!("CARGO_BIN_EXE_gravity-universe"))
            .args(["--world", name, "--verify"])
            .args(options(profile))
            .output()?;
        ensure!(
            output.status.success(),
            "audit: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        Ok(serde_json::from_slice(&output.stdout)?)
    }
}

async fn voyage(name: &str, isolated: bool, profile: &'static str) -> Result<()> {
    let host = Host::start(name, isolated, profile)?;
    let mut a = host.pilot(name, 1, 0).await?;
    let mut b = host.pilot(name, 2, 0).await?;
    let lease = claim(&mut a, "acquire").await?;
    let now = a.replica.at_us;
    let burn_at = now + 800_001;
    let axis = if profile == "fleet" {
        Vector::y()
    } else {
        Vector::z()
    };
    let mut bad = order(
        "stale",
        1,
        now,
        &lease,
        leg("run", burn_at, 2_000_000, axis, 1_000_000),
    );
    bad.owner_epoch = Some(7);
    assert_eq!(a.request(Body::Command(bad)).await?.outcome, "STALE_OWNER");
    let cmd = order(
        "arm",
        1,
        now,
        &lease,
        leg("run", burn_at, 2_000_000, axis, 1_000_000),
    );
    let receipt = a.request(Body::Command(cmd.clone())).await?;
    assert_eq!(receipt.outcome, "SCHEDULED");
    a.until(receipt.effective_us).await?;
    let cursor = a.replica.last_event;
    let mut expected = vehicle(&a)?;
    assert!(expected.scheduled());
    assert!(!b.events.iter().any(|e| e.kind == "SCHEDULED"));
    drop(a);
    b.until(burn_at + 400_000).await?;
    assert!(!b.events.iter().any(|e| e.kind == "IGNITED"));
    let last = b.replica.at_us;
    drop(host); // SIGKILL in the middle of work. No explicit flush or disconnect.
    drop(b);
    let resumed = Host::start(name, isolated, profile)?;
    let resumed_us = EPOCH + (resumed.head * 1_000_000 / 60) as i64;
    assert!((last..burn_at + 2_000_000).contains(&resumed_us));
    let mut b = resumed.pilot(name, 2, 0).await?;
    let valve = order(
        "other-private",
        1,
        b.replica.at_us,
        "",
        invoke(Operation::OpenFeed(false)),
    );
    b.send(Body::Command(valve.clone())).await?;
    // Simulate an ambiguous write. The pilot is still absent.
    tokio::time::sleep(Duration::from_millis(160)).await;
    drop(resumed);
    drop(b);
    let host = Host::start(name, isolated, profile)?;
    let mut b = host.pilot(name, 2, 0).await?;
    let original = b
        .request(Body::Lookup(wire::ReceiptQuery {
            id: "other-private".into(),
        }))
        .await?;
    let effect = b.request(Body::Command(valve)).await?;
    assert_eq!(effect, original);
    assert_eq!(
        effect.outcome,
        if isolated { "FORBIDDEN" } else { "FEED_CLOSED" }
    );
    let mut a = host.pilot(name, 1, cursor).await?;
    assert!(a.replica.windows.is_empty());
    assert_eq!(a.request(Body::Command(cmd.clone())).await?, receipt);
    let mut conflict = cmd.clone();
    conflict.config = Some(9);
    assert_eq!(
        a.request(Body::Command(conflict)).await?.outcome,
        "ID_CONFLICT"
    );
    a.until(burn_at + 2_150_000).await?;
    let live = own(&a)?;
    assert!(!live.burning && !live.planned);
    let close = a
        .events
        .iter()
        .find(|e| e.kind == "INTERRUPTED" || e.kind == "FINISHED")
        .context("missing completion")?;
    let r = BurnOutcome::decode(close.detail.as_slice())?;
    assert_eq!(a.gaps, 0);
    assert_eq!(a.events.iter().filter(|e| e.kind == "IGNITED").count(), 1);
    assert_eq!(a.events.iter().filter(|e| e.kind == "RESUMED").count(), 2);
    assert!(!a.events.iter().any(|e| e.cause == "other-private"));
    assert!(
        a.events
            .windows(2)
            .all(|w| w[1].seq == w[0].seq + 1 && w[1].at_us >= w[0].at_us)
    );
    assert_eq!(live.spent_mg, r.consumed_mg.unwrap());
    assert_eq!(live.fuel_mg + live.spent_mg, 40_000_000);
    let mut alternate = expected.clone();
    expected
        .advance(live.observed_us, &mut vec![])
        .map_err(anyhow::Error::msg)?;
    let visible = vehicle(&a)?.state().map_err(anyhow::Error::msg)?;
    // A client that predicts may be another millimetre and centimetre a second off.
    let (near_m, near_m_s) = if profile == "fleet" {
        (0.001, 1e-5)
    } else {
        (0.002, 0.011)
    };
    let deviation = (visible.r_m - expected.state().map_err(anyhow::Error::msg)?.r_m).norm();
    if isolated {
        assert_eq!(live.spent_mg, 2_000_000);
        assert_eq!(r.outcome, "FINISHED");
        assert!(deviation < near_m);
    } else {
        assert_eq!(r.reason, "FEED_LOST");
        assert_eq!(r.outcome, "INTERRUPTED");
        assert!(deviation > 1.);
        assert_eq!(live.spent_mg, (effect.effective_us - burn_at) as u64);
        alternate
            .advance(effect.effective_us, &mut vec![])
            .map_err(anyhow::Error::msg)?;
        alternate
            .set_feed(false, &mut vec![])
            .map_err(anyhow::Error::msg)?;
        alternate
            .advance(live.observed_us, &mut vec![])
            .map_err(anyhow::Error::msg)?;
        let replay = alternate.state().map_err(anyhow::Error::msg)?;
        assert!((visible.r_m - replay.r_m).norm() < near_m);
        assert!((visible.v_m_s - replay.v_m_s).norm() < near_m_s);
    }
    let report = host.verify(name)?;
    if profile != "fleet" {
        assert_eq!(
            report["balance"]["fuel"]["spent_mg"],
            live.spent_mg.to_string()
        );
        assert_eq!(report["balance"]["members"], 64);
        assert_eq!(report["history"]["tick"], report["history"]["replayed"]);
        if profile == "mixed" {
            assert!(report["balance"]["survey"]["activations"].as_u64().unwrap() > 400);
        }
    }
    println!(
        "{}",
        json!({"id":name,"audit":report,"disconnects":1,"kills":2,"spent_mg":live.spent_mg,"resume_at_us":resumed_us.to_string(),
        "forecast_delta_m":deviation,"event":r.outcome,"reason":r.reason,"observer_gap":a.gaps})
    );
    Ok(())
}
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn persistent_multiplayer_flight() -> Result<()> {
    voyage("shared", false, "fleet").await
}
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn isolated_multiplayer_flight() -> Result<()> {
    voyage("isolated", true, "fleet").await
}

#[cfg(feature = "physical")]
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn physical_shared_restart() -> Result<()> {
    voyage("physical_shared", false, "physical").await
}
#[cfg(feature = "physical")]
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn damaged_shared_restart() -> Result<()> {
    voyage("damaged_shared", false, "damage").await
}
#[cfg(feature = "physical")]
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn mixed_isolated_restart() -> Result<()> {
    voyage("mixed_isolated", true, "mixed").await
}

#[path = "support/latency.rs"]
mod latency;
#[path = "support/maintenance.rs"]
mod maintenance;
