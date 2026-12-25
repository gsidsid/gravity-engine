//! Keeps clients without a grant from using up the server. Every connection starts as a
//! visitor. Visitors share a fixed number of places and have a few seconds in all. When
//! the places are full, the one who has waited longest goes, so a pilot, who joins within
//! a few round trips, gets in during a flood. A visitor never takes a pilot's place.
use super::Count;
use axum::{
    extract::connect_info::Connected,
    serve::{IncomingStream, Listener},
};
use std::{
    collections::VecDeque,
    io,
    net::SocketAddr,
    pin::Pin,
    sync::{Arc, Mutex},
    task::{Context, Poll, Waker},
};
use tokio::{
    io::{AsyncRead, AsyncWrite, ReadBuf},
    net::{TcpListener, TcpStream},
    sync::{OwnedSemaphorePermit, Semaphore},
    time::{Duration, Sleep, sleep},
};

/// A flood keeps new pilots out if it opens this many connections in the round trip a
/// pilot needs to join: about 640 a second at 200 ms. The proxy has to stop that. With
/// 64 pilots this stays below 256 open files, the usual limit on a Mac.
pub(super) const VISITORS: usize = 128;
/// From the connection to an accepted grant. A plain request has to fit in it too.
pub(super) const PATIENCE: Duration = Duration::from_secs(5);

enum Standing {
    /// Woken when the visitor has to go.
    Visitor(Option<Waker>),
    Pilot,
    Evicted,
}
struct Lobby {
    /// Oldest first.
    visitors: Mutex<VecDeque<Arc<Mutex<Standing>>>>,
    places: usize,
    evicted: Count,
}
impl Lobby {
    fn enter(&self) -> Arc<Mutex<Standing>> {
        let standing = Arc::new(Mutex::new(Standing::Visitor(None)));
        let mut visitors = self.visitors.lock().unwrap();
        if visitors.len() >= self.places
            && let Some(oldest) = visitors.pop_front()
        {
            let before = std::mem::replace(&mut *oldest.lock().unwrap(), Standing::Evicted);
            if let Standing::Visitor(Some(waker)) = before {
                waker.wake();
            }
            self.evicted.add(1);
        }
        visitors.push_back(standing.clone());
        standing
    }
    fn leave(&self, standing: &Arc<Mutex<Standing>>) {
        let mut visitors = self.visitors.lock().unwrap();
        visitors.retain(|v| !Arc::ptr_eq(v, standing));
    }
}
/// Goes with a connection to the code that checks its grant.
#[derive(Clone)]
pub(super) struct Pass {
    lobby: Arc<Lobby>,
    standing: Arc<Mutex<Standing>>,
}
impl Pass {
    /// Makes the visitor a pilot. False if it was evicted first.
    pub(super) fn admit(&self) -> bool {
        self.lobby.leave(&self.standing);
        let mut standing = self.standing.lock().unwrap();
        if matches!(*standing, Standing::Evicted) {
            return false;
        }
        *standing = Standing::Pilot;
        true
    }
}
impl Connected<IncomingStream<'_, Gate>> for Pass {
    fn connect_info(stream: IncomingStream<'_, Gate>) -> Self {
        stream.io().pass.clone()
    }
}
/// What the operator sees of the gate.
#[derive(Clone)]
pub(super) struct Watch(Arc<Lobby>);
impl Watch {
    pub(super) fn visitors(&self) -> usize {
        self.0.visitors.lock().unwrap().len()
    }
    pub(super) fn evicted(&self) -> u64 {
        self.0.evicted.total()
    }
}
pub(super) struct Gate {
    listener: TcpListener,
    lobby: Arc<Lobby>,
    /// One for each open connection, so that their number has a limit whatever they do.
    open: Arc<Semaphore>,
    patience: Duration,
}
impl Gate {
    pub(super) fn new(
        listener: TcpListener,
        visitors: usize,
        pilots: usize,
        patience: Duration,
    ) -> Self {
        Self {
            listener,
            lobby: Arc::new(Lobby {
                visitors: Default::default(),
                places: visitors,
                evicted: Default::default(),
            }),
            open: Arc::new(Semaphore::new(visitors + pilots)),
            patience,
        }
    }
    pub(super) fn watch(&self) -> Watch {
        Watch(self.lobby.clone())
    }
}
impl Listener for Gate {
    type Io = Connection;
    type Addr = SocketAddr;
    async fn accept(&mut self) -> (Connection, SocketAddr) {
        let (stream, address) = Listener::accept(&mut self.listener).await;
        let pass = Pass {
            lobby: self.lobby.clone(),
            standing: self.lobby.enter(),
        };
        // At most waits for the connection that was just evicted to close.
        let open = self.open.clone().acquire_owned().await;
        let connection = Connection {
            stream,
            pass,
            limit: Some(Box::pin(sleep(self.patience))),
            _open: open.expect("nothing closes this semaphore"),
        };
        (connection, address)
    }
    fn local_addr(&self) -> io::Result<SocketAddr> {
        self.listener.local_addr()
    }
}
pub(super) struct Connection {
    stream: TcpStream,
    pass: Pass,
    /// Gone once the visitor is a pilot.
    limit: Option<Pin<Box<Sleep>>>,
    _open: OwnedSemaphorePermit,
}
impl Drop for Connection {
    fn drop(&mut self) {
        self.pass.lobby.leave(&self.pass.standing);
    }
}
impl Connection {
    /// Whether this connection may go on. Also arranges to be polled when it may not.
    fn allowed(&mut self, cx: &mut Context<'_>) -> io::Result<()> {
        let Some(limit) = &mut self.limit else {
            return Ok(());
        };
        match &mut *self.pass.standing.lock().unwrap() {
            Standing::Visitor(waker) => *waker = Some(cx.waker().clone()),
            Standing::Evicted => return Err(io::ErrorKind::ConnectionAborted.into()),
            Standing::Pilot => {
                self.limit = None;
                return Ok(());
            }
        }
        match limit.as_mut().poll(cx) {
            Poll::Ready(()) => Err(io::ErrorKind::TimedOut.into()),
            Poll::Pending => Ok(()),
        }
    }
}
impl AsyncRead for Connection {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<io::Result<()>> {
        self.allowed(cx)?;
        Pin::new(&mut self.stream).poll_read(cx, buf)
    }
}
impl AsyncWrite for Connection {
    fn poll_write(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &[u8],
    ) -> Poll<io::Result<usize>> {
        self.allowed(cx)?;
        Pin::new(&mut self.stream).poll_write(cx, buf)
    }
    fn poll_write_vectored(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        bufs: &[io::IoSlice<'_>],
    ) -> Poll<io::Result<usize>> {
        self.allowed(cx)?;
        Pin::new(&mut self.stream).poll_write_vectored(cx, bufs)
    }
    fn is_write_vectored(&self) -> bool {
        self.stream.is_write_vectored()
    }
    fn poll_flush(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.stream).poll_flush(cx)
    }
    fn poll_shutdown(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.stream).poll_shutdown(cx)
    }
}

