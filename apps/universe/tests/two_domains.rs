//! Two domains of one universe share the pilots' command ids. A pilot who sends one id
//! to both at the same moment gets one result, and neither server ends.
use anyhow::{Result, bail, ensure};
use gravity_fleet::{Access, Fleet};
use gravity_store::{Journal, Key};
use gravity_transport::{
    client::Client,
    server::{self, Settings},
    wire::{command::Op, packet::Body},
};
use gravity_universe::{Orbital, RULES, build_world, join, pilot};
use tokio::{net::TcpListener, task::JoinHandle};

const UNIVERSE: &str = "twins";

async fn open(domain: &str) -> Result<(u16, JoinHandle<Result<()>>)> {
    let pool = gravity_store::connect().await?;
    let world = build_world(2, Access::SharedService)?;
    let journal = Journal::acquire(pool, Key::new(UNIVERSE, domain)?, RULES, world).await?;
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let port = listener.local_addr()?.port();
    let settings = Settings {
        stall_limit: std::time::Duration::from_secs(5),
        ..Default::default()
    };
    let run = server::run(listener, journal, Orbital, settings);
    Ok((port, tokio::spawn(run)))
}
async fn enter(port: u16, domain: &str) -> Result<Client> {
    let grant = tokio::task::spawn_blocking(move || pilot::local_grant(port, 1)).await??;
    Client::connect(port, UNIVERSE, domain, join(grant, 0)).await
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn one_command_id_in_two_domains_stops_neither() -> Result<()> {
    let ((pa, a), (pb, b)) = (open("a").await?, open("b").await?);
    let (mut ca, mut cb) = (enter(pa, "a").await?, enter(pb, "b").await?);
    // A server closes a client that sends more than 20 commands in a second.
    let mut pace = tokio::time::interval(std::time::Duration::from_millis(55));
    pace.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    for n in 0..400 {
        pace.tick().await;
        let ask = |now| {
            Body::Command(pilot::order(
                &format!("same.{n}"),
                1,
                now,
                "",
                Op::Claim(true),
            ))
        };
        // The same bytes on even rounds, and a different deadline on odd ones.
        let now = ca.replica.at_us;
        let (ra, rb) = tokio::join!(ca.request(ask(now)), cb.request(ask(now + n % 2)));
        // A server that ends closes its clients first, so give it time to report why.
        if ra.is_err() || rb.is_err() {
            let wait = std::time::Duration::from_secs(5);
            let ends = tokio::join!(tokio::time::timeout(wait, a), tokio::time::timeout(wait, b));
            bail!("round {n}: servers {ends:?}, replies {ra:?} and {rb:?}");
        }
        let (ra, rb) = (ra?, rb?);
        if n % 2 == 0 {
            ensure!(ra == rb, "round {n}: {ra:?} and {rb:?}");
        } else {
            let lost = [&ra, &rb]
                .iter()
                .filter(|r| r.outcome == "ID_CONFLICT")
                .count();
            ensure!(lost == 1, "round {n}: {ra:?} and {rb:?}");
        }
    }
    for (server, domain) in [(a, "a"), (b, "b")] {
        ensure!(!server.is_finished(), "server {domain} ended");
        server.abort();
        // Wait until its last step is saved or dropped.
        let _ = server.await;
        let (pool, key) = (gravity_store::connect().await?, Key::new(UNIVERSE, domain)?);
        let report = gravity_store::audit::<Fleet>(&pool, &key, RULES).await?;
        ensure!(report.replayed >= 400, "{domain} replayed {report:?}");
    }
    Ok(())
}
