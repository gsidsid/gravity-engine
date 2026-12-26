//! Who may reach the server and what the operator sees. The ignored test needs a
//! private database:
//! apps/host/disposable.sh cargo test --release --locked -j 1 -p gravity-transport \
//!   --features server,client --test operator -- --ignored
#![cfg(all(feature = "server", feature = "client"))]
use anyhow::{Context, Result};
use futures_util::{SinkExt, StreamExt};
use gravity_authority::{Actor, Call, Domain, Emit, Model, Op, Permit, Slot};
use gravity_store::{Journal, Key};
use gravity_transport::{
    Adapter, ORIGIN, Sections,
    client::Client,
    packet,
    server::{self, Listeners, Settings},
    wire::{self, packet::Body},
};
use prost::Message;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, net::IpAddr};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    time::{Duration, timeout},
};
use tokio_tungstenite::{
    MaybeTlsStream, WebSocketStream, connect_async,
    tungstenite::{Message as Ws, client::IntoClientRequest},
};

const SITE: &str = "https://play.example.org";
fn key(actor: Actor) -> String {
    format!("{actor}-pilot-key-0123456789-0123456789")
}
fn ip(text: &str) -> IpAddr {
    text.parse().unwrap()
}
fn public() -> Settings {
    Settings {
        origins: vec![SITE.into()],
        keys: (1..=2).map(|a| (a, key(a))).collect(),
        public: true,
        ..Default::default()
    }
}

#[test]
fn loopback_is_the_default_and_needs_nothing() {
    let plain = Settings::default();
    assert!(!plain.public && !plain.operator_public && plain.keys.is_empty());
    for pilots in ["127.0.0.1", "127.8.0.1", "::1"] {
        plain.check(ip(pilots), None).unwrap();
        plain.check(ip(pilots), Some(ip("127.0.0.1"))).unwrap();
    }
    for reachable in ["0.0.0.0", "::", "192.168.1.4", "10.0.0.1", "8.8.8.8"] {
        assert!(plain.check(ip(reachable), None).is_err(), "{reachable}");
        let operator = Some(ip(reachable));
        assert!(
            plain.check(ip("127.0.0.1"), operator).is_err(),
            "{reachable}"
        );
    }
}
#[test]
fn a_public_listener_needs_the_flag_keys_and_origins() {
    let any = ip("0.0.0.0");
    public().check(any, None).unwrap();
    let refused = |change: fn(&mut Settings), why: &str| {
        let mut settings = public();
        change(&mut settings);
        let error = settings.check(any, None).unwrap_err().to_string();
        assert!(error.contains(why), "{error}");
        assert!(!error.contains("pilot-key"), "{error}");
    };
    refused(|s| s.public = false, "public explicitly");
    refused(|s| s.keys.clear(), "needs pilot keys");
    refused(|s| s.origins.clear(), "explicit https origins");
    // The development pages are in the defaults. They are not a choice for a public server.
    refused(
        |s| s.origins = Settings::default().origins,
        "explicit https",
    );
    refused(|s| s.origins.push(ORIGIN.into()), "explicit https");
    refused(|s| _ = s.keys.insert(2, "short".into()), "pilot key");
    refused(|s| _ = s.keys.insert(2, key(1)), "pilot key");
    refused(|s| _ = s.keys.insert(2, " ".repeat(40)), "pilot key");

    // Making pilots public says nothing about the operator.
    assert!(public().check(any, Some(any)).is_err());
    let mut both = public();
    both.operator_public = true;
    both.check(any, Some(any)).unwrap();
}
#[test]
fn a_page_on_another_machine_needs_keys_even_through_a_local_proxy() {
    let mut settings = public();
    settings.public = false;
    settings.check(ip("127.0.0.1"), None).unwrap();
    settings.keys.clear();
    assert!(settings.check(ip("127.0.0.1"), None).is_err());
}
#[test]
fn an_origin_is_exactly_what_a_browser_sends() {
    let check = |origin: &str| {
        let mut settings = public();
        settings.origins = vec![origin.into()];
        settings.check(ip("127.0.0.1"), None).is_ok()
    };
    for good in [
        SITE,
        "https://play.example.org:8443",
        "https://[2001:db8::1]:8443",
        "http://localhost:5173",
        "http://127.0.0.1",
        "http://[::1]:3000",
    ] {
        assert!(check(good), "{good}");
    }
    for bad in [
        "",
        "*",
        "null",
        "https://",
        "https://*.example.org",
        "https://play.example.org/",
        "https://play.example.org/path",
        "https://Play.example.org",
        "https://user@play.example.org",
        "https://play.example.org:0",
        "https://play.example.org:443",
        "https://play.example.org:+8443",
        "http://localhost:80",
        "https://play.example.org:99999",
        "http://play.example.org",
        "http://localhost.example.org",
        "http://127.0.0.1.example.org",
        "http://localhost:80:80",
        "ws://localhost",
    ] {
        assert!(!check(bad), "{bad}");
    }
}

