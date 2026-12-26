//! Health, readiness and metrics for whoever runs the server. It has its own listener,
//! so a proxy for pilots never exposes it. Every value covers the whole process, and no
//! line names a pilot, a world or a credential. The only labels are a fixed reason and
//! the number of a region in the order in which they opened, where 0 is the sky.
use super::*;
use std::fmt::Write;

/// The writer normally publishes every third tick. Silence this long means it is stuck.
const STALE: Duration = TIMEOUT;
/// Silence after which only a restart is likely to help.
const DEAD: Duration = Duration::from_secs(30);

#[derive(Clone, Copy, Debug)]
struct Pulse {
    /// When the last committed view came, or when the server started if none has.
    at: Instant,
    /// The time the writer may take between two views at its tick rate.
    pace: Duration,
    committed: bool,
    stopping: bool,
    stopped: bool,
}
impl Pulse {
    fn ready(&self) -> Result<(), &'static str> {
        if self.stopping || self.stopped {
            Err("stopping")
        } else if !self.committed {
            Err("no committed view yet")
        } else if self.at.elapsed() > STALE.max(self.pace) {
            Err("no recent commit")
        } else {
            Ok(())
        }
    }
    /// A stop may take a while to deliver events, and must not be cut short.
    fn alive(&self) -> bool {
        self.stopping || self.at.elapsed() <= DEAD.max(self.pace)
    }
}
pub(super) struct Operator<A: Adapter> {
    app: Arc<App<A>>,
    gate: gate::Watch,
    started: Instant,
    pulse: Mutex<Pulse>,
}
/// Closes the operator listener when the server is done, not before.
pub(super) struct Running(tokio::task::JoinHandle<()>);
impl Drop for Running {
    fn drop(&mut self) {
        self.0.abort();
    }
}
impl<A: Adapter> Operator<A> {
    pub(super) fn new(app: Arc<App<A>>, gate: gate::Watch) -> Arc<Self> {
        let started = Instant::now();
        let hz = app.view.borrow().state.hz.max(1);
        Arc::new(Self {
            app,
            gate,
            started,
            pulse: Mutex::new(Pulse {
                at: started,
                pace: Duration::from_secs(6) / hz,
                committed: false,
                stopping: false,
                stopped: false,
            }),
        })
    }
    fn pulse(&self) -> Pulse {
        *self.pulse.lock().unwrap()
    }
    /// From here on the server takes no new work, so nothing should be routed to it.
    pub(super) fn stopping(&self) {
        self.pulse.lock().unwrap().stopping = true;
    }
    async fn follow(&self) {
        // The opening view was read back, not committed by this writer. It does not count.
        let mut view = self.app.view.clone();
        while view.changed().await.is_ok() {
            let mut pulse = self.pulse.lock().unwrap();
            pulse.at = Instant::now();
            pulse.committed = true;
        }
        self.pulse.lock().unwrap().stopped = true;
    }
    pub(super) fn serve(self: Arc<Self>, listener: TcpListener) -> Running {
        let router = Router::new()
            .route("/healthz", get(health::<A>))
            .route("/readyz", get(ready::<A>))
            .route("/metrics", get(metrics::<A>))
            .with_state(self.clone());
        Running(tokio::spawn(async move {
            let (_, served) = tokio::join!(self.follow(), axum::serve(listener, router));
            if let Err(error) = served {
                tracing::error!("operator listener: {error}");
            }
        }))
    }
    fn report(&self) -> String {
        let pulse = self.pulse();
        let view = self.app.view.borrow().clone();
        let (stats, settings) = (&self.app.stats, &self.app.settings);
        let mut out = String::new();
        let mut put = |name: &str, kind: &str, help: &str, value: f64| {
            // Writing to a string cannot fail.
            let _ = writeln!(
                out,
                "# HELP gravity_{name} {help}\n# TYPE gravity_{name} {kind}\ngravity_{name} {value}"
            );
        };
        let queue = self.app.tx.max_capacity();
        let sockets = settings.max_sessions - self.app.capacity.available_permits();
        for (name, help, value) in [
            (
                "ready",
                "1 while the server takes pilots.",
                f64::from(pulse.ready().is_ok()),
            ),
            (
                "uptime_seconds",
                "Time since the server started.",
                self.started.elapsed().as_secs_f64(),
            ),
            (
                "commit_age_seconds",
                "Time since the last committed view.",
                pulse.at.elapsed().as_secs_f64(),
            ),
            (
                "tick",
                "Tick of the last committed view.",
                view.state.tick as f64,
            ),
            (
                "simulation_seconds",
                "Simulated time since the epoch.",
                view.state.now.saturating_sub(view.state.epoch_us) as f64 / 1e6,
            ),
            (
                "sessions",
                "Pilots with a session.",
                view.sessions.len() as f64,
            ),
            (
                "leases",
                "Controls held by a session.",
                view.state.leases.len() as f64,
            ),
            (
                "sockets",
                "Open pilot sockets with an accepted grant.",
                sockets as f64,
            ),
            (
                "sockets_limit",
                "Most pilot sockets allowed.",
                settings.max_sessions as f64,
            ),
            (
                "visitors",
                "Open connections without an accepted grant.",
                self.gate.visitors() as f64,
            ),
            (
                "visitors_limit",
                "Most such connections allowed.",
                gate::VISITORS as f64,
            ),
            (
                "queue_depth",
                "Messages waiting for the writer.",
                (queue - self.app.tx.capacity()) as f64,
            ),
            ("queue_limit", "Most messages that can wait.", queue as f64),
            (
                "pending_bytes_peak",
                "Most unacknowledged bytes one pilot has had.",
                stats.peak_pending.total() as f64,
            ),
        ] {
            put(name, "gauge", help, value);
        }
        for (name, help, count) in [
            ("sent_bytes_total", "Bytes sent to pilots.", &stats.bytes),
            ("frames_total", "Views sent to pilots.", &stats.frames),
            ("keyframes_total", "Views sent whole.", &stats.keys),
            ("events_total", "Events sent to pilots.", &stats.sent_events),
            (
                "event_bytes_total",
                "Bytes of events sent.",
                &stats.event_bytes,
            ),
            (
                "omitted_views_total",
                "Views skipped for slow pilots.",
                &stats.omitted,
            ),
            (
                "region_splits_total",
                "Groups that got a clock of their own.",
                &stats.splits,
            ),
            (
                "region_merges_total",
                "Groups that returned to the time of the universe.",
                &stats.merges,
            ),
            (
                "region_unmoved_total",
                "Groups that could not change regions when asked to, mostly for contact.",
                &stats.unmoved,
            ),
            ("joins_total", "Sessions joined.", &stats.joins),
            ("closed_total", "Sockets closed.", &stats.closed),
            (
                "queue_rejected_total",
                "Messages refused by a full queue.",
                &stats.rejected,
            ),
            (
                "refused_total",
                "Grants and sockets refused.",
                &stats.refused,
            ),
        ] {
            put(name, "counter", help, count.total() as f64);
        }
        let evicted = self.gate.evicted() as f64;
        let help = "Connections without a grant dropped to make room.";
        put("evicted_total", "counter", help, evicted);
        out += "# HELP gravity_region_speed Speed of each open region, 1 is real time.\n\
                # TYPE gravity_region_speed gauge\n";
        for (n, region) in self.app.regions.borrow().iter().enumerate() {
            let rate = region.view.borrow().rate;
            let _ = writeln!(out, "gravity_region_speed{{region=\"{n}\"}} {rate}");
        }
        out += "# HELP gravity_ended_total Connections ended, by reason.\n\
                # TYPE gravity_ended_total counter\n";
        for (end, count) in End::ALL.iter().zip(&stats.ends) {
            let _ = writeln!(
                out,
                "gravity_ended_total{{reason=\"{end}\"}} {}",
                count.total()
            );
        }
        out
    }
}
fn answer(status: StatusCode, text: String) -> Response {
    (status, [(header::CACHE_CONTROL, "no-store")], text).into_response()
}
async fn health<A: Adapter>(State(operator): State<Arc<Operator<A>>>) -> Response {
    if operator.pulse().alive() {
        answer(StatusCode::OK, "ok\n".into())
    } else {
        answer(StatusCode::SERVICE_UNAVAILABLE, "writer is stuck\n".into())
    }
}
async fn ready<A: Adapter>(State(operator): State<Arc<Operator<A>>>) -> Response {
    match operator.pulse().ready() {
        Ok(()) => answer(StatusCode::OK, "ready\n".into()),
        Err(reason) => answer(StatusCode::SERVICE_UNAVAILABLE, format!("{reason}\n")),
    }
}
async fn metrics<A: Adapter>(State(operator): State<Arc<Operator<A>>>) -> Response {
    let mut response = answer(StatusCode::OK, operator.report());
    let kind = header::HeaderValue::from_static("text/plain; version=0.0.4; charset=utf-8");
    response.headers_mut().insert(header::CONTENT_TYPE, kind);
    response
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pulse(silent_s: u64, committed: bool) -> Pulse {
        Pulse {
            at: Instant::now() - Duration::from_secs(silent_s),
            pace: Duration::from_millis(100),
            committed,
            stopping: false,
            stopped: false,
        }
    }
    #[tokio::test]
    async fn readiness_needs_a_recent_commit_and_a_running_writer() {
        assert_eq!(pulse(0, false).ready(), Err("no committed view yet"));
        assert_eq!(pulse(0, true).ready(), Ok(()));
        assert_eq!(pulse(3, true).ready(), Err("no recent commit"));
        for (stopping, stopped) in [(true, false), (false, true)] {
            let ended = Pulse {
                stopping,
                stopped,
                ..pulse(0, true)
            };
            assert_eq!(ended.ready(), Err("stopping"));
        }
        // A world of one tick in two seconds publishes every six.
        let slow = Pulse {
            pace: Duration::from_secs(12),
            ..pulse(6, true)
        };
        assert_eq!(slow.ready(), Ok(()));
    }
    #[tokio::test]
    async fn health_fails_only_when_a_restart_could_help() {
        assert!(pulse(3, true).alive() && pulse(29, false).alive());
        assert!(!pulse(31, true).alive() && !pulse(31, false).alive());
        let draining = Pulse {
            stopping: true,
            ..pulse(100, true)
        };
        assert!(draining.alive());
    }
    #[derive(Clone, serde::Serialize, serde::Deserialize)]
    struct Still;
    impl Model for Still {
        type Action = u8;
        type Control = u8;
        fn validate(&self, _: i64) -> Result<(), String> {
            Ok(())
        }
        fn permit(
            &self,
            _: Actor,
            _: Slot,
            _: &gravity_authority::Op<u8>,
        ) -> Option<gravity_authority::Permit> {
            None
        }
        fn arrive(&mut self, _: i64, _: &mut gravity_authority::Emit) -> Result<(), String> {
            Ok(())
        }
        fn apply(
            &mut self,
            _: gravity_authority::Call<u8>,
            _: &u8,
            _: &mut gravity_authority::Emit,
        ) -> Result<&'static str, String> {
            Ok("DONE")
        }
        fn neutral(value: &u8) -> bool {
            *value == 0
        }
        fn control(
            &mut self,
            _: Slot,
            _: Option<&u8>,
            _: &mut gravity_authority::Emit,
        ) -> Result<bool, String> {
            Ok(true)
        }
    }
    impl Adapter for Still {
        type Simulation = Self;
        type Outline = ();
        fn features(&self) -> &[&str] {
            &[]
        }
        fn rules(&self) -> &str {
            "still"
        }
        fn content(&self) -> &str {
            "none"
        }
        fn action(&self, _: &wire::Payload) -> anyhow::Result<u8> {
            Ok(0)
        }
        fn control(&self, _: &wire::Payload) -> anyhow::Result<u8> {
            Ok(0)
        }
        fn project(&self, _: &Domain<Self>, _: Actor) -> anyhow::Result<Sections> {
            Ok(Default::default())
        }
    }
    fn view(tick: u64) -> Arc<View<Still>> {
        let mut state = Domain::new(0, 60, Still).unwrap();
        state.tick = tick;
        Arc::new(View {
            state,
            history: Default::default(),
            sessions: [(7, "private-session".into())].into(),
            fence: 1,
            universe_us: 0,
            rate: 1.,
            work: Default::default(),
        })
    }
    async fn ask(port: u16, path: &str) -> (u16, String) {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let mut socket = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .unwrap();
        let request = format!("GET {path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n");
        socket.write_all(request.as_bytes()).await.unwrap();
        let mut reply = String::new();
        socket.read_to_string(&mut reply).await.unwrap();
        let (head, body) = reply.split_once("\r\n\r\n").unwrap();
        (head[9..12].parse().unwrap(), body.into())
    }
    /// The endpoints from the opening view to the end of the writer, which this test plays.
    #[tokio::test]
    async fn the_endpoints_follow_the_writer() {
        let (publish, seen) = watch::channel(view(500));
        let (tx, _rx) = mpsc::channel(8);
        let app = Arc::new(App {
            adapter: Still,
            settings: Settings {
                keys: [(7, "private-key".into())].into(),
                ..Default::default()
            },
            universe: "private-world".into(),
            domain: "private-domain".into(),
            grants: Default::default(),
            capacity: Arc::new(Semaphore::new(64)),
            tx,
            view: seen,
            regions: watch::channel(Default::default()).1,
            entered: watch::channel(0).1,
            outlines: Default::default(),
            peers: None,
            holding: None,
            time: Arc::new(Time::new(Instant::now(), 0)),
            passing: Default::default(),
            stats: Default::default(),
        });
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let pilots = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let gate = gate::Gate::new(pilots, 1, 1, gate::PATIENCE).watch();
        let operator = Operator::new(app, gate);
        let running = operator.clone().serve(listener);

        // A world read back at tick 500 is not a commit by this writer.
        let waiting = (503, "no committed view yet\n".to_string());
        assert_eq!(ask(port, "/readyz").await, waiting);
        assert_eq!(ask(port, "/healthz").await.0, 200);
        assert!(
            ask(port, "/metrics")
                .await
                .1
                .contains("\ngravity_ready 0\n")
        );

        publish.send_replace(view(503));
        while ask(port, "/readyz").await.0 != 200 {
            tokio::task::yield_now().await;
        }
        let (status, text) = ask(port, "/metrics").await;
        assert_eq!(status, 200);
        for line in ["gravity_ready 1", "gravity_tick 503", "gravity_sessions 1"] {
            assert!(text.lines().any(|l| l == line), "{line} in {text}");
        }
        assert!(!text.contains("private"), "{text}");
        let labels: Vec<_> = text.split('{').skip(1).collect();
        assert_eq!(labels.len(), End::ALL.len());
        for (label, end) in labels.iter().zip(End::ALL) {
            assert!(
                label.starts_with(&format!("reason=\"{end}\"}} 0\n")),
                "{label}"
            );
        }
        assert_eq!(ask(port, "/grant/1").await.0, 404);

        // The writer ends on its own, for example at a stop tick or on an error.
        drop(publish);
        while ask(port, "/readyz").await.0 == 200 {
            tokio::task::yield_now().await;
        }
        assert_eq!(ask(port, "/readyz").await, (503, "stopping\n".into()));
        drop(running);
    }
    #[test]
    fn a_report_that_clears_the_interval_leaves_the_total() {
        let count = Count::default();
        count.add(3);
        assert_eq!(count.swap(0, Ordering::Relaxed), 3);
        count.add(4);
        assert_eq!((count.load(Ordering::Relaxed), count.total()), (4, 7));
        count.peak(5);
        count.peak(2);
        assert_eq!(count.total(), 7);
    }
}
