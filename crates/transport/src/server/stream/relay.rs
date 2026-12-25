//! A pilot stays connected to one machine while their craft is in a region of another.
//! The first machine passes the packets on as they are. The other one answers like for a
//! pilot of its own, with the same session and the same numbering of packets and frames.
//! When the craft leaves again, it sends everything back that the next machine needs.
use super::*;
use gravity_authority::Event;
use mesh::{Call, Pipe};
use serde::{Deserialize, Serialize};

/// Packets that the other machine has not read yet. After these the pilot has to wait.
const UNREAD: usize = 256;

/// Where the packets of a [`Link`] come from and go to.
pub(super) enum Line {
    /// The pilot. Packets that another machine left unread come first.
    Pilot(Box<WebSocket>, VecDeque<axum::body::Bytes>),
    /// The machine that the pilot is connected to, and the last packet read from it.
    Machine(Pipe, u64),
}
impl Line {
    pub async fn recv(&mut self) -> Option<Result<Frame, axum::Error>> {
        match self {
            Self::Pilot(socket, unread) => match unread.pop_front() {
                Some(packet) => Some(Ok(Frame::Binary(packet))),
                None => socket.recv().await,
            },
            Self::Machine(pipe, _) => match pipe.receive().await {
                Ok(packet) => packet.map(|p| Ok(Frame::Binary(p.into()))),
                Err(error) => Some(Err(axum::Error::new(error))),
            },
        }
    }
    pub async fn send(&mut self, frame: Frame) -> Result<(), axum::Error> {
        match (self, frame) {
            (Self::Pilot(socket, _), frame) => socket.send(frame).await,
            (Self::Machine(pipe, read), Frame::Binary(packet)) => {
                let head = [&[PACKET][..], &read.to_le_bytes()].concat();
                let message = [&head, &packet[..]].concat();
                pipe.send(&message).await.map_err(axum::Error::new)
            }
            // The end is a message of its own.
            (Self::Machine(..), _) => Ok(()),
        }
    }
    pub fn has_read(&mut self, sequence: u64) {
        if let Self::Machine(_, read) = self {
            *read = sequence;
        }
    }
}
/// The first byte of a message to the machine with the pilot. After [`PACKET`] come the
/// number of the last packet read and the packet, and after [`LAST`] a [`Last`].
const PACKET: u8 = 0;
const LAST: u8 = 1;
#[derive(Serialize, Deserialize)]
enum Last {
    /// The place of the reason in [`End::ALL`].
    Ended(u8),
    /// The craft is in a region of this machine now.
    Gone(String, Carried),
}

/// What a connection has to go on with on another machine.
#[derive(Serialize, Deserialize)]
struct Carried {
    incoming: u64,
    outgoing: u64,
    cursor: u64,
    serial: u64,
    rtts: Vec<u32>,
    past: Vec<Event>,
}
impl Carried {
    fn of(link: &Link, stream: &Stream) -> Self {
        Self {
            incoming: link.incoming,
            outgoing: link.outgoing,
            cursor: stream.cursor,
            serial: stream.serial,
            rtts: stream.rtts.iter().copied().collect(),
            past: stream.past.clone(),
        }
    }
    fn stream(self, rules: Option<&'static dyn Foresight>) -> Stream {
        let ahead = |rules| (rules, Forward::resume(self.serial), Flow::default());
        Stream {
            publisher: Publisher::resume(self.serial),
            ahead: rules.map(ahead),
            cursor: self.cursor,
            serial: self.serial,
            rtts: self.rtts.into(),
            past: self.past,
            ..Default::default()
        }
    }
}
#[derive(Serialize, Deserialize)]
pub(in crate::server) struct Passing {
    session: Session,
    ahead: bool,
    /// The client can change to a region with another clock.
    follows: bool,
    moved: bool,
    /// The pilot's own craft should be there. Otherwise they only look on from the sky.
    home: bool,
    carried: Carried,
}
pub(super) struct Pilot<'a> {
    pub session: &'a Session,
    pub follows: bool,
    pub moved: bool,
}