/// A world with nothing in it.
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
        "empty-1"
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

struct Reply {
    status: u16,
    head: String,
    body: String,
}
async fn send(port: u16, line: &str, headers: &[(&str, &str)]) -> Result<Reply> {
    let mut socket = TcpStream::connect(("127.0.0.1", port)).await?;
    let mut request = format!("{line} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n");
    for (name, value) in headers {
        request += &format!("{name}: {value}\r\n");
    }
    socket.write_all((request + "\r\n").as_bytes()).await?;
    let mut reply = String::new();
    socket.read_to_string(&mut reply).await?;
    let (head, body) = reply.split_once("\r\n\r\n").unwrap();
    Ok(Reply {
        status: head[9..12].parse()?,
        head: head.to_lowercase(),
        body: body.into(),
    })
}
fn metrics(text: &str) -> BTreeMap<&str, f64> {
    text.lines()
        .filter(|l| !l.starts_with('#'))
        .map(|l| l.split_once(' ').unwrap())
        .map(|(name, value)| (name, value.parse().unwrap()))
        .collect()
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_keyed_server_admits_only_its_pilots_and_pages() -> Result<()> {
    let world = "private-world";
    let name = Key::new(world, "private-domain")?;
    let genesis = Domain::new(0, 60, Empty).map_err(anyhow::Error::msg)?;
    let journal = Journal::acquire(gravity_store::connect().await?, name, "empty-1", genesis);
    let journal = journal.await?;
    let mut settings = public();
    settings.public = false;
    settings.origins.push(ORIGIN.into());
    settings.metrics_interval = 20;
    // This test is about access, so a busy machine may hold the world for a moment.
    settings.recover_stalls = true;
    settings.stop_at_tick = Some(180);
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: Some(TcpListener::bind("127.0.0.1:0").await?),
    };
    let port = listeners.pilots.local_addr()?.port();
    let operator = listeners.operator.as_ref().unwrap().local_addr()?.port();
    let server = tokio::spawn(server::run(listeners, journal, Empty, settings));

    let bearer = |text: &str| format!("Bearer {text}");
    let (right, other) = (bearer(&key(1)), bearer(&key(2)));
    let (longer, shorter) = (bearer(&(key(1) + "x")), bearer(&key(1)[..32]));
    let origin = ("Origin", SITE);
    for (path, headers, status) in [
        ("/grant/1", vec![origin, ("Authorization", &*right)], 200),
        ("/grant/1", vec![origin], 403),
        ("/grant/1", vec![origin, ("Authorization", &*other)], 403),
        ("/grant/1", vec![origin, ("Authorization", &*longer)], 403),
        ("/grant/1", vec![origin, ("Authorization", &*shorter)], 403),
        ("/grant/1", vec![origin, ("Authorization", "Bearer ")], 403),
        (
            "/grant/1",
            vec![origin, ("Authorization", &right[7..])],
            403,
        ),
        ("/grant/3", vec![origin, ("Authorization", &*right)], 403),
        ("/grant/0", vec![origin, ("Authorization", &*right)], 403),
        ("/grant/1", vec![("Authorization", &*right)], 403),
        (
            "/grant/1",
            vec![
                ("Origin", "https://other.example.org"),
                ("Authorization", &*right),
            ],
            403,
        ),
    ] {
        let reply = send(port, &format!("POST {path}"), &headers).await?;
        assert_eq!(reply.status, status, "{path} {headers:?}");
        let allowed = format!("access-control-allow-origin: {SITE}");
        assert_eq!(reply.head.contains(&allowed), status == 200);
    }
    // A browser on a listed page may ask to send its key. Another page may not.
    let asked = send(port, "OPTIONS /grant/1", &[origin]).await?;
    assert_eq!(asked.status, 204);
    assert!(
        asked
            .head
            .contains("access-control-allow-headers: authorization")
    );
    let stranger = [("Origin", "https://other.example.org")];
    assert_eq!(send(port, "OPTIONS /grant/1", &stranger).await?.status, 403);
    // Pilots cannot reach the operator's pages.
    for path in ["/metrics", "/healthz", "/readyz"] {
        assert_eq!(send(port, &format!("GET {path}"), &[]).await?.status, 404);
    }

    // A pilot who asks for too many grants does not lock the other one out.
    let greedy = [origin, ("Authorization", &*other)];
    for _ in 0..16 {
        assert_eq!(send(port, "POST /grant/2", &greedy).await?.status, 200);
    }
    assert_eq!(send(port, "POST /grant/2", &greedy).await?.status, 429);

    let page = [("Origin", ORIGIN), ("Authorization", &*right)];
    let grant = send(port, "POST /grant/1", &page).await?;
    assert_eq!(grant.status, 200);
    let hello = wire::Join {
        min_major: 1,
        max_major: 1,
        rules: "empty-1".into(),
        content: "none".into(),
        grant: grant.body.clone(),
        ..Default::default()
    };
    let mut pilot = Client::connect(port, world, "private-domain", hello.clone()).await?;
    // A grant works once.
    let again = Client::connect(port, world, "private-domain", hello).await;
    assert!(again.is_err());
    pilot.until(1_000_000).await?;

    assert_eq!(send(operator, "GET /readyz", &[]).await?.status, 200);
    assert_eq!(send(operator, "GET /healthz", &[]).await?.status, 200);
    let page = send(operator, "GET /metrics", &[]).await?;
    assert_eq!(page.status, 200);
    let found = metrics(&page.body);
    assert_eq!(found["gravity_ready"], 1.);
    assert_eq!(found["gravity_sessions"], 1.);
    assert_eq!(found["gravity_joins_total"], 1.);
    assert_eq!(found["gravity_refused_total"], 12.);
    assert!(found["gravity_tick"] >= 60.);
    // The writer clears its own counts every 20 ticks, in which it sends at most 7 views.
    assert!(found["gravity_frames_total"] > 7. && found["gravity_sent_bytes_total"] > 0.);
    let session = pilot.session.clone();
    let (first, second) = (key(1), key(2));
    for private in [
        "private",
        &first,
        &second,
        &grant.body,
        &session,
        "empty-1",
        "example",
    ] {
        assert!(!page.body.contains(private), "{private}");
    }
    drop(pilot);
    server.await??;
    assert!(TcpStream::connect(("127.0.0.1", operator)).await.is_err());
    Ok(())
}

