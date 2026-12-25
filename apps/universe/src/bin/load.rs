//! Live load uses ordinary independently granted sessions. No access to the DB,
//! system clock, application state or in-process shortcut is needed by an actor.
use anyhow::{Context, Result, ensure};
use gravity_flight::Vector;
use gravity_transport::{
    client::Client,
    payload,
    wire::{ReceiptQuery, Sample, packet::Body},
};
use gravity_universe::{
    DOMAIN, FEATURE,
    orbit::v1::{Engineering, Manual},
    physical::Combined,
    pilot::{claim, local_grant, own},
    vector,
};
use prost::Message;
use serde::Serialize;
use std::time::Instant;
use tokio::task::JoinSet;

#[derive(Default, Serialize)]
struct Stats {
    actor: u32,
    first_tick: u64,
    last_tick: u64,
    sessions: u64,
    controls: u64,
    observed: u64,
    snapshots: u64,
    events: u64,
    gaps: u64,
    watchdogs: u64,
    holds: u64,
    down: u64,
    up: u64,
    peak_pause_us: u128,
    peak_join_us: u128,
    peak_tick_gap: u64,
    spent_mg: u64,
    elapsed_ms: u128,
    active_frames: u64,
}

/// What every pilot of one run is asked to do.
#[derive(Clone, Copy)]
struct Load {
    port: u16,
    end: u64,
    churn: u64,
    actors: u32,
    mixed: bool,
    foresee: bool,
}

