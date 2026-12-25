//! Only loopback sockets. The browser gets a short-lived, single-use grant from
//! an allowlisted local origin. There are no production accounts in this adapter.
use crate::{
    relay::*,
    store::Store,
    wire::{self, envelope::Body},
};
use anyhow::{Result, bail, ensure};
use axum::{
    Router,
    extract::{
        Path, State, WebSocketUpgrade,
        ws::{Message as Frame, WebSocket},
    },
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use prost::Message;
use std::{
    collections::{BTreeMap, VecDeque},
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    net::TcpListener,
    sync::{Semaphore, mpsc, oneshot, watch},
    time::{Instant, sleep_until, timeout},
};
use uuid::Uuid;
const LIMIT: usize = 65536;
const TIMEOUT: Duration = Duration::from_secs(2);
pub const ORIGINS: [&str; 2] = ["http://127.0.0.1:5173", "http://localhost:5173"];
pub fn token() -> String {
    Uuid::new_v4().to_string()
}
pub fn envelope(session: &str, seq: u64, body: Body) -> wire::Envelope {
    wire::Envelope {
        major: 1,
        minor: 0,
        world: "local".into(),
        domain: "main".into(),
        session: session.into(),
        seq,
        body: Some(body),
    }
}
#[derive(Clone)]
struct World {
    relay: Relay,
    sessions: BTreeMap<Actor, String>,
}
struct Request {
    input: Input,
    reply: Option<oneshot::Sender<Reply>>,
}
#[derive(Clone)]
struct App {
    grants: Arc<Mutex<BTreeMap<String, (Actor, Instant)>>>,
    capacity: Arc<Semaphore>,
    actions: mpsc::Sender<Request>,
    view: watch::Receiver<Arc<World>>,
}
fn allowed(headers: &HeaderMap) -> Option<&str> {
    let origin = headers.get(header::ORIGIN)?.to_str().ok()?;
    ORIGINS.contains(&origin).then_some(origin)
}
async fn grant(State(app): State<App>, Path(name): Path<String>, headers: HeaderMap) -> Response {
    let Some(origin) = allowed(&headers) else {
        return StatusCode::FORBIDDEN.into_response();
    };
    let actor = match name.as_str() {
        "alpha" => Actor::Alpha,
        "beta" => Actor::Beta,
        "observer" => Actor::Observer,
        _ => return StatusCode::FORBIDDEN.into_response(),
    };
    let mut grants = app.grants.lock().unwrap();
    let now = Instant::now();
    grants.retain(|_, (_, deadline)| *deadline > now);
    if grants.len() >= 32 {
        return StatusCode::TOO_MANY_REQUESTS.into_response();
    }
    let id = token();
    grants.insert(id.clone(), (actor, now + Duration::from_secs(10)));
    (
        [
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, origin),
            (header::CACHE_CONTROL, "no-store"),
        ],
        id,
    )
        .into_response()
}
async fn upgrade(State(app): State<App>, headers: HeaderMap, ws: WebSocketUpgrade) -> Response {
    if allowed(&headers).is_none() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Ok(permit) = app.capacity.clone().try_acquire_owned() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    ws.max_frame_size(LIMIT)
        .max_message_size(LIMIT)
        .write_buffer_size(0)
        .max_write_buffer_size(1024 * 1024)
        .on_upgrade(move |socket| async move {
            let _permit = permit;
            if join(socket, app).await.is_err() {
                tracing::debug!("local socket closed");
            }
        })
}
struct Link {
    socket: WebSocket,
    id: String,
    received: u64,
    sent: u64,
}
impl Link {
    async fn read(&mut self) -> Result<Body> {
        loop {
            let packet = match self.socket.recv().await.transpose()? {
                Some(Frame::Binary(b)) => wire::Envelope::decode(b)?,
                Some(Frame::Pong(_) | Frame::Ping(_)) => continue,
                _ => bail!("closed or invalid frame"),
            };
            ensure!(
                packet.major == 1
                    && packet.minor == 0
                    && packet.world == "local"
                    && packet.domain == "main"
                    && packet.session == self.id
                    && packet.seq == self.received + 1,
                "bad envelope"
            );
            self.received = packet.seq;
            return packet
                .body
                .ok_or_else(|| anyhow::anyhow!("missing payload"));
        }
    }
    async fn send(&mut self, body: Body) -> Result<()> {
        self.sent += 1;
        let bytes = envelope(&self.id, self.sent, body).encode_to_vec();
        ensure!(bytes.len() <= LIMIT, "oversize frame");
        timeout(TIMEOUT, self.socket.send(Frame::Binary(bytes.into()))).await??;
        Ok(())
    }
}
async fn join(socket: WebSocket, mut app: App) -> Result<()> {
    let mut link = Link {
        socket,
        id: String::new(),
        received: 0,
        sent: 0,
    };
    let Body::Join(hello) = timeout(TIMEOUT, link.read()).await?? else {
        bail!("join required")
    };
    if hello.min_major > 1 || hello.max_major < 1 || hello.feature != FEATURE {
        return link.send(Body::Error("UNSUPPORTED_VERSION".into())).await;
    }
    let grant = app.grants.lock().unwrap().remove(&hello.grant);
    let actor = match grant {
        Some((actor, expiry)) if expiry > Instant::now() => actor,
        _ => return link.send(Body::Error("INVALID_GRANT".into())).await,
    };
    link.id = token();
    let session = Session {
        actor,
        id: link.id.clone(),
    };
    app.actions.try_send(Request {
        input: Input::Join(session.clone()),
        reply: None,
    })?;
    let result = async {
        timeout(
            TIMEOUT,
            app.view
                .wait_for(|world| world.sessions.get(&actor) == Some(&session.id)),
        )
        .await??;
        serve(&mut link, &mut app, &session, hello.last_event).await
    }
    .await;
    let _ = app
        .actions
        .send(Request {
            input: Input::Leave(session),
            reply: None,
        })
        .await;
    result
}
#[derive(Default)]
struct Windows {
    lease: String,
    issued: VecDeque<(String, i64)>,
}
impl Windows {
    fn keyframe(&mut self, world: &Relay, session: &Session, last: &mut u64) -> wire::Keyframe {
        let lease = world.lease.as_ref().filter(|l| l.session == *session);
        let id = lease.map_or("", |l| l.id.as_str());
        if self.lease != id {
            self.lease = id.into();
            self.issued.clear();
        }
        if let Some(l) = lease {
            self.issued
                .retain(|(_, at)| *at >= l.accept_from && world.at_us - *at < WINDOW_US);
            if self
                .issued
                .back()
                .is_none_or(|(_, at)| world.at_us - *at >= 100_000)
            {
                self.issued.push_back((token(), world.at_us));
            }
        }
        let gap = *last > world.latest()
            || world
                .facts
                .front()
                .is_some_and(|f| f.id.0.saturating_sub(1) > *last);
        let events = world
            .facts
            .iter()
            .filter(|f| gap || f.id.0 > *last)
            .map(|f| wire::Event {
                id: f.id.0,
                at_us: f.at_us,
                kind: f.kind.clone(),
            })
            .collect();
        *last = world.latest();
        wire::Keyframe {
            at_us: world.at_us,
            owner_epoch: world.owner_epoch,
            lease: id.into(),
            window: self
                .issued
                .back()
                .map_or_else(String::new, |(id, _)| id.clone()),
            window_end_us: self.issued.back().map_or(0, |(_, at)| *at + WINDOW_US),
            applied_seq: lease.map_or(0, |l| l.applied_seq),
            feature: FEATURE.into(),
            payload: world.view().encode_to_vec(),
            events,
            history_gap: gap,
            last_event: *last,
        }
    }
}
async fn serve(link: &mut Link, app: &mut App, session: &Session, mut last: u64) -> Result<()> {
    let mut windows = Windows::default();
    let snapshot = app.view.borrow_and_update().clone();
    link.send(Body::Keyframe(windows.keyframe(
        &snapshot.relay,
        session,
        &mut last,
    )))
    .await?;
    let mut start = Instant::now();
    let (mut samples, mut total) = (0, 0);
    loop {
        tokio::select! {
            changed=app.view.changed()=>{
                changed?;
                let snapshot=app.view.borrow_and_update().clone();
                if snapshot.sessions.get(&session.actor)!=Some(&session.id){
                    return link.send(Body::Error("SESSION_REPLACED".into())).await;
                }
                link.send(Body::Keyframe(windows.keyframe(&snapshot.relay,session,&mut last))).await?;
            }
            msg=link.read()=>{
                if start.elapsed()>=Duration::from_secs(1){start=Instant::now(); samples=0; total=0;}
                total+=1;
                ensure!(total<=90,"connection rate limit");
                let now=app.view.borrow().relay.at_us;
                match msg?{
                    Body::Command(c)=>{
                        let Ok(order)=Order::decode(c) else{
                            link.send(Body::Error("INVALID_COMMAND".into())).await?;
                            continue;
                        };
                        let (tx,rx)=oneshot::channel();
                        app.actions.try_send(Request{input:Input::Act{session:session.clone(),order,new_lease:token()},reply:Some(tx)})?;
                        let reply=timeout(TIMEOUT,rx).await??;
                        link.send(Body::Receipt(wire::Receipt{id:reply.id,at_us:reply.at_us,outcome:reply.outcome})).await?;
                    }
                    Body::Sample(s)=>{
                        samples+=1;
                        ensure!(samples<=60,"sample rate limit");
                        let Some(level @ -100..=100)=s.level else{continue};
                        let Some((_,issued_us))=windows.issued.iter().find(|(id,t)|id==&s.window && now-*t<WINDOW_US) else{continue};
                        if s.lease!=windows.lease || s.input_seq==0{continue}
                        app.actions.try_send(Request{input:Input::Control{session:session.clone(),lease:s.lease,seq:s.input_seq,
                            issued_us:*issued_us,level},reply:None})?;
                    }
                    Body::Sync(s)=>{let replied_us=app.view.borrow().relay.at_us;
                        link.send(Body::Sync(wire::Sync{nonce:s.nonce,received_us:now,replied_us})).await?;
                    }
                    _=>bail!("unexpected message")
                }
            }
        }
    }
}

