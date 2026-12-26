//! Asks the world's planner a few times per second which entities need a clock of their
//! own, and gives the orders. It reads published states only, so no writer waits for it.
use super::*;
use crate::Place;
use tracing::{debug, warn};

/// The time between the starts of two plans, if the orders of the first take less.
const EVERY: Duration = Duration::from_millis(250);

/// Plans until this is stopped or dropped.
pub(super) struct Planning {
    exit: oneshot::Sender<()>,
    thread: std::thread::JoinHandle<()>,
}
impl Planning {
    /// Waits for a plan in progress. The thread uses timers of the server's runtime, so
    /// it has to end before the runtime does.
    pub async fn stop(self) {
        drop(self.exit);
        let ended = tokio::task::spawn_blocking(|| self.thread.join()).await;
        if !matches!(ended, Ok(Ok(()))) {
            warn!("the planner of the regions had failed");
        }
    }
}
pub(super) fn spawn<M: Model + Send + Sync>(
    planner: Box<dyn Planner<M>>,
    open: watch::Receiver<Open<M>>,
    control: Control,
    stats: Arc<Counters>,
) -> Result<Planning> {
    let rt = tokio::runtime::Handle::current();
    let (exit, exits) = oneshot::channel();
    let thread = std::thread::Builder::new()
        .name("gravity-planner".into())
        .spawn(move || {
            rt.block_on(async {
                tokio::select! {
                    _ = exits => {}
                    _ = run(planner, open, control, stats) => {}
                }
            })
        })?;
    Ok(Planning { exit, thread })
}
async fn run<M: Model>(
    mut planner: Box<dyn Planner<M>>,
    open: watch::Receiver<Open<M>>,
    control: Control,
    stats: Arc<Counters>,
) {
    let mut took = EVERY;
    loop {
        let start = Instant::now();
        // The next plan comes after this, and its orders after two ticks of each region.
        let orders = {
            let regions = open.borrow().clone();
            let views: Vec<_> = regions.iter().map(|r| r.view.borrow().clone()).collect();
            let slowest = views.iter().map(|v| v.work.slowest).max();
            let ahead = took + slowest.unwrap_or_default() * 2 + Duration::from_secs(1);
            let places: Vec<_> = regions
                .iter()
                .zip(&views)
                .enumerate()
                .map(|(n, (region, view))| Place {
                    domain: &region.domain,
                    seen: view.seen(n == 0),
                    load: view.work.load,
                })
                .collect();
            planner.plan(&places, ahead)
        };
        let orders = orders.unwrap_or_else(|error| {
            stats.unmoved.add(1);
            warn!("no plan for the regions: {error:#}");
            vec![]
        });
        for order in orders {
            let done = match order.clone() {
                Move::Split { ids, into } => control.split(ids, into).await.map(|_| ()),
                Move::Merge { region, ids } => control.merge(&region, Some(ids)).await,
            };
            // Contact often comes first. The next plan sees that.
            match done {
                Ok(()) => debug!("{order:?}"),
                Err(error) => debug!("{order:?} not done: {error:#}"),
            }
        }
        sleep_until(start + EVERY).await;
        took = start.elapsed();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use gravity_authority::{Call, Domain, Emit, Op, Permit, Slot};
    use std::sync::mpsc;

    #[derive(Clone, serde::Serialize, serde::Deserialize)]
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
        fn neutral(_: &u8) -> bool {
            true
        }
        fn control(&mut self, _: Slot, _: Option<&u8>, _: &mut Emit) -> Result<bool, String> {
            Ok(true)
        }
    }
    /// Says when a plan starts and when it is done.
    struct Slow(mpsc::Sender<&'static str>);
    impl Planner<Empty> for Slow {
        fn plan(&mut self, _: &[Place<Empty>], _: Duration) -> Result<Vec<crate::Move>> {
            self.0.send("start")?;
            std::thread::sleep(Duration::from_millis(100));
            self.0.send("done")?;
            Ok(vec![])
        }
    }

    #[test]
    fn the_planner_ends_before_the_server_does() {
        let (tx, rx) = mpsc::channel();
        let rt = tokio::runtime::Runtime::new().unwrap();
        rt.block_on(async {
            let (_open, regions) = watch::channel(Open::<Empty>::default());
            let (control, _orders) = control();
            let planner = Box::new(Slow(tx));
            let planning = spawn(planner, regions, control, Arc::default()).unwrap();
            // In the middle of a plan, which nothing can interrupt.
            assert_eq!(rx.recv(), Ok("start"));
            planning.stop().await;
        });
        assert_eq!(rx.try_recv(), Ok("done"));
        assert_eq!(rx.try_recv(), Err(mpsc::TryRecvError::Disconnected));
    }
}
