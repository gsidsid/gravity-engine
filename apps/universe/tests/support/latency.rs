//! Test-only loopback latency. Ordered bounded delay queues in each direction
//! leave the real WebSocket handshake, framing, TCP buffering and server intact.
use super::*;
use gravity_transport::client::Client;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{
        TcpListener, TcpStream,
        tcp::{OwnedReadHalf, OwnedWriteHalf},
    },
    sync::mpsc,
    task::JoinHandle,
    time::{Instant, sleep, sleep_until, timeout},
};

async fn delay(
    mut read: OwnedReadHalf,
    mut write: OwnedWriteHalf,
    base: u64,
    mut seed: u32,
) -> std::io::Result<()> {
    let (send, mut queue) = mpsc::channel::<(Instant, Vec<u8>)>(128);
    let incoming = async move {
        let mut chunk = [0u8; 8192];
        loop {
            let n = read.read(&mut chunk).await?;
            if n == 0 {
                return Ok(());
            }
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            let span = (base / 8).max(1);
            let due = Instant::now()
                + Duration::from_millis(base - span + u64::from(seed) % (2 * span + 1));
            if send.send((due, chunk[..n].to_vec())).await.is_err() {
                return Ok(());
            }
        }
    };
    let outgoing = async move {
        while let Some((due, chunk)) = queue.recv().await {
            sleep_until(due).await;
            write.write_all(&chunk).await?;
        }
        write.shutdown().await
    };
    tokio::try_join!(incoming, outgoing)?;
    Ok(())
}
async fn link(port: u16, rtt: u64) -> Result<(u16, JoinHandle<Result<()>>)> {
    let endpoint = TcpListener::bind(("127.0.0.1", 0)).await?;
    let address = endpoint.local_addr()?;
    let relay = tokio::spawn(async move {
        let (client, _) = endpoint.accept().await?;
        let origin = TcpStream::connect(("127.0.0.1", port)).await?;
        client.set_nodelay(true)?;
        origin.set_nodelay(true)?;
        let (c_in, c_out) = client.into_split();
        let (s_in, s_out) = origin.into_split();
        tokio::try_join!(
            delay(c_in, s_out, rtt / 2, 7),
            delay(s_in, c_out, rtt / 2, 11)
        )?;
        Ok(())
    });
    Ok((address.port(), relay))
}
async fn sync(client: &mut Client, nonce: u64) -> Result<u128> {
    let start = Instant::now();
    client
        .send(Body::Sync(wire::Sync {
            nonce,
            ..Default::default()
        }))
        .await?;
    loop {
        match client.read().await? {
            Body::Frame(frame) => {
                client.install(frame).await?;
            }
            Body::Sync(time) if time.nonce == nonce && time.reply_us >= time.receive_us => {
                return Ok(start.elapsed().as_micros());
            }
            _ => anyhow::bail!("unexpected clock response"),
        }
    }
}
async fn until_seq(c: &mut Client, seq: u64) -> Result<()> {
    for _ in 0..32 {
        if c.replica.windows[0].applied_seq >= seq {
            return Ok(());
        }
        c.update().await?;
    }
    anyhow::bail!("control {seq} not observed")
}
async fn send(c: &mut Client, seq: u64, power: u32) -> Result<()> {
    c.send(manual(&c.replica.windows[0], seq, power)).await
}
/// Continue delivering complete neutral samples while the first acknowledgment
/// is in flight. At 200 ms RTT a single sample may be near expiry by the time
/// the first active input would arrive.
async fn neutral_stream(c: &mut Client, start: u64) -> Result<()> {
    for seq in start..(start + 24) {
        send(c, seq, 0).await?;
        c.update().await?;
        let w = &c.replica.windows[0];
        if w.armed && w.applied_seq >= start {
            return Ok(());
        }
    }
    anyhow::bail!("no neutral acknowledgment")
}
async fn exercise(host: &Host, name: &str, actor: u32, rtt: u64) -> Result<Value> {
    let (port, relay) = link(host.port, rtt).await?;
    let grant = local_grant(host.port, actor)?;
    let mut c = Client::connect(port, name, DOMAIN, join(grant, 0)).await?;
    let mut times = vec![];
    for nonce in 1..=5 {
        times.push(sync(&mut c, nonce).await?);
    }
    times.sort_unstable();
    assert!(times[2] >= u128::from(rtt) * 800);
    let lease = claim(&mut c, "controls").await?;
    let receipt = c
        .request(Body::Lookup(wire::ReceiptQuery {
            id: "controls".into(),
        }))
        .await?;
    assert!(receipt.earliest_us - receipt.effective_us >= 250_000);
    if rtt >= 200 {
        assert!(receipt.earliest_us - receipt.effective_us >= 350_000);
    }
    // The first non-neutral sample does not arm manual control.
    send(&mut c, 1, 500_000).await?;
    let start = c.replica.at_us;
    c.until(start + 350_000).await?;
    assert!(!own(&c)?.burning && c.replica.windows[0].applied_seq == 0);
    neutral_stream(&mut c, 2).await?;
    let old = c.replica.windows[0].clone();
    send(&mut c, 28, 250_000).await?;
    until_seq(&mut c, 28).await?;
    let running = own(&c)?;
    assert!(running.burning);
    let before = running.observed_us;
    let expires = running.manual_deadline_us.context("missing deadline")?;
    assert!(expires > before && expires <= before + 500_000);
    c.until(expires + 50_000).await?;
    let halted = own(&c)?;
    assert!(!halted.burning && halted.spent_mg > 0 && halted.spent_mg <= 125_000);
    let generation = c.replica.windows[0].generation;
    assert!(generation > old.generation);
    assert!(
        c.events
            .iter()
            .any(|e| e.kind == "WATCHDOG" && e.at_us == expires)
    );
    c.send(manual(&old, 29, 250_000)).await?;
    send(&mut c, 30, 250_000).await?;
    c.until(expires + 450_000).await?;
    assert_eq!(own(&c)?.spent_mg, halted.spent_mg);
    assert!(!c.replica.windows[0].armed);
    let mut resets = 0;
    while c.missing_bases == 0 && resets < 20 {
        c.replica.forget_bases();
        c.update().await?;
        resets += 1;
    }
    ensure!(
        c.missing_bases > 0 && c.keyframes >= 2 && c.gaps == 0,
        "missing base recovery"
    );
    neutral_stream(&mut c, 40).await?;
    send(&mut c, 70, 500_000).await?;
    until_seq(&mut c, 70).await?;
    let last = c.replica.last_event;
    // Keep the socket open and stop processing/acknowledging the stream.
    sleep(Duration::from_millis(2380)).await;
    let mut fresh = host.pilot(name, actor, last).await?;
    ensure!(
        !own(&fresh)?.burning && fresh.replica.windows.is_empty(),
        "resume leaked throttle"
    );
    ensure!(
        fresh.events.iter().any(|e| e.kind == "WATCHDOG")
            && fresh.events.iter().any(|e| e.kind == "RELEASED"),
        "missing break or release"
    );
    let original = fresh
        .request(Body::Lookup(wire::ReceiptQuery {
            id: "controls".into(),
        }))
        .await?;
    assert_eq!(original, receipt);
    let spent = own(&fresh)?.spent_mg;
    assert!(spent > halted.spent_mg && spent <= halted.spent_mg + 250_000);
    let new = claim(&mut fresh, "renew").await?;
    assert_ne!(new, lease);
    fresh.send(manual(&old, 71, 1_000_000)).await?;
    let now = fresh.replica.at_us;
    fresh.until(now + 150_000).await?;
    assert_eq!(own(&fresh)?.spent_mg, spent);
    assert_eq!(fresh.replica.windows[0].applied_seq, 0);
    assert_eq!(fresh.gaps, 0);
    relay.abort();
    Ok(
        json!({"target_ms":rtt,"actual_us":times,"lead_us":receipt.earliest_us-receipt.effective_us,
        "expired_us":expires.to_string(),"missing_bases":c.missing_bases,"keyframes":c.keyframes,
        "spent_mg":spent,"recovered_events":fresh.events.len()}),
    )
}
#[tokio::test(flavor = "multi_thread", worker_threads = 3)]
#[ignore = "private postgres"]
async fn delayed_streams_suspension_and_rearming() -> Result<()> {
    let mut evidence = vec![];
    for (pair, actor) in [([30, 100], 1), ([200, 30], 2)] {
        let name = format!("latency{actor}");
        let host = Host::start(&name, false, "fleet")?;
        let (a, b) = timeout(Duration::from_secs(20), async {
            tokio::try_join!(
                exercise(&host, &name, 1, pair[0]),
                exercise(&host, &name, 2, pair[1])
            )
        })
        .await??;
        ensure!(host.verify(&name)?["actions"] == 4, "missing outcomes");
        evidence.extend([a, b]);
    }
    println!("{}", json!({"case":"latency","runs":evidence}));
    Ok(())
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn incompatible_build_or_consumed_grant_never_replaces_live_user() -> Result<()> {
    let name = "join_contract";
    let host = Host::start(name, false, "fleet")?;
    let grant = local_grant(host.port, 1)?;
    let mut c = Client::connect(host.port, name, DOMAIN, join(grant.clone(), 0)).await?;
    let lease = claim(&mut c, "present").await?;
    for field in 0..5 {
        let mut hello = join(
            if field == 0 {
                grant.clone()
            } else {
                local_grant(host.port, 1)?
            },
            0,
        );
        match field {
            1 => hello.features.clear(),
            2 => hello.content.push('x'),
            3 => hello.rules.push('x'),
            4 => hello.min_major = 2,
            _ => {}
        }
        let err = Client::connect(host.port, name, DOMAIN, hello)
            .await
            .err()
            .context("unexpected acceptance")?;
        assert!(err.to_string().contains(if field == 0 {
            "INVALID_GRANT"
        } else {
            "INCOMPATIBLE"
        }));
        c.update().await?;
        assert_eq!(c.replica.windows[0].lease, lease);
    }
    Ok(())
}
