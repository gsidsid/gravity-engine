use anyhow::Result;
use gravity_host::{
    relay::*,
    store::{Store, connect},
    wire::relay_action::Verb,
};
fn session(actor: Actor) -> Session {
    Session {
        actor,
        id: "session".into(),
    }
}
fn action(verb: Verb, id: &str, actor: Actor, at: i64) -> Input {
    Input::Act {
        session: session(actor),
        new_lease: "lease".into(),
        order: Order {
            id: id.into(),
            owner_epoch: 1,
            lease: "lease".into(),
            expires_us: at + 1_000_000,
            verb: verb as i32,
        },
    }
}
#[tokio::test]
#[ignore = "requires disposable PostgreSQL"]
async fn fencing_and_recovery() -> Result<()> {
    let db = connect().await?;
    let mut w = Store::acquire(db.clone(), 40, Policy::Shared).await?;
    let claim = action(Verb::Claim, "claim", Actor::Alpha, EPOCH);
    let run = action(Verb::Run, "work", Actor::Alpha, EPOCH);
    assert!(
        w.commit(&[claim, run.clone()])
            .await?
            .iter()
            .all(|r| r.outcome == "APPLIED")
    );
    for _ in 0..20 {
        w.commit(&[]).await?;
    }
    let cut = w.state().clone();
    assert!(cut.energy < CAP && cut.energy > 0 && cut.end_us.is_some());
    let mut restored = Store::acquire(db.clone(), 40, Policy::Shared).await?;
    assert_eq!(restored.state(), &cut);
    assert!(
        w.commit(&[])
            .await
            .unwrap_err()
            .to_string()
            .contains("STALE_WRITER")
    );
    restored.commit(&[Input::Resume]).await?;
    let Input::Act { order, .. } = &run else {
        unreachable!()
    };
    let receipt = restored.lookup(Actor::Alpha, order).await?.unwrap();
    assert_eq!(receipt.outcome, "APPLIED");
    assert_eq!(receipt.at_us, Relay::time(1)?);
    let before = restored.state().clone();
    // Duplicate insertion violates a constraint after the conditional head update.
    // The journal, effects and head must all roll back together.
    assert!(restored.commit(&[run]).await.is_err());
    assert_eq!(restored.state(), &before);
    let drain = action(Verb::Drain, "drain", Actor::Beta, restored.state().at_us);
    restored.commit(&[drain]).await?;
    for _ in 0..140 {
        restored.commit(&[]).await?;
    }
    assert_eq!(restored.state().energy, 0);
    assert_eq!(restored.state().spent, 5_000_000);
    let f = restored.state().facts.back().unwrap();
    assert_eq!(f.kind, "Interrupted");
    assert_eq!(f.at_us, receipt.at_us + 2_500_000);
    assert_eq!(
        restored.dispatch("recorder").await?,
        restored.state().latest()
    );
    assert_eq!(restored.dispatch("recorder").await?, 0);
    let recovered = Store::acquire(db.clone(), 40, Policy::Shared).await?;
    assert_eq!(recovered.state(), restored.state());
    assert!(
        Store::acquire(db.clone(), 40, Policy::Protected)
            .await
            .is_err()
    );
    sqlx::query(
        "UPDATE journal SET state=jsonb_set(state,'{energy}','99') WHERE world='40' AND tick=5",
    )
    .execute(&db)
    .await?;
    let failure = Store::acquire(db, 40, Policy::Shared).await.err().unwrap();
    assert_eq!(failure.to_string(), "replay diverged at tick 5");
    Ok(())
}

use futures_util::{SinkExt, StreamExt};
use gravity_host::{
    server::{ORIGINS, envelope},
    wire::{envelope::Body, *},
};
use prost::Message;
use std::{
    io::{BufRead, BufReader},
    process::{Child, Command as Process, Stdio},
    time::Duration,
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    time::timeout,
};
use tokio_tungstenite::{
    MaybeTlsStream, WebSocketStream, connect_async,
    tungstenite::{Message as Packet, client::IntoClientRequest},
};