/// Serves a pilot through another machine, until their craft goes elsewhere.
pub(super) async fn relay<A: Adapter>(
    app: &App<A>,
    link: &mut Link,
    stream: &mut Stream,
    pilot: Pilot<'_>,
    machine: &str,
    home: bool,
) -> Result<Place<A::Simulation>> {
    let actor = pilot.session.actor;
    let peers = app.peers.as_ref().context("no other machines")?;
    let rules = stream.ahead.as_ref().map(|(rules, ..)| *rules);
    let call = Call::Pass(Box::new(Passing {
        session: pilot.session.clone(),
        ahead: rules.is_some(),
        follows: pilot.follows,
        moved: pilot.moved,
        home,
        carried: Carried::of(link, stream),
    }));
    let mut pipe = peers.dial(machine, &call).await.map_err(|error| {
        tracing::warn!("cannot pass pilot {actor} on to {machine}: {error:#}");
        End::Late
    })?;
    if !pilot.moved {
        app.stats.joins.add(1);
    }
    let mut unread = VecDeque::new();
    let mut check = tokio::time::interval(Duration::from_millis(250));
    let (state, to) = loop {
        tokio::select! {
            message = pipe.receive() => {
                // The other machine ended without a word. Its craft are safe, and another
                // machine will run them, so the pilot can come back.
                let Ok(Some(message)) = message else { bail!(End::Stopping) };
                match message.split_first() {
                    Some((&PACKET, rest)) => {
                        let (read, packet) = rest.split_first_chunk().context("a short packet")?;
                        let read = u64::from_le_bytes(*read);
                        while unread.front().is_some_and(|(n, _)| *n <= read) {
                            unread.pop_front();
                        }
                        link.outgoing += 1;
                        link.transmit(packet.to_vec()).await?;
                    }
                    Some((&LAST, rest)) => match gravity_store::decode(rest)? {
                        Last::Ended(end) => {
                            bail!(End::ALL.get(end as usize).copied().unwrap_or(End::Internal))
                        }
                        Last::Gone(to, state) => break (state, to),
                    },
                    _ => bail!("an unknown message from {machine}"),
                }
            }
            frame = link.line.recv(), if unread.len() < UNREAD => {
                let frame = frame.transpose().map_err(|error| {
                    link.deaf = true;
                    broken(error)
                })?;
                let packet = match frame {
                    Some(Frame::Binary(packet)) => packet,
                    Some(Frame::Pong(_) | Frame::Ping(_)) => continue,
                    Some(Frame::Close(_)) | None => bail!(End::Left),
                    Some(Frame::Text(_)) => bail!(End::Malformed),
                };
                link.incoming += 1;
                // If the other machine has ended this, its last message says why.
                let sent = timeout(TIMEOUT, pipe.send(&packet)).await;
                ensure!(sent.is_ok(), End::Stopping);
                unread.push_back((link.incoming, packet));
            }
            _ = check.tick() => ensure!(peers.answers(machine), End::Stopping),
        }
    };
    ensure!(
        state.outgoing == link.outgoing && state.incoming <= link.incoming,
        "{machine} lost count of the packets"
    );
    link.incoming = state.incoming;
    if let Line::Pilot(_, waiting) = &mut link.line {
        for (n, packet) in unread.into_iter().rev() {
            if n > state.incoming {
                waiting.push_front(packet);
            }
        }
    }
    *stream = state.stream(rules);
    if to != peers.name() {
        return Ok(Place::There(to, true));
    }
    app.arrival(actor).await
}
/// Goes on with a pilot who is connected to another machine.
pub(in crate::server) async fn receive<A: Adapter>(
    pipe: Pipe,
    pilot: Passing,
    app: &App<A>,
) -> Result<()> {
    let actor = pilot.session.actor;
    ensure!((1..=app.settings.actors).contains(&actor), "no such pilot");
    let mut link = Link {
        line: Line::Machine(pipe, pilot.carried.incoming),
        session: pilot.session.id.clone(),
        actor: Some(actor),
        place: None,
        deaf: false,
        incoming: pilot.carried.incoming,
        outgoing: pilot.carried.outgoing,
        universe: app.universe.clone(),
        domain: app.domain.clone(),
        stats: app.stats.clone(),
    };
    let last = match attend_passed(&mut link, pilot, app).await {
        Ok((to, stream)) => Last::Gone(to, Carried::of(&link, &stream)),
        Err(error) => {
            let end = End::of(&error);
            app.stats.ends[end as usize].add(1);
            if end == End::Internal {
                tracing::error!("connection of pilot {actor} ended: {end}: {error:#}");
            }
            Last::Ended(end as u8)
        }
    };
    if let Line::Machine(mut pipe, _) = link.line {
        let message = [vec![LAST], gravity_store::encode(&last)?].concat();
        timeout(TIMEOUT, pipe.send(&message)).await??;
        // Closing with unread packets would reset the connection and lose the message.
        let _ = timeout(PARTING, async {
            while let Ok(Some(_)) = pipe.receive().await {}
        })
        .await;
    }
    Ok(())
}
async fn attend_passed<A: Adapter>(
    link: &mut Link,
    pilot: Passing,
    app: &App<A>,
) -> Result<(String, Stream)> {
    let session = pilot.session;
    let mut stream = pilot
        .carried
        .stream(pilot.ahead.then(|| app.adapter.foresight()));
    let mut moved = pilot.moved;
    let mut place = if pilot.home {
        app.arrival(session.actor).await?
    } else {
        Place::Here(app.sky_here().ok_or(End::Late)?)
    };
    loop {
        match place {
            Place::There(machine, _) => return Ok((machine, stream)),
            Place::Here(region) => {
                place = visit(app, link, &session, &mut stream, &region, moved).await?;
            }
        }
        ensure!(pilot.follows, End::Moved);
        moved = true;
        stream.restart();
    }
}
