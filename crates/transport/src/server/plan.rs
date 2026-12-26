//! Asks the world's planner a few times per second which entities need a clock of their
//! own, and gives the orders. It reads published states only, so no writer waits for it.
use super::*;
use crate::Place;
use tracing::{debug, warn};

/// The time between the starts of two plans, if the orders of the first take less.
const EVERY: Duration = Duration::from_millis(250);

/// Plans until this is dropped.
pub(super) struct Planning {
    _exit: oneshot::Sender<()>,
}
pub(super) fn spawn<M: Model + Send + Sync>(
    planner: Box<dyn Planner<M>>,
    open: watch::Receiver<Open<M>>,
    control: Control,
    stats: Arc<Counters>,
) -> Result<Planning> {
    let rt = tokio::runtime::Handle::current();
    let (exit, exits) = oneshot::channel();
    std::thread::Builder::new()
        .name("gravity-planner".into())
        .spawn(move || {
            rt.block_on(async {
                tokio::select! {
                    _ = exits => {}
                    _ = run(planner, open, control, stats) => {}
                }
            })
        })?;
    Ok(Planning { _exit: exit })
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