// Run a real process so a lost writer does not trigger graceful shutdown code.
struct Host {
    child: Child,
    addr: String,
}
impl Host {
    fn start(seed: u64, protected: bool) -> Result<Self> {
        let mut p = Process::new(env!("CARGO_BIN_EXE_gravity-host"));
        p.args(["--seed", &seed.to_string(), "--port", "0"]);
        if protected {
            p.arg("--protected");
        }
        let mut host = Self {
            child: p.stderr(Stdio::piped()).spawn()?,
            addr: String::new(),
        };
        let mut reader = BufReader::new(host.child.stderr.take().unwrap());
        for _ in 0..10 {
            let mut line = String::new();
            if reader.read_line(&mut line)? == 0 {
                break;
            }
            if let Some(rest) = line.strip_prefix("Relay ws://") {
                host.addr = rest.split('/').next().unwrap().into();
                return Ok(host);
            }
            eprint!("{line}");
        }
        anyhow::bail!("host startup failed")
    }
    async fn grant(&self, actor: &str) -> Result<String> {
        let mut stream = TcpStream::connect(&self.addr).await?;
        stream.write_all(format!("POST /grant/{actor} HTTP/1.1\r\nHost: {}\r\nOrigin: {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",self.addr,ORIGINS[0]).as_bytes()).await?;
        let mut response = String::new();
        stream.read_to_string(&mut response).await?;
        assert!(response.starts_with("HTTP/1.1 200"));
        Ok(response.split_once("\r\n\r\n").unwrap().1.to_owned())
    }
    async fn join(&self, actor: &str) -> Result<Client> {
        let mut client = Client::open(self, self.grant(actor).await?).await?;
        client.frame(|_| true).await?;
        Ok(client)
    }
}
impl Drop for Host {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
struct Client {
    socket: WebSocketStream<MaybeTlsStream<TcpStream>>,
    current: Keyframe,
    seq: u64,
    seen: u64,
    id: String,
}
impl Client {
    async fn open(host: &Host, grant: String) -> Result<Self> {
        let mut request = format!("ws://{}/ws", host.addr).into_client_request()?;
        request.headers_mut().insert("Origin", ORIGINS[0].parse()?);
        let (socket, _) = connect_async(request).await?;
        let mut c = Self {
            socket,
            current: Keyframe::default(),
            seq: 0,
            seen: 0,
            id: String::new(),
        };
        c.send(Body::Join(Join {
            grant,
            min_major: 1,
            max_major: 1,
            feature: FEATURE.into(),
            last_event: 0,
        }))
        .await?;
        Ok(c)
    }
    async fn send(&mut self, body: Body) -> Result<()> {
        self.seq += 1;
        self.socket
            .send(Packet::Binary(
                envelope(&self.id, self.seq, body).encode_to_vec().into(),
            ))
            .await?;
        Ok(())
    }
    async fn read(&mut self) -> Result<Body> {
        let Some(Packet::Binary(bytes)) = timeout(Duration::from_secs(2), self.socket.next())
            .await?
            .transpose()?
        else {
            anyhow::bail!("socket closed")
        };
        let msg = Envelope::decode(bytes)?;
        assert_eq!(msg.seq, self.seen + 1);
        self.seen = msg.seq;
        if self.id.is_empty() {
            self.id = msg.session.clone()
        }
        assert_eq!(self.id, msg.session);
        let body = msg.body.unwrap();
        if let Body::Keyframe(k) = &body {
            assert!(self.current.at_us <= k.at_us);
            self.current = k.clone();
        }
        Ok(body)
    }
    async fn frame(&mut self, p: impl Fn(&Keyframe) -> bool) -> Result<()> {
        for _ in 0..120 {
            if matches!(self.read().await?, Body::Keyframe(_)) && p(&self.current) {
                return Ok(());
            }
        }
        anyhow::bail!("missing keyframe")
    }
    fn command(&self, id: &str, verb: Verb) -> Command {
        Command {
            id: id.into(),
            owner_epoch: self.current.owner_epoch,
            lease: self.current.lease.clone(),
            expires_us: self.current.at_us + 2_000_000,
            feature: FEATURE.into(),
            payload: RelayAction { verb: verb as i32 }.encode_to_vec(),
        }
    }
    async fn act(&mut self, c: Command) -> Result<Receipt> {
        self.send(Body::Command(c.clone())).await?;
        for _ in 0..120 {
            match self.read().await? {
                Body::Receipt(r) => {
                    assert_eq!(r.id, c.id);
                    return Ok(r);
                }
                Body::Error(e) => anyhow::bail!("unexpected {e}"),
                _ => {}
            }
        }
        anyhow::bail!("missing receipt")
    }
    fn sample(&self, input_seq: u64, level: i32) -> Body {
        Body::Sample(Sample {
            lease: self.current.lease.clone(),
            window: self.current.window.clone(),
            input_seq,
            level: Some(level),
        })
    }
}
fn view(k: &Keyframe) -> RelayView {
    RelayView::decode(k.payload.as_slice()).unwrap()
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires disposable PostgreSQL"]
async fn two_clients_abort_resume() -> Result<()> {
    let db = connect().await?;
    let host = Host::start(41, false)?;
    assert!(
        connect_async(format!("ws://{}/ws", host.addr))
            .await
            .is_err()
    );
    let grant = host.grant("alpha").await?;
    let mut a = Client::open(&host, grant.clone()).await?;
    a.frame(|_| true).await?;
    assert!(a.current.at_us > EPOCH);
    let mut repeat = Client::open(&host, grant).await?;
    assert_eq!(repeat.read().await?, Body::Error("INVALID_GRANT".into()));
    let mut b = host.join("beta").await?;
    let mut observer = host.join("observer").await?;
    assert_eq!(
        observer
            .act(observer.command("claim", Verb::Claim))
            .await?
            .outcome,
        "DENIED"
    );
    let claim = a.command("claim", Verb::Claim);
    let receipt = a.act(claim.clone()).await?;
    assert_eq!(receipt.outcome, "APPLIED");
    a.frame(|k| !k.lease.is_empty()).await?;
    b.frame(|k| view(k).occupied).await?;
    assert_eq!(b.current.lease, "");
    assert_eq!(b.current.window, "");
    assert_eq!(
        b.act(b.command("claim", Verb::Claim)).await?.outcome,
        "OCCUPIED"
    );
    assert_eq!(a.act(claim.clone()).await?, receipt);
    assert_eq!(
        a.act(a.command("claim", Verb::Run)).await?.outcome,
        "ID_CONFLICT"
    );
    let mut stale = a.command("stale", Verb::Run);
    stale.owner_epoch += 1;
    assert_eq!(a.act(stale).await?.outcome, "STALE_OWNER");
    a.send(a.sample(1, 0)).await?;
    a.frame(|k| k.applied_seq == 1).await?;
    let stale_sample = a.sample(4, 75);
    a.send(a.sample(3, 90)).await?;
    a.send(a.sample(2, 70)).await?;
    a.frame(|k| k.applied_seq == 3 && view(k).level == 90)
        .await?;
    a.frame(|k| k.applied_seq == 3 && view(k).level == 0)
        .await?;
    a.send(stale_sample).await?;
    a.send(a.sample(5, 50)).await?;
    a.frame(|_| true).await?;
    assert_eq!(view(&a.current).level, 0);
    assert_eq!(a.current.applied_seq, 3);
    a.send(a.sample(6, 0)).await?;
    a.frame(|k| k.applied_seq == 6).await?;
    let run = a.command("run", Verb::Run);
    let accepted = a.act(run.clone()).await?;
    assert_eq!(accepted.outcome, "APPLIED");
    drop(a);
    b.frame(|k| !view(k).occupied && view(k).remaining_us > 0 && view(k).units < 10_000)
        .await?;
    let drain = b.command("drain", Verb::Drain);
    // Deliberately lose the reply. Verify via the independent observer before
    // crashing the host in the middle of the scheduled interval.
    b.send(Body::Command(drain.clone())).await?;
    observer
        .frame(|k| view(k).units < 5000 && view(k).remaining_us > 0)
        .await?;
    let mid = observer.current.at_us;
    drop(host);
    let host = Host::start(41, false)?;
    let mut a = host.join("alpha").await?;
    assert!(a.current.at_us > mid);
    assert!(a.current.lease.is_empty());
    assert_eq!(a.act(run).await?, accepted);
    let mut b = host.join("beta").await?;
    let retry = b.act(drain).await?;
    assert_eq!(retry.outcome, "APPLIED");
    assert!(retry.at_us <= mid);
    b.frame(|k| {
        k.events
            .iter()
            .any(|e| e.kind == "Interrupted" && e.at_us == accepted.at_us + 2_500_000)
    })
    .await?;
    assert_eq!(view(&b.current).units, 0);
    drop(host);
    let recovered = Store::acquire(db, 41, Policy::Shared).await?;
    assert_eq!(recovered.state().drained, 5_000_000);
    assert_eq!(recovered.state().spent, 5_000_000);
    recovered.dispatch("recorder").await?;
    assert_eq!(recovered.dispatch("recorder").await?, 0);
    Ok(())
}

#[tokio::test]
#[ignore = "requires disposable PostgreSQL"]
async fn protected_policy_same_wire() -> Result<()> {
    let host = Host::start(42, true)?;
    let mut a = host.join("alpha").await?;
    let mut b = host.join("beta").await?;
    assert_eq!(
        a.act(a.command("claim", Verb::Claim)).await?.outcome,
        "APPLIED"
    );
    a.frame(|k| !k.lease.is_empty()).await?;
    assert_eq!(
        b.act(b.command("drain", Verb::Drain)).await?.outcome,
        "DENIED"
    );
    assert_eq!(
        a.act(a.command("drain", Verb::Drain)).await?.outcome,
        "APPLIED"
    );
    b.frame(|k| view(k).units == 5000).await?;
    Ok(())
}

use gravity_host::services::{Anchor, Reservation};
use sqlx::types::Json;

#[tokio::test]
#[ignore = "requires disposable PostgreSQL"]
async fn concurrent_first_touch_and_contested_transfer() -> Result<()> {
    let db = connect().await?;
    let mut w = Store::acquire(db.clone(), 43, Policy::Shared).await?;
    let region =
        serde_json::to_value(gravity_regions::generate(43, 0, 0).map_err(anyhow::Error::msg)?)?;
    let (a, b) = tokio::join!(w.visit(0, 0, 1, &region), w.visit(0, 0, 1, &region));
    assert_eq!(a?, b?);
    let v2 = serde_json::json!({"version":2,"schema":"changed"});
    assert_eq!(w.visit(0, 0, 2, &v2).await?, (1, region));
    sqlx::query(
        "INSERT INTO stores(world,id,unit,qty,capacity) VALUES('43','a','mg',100,100),
        ('43','b','mg',0,100),('43','c','ml',0,100)",
    )
    .execute(&db)
    .await?;
    let r = Reservation {
        id: "op",
        actor: "alpha",
        src: "a",
        dest: "b",
        src_revision: 1,
        dest_revision: 1,
        amount: 60,
        expires_us: EPOCH + 1_000_000,
    };
    assert!(w.reserve(&Reservation { dest: "c", ..r }).await.is_err());
    let other = Reservation { id: "compete", ..r };
    let (a, b) = tokio::join!(w.reserve(&r), w.reserve(&other));
    assert_ne!(a.is_ok(), b.is_ok());
    let winner = if a.is_ok() { &r } else { &other };
    assert!(w.settle(winner.id, "beta").await.is_err());
    // A simulated failed second posting rolls the first debit back as well.
    sqlx::query("ALTER TABLE postings ADD CONSTRAINT inject_failure CHECK(world<>'43' OR delta<0)")
        .execute(&db)
        .await?;
    assert!(w.settle(winner.id, "alpha").await.is_err());
    let untouched: i64 = sqlx::query_scalar("SELECT qty FROM stores WHERE world='43' AND id='a'")
        .fetch_one(&db)
        .await?;
    assert_eq!(untouched, 100);
    sqlx::query("ALTER TABLE postings DROP CONSTRAINT inject_failure")
        .execute(&db)
        .await?;
    let (left, right) = tokio::join!(w.settle(winner.id, "alpha"), w.settle(winner.id, "alpha"));
    assert_eq!((left?, right?), ("settled".into(), "settled".into()));
    assert!(w.reserve(&Reservation { id: "stale", ..r }).await.is_err());
    let values: Vec<i64> =
        sqlx::query_scalar("SELECT qty FROM stores WHERE world='43' ORDER BY id")
            .fetch_all(&db)
            .await?;
    assert_eq!(values, vec![40, 60, 0]);
    let posting: (i64, i64) =
        sqlx::query_as("SELECT count(*),sum(delta)::bigint FROM postings WHERE world='43'")
            .fetch_one(&db)
            .await?;
    assert_eq!(posting, (2, 0));
    let expires = Reservation {
        id: "expires",
        src_revision: 2,
        dest_revision: 2,
        amount: 40,
        expires_us: Relay::time(1)?,
        ..r
    };
    w.reserve(&expires).await?;
    w.commit(&[]).await?;
    assert_eq!(w.settle("expires", "alpha").await?, "expired");
    let resumed = Store::acquire(db, 43, Policy::Shared).await?;
    assert_eq!(resumed.reserve(winner).await?, "settled");
    assert!(w.visit(0, 0, 1, &v2).await.is_err());
    Ok(())
}

#[tokio::test]
#[ignore = "requires disposable PostgreSQL"]
async fn delayed_crossing_fences_both_writers() -> Result<()> {
    let db = connect().await?;
    let mut w = Store::acquire(db.clone(), 44, Policy::Shared).await?;
    let old_src = w.acquire_domain("source").await?;
    let old_dest = w.acquire_domain("dest").await?;
    let src = w.acquire_domain("source").await?;
    for (id, x_um) in [("root", 0), ("sensor", 1000)] {
        let anchor = Anchor {
            at_us: EPOCH,
            x_um,
            speed_m_s: 2,
            charge: 40_000,
            dark_at_us: None,
        };
        sqlx::query(
            "INSERT INTO members(world,id,domain,epoch,assembly,state)
            VALUES('44',$1,'source',1,'assembly',$2)",
        )
        .bind(id)
        .bind(Json(anchor))
        .execute(&db)
        .await?;
    }
    let maturity = Relay::time(2)?;
    assert!(
        w.depart(&old_src, "dest", "assembly", 1, "move", maturity)
            .await
            .is_err()
    );
    w.depart(&src, "dest", "assembly", 1, "move", maturity)
        .await?;
    assert!(
        w.depart(&src, "dest", "assembly", 1, "second", maturity)
            .await
            .is_err()
    );
    assert!(w.admit(&old_dest, "move", 1).await.is_err());
    let count: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM members WHERE world='44' AND ticket='move' AND domain IS NULL",
    )
    .fetch_one(&db)
    .await?;
    assert_eq!(count, 2);
    for _ in 0..6 {
        w.commit(&[]).await?;
    }
    let w = Store::acquire(db.clone(), 44, Policy::Shared).await?;
    let dest = w.acquire_domain("dest").await?;
    assert!(w.admit(&old_dest, "move", 1).await.is_err());
    assert!(w.admit(&dest, "move", 2).await.is_err());
    let installed = w.admit(&dest, "move", 1).await?;
    assert_eq!(installed.len(), 2);
    assert_eq!(installed[0].1.x_um, 200_000);
    assert_eq!(installed[1].1.x_um, 201_000);
    assert_eq!(installed[1].1.dark_at_us, Some(EPOCH + 40_000));
    assert_eq!(installed[1].1.charge, 0);
    assert_eq!(w.admit(&dest, "move", 1).await?, installed);
    let n:i64=sqlx::query_scalar("SELECT count(*) FROM members WHERE world='44' AND domain='dest' AND epoch=3 AND ticket IS NULL")
        .fetch_one(&db).await?;
    assert_eq!(n, 2);
    Ok(())
}

#[tokio::test]
#[ignore = "requires disposable PostgreSQL"]
async fn checkpoint_rotation_and_timing() -> Result<()> {
    let db = connect().await?;
    let mut w = Store::acquire(db.clone(), 45, Policy::Shared).await?;
    let mut samples = Vec::with_capacity(1800);
    for i in 0..1820 {
        let start = std::time::Instant::now();
        w.commit(&[]).await?;
        if i >= 20 {
            samples.push(start.elapsed().as_micros());
        }
    }
    samples.sort();
    eprintln!(
        "60Hz empty relay, PG commits in µs, n=1800 warm, p50={}, p95={}, p99={}, max={}",
        samples[899], samples[1709], samples[1781], samples[1799]
    );
    let cut: i64 = sqlx::query_scalar("SELECT snapshot_tick FROM heads WHERE world='45'")
        .fetch_one(&db)
        .await?;
    assert_eq!(cut, 1800);
    let retained: i64 = sqlx::query_scalar("SELECT count(*) FROM snapshots WHERE world='45'")
        .fetch_one(&db)
        .await?;
    assert_eq!(retained, 2);
    let restored = Store::acquire(db, 45, Policy::Shared).await?;
    assert_eq!(w.state(), restored.state());
    Ok(())
}
