//! Asks the world's planner a few times per second which entities need a clock of their
//! own, and gives the orders. It reads published states only, so no writer waits for it.
use super::*;
use tracing::{debug, warn};

/// The time between the starts of two plans, if the orders of the first take less.
const EVERY: Duration = Duration::from_millis(250);
/// Passes in the mean, and passes among which the slowest is found.
const MEAN: usize = 8;
const LONG: usize = 60;

/// The time that the last passes of a writer took, commits included.
#[derive(Clone, Default)]
pub(super) struct Work(VecDeque<Duration>);
impl Work {
    pub fn add(&mut self, pass: Duration) {
        self.0.push_back(pass);
        if self.0.len() > LONG {
            self.0.pop_front();
        }
    }
    fn mean(&self) -> Duration {
        let last = self.0.iter().rev().take(MEAN);
        let n = last.len().max(1) as u32;
        last.sum::<Duration>() / n
    }
    fn slowest(&self) -> Duration {
        self.0.iter().max().copied().unwrap_or_default()
    }
}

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
            let slowest = views.iter().map(|v| v.work.slowest()).max();
            let ahead = took + slowest.unwrap_or_default() * 2 + Duration::from_secs(1);
            let places: Vec<_> = regions
                .iter()
                .zip(&views)
                .enumerate()
                .map(|(n, (region, view))| Place {
                    domain: &region.domain,
                    seen: view.seen(n == 0),
                    load: view.work.mean(),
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
    #[test]
    fn the_load_is_that_of_the_last_passes() {
        let ms = Duration::from_millis;
        let mut work = Work::default();
        assert_eq!((work.mean(), work.slowest()), (ms(0), ms(0)));
        work.add(ms(90));
        assert_eq!(work.mean(), ms(90));
        (0..8).for_each(|_| work.add(ms(10)));
        assert_eq!((work.mean(), work.slowest()), (ms(10), ms(90)));
        (0..60).for_each(|_| work.add(ms(20)));
        assert_eq!((work.mean(), work.slowest()), (ms(20), ms(20)));
    }
}