async fn run(load: Load, world: String, actor: u32) -> Result<Stats> {
    let Load {
        port,
        end,
        churn,
        actors,
        mixed,
        foresee,
    } = load;
    let start = Instant::now();
    let mut s = Stats {
        actor,
        ..Stats::default()
    };
    let mut last = 0;
    let mut cycle = if churn == 0 {
        end
    } else {
        (churn * u64::from(actor) / u64::from(actors)).max(600)
    };
    let mut last_packet = Instant::now();
    loop {
        let began = Instant::now();
        let ticket = tokio::task::spawn_blocking(move || local_grant(port, actor)).await??;
        let join = Combined::new(mixed).hello(ticket, last);
        let mut c = if foresee {
            let c =
                Client::connect_foreseeing(port, &world, DOMAIN, join, &gravity_foresight::Orbit);
            c.await?
        } else {
            Client::connect(port, &world, DOMAIN, join).await?
        };
        s.sessions += 1;
        let id = format!("pilot-{actor}-{}", s.sessions);
        let lease = claim(&mut c, &id).await?;
        let receipt = c.request(Body::Lookup(ReceiptQuery { id })).await?;
        ensure!(receipt.outcome == "CLAIMED", "missing durable outcome");
        s.peak_join_us = s.peak_join_us.max(began.elapsed().as_micros());
        let mut latest = 0;
        let mut next = c.replica.tick;
        let mut seq = 0;
        loop {
            let tick = c.replica.tick;
            s.snapshots += 1;
            if s.first_tick == 0 {
                s.first_tick = tick
            } else {
                ensure!(tick >= s.last_tick, "time moved backward");
                s.peak_tick_gap = s.peak_tick_gap.max(tick - s.last_tick);
                s.peak_pause_us = s.peak_pause_us.max(last_packet.elapsed().as_micros());
            }
            last_packet = Instant::now();
            s.last_tick = tick;
            let ship = own(&c)?;
            let rig = Engineering::decode(
                c.replica
                    .visible
                    .get("systems")
                    .context("systems")?
                    .data
                    .as_slice(),
            )?;
            ensure!(
                ship.subject == u64::from(actor)
                    && ship.observed_us == c.replica.at_us
                    && ship.spent_mg >= s.spent_mg
                    && ship.fuel_mg + ship.spent_mg == 40_000_000
                    && rig.members == 32
                    && rig.core_k.len() == 32
                    && rig.skin_k.len() == 32
                    && !rig.failed,
                "inconsistent or failed assembly {actor} tick {tick}"
            );
            s.active_frames += u64::from(rig.constrained);
            s.spent_mg = ship.spent_mg;
            for e in c.events.drain(..) {
                ensure!(e.seq == last + 1, "lost scoped event");
                last = e.seq;
                s.events += 1;
                s.watchdogs += u64::from(e.kind == "WATCHDOG");
                if e.kind == "HOST_HOLD" {
                    let delay = u64::from_le_bytes(e.detail.as_slice().try_into()?);
                    ensure!((500_000..2_000_000).contains(&delay), "invalid hold detail");
                    s.holds += 1;
                }
            }
            ensure!(last == c.replica.last_event, "invalid event cursor");
            let w = c.replica.windows.first().context("lost lease")?;
            ensure!(
                w.lease == lease && w.applied_seq >= latest && w.applied_seq <= seq,
                "bad control cursor"
            );
            if w.applied_seq > latest {
                s.observed += 1;
                latest = w.applied_seq;
            }
            if tick >= end || (tick >= cycle && tick + 120 < end) {
                break;
            }
            if tick >= next {
                // Five samples/sec with independent phases. Exercise out-of-plane thrust
                // on the eight distant vehicles, keeping the held formation undisturbed.
                let phase = tick + u64::from(actor) * 60;
                let firing = w.armed && actor > 24 && phase % 3600 < 30;
                let command = Manual {
                    throttle_ppm: Some(if firing { 2000 } else { 0 }),
                    inertial_axis: firing.then(|| {
                        vector(
                            Vector::z()
                                * if (phase / 3600).is_multiple_of(2) {
                                    1.
                                } else {
                                    -1.
                                },
                        )
                    }),
                };
                seq += 1;
                s.controls += 1;
                let body = Body::Sample(Sample {
                    slot: w.slot,
                    lease: w.lease.clone(),
                    window: w.window.clone(),
                    input_seq: seq,
                    value: Some(payload(FEATURE, &command)),
                });
                c.send(body).await?;
                next = tick + 12;
            }
            c.update().await?;
        }
        s.up += c.sent_bytes;
        s.down += c.received_bytes;
        s.gaps += c.gaps;
        if s.last_tick >= end {
            break;
        }
        cycle += churn;
        // Intentionally drop without a release or websocket close handshake.
        drop(c);
    }
    ensure!(
        s.gaps == 0 && s.observed > 0 && s.controls > 0,
        "unacknowledged traffic or gap"
    );
    s.elapsed_ms = start.elapsed().as_millis();
    Ok(s)
}
#[tokio::main(worker_threads = 3)]
async fn main() -> Result<()> {
    let mut args = std::env::args().skip(1);
    let mut next = || {
        args.next()
            .context("expected PORT WORLD END_TICK CHURN_TICKS ACTORS PROFILE")
    };
    let port = next()?.parse()?;
    let world = next()?;
    let end = next()?.parse()?;
    let churn = next()?.parse()?;
    let actors = next()?.parse()?;
    let profile = next()?;
    // A last word `foresee` lets the clients predict.
    let foresee = next().is_ok_and(|word| word == "foresee");
    ensure!(
        (1..=128).contains(&actors)
            && (churn == 0 || churn >= 600)
            && matches!(profile.as_str(), "physical" | "mixed"),
        "invalid workload"
    );
    let load = Load {
        port,
        end,
        churn,
        actors,
        mixed: profile == "mixed",
        foresee,
    };
    let mut set = JoinSet::new();
    for actor in 1..=actors {
        let name = world.clone();
        set.spawn(async move {
            run(load, name, actor)
                .await
                .with_context(|| format!("pilot {actor}"))
        });
    }
    while let Some(done) = set.join_next().await {
        println!("{}", serde_json::to_string(&done??)?)
    }
    Ok(())
}