async fn writer(
    mut store: Store,
    mut actions: mpsc::Receiver<Request>,
    view: watch::Sender<Arc<World>>,
) -> Result<()> {
    let mut sessions = BTreeMap::new();
    let start = Instant::now();
    let origin = store.state().at_us;
    loop {
        let boundary = Relay::time(store.state().tick + 1)?;
        let wake = start + Duration::from_micros((boundary - origin) as u64);
        sleep_until(wake).await;
        ensure!(
            wake.elapsed() < Duration::from_millis(500),
            "writer lag exceeded safe control window"
        );
        let mut inputs = Vec::new();
        let mut waiters = Vec::new();
        let mut control = None;
        let mut changed = false;
        for _ in 0..12 {
            let Ok(request) = actions.try_recv() else {
                break;
            };
            match &request.input {
                Input::Resume => bail!("only writer may resume"),
                Input::Join(s) => {
                    sessions.insert(s.actor, s.id.clone());
                    changed = true;
                }
                Input::Leave(s) => {
                    if sessions.get(&s.actor) != Some(&s.id) {
                        continue;
                    }
                    sessions.remove(&s.actor);
                    changed = true;
                }
                Input::Act { session, order, .. } => {
                    let waiter = request.reply.unwrap();
                    if sessions.get(&session.actor) != Some(&session.id) {
                        continue;
                    }
                    if let Some(reply) = store.lookup(session.actor, order).await? {
                        let _ = waiter.send(reply);
                        continue;
                    }
                    waiters.push(waiter);
                }
                Input::Control {
                    session,
                    seq,
                    lease,
                    issued_us,
                    level,
                } => {
                    if sessions.get(&session.actor) != Some(&session.id) {
                        continue;
                    }
                    if let Some(l) = &store.state().lease
                        && l.session == *session
                        && l.id == *lease
                        && *seq > l.applied_seq
                        && *issued_us >= l.accept_from
                        && boundary - *issued_us < WINDOW_US
                        && (l.armed && boundary < l.deadline || *level == 0)
                        && control.as_ref().is_none_or(|(prev, _)| seq > prev)
                    {
                        control = Some((*seq, request.input));
                    }
                    continue;
                }
            }
            inputs.push(request.input);
        }
        if let Some((_, c)) = control {
            inputs.push(c)
        }
        let replies = store.commit(&inputs).await?;
        let committed = store.state();
        if changed || committed.tick.is_multiple_of(3) || !inputs.is_empty() {
            view.send_replace(Arc::new(World {
                relay: committed.clone(),
                sessions: sessions.clone(),
            }));
        }
        for (waiter, reply) in waiters.into_iter().zip(replies) {
            let _ = waiter.send(reply);
        }
        if committed.tick.is_multiple_of(60) {
            store.dispatch("recorder").await?;
        }
    }
}
pub async fn run(listener: TcpListener, mut store: Store) -> Result<()> {
    ensure!(
        listener.local_addr()?.ip().is_loopback(),
        "loopback required"
    );
    if store.state().tick > 0 {
        store.commit(&[Input::Resume]).await?;
    }
    let (tx, rx) = mpsc::channel(128);
    let (view, observer) = watch::channel(Arc::new(World {
        relay: store.state().clone(),
        sessions: BTreeMap::new(),
    }));
    let app = App {
        grants: Default::default(),
        capacity: Arc::new(Semaphore::new(16)),
        actions: tx,
        view: observer,
    };
    let router = Router::new()
        .route("/grant/{name}", post(grant))
        .route("/ws", get(upgrade))
        .with_state(app);
    tokio::select! {
        r=axum::serve(listener,router)=>Ok(r?),
        r=writer(store,rx,view)=>r
    }
}
