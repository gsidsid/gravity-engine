use super::end::{End, PARTING, broken};
use super::gate::Pass;
use super::*;
use axum::extract::ws::CloseFrame;
use foresight::{Flow, Foresight, Forward};
use gravity_authority::Slot;
use std::convert::Infallible;
use tokio::sync::OwnedSemaphorePermit;

mod relay;
use relay::{Line, Pilot, relay};
pub(super) use relay::{Onward, receive};

struct Link {
    line: Line,
    session: String,
    /// Set once a grant was accepted. Until then the client is a stranger.
    actor: Option<Actor>,
    /// A pilot's place, held until the socket is closed.
    place: Option<OwnedSemaphorePermit>,
    /// The library refused a frame, and reads nothing more after that.
    deaf: bool,
    incoming: u64,
    outgoing: u64,
    universe: String,
    domain: String,
    stats: Arc<Counters>,
}
impl Link {
    async fn read(&mut self) -> Result<Body> {
        loop {
            let frame = self.line.recv().await.transpose().map_err(|error| {
                self.deaf = true;
                broken(error)
            })?;
            let bytes = match frame {
                Some(Frame::Binary(data)) => data,
                Some(Frame::Pong(_) | Frame::Ping(_)) => continue,
                Some(Frame::Close(_)) | None => bail!(End::Left),
                Some(Frame::Text(_)) => bail!(End::Malformed),
            };
            let p = wire::Packet::decode(bytes).map_err(|_| End::Malformed)?;
            ensure!(
                p.major == VERSION
                    && p.minor == 0
                    && p.sequence == self.incoming + 1
                    && p.session == self.session
                    && p.universe == self.universe
                    && p.domain == self.domain,
                End::Malformed
            );
            self.incoming = p.sequence;
            self.line.has_read(p.sequence);
            return Ok(p.body.ok_or(End::Malformed)?);
        }
    }
    async fn send(&mut self, body: Body) -> Result<usize> {
        self.outgoing += 1;
        let data = packet(
            &self.universe,
            &self.domain,
            &self.session,
            self.outgoing,
            body,
        )
        .encode_to_vec();
        self.transmit(data).await
    }
    async fn transmit(&mut self, data: Vec<u8>) -> Result<usize> {
        let n = data.len();
        ensure!(n <= FRAME_LIMIT, "outbound frame limit");
        timeout(TIMEOUT, self.line.send(Frame::Binary(data.into())))
            .await
            .map_err(|_| End::Slow)?
            .map_err(|_| End::Lost)?;
        self.stats.bytes.add(n as u64);
        Ok(n)
    }
    async fn message(&mut self, body: Body) -> Result<()> {
        self.send(body).await.map(|_| ())
    }
    /// Sends the reason and waits for the answer. Closing a socket with unread input
    /// resets it, and a reset can destroy what the client has not read yet.
    async fn part(&mut self, frame: CloseFrame) {
        let _ = timeout(PARTING, async {
            self.line.send(Frame::Close(Some(frame))).await?;
            while let Some(Ok(_)) = self.line.recv().await {}
            if self.deaf && self.actor.is_some() {
                // The answer cannot be read, so leave the pilot the whole time.
                std::future::pending::<()>().await;
            }
            Ok::<_, axum::Error>(())
        })
        .await;
    }
    async fn receipt(&mut self, r: Receipt) -> Result<()> {
        self.message(Body::Receipt(wire::Receipt {
            id: r.id,
            effective_us: r.at_us,
            earliest_us: r.earliest_us,
            outcome: r.outcome,
        }))
        .await
    }
}
/// Serves one socket until it ends, then says why: to the client, the log and the metrics.
pub(super) async fn join<A: Adapter>(socket: WebSocket, pass: Pass, app: Arc<App<A>>) {
    let mut link = Link {
        line: Line::Pilot(Box::new(socket), VecDeque::new()),
        session: String::new(),
        actor: None,
        place: None,
        deaf: false,
        incoming: 0,
        outgoing: 0,
        universe: app.universe.clone(),
        domain: app.domain.clone(),
        stats: app.stats.clone(),
    };
    let Err(error) = attend(&mut link, &pass, &app).await;
    let end = End::of(&error);
    app.stats.ends[end as usize].add(1);
    match (end, link.actor) {
        // Anyone can cause a refusal, so it must not be able to fill the log.
        (End::Left | End::Lost, _) | (_, None) => tracing::debug!("connection ended: {end}"),
        (End::Internal, Some(actor)) => {
            tracing::error!("connection of pilot {actor} ended: {end}: {error:#}")
        }
        (_, Some(actor)) => tracing::warn!("connection of pilot {actor} ended: {end}"),
    }
    if let Some(frame) = end.frame(link.actor.is_some()) {
        link.part(frame).await;
    }
}
async fn attend<A: Adapter>(link: &mut Link, pass: &Pass, app: &App<A>) -> Result<Infallible> {
    let first = timeout(TIMEOUT, link.read())
        .await
        .map_err(|_| End::NoJoin)?;
    let Body::Join(hello) = first? else {
        bail!(End::NoJoin)
    };
    let grant = app.grants.lock().unwrap().remove(&hello.grant);
    let Some((actor, _)) = grant.filter(|(_, until)| *until > Instant::now()) else {
        link.message(Body::Error("INVALID_GRANT".into())).await?;
        bail!(End::BadGrant)
    };
    link.actor = Some(actor);
    let place = app.capacity.clone().try_acquire_owned();
    link.place = Some(place.map_err(|_| End::Busy)?);
    ensure!(pass.admit(), End::Lost);
    if hello.min_major > VERSION
        || hello.max_major < VERSION
        || hello.rules != app.adapter.rules()
        || hello.content != app.adapter.content()
        || hello.features.len() > 32
        || !app
            .adapter
            .features()
            .iter()
            .all(|name| hello.features.iter().any(|s| s == name))
    {
        link.message(Body::Error("INCOMPATIBLE".into())).await?;
        bail!(End::Incompatible)
    }
    link.session = token();
    let named = |name: &str| hello.features.iter().any(|f| f == name);
    let rules = app.adapter.foresight();
    let ahead = named(rules.name());
    let session = Session {
        actor,
        id: link.session.clone(),
    };
    let mut stream = Stream {
        cursor: hello.last_event,
        ahead: ahead.then(|| (rules, Forward::default(), Flow::default())),
        ..Default::default()
    };
    let follows = named(REGIONS);
    let mut place = match app.place(actor) {
        Some(place) => place,
        None => app.sky().ok_or(End::Late)?,
    };
    let mut moved = false;
    loop {
        place = match place {
            Place::Here(region) => visit(app, link, &session, &mut stream, &region, moved).await?,
            Place::There(machine, home) => {
                let session = &session;
                let pilot = Pilot {
                    session,
                    follows,
                    moved,
                };
                relay(app, link, &mut stream, pilot, &machine, home).await?
            }
        };
        ensure!(follows, End::Moved);
        moved = true;
        stream.restart();
    }
}
/// Serves a pilot for as long as the pilot's own entity is in this region, and returns
/// the place it went to.
async fn visit<A: Adapter>(
    app: &App<A>,
    link: &mut Link,
    session: &Session,
    stream: &mut Stream,
    region: &Region<A::Simulation>,
    moved: bool,
) -> Result<Place<A::Simulation>> {
    let actor = session.actor;
    let mut view = region.view.clone();
    region.enqueue(&app.stats, Ingress::Join(session.clone(), moved))?;
    let result = async {
        timeout(
            TIMEOUT,
            view.wait_for(|v| match v.sessions.get(&actor) {
                Some(id) => moved || *id == session.id,
                None => false,
            }),
        )
        .await
        .map_err(|_| End::Late)?
        .map_err(|_| End::Stopping)?;
        let first = view.borrow_and_update().clone();
        if first.sessions.get(&actor) != Some(&session.id) {
            link.message(Body::Error("SESSION_REPLACED".into())).await?;
            bail!(End::Replaced)
        }
        app.stats.joins.add(u64::from(!moved));
        link.message(Body::Welcome(wire::Welcome {
            features: app
                .adapter
                .features()
                .iter()
                .copied()
                .chain(stream.ahead.as_ref().map(|(rules, ..)| rules.name()))
                .map(String::from)
                .collect(),
            rules: app.adapter.rules().into(),
            content: app.adapter.content().into(),
            hz: first.state.hz,
            committed_us: first.state.now,
            tick: first.state.tick,
            generation: first.fence,
        }))
        .await?;
        stream.publish(link, app, region, session, &first).await?;
        serve(app, link, session, stream, region, view).await
    }
    .await;
    let _ = region
        .tx
        .send(Queued {
            received: Instant::now(),
            body: Ingress::Leave(session.clone()),
        })
        .await;
    result
}
struct Issued {
    id: String,
    lease: String,
    slot: Slot,
    generation: u64,
    at: i64,
    wall: Instant,
    armed: bool,
}
struct Pending {
    frame: u64,
    event: u64,
    bytes: usize,
    sent: Instant,
    /// Something was left out for want of room.
    full: bool,
}
#[derive(Default)]
struct Stream {
    publisher: Publisher,
    /// For a client that predicts: it replaces `publisher`.
    ahead: Option<(&'static dyn Foresight, Forward, Flow)>,
    cursor: u64,
    last_tick: u64,
    serial: u64,
    windows: VecDeque<Issued>,
    pending: VecDeque<Pending>,
    bytes: usize,
    rtts: VecDeque<u32>,
    /// Events from the region the pilot left, which the next one does not know.
    past: Vec<Event>,
}
/// What a pilot sees now, also in the other regions.
fn look<A: Adapter>(
    app: &App<A>,
    region: &Region<A::Simulation>,
    v: &View<A::Simulation>,
    actor: Actor,
    ahead: bool,
) -> Result<Sections> {
    let open = app.regions.borrow().clone();
    let sky = |domain: &str| app.domain == domain;
    let mut others = Vec::new();
    for other in open.iter().filter(|r| r.domain != region.domain) {
        let (view, sky) = (other.view.borrow().clone(), sky(&other.domain));
        let shown = app.outlines.of(&app.adapter, &other.domain, &view, sky)?;
        others.push(shown);
    }
    if let Some(peers) = &app.peers {
        others.extend(peers.others(&open));
    }
    // A region that has an entity knows better than the state from before its passage.
    let mut between = Vec::new();
    let passing = app.passing.all();
    app.outlines.keep(&open, &passing);
    for passed in &*passing {
        let Passed {
            passage,
            view,
            sky,
            ids,
            ..
        } = &**passed;
        let shown = app.outlines.of(&app.adapter, passage, view, *sky)?;
        between.push(shown.between(ids.clone()));
    }
    if let Some(peers) = &app.peers {
        between.extend(peers.passing());
        between.sort_by_key(|p| p.universe_us);
    }
    let others: Vec<_> = between.iter().chain(&others).map(|o| o.seen()).collect();
    let own = v.seen(sky(&region.domain));
    app.adapter.look(own, &others, actor, ahead)
}
/// The speed as pilots see it, in steps of 5, so that a small change does not tell them
/// of something hidden nearby. Normal speed is 0.
fn shown(rate: f64) -> u32 {
    match (rate * 20.).round() as u32 * 5 {
        100.. => 0,
        speed => speed.max(5),
    }
}
impl Stream {
    /// Another region goes on from here, with a clock that may be behind.
    fn restart(&mut self) {
        self.publisher.restart();
        if let Some((_, forward, _)) = &mut self.ahead {
            forward.restart();
        }
        self.windows.clear();
        self.last_tick = 0;
    }
    fn ack(&mut self, ack: wire::Ack) -> Result<()> {
        let Some(i) = self.pending.iter().position(|p| p.frame == ack.frame) else {
            return Ok(());
        };
        let p = &self.pending[i];
        ensure!(
            ack.probe == p.frame && (ack.missing_base || ack.last_event == p.event),
            End::Malformed
        );
        let latency = p.sent.elapsed().as_micros().min(2_000_000) as u32;
        if self.rtts.len() == 12 {
            self.rtts.pop_front();
        }
        self.rtts.push_back(latency);
        match &mut self.ahead {
            Some((_, forward, flow)) => {
                forward.ack(&ack);
                flow.answered(latency, p.full);
            }
            None => self.publisher.ack(&ack),
        }
        if !ack.missing_base {
            self.cursor = ack.last_event
        }
        for old in self.pending.drain(..=i) {
            self.bytes -= old.bytes
        }
        Ok(())
    }
    async fn publish<A: Adapter>(
        &mut self,
        link: &mut Link,
        app: &App<A>,
        region: &Region<A::Simulation>,
        session: &Session,
        v: &View<A::Simulation>,
    ) -> Result<()> {
        ensure!(
            self.pending
                .front()
                .is_none_or(|p| p.sent.elapsed() < TIMEOUT)
                && self.bytes < 1_048_576,
            End::Slow
        );
        let room = match &self.ahead {
            Some((_, _, flow)) => flow.room(self.bytes),
            None => 262_144usize.saturating_sub(self.bytes),
        };
        if room == 0 && !v.state.tick.is_multiple_of(12) {
            return Ok(());
        }
        let now = v.state.now;
        let omitted = if self.last_tick == 0 {
            0
        } else {
            (v.state.tick - self.last_tick).saturating_sub(1) / 3
        };
        self.last_tick = v.state.tick;
        let actor = session.actor;
        let latest = v.state.cursors.get(&actor).copied().unwrap_or_default();
        self.past.retain(|e| e.seq > self.cursor);
        let known = v.history.get(&actor).into_iter().flatten();
        let known: BTreeMap<_, _> = self.past.iter().chain(known).map(|e| (e.seq, e)).collect();
        let wanted = self.cursor.saturating_add(1);
        let gap = self.cursor > latest || (wanted..=latest).any(|seq| !known.contains_key(&seq));
        let mut events = vec![];
        for (seq, event) in known {
            ensure!(event.actor == actor, "invalid recipient");
            if gap || seq > self.cursor {
                events.push(app.adapter.event(event)?);
            }
        }
        self.windows.retain(|w| {
            v.state.leases.get(&w.slot).is_some_and(|l| {
                l.id == w.lease && l.session == *session && l.generation == w.generation
            }) && now - w.at < WINDOW_US
                && w.wall.elapsed() < Duration::from_micros(WINDOW_US as u64)
        });
        let mut windows = vec![];
        for (&slot, l) in &v.state.leases {
            if l.session != *session {
                continue;
            }
            if self
                .windows
                .iter()
                .rev()
                .find(|w| w.slot == slot)
                .is_none_or(|w| now - w.at >= 100_000 || w.armed != l.deadline.is_some())
            {
                self.windows.push_back(Issued {
                    id: token(),
                    lease: l.id.clone(),
                    slot,
                    generation: l.generation,
                    at: now,
                    wall: Instant::now(),
                    armed: l.deadline.is_some(),
                });
            }
            let w = self.windows.iter().rev().find(|w| w.slot == slot).unwrap();
            windows.push(wire::Window {
                slot: Some(slot.into()),
                lease: l.id.clone(),
                window: w.id.clone(),
                until_us: w.at + WINDOW_US,
                applied_seq: l.applied,
                generation: l.generation,
                armed: l.deadline.is_some(),
            });
        }
        self.serial += 1;
        let frame = wire::Frame {
            tick: v.state.tick,
            at_us: now,
            windows,
            events,
            last_event: latest,
            history_gap: gap,
            probe: self.serial,
            omitted,
            speed: shown(v.rate),
            ..Default::default()
        };
        let (chunks, full) = match &mut self.ahead {
            Some((rules, forward, _)) => {
                let sections = look(app, region, v, actor, true)?;
                forward.prepare(frame, sections, *rules, room)?
            }
            None => {
                let sections = look(app, region, v, actor, false)?;
                (self.publisher.prepare(frame, sections)?, false)
            }
        };
        if chunks[0].base == 0 {
            link.stats.keys.add(1);
        }
        let sent = Instant::now();
        let mut bytes = 0;
        for f in chunks {
            for event in &f.events {
                link.stats.sent_events.add(1);
                link.stats.event_bytes.add(event.encoded_len() as u64);
            }
            ensure!(
                self.bytes + bytes + f.encoded_len() + 512 <= 1_048_576,
                End::Slow
            );
            bytes += link.send(Body::Frame(f)).await?;
        }
        self.pending.push_back(Pending {
            frame: self.serial,
            event: latest,
            bytes,
            sent,
            full,
        });
        self.bytes += bytes;
        link.stats.peak_pending.peak(self.bytes as u64);
        link.stats.frames.add(1);
        link.stats.omitted.add(omitted);
        Ok(())
    }
}

/// Waits for the writer to answer one request. It drops the request of a session that
/// was replaced, and every request when it stops. The views tell which: either one comes
/// without the session, or no more come. That can be a moment after the request is gone.
async fn answer<V, T>(
    view: &watch::Receiver<V>,
    present: impl Fn(&V) -> bool,
    reply: oneshot::Receiver<T>,
) -> Result<T> {
    let answered = async {
        if let Ok(reply) = reply.await {
            return Ok(reply);
        }
        match view.clone().wait_for(|v| !present(v)).await {
            Ok(_) => bail!(End::Replaced),
            Err(_) => bail!(End::Stopping),
        }
    };
    timeout(TIMEOUT, answered).await.map_err(|_| End::Late)?
}
async fn serve<A: Adapter>(
    app: &App<A>,
    link: &mut Link,
    session: &Session,
    stream: &mut Stream,
    region: &Region<A::Simulation>,
    mut view: watch::Receiver<Arc<View<A::Simulation>>>,
) -> Result<Place<A::Simulation>> {
    let actor = session.actor;
    let mut entered = app.entered.clone();
    let mut here = app.adapter.home(&view.borrow().state, actor);
    // Set while the pilot's own entity is between two regions.
    let mut away: Option<Instant> = None;
    let present =
        |v: &Arc<View<A::Simulation>>| v.sessions.get(&session.actor) == Some(&session.id);
    let mut start = Instant::now();
    let (mut total, mut actions, mut samples, mut queries) = (0, 0, 0, 0);
    loop {
        if let Some(since) = away {
            if let Some(next) = app.place(actor) {
                return Ok(next);
            }
            ensure!(since.elapsed() < TIMEOUT, End::Late);
        }
        tokio::select! {
            _=entered.changed(),if away.is_some()||!here=>{
                // This pilot joined while their own entity was on its way elsewhere.
                if away.is_none()
                    && let Some(next)=app.place(actor)
                    && !matches!(&next,Place::Here(r) if r.domain==region.domain)
                {
                    return Ok(next);
                }
            }
            _=tokio::time::sleep(Duration::from_millis(100)),if away.is_some()=>{}
            changed=view.changed(),if away.is_none()=>{
                changed.map_err(|_|End::Stopping)?;
                let current=view.borrow_and_update().clone();
                if !present(&current){
                    link.message(Body::Error("SESSION_REPLACED".into())).await?;
                    bail!(End::Replaced)
                }
                if app.adapter.home(&current.state,actor){
                    here=true;
                }else if here{
                    let last=current.history.get(&actor).into_iter().flatten();
                    stream.past.extend(last.cloned());
                    away=Some(Instant::now());
                    continue;
                }
                stream.publish(link,app,region,session,&current).await?;
            }
            incoming=link.read(),if away.is_none()=>{
                if start.elapsed()>=Duration::from_secs(1){
                    start=Instant::now();total=0;actions=0;samples=0;queries=0;
                }
                total+=1;
                ensure!(total<=192,End::Flood);
                let snapshot=view.borrow().clone();
                let now=snapshot.state.now;
                match incoming?{
                    Body::Ack(ack)=>stream.ack(ack)?,
                    Body::Command(c)=>{
                        actions+=1;
                        ensure!(actions<=20,End::Flood);
                        let Ok(order)=parse_order(&app.adapter,c)else{
                            link.message(Body::Error("MALFORMED".into())).await?;continue
                        };
                        let (tx,rx)=oneshot::channel();
                        let rtt_us=stream.rtts.iter().copied().max().unwrap_or(200_000);
                        region.enqueue(&app.stats,Ingress::Action(Request{session:session.clone(),order,issue:token(),rtt_us},tx))?;
                        let reply=answer(&view,present,rx).await?;
                        link.receipt(reply).await?;
                    }
                    Body::Lookup(query)=>{
                        queries+=1;
                        ensure!(queries<=16,End::Flood);
                        ensure!(valid_id(&query.id),End::Malformed);
                        let (tx,rx)=oneshot::channel();
                        region.enqueue(&app.stats,Ingress::Lookup(session.clone(),query.id.clone(),tx))?;
                        let reply=answer(&view,present,rx).await?.unwrap_or(Receipt{actor:session.actor,id:query.id,at_us:now,earliest_us:0,outcome:"UNKNOWN".into()});
                        link.receipt(reply).await?;
                    }
                    Body::Sample(s)=>{
                        samples+=1;
                        ensure!(samples<=60,End::Flood);
                        let (Some(slot),Some(value))=(s.slot,s.value)else{continue};
                        let Some(w)=stream.windows.iter().find(|w|w.id==s.window&&w.lease==s.lease&&w.slot==slot.into()
                            &&now-w.at<WINDOW_US&&w.wall.elapsed()<Duration::from_micros(WINDOW_US as u64))else{continue};
                        if !app.adapter.features().contains(&value.feature.as_str()){continue}
                        let Ok(value)=app.adapter.control(&value)else{continue};
                        // An actuation must echo a window the server issued AFTER
                        // acknowledging neutral for this generation. Receiving a
                        // stale non-neutral from the initial window cannot arm it.
                        if !w.armed && !A::Simulation::neutral(&value) {continue;}
                        region.enqueue(&app.stats,Ingress::Sample(Sample{
                            session:session.clone(),slot:w.slot,lease:w.lease.clone(),generation:w.generation,sequence:s.input_seq,issued_us:w.at,value
                        }))?;
                    }
                    Body::Sync(s)=>{
                        let reply_us=view.borrow().state.now; link.message(Body::Sync(wire::Sync{nonce:s.nonce,receive_us:now,reply_us})).await?;
                    }
                    Body::Query(q)=>{
                        queries+=1;
                        ensure!(queries<=16,End::Flood);
                        let filtered=look(app,region,&snapshot,actor,stream.ahead.is_some())?;
                        let reply=q.input.as_ref().and_then(|p|app.adapter.query(&filtered,p).ok());
                        link.message(Body::Query(wire::Query{nonce:q.nonce,input:reply})).await?;
                    }
                    _=>bail!(End::Malformed),
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The writer drops a request, and what it means shows `later` in the views.
    async fn dropped(later: impl FnOnce(watch::Sender<bool>) + Send + 'static) -> End {
        let (publish, view) = watch::channel(true);
        let (request, reply) = oneshot::channel::<()>();
        drop(request);
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(50)).await;
            later(publish);
        });
        End::of(&answer(&view, |v| *v, reply).await.unwrap_err())
    }
    #[tokio::test]
    async fn a_pilot_who_waits_while_the_server_stops_is_not_told_replaced() {
        assert_eq!(dropped(drop).await, End::Stopping);
        // Another view of the same session settles nothing.
        let one_more = |publish: watch::Sender<bool>| _ = publish.send(true);
        assert_eq!(dropped(one_more).await, End::Stopping);
    }
    #[tokio::test]
    async fn a_pilot_who_waits_while_another_joins_is_told_replaced() {
        let replaced = |publish: watch::Sender<bool>| _ = publish.send(false);
        assert_eq!(dropped(replaced).await, End::Replaced);
    }
    #[tokio::test]
    async fn an_answer_that_never_comes_is_late() {
        let (_publish, view) = watch::channel(true);
        let (_request, reply) = oneshot::channel::<()>();
        let error = answer(&view, |v| *v, reply).await.unwrap_err();
        assert_eq!(End::of(&error), End::Late);
    }
}