#[cfg(test)]
mod tests {
    use super::{super::end::PARTING, *};
    use tokio::{io::AsyncReadExt, time::timeout};

    async fn gate(visitors: usize, pilots: usize, patience: Duration) -> (Gate, SocketAddr) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        (Gate::new(listener, visitors, pilots, patience), address)
    }
    /// How a read ends that gets no data.
    async fn end(connection: &mut Connection) -> io::ErrorKind {
        connection.read_u8().await.unwrap_err().kind()
    }
    const LONG: Duration = Duration::from_secs(60);

    #[tokio::test]
    async fn the_oldest_visitor_makes_room_and_pilots_stay() {
        let (mut gate, address) = gate(2, 1, LONG).await;
        let mut clients = vec![];
        let mut inside = vec![];
        for _ in 0..3 {
            clients.push(TcpStream::connect(address).await.unwrap());
            inside.push(gate.accept().await.0);
            if inside.len() == 1 {
                assert!(inside[0].pass.admit());
            }
        }
        let (pilot, visitors) = inside.split_at_mut(1);
        assert_eq!((gate.watch().visitors(), gate.watch().evicted()), (2, 0));
        // Everything is taken. The next one only gets in when the oldest visitor is gone.
        clients.push(TcpStream::connect(address).await.unwrap());
        assert!(timeout(PARTING, gate.accept()).await.is_err());
        assert_eq!(
            end(&mut visitors[0]).await,
            io::ErrorKind::ConnectionAborted
        );
        assert!(!visitors[0].pass.admit());
        for quiet in [&mut pilot[0], &mut visitors[1]] {
            assert!(
                timeout(Duration::from_millis(20), end(quiet))
                    .await
                    .is_err()
            );
        }
        assert_eq!((gate.watch().visitors(), gate.watch().evicted()), (2, 1));
    }
    #[tokio::test]
    async fn eviction_wakes_a_visitor_that_waits_for_input() {
        let (mut gate, address) = gate(1, 1, LONG).await;
        let _first = TcpStream::connect(address).await.unwrap();
        let mut waiting = gate.accept().await.0;
        let waiting = tokio::spawn(async move { end(&mut waiting).await });
        tokio::task::yield_now().await;
        let _second = TcpStream::connect(address).await.unwrap();
        let _next = timeout(PARTING, gate.accept()).await.expect("no room");
        assert_eq!(waiting.await.unwrap(), io::ErrorKind::ConnectionAborted);
    }
    #[tokio::test]
    async fn only_a_pilot_may_stay_longer() {
        let (mut gate, address) = gate(2, 1, Duration::from_millis(100)).await;
        let _clients = [
            TcpStream::connect(address).await.unwrap(),
            TcpStream::connect(address).await.unwrap(),
        ];
        let mut pilot = gate.accept().await.0;
        let mut visitor = gate.accept().await.0;
        assert!(pilot.pass.admit());
        assert_eq!(end(&mut visitor).await, io::ErrorKind::TimedOut);
        assert!(timeout(PARTING, end(&mut pilot)).await.is_err());
        drop(visitor);
        assert_eq!(gate.watch().visitors(), 0);
    }
}
