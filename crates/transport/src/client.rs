//! Reusable native client for headless test actors. Grant issuance is supplied by
//! the embedding application. No privileged simulation data is required.
use super::{wire::packet::Body, *};
use anyhow::{Context, bail};
use foresight::Foresight;
use futures_util::{SinkExt, StreamExt};
use replication::Replica;
use tokio::{
    net::TcpStream,
    time::{Duration, timeout},
};
use tokio_tungstenite::{
    MaybeTlsStream, WebSocketStream, connect_async,
    tungstenite::{Message as Ws, client::IntoClientRequest},
};
pub struct Client {
    socket: WebSocketStream<MaybeTlsStream<TcpStream>>,
    pub replica: Replica,
    pub session: String,
    pub welcome: wire::Welcome,
    pub sent_bytes: u64,
    pub received_bytes: u64,
    universe: String,
    domain: String,
    received: u64,
    sent: u64,
    pub events: Vec<wire::Event>,
    pub gaps: u64,
    pub missing_bases: u64,
    pub keyframes: u64,
    /// How often the pilot entered a region with another clock.
    pub moves: u64,
}
impl Client {
    pub async fn connect(
        port: u16,
        universe: &str,
        domain: &str,
        join: wire::Join,
    ) -> Result<Self> {
        Self::open(port, universe, domain, join, None).await
    }
    /// Predict with `rules` if the server knows them, and else take its older updates.
    pub async fn connect_foreseeing(
        port: u16,
        universe: &str,
        domain: &str,
        mut join: wire::Join,
        rules: &'static dyn Foresight,
    ) -> Result<Self> {
        join.features.push(rules.name().into());
        Self::open(port, universe, domain, join, Some(rules)).await
    }
    async fn open(
        port: u16,
        universe: &str,
        domain: &str,
        join: wire::Join,
        rules: Option<&'static dyn Foresight>,
    ) -> Result<Self> {
        let resumed = join.last_event;
        let mut req = format!("ws://127.0.0.1:{port}/ws").into_client_request()?;
        req.headers_mut().insert("Origin", ORIGIN.parse()?);
        let (socket, _) = connect_async(req).await?;
        let mut c = Self {
            socket,
            session: String::new(),
            replica: Replica::resume(join.last_event),
            universe: universe.into(),
            domain: domain.into(),
            welcome: Default::default(),
            received: 0,
            sent: 0,
            sent_bytes: 0,
            received_bytes: 0,
            events: vec![],
            gaps: 0,
            missing_bases: 0,
            keyframes: 0,
            moves: 0,
        };
        c.send(Body::Join(join)).await?;
        let Body::Welcome(hello) = c.read().await? else {
            bail!("welcome expected")
        };
        if let Some(rules) = rules.filter(|r| hello.features.iter().any(|f| f == r.name())) {
            c.replica = Replica::foreseeing(resumed, rules);
        }
        c.welcome = hello;
        c.update().await?;
        Ok(c)
    }
    pub async fn send(&mut self, body: Body) -> Result<()> {
        self.sent += 1;
        let bytes =
            packet(&self.universe, &self.domain, &self.session, self.sent, body).encode_to_vec();
        ensure!(bytes.len() <= FRAME_LIMIT, "inbound message too large");
        self.sent_bytes += bytes.len() as u64;
        self.socket.send(Ws::Binary(bytes.into())).await?;
        Ok(())
    }
    pub async fn read(&mut self) -> Result<Body> {
        loop {
            let msg = timeout(Duration::from_secs(3), self.socket.next())
                .await?
                .context("server closed")??;
            let bytes = match msg {
                Ws::Binary(bytes) => bytes,
                Ws::Ping(_) | Ws::Pong(_) => continue,
                Ws::Close(Some(end)) => bail!("server closed the connection: {}", end.reason),
                Ws::Close(None) => bail!("server closed the connection"),
                _ => bail!("invalid message"),
            };
            self.received_bytes += bytes.len() as u64;
            let p = wire::Packet::decode(bytes)?;
            ensure!(
                p.universe == self.universe
                    && p.domain == self.domain
                    && p.sequence == self.received + 1
                    && p.major == 1
                    && p.minor == 0,
                "invalid server sequence"
            );
            if self.received == 0 {
                self.session = p.session.clone()
            }
            ensure!(p.session == self.session, "invalid server session");
            self.received += 1;
            let body = p.body.context("empty server message")?;
            match body {
                Body::Error(e) => bail!("{e}"),
                // The pilot is in another region now. Frames that follow start anew.
                Body::Welcome(hello) if self.received > 1 => {
                    self.replica.restart();
                    self.welcome = hello;
                    self.moves += 1;
                }
                body => return Ok(body),
            }
        }
    }
    pub async fn install(&mut self, f: wire::Frame) -> Result<bool> {
        let key = f.base == 0;
        let Some(delivery) = self.replica.receive(f)? else {
            return Ok(false);
        };
        self.gaps += u64::from(delivery.gap);
        if self.events.len() + delivery.events.len() > 4096 {
            bail!("drain the event queue before reading further")
        }
        self.events.extend(delivery.events);
        let applied = !delivery.ack.missing_base;
        self.missing_bases += u64::from(!applied);
        self.keyframes += u64::from(key);
        self.send(Body::Ack(delivery.ack)).await?;
        Ok(applied)
    }
    pub async fn update(&mut self) -> Result<()> {
        loop {
            match self.read().await? {
                Body::Frame(f) => {
                    if self.install(f).await? {
                        return Ok(());
                    }
                }
                _ => bail!("unexpected reliable message"),
            }
        }
    }
    pub async fn until(&mut self, at: i64) -> Result<()> {
        while self.replica.at_us < at {
            self.update().await?
        }
        Ok(())
    }
    pub async fn request(&mut self, body: Body) -> Result<wire::Receipt> {
        let id = match &body {
            Body::Command(c) => c.id.clone(),
            Body::Lookup(c) => c.id.clone(),
            _ => bail!("receipt request expected"),
        };
        self.send(body).await?;
        loop {
            match self.read().await? {
                Body::Frame(f) => {
                    self.install(f).await?;
                }
                Body::Receipt(r) if r.id == id => return Ok(r),
                _ => bail!("unexpected response"),
            }
        }
    }
}