/// A pilot that can also break the rules.
struct Raw {
    socket: WebSocketStream<MaybeTlsStream<TcpStream>>,
    world: &'static str,
    session: String,
    sent: u64,
    acknowledge: bool,
}
impl Raw {
    async fn open(port: u16) -> Result<Self> {
        let mut request = format!("ws://127.0.0.1:{port}/ws").into_client_request()?;
        request.headers_mut().insert("Origin", ORIGIN.parse()?);
        Ok(Self {
            socket: connect_async(request).await?.0,
            world: "ends",
            session: String::new(),
            sent: 0,
            acknowledge: true,
        })
    }
    async fn send(&mut self, body: Body) -> Result<()> {
        self.sent += 1;
        let bytes = packet(self.world, "main", &self.session, self.sent, body).encode_to_vec();
        Ok(self.socket.send(Ws::Binary(bytes.into())).await?)
    }
    async fn join(port: u16, actor: Actor) -> Result<Self> {
        Self::enter("ends", port, actor).await
    }
    async fn enter(world: &'static str, port: u16, actor: Actor) -> Result<Self> {
        let grant = send(port, &format!("POST /grant/{actor}"), &[("Origin", ORIGIN)]).await?;
        let mut pilot = Self::open(port).await?;
        pilot.world = world;
        pilot.send(Body::Join(hello(&grant.body))).await?;
        let first = pilot.socket.next().await.context("no welcome")??;
        let first = wire::Packet::decode(first.into_data())?;
        assert!(matches!(first.body, Some(Body::Welcome(_))));
        pilot.session = first.session;
        Ok(pilot)
    }
    async fn leave(&mut self) -> Result<()> {
        self.socket.close(None).await?;
        while let Some(Ok(_)) = self.socket.next().await {}
        Ok(())
    }
    /// Reads until the server ends the connection, and checks its code and reason.
    async fn end(&mut self, code: u16, reason: &str) -> Result<()> {
        let said = self.said().await.with_context(|| reason.to_string())?;
        assert_eq!(said, (code, reason.to_string()));
        Ok(())
    }
    /// The same, and the closing handshake finishes. The connection is not reset.
    async fn clean_end(&mut self, code: u16, reason: &str) -> Result<()> {
        self.end(code, reason).await?;
        let after = self.socket.next().await;
        assert!(after.is_none(), "{reason}: {after:?}");
        Ok(())
    }
    async fn said(&mut self) -> Result<(u16, String)> {
        loop {
            match self.socket.next().await.context("no close frame")?? {
                Ws::Close(Some(end)) => {
                    return Ok((end.code.into(), end.reason.to_string()));
                }
                Ws::Binary(bytes) => {
                    let Some(Body::Frame(f)) = wire::Packet::decode(bytes)?.body else {
                        continue;
                    };
                    if self.acknowledge {
                        self.send(Body::Ack(wire::Ack {
                            frame: f.probe,
                            probe: f.probe,
                            last_event: f.last_event,
                            ..Default::default()
                        }))
                        .await
                        .ok();
                    }
                }
                _ => {}
            }
        }
    }
}
fn hello(grant: &str) -> wire::Join {
    wire::Join {
        min_major: 1,
        max_major: 1,
        rules: "empty-1".into(),
        content: "none".into(),
        grant: grant.into(),
        ..Default::default()
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_pilot_hears_why_the_server_ends_a_connection() -> Result<()> {
    let genesis = Domain::new(0, 60, Empty).map_err(anyhow::Error::msg)?;
    let pool = gravity_store::connect().await?;
    let journal = Journal::acquire(pool, Key::new("ends", "main")?, "empty-1", genesis).await?;
    let settings = Settings {
        actors: 16,
        stall_limit: Duration::from_secs(5),
        stop_at_tick: Some(360),
        ..Default::default()
    };
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: Some(TcpListener::bind("127.0.0.1:0").await?),
    };
    let port = listeners.pilots.local_addr()?.port();
    let operator = listeners.operator.as_ref().unwrap().local_addr()?.port();
    let server = tokio::spawn(server::run(listeners, journal, Empty, settings));

    // This one keeps the rules, so it must stay until the server stops.
    let mut patient = Raw::join(port, 1).await?;
    let patient = tokio::spawn(async move { patient.clean_end(1001, "stopping").await });
    let mut silent = Raw::join(port, 2).await?;
    silent.acknowledge = false;
    let silent = tokio::spawn(async move { silent.clean_end(1013, "slow").await });

    // Each of these breaks one rule after joining.
    let mut burst = Raw::join(port, 3).await?;
    for _ in 0..61 {
        burst.send(Body::Sample(Default::default())).await?;
    }
    burst.clean_end(1008, "flood").await?;
    let mut garbled = Raw::join(port, 4).await?;
    garbled
        .socket
        .send(Ws::Binary(vec![255; 40].into()))
        .await?;
    garbled.clean_end(1008, "malformed").await?;
    let mut skipped = Raw::join(port, 5).await?;
    skipped.sent += 1;
    skipped.send(Body::Sample(Default::default())).await?;
    skipped.clean_end(1008, "malformed").await?;
    let mut huge = Raw::join(port, 6).await?;
    huge.socket.send(Ws::Binary(vec![0; 70_000].into())).await?;
    // Its rest is never read, so only the reason has to arrive.
    huge.end(1008, "malformed").await?;
    let mut first = Raw::join(port, 7).await?;
    let mut second = Raw::join(port, 7).await?;
    first.clean_end(1008, "replaced").await?;
    second.leave().await?;

    // A client without a grant hears the same word whatever it did.
    let mut stranger = Raw::open(port).await?;
    stranger.send(Body::Join(hello("guess"))).await?;
    stranger.clean_end(1008, "refused").await?;
    let mut stranger = Raw::open(port).await?;
    stranger.send(Body::Sample(Default::default())).await?;
    stranger.clean_end(1008, "refused").await?;
    let mut stranger = Raw::open(port).await?;
    stranger
        .socket
        .send(Ws::Binary(vec![255; 40].into()))
        .await?;
    stranger.clean_end(1008, "refused").await?;
    // Not even whether its build would have been accepted.
    let mut stranger = Raw::open(port).await?;
    let mut other = hello("guess");
    other.rules = "other".into();
    stranger.send(Body::Join(other)).await?;
    let answer = stranger.socket.next().await.context("no answer")??;
    let answer = wire::Packet::decode(answer.into_data())?;
    assert_eq!(answer.body, Some(Body::Error("INVALID_GRANT".into())));

    // Two ordinary ways to leave.
    let mut polite = Raw::join(port, 8).await?;
    polite.leave().await?;
    drop(Raw::join(port, 9).await?);

    silent.await??;
    let count = async |reason: &str| -> Result<f64> {
        let page = send(operator, "GET /metrics", &[]).await?;
        let name = format!("gravity_ended_total{{reason=\"{reason}\"}}");
        Ok(metrics(&page.body)[&*name])
    };
    for (reason, n) in [
        ("left", 2.),
        ("lost", 1.),
        ("slow", 1.),
        ("flood", 1.),
        ("replaced", 1.),
        ("bad_grant", 2.),
        ("no_join", 1.),
        ("malformed", 4.),
        ("incompatible", 0.),
        ("internal", 0.),
        ("stopping", 0.),
    ] {
        // A count follows the end of its connection by a moment.
        let settled = timeout(Duration::from_secs(1), async {
            while count(reason).await? != n {
                tokio::task::yield_now().await;
            }
            anyhow::Ok(())
        });
        let found = count(reason).await?;
        settled
            .await
            .with_context(|| format!("{reason}: {found}, not {n}"))??;
    }
    // Whoever is still there when the server stops hears that too.
    patient.await??;
    server.await??;
    Ok(())
}

/// Keeps `held` connections without a grant open and replaces the oldest all the time.
/// Every third one stops in the middle of its request.
async fn flood(port: u16, held: usize) -> Result<()> {
    let mut open = std::collections::VecDeque::new();
    for n in 0_u64.. {
        let mut socket = TcpStream::connect(("127.0.0.1", port)).await?;
        let request = format!(
            "GET /ws HTTP/1.1\r\nHost: x\r\nOrigin: {ORIGIN}\r\nUpgrade: websocket\r\n\
             Connection: Upgrade\r\nSec-WebSocket-Version: 13\r\n\
             Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n"
        );
        let sent = if n % 3 == 0 { 20 } else { request.len() };
        // The server may already have dropped it.
        let _ = socket.write_all(&request.as_bytes()[..sent]).await;
        open.push_back(socket);
        if open.len() > held {
            open.pop_front();
            tokio::time::sleep(Duration::from_millis(2)).await;
        }
    }
    Ok(())
}
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn pilots_join_and_stay_during_a_flood_without_grants() -> Result<()> {
    let genesis = Domain::new(0, 60, Empty).map_err(anyhow::Error::msg)?;
    let pool = gravity_store::connect().await?;
    let journal = Journal::acquire(pool, Key::new("flood", "main")?, "empty-1", genesis).await?;
    let settings = Settings {
        actors: 16,
        stall_limit: Duration::from_secs(5),
        stop_at_tick: Some(600),
        ..Default::default()
    };
    let listeners = Listeners {
        pilots: TcpListener::bind("127.0.0.1:0").await?,
        operator: Some(TcpListener::bind("127.0.0.1:0").await?),
    };
    let port = listeners.pilots.local_addr()?.port();
    let operator = listeners.operator.as_ref().unwrap().local_addr()?.port();
    let server = tokio::spawn(server::run(listeners, journal, Empty, settings));

    let mut settled = Raw::enter("flood", port, 1).await?;
    let settled = tokio::spawn(async move { settled.said().await });
    // More than the places of visitors and pilots together.
    let crowd = tokio::spawn(flood(port, 200));
    let gauge = async |name: &str| -> Result<f64> {
        let page = send(operator, "GET /metrics", &[]).await?;
        Ok(metrics(&page.body)[name])
    };
    timeout(Duration::from_secs(10), async {
        while gauge("gravity_evicted_total").await? < 1. {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        anyhow::Ok(())
    })
    .await
    .context("the flood never filled the server")??;
    for attempt in 0..40 {
        let joined = Raw::enter("flood", port, 2 + attempt % 8).await;
        let mut pilot = joined.with_context(|| format!("attempt {attempt}"))?;
        let limit = gauge("gravity_visitors_limit").await?;
        assert!(gauge("gravity_visitors").await? <= limit);
        pilot.leave().await?;
    }
    assert!(!crowd.is_finished() && !settled.is_finished());
    crowd.abort();

    // Half a request is not kept open either, when nobody needs the place.
    let mut half = TcpStream::connect(("127.0.0.1", port)).await?;
    half.write_all(b"POST /grant/1 HTTP/1.1\r\nHost:").await?;
    let mut rest = vec![];
    let ended = timeout(Duration::from_secs(7), half.read_to_end(&mut rest)).await;
    assert!(ended.is_ok() && rest.is_empty());
    server.await??;
    Ok(())
}
