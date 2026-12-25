//! How fast the clock of a region runs. Only the measured time of its passes decides,
//! commits included: no count of ships or players, and no slowest speed.
use std::{collections::VecDeque, time::Duration};

/// A region is never later than this for want of computing time. Clients draw it that
/// far in the past, so they see it run evenly.
const LATE: Duration = Duration::from_millis(100);
/// How much of the lateness the clock leaves alone while the region keeps up.
const MARGIN: Duration = Duration::from_millis(50);
/// The most that steps next to pauses can excuse.
const STEPS: Duration = Duration::from_millis(50);
/// So many passes are measured together.
const PASSES: usize = 8;

/// What the last passes of a writer took, for those who plan the regions.
#[derive(Clone, Copy, Default)]
pub(super) struct Work {
    pub load: Duration,
    pub slowest: Duration,
    /// Nothing more should enter.
    pub full: bool,
}
pub(super) struct Pace {
    /// How much of the lateness comes from pauses.
    pause: Duration,
    /// Time of the steps next to long pauses, at most [`STEPS`]. They delay the world
    /// too, but only for as long as it takes to catch up.
    steps: Duration,
    tick: Duration,
    /// The time from one tick to the next, in seconds.
    period: f64,
    recent: VecDeque<f64>,
    /// Time given to slow steps since the last report.
    pub given: Duration,
    /// The last tick that needed more time, while the world is slow.
    slow: Option<u64>,
}
impl Pace {
    pub fn new(hz: u32) -> Self {
        // A tick is one microsecond longer now and then. This is their mean.
        let tick = Duration::from_secs(1) / hz;
        Self {
            pause: Duration::ZERO,
            steps: Duration::ZERO,
            tick,
            period: tick.as_secs_f64(),
            recent: VecDeque::new(),
            given: Duration::ZERO,
            slow: None,
        }
    }
    /// How fast the clock runs, where 1 is real time.
    pub fn rate(&self) -> f64 {
        self.tick.as_secs_f64() / self.period
    }
    /// Another arrival could take a pass near the time after which pilots are dropped.
    pub fn is_full(&self) -> bool {
        self.load() * 2. > super::TIMEOUT.as_secs_f64()
    }
    pub fn work(&self) -> Work {
        let slowest = self.recent.iter().copied().fold(0., f64::max);
        Work {
            load: Duration::from_secs_f64(self.load().max(0.)),
            slowest: Duration::from_secs_f64(slowest),
            full: self.is_full(),
        }
    }
    /// The time that a pass of the loop needs now. One odd pass is no load.
    fn load(&self) -> f64 {
        let most = self.recent.iter().copied().fold(0., f64::max);
        let others = self.recent.len().saturating_sub(1).max(1);
        (self.recent.iter().sum::<f64>() - most) / others as f64
    }
    /// Account for one pass of the loop, of which `step` was simulation. A pass that was
    /// done before the next tick was `late` for no other reason than a pause of the host.
    pub fn passed(&mut self, pass: Duration, step: Duration, late: Option<Duration>) {
        self.recent.push_back(pass.as_secs_f64());
        if self.recent.len() > PASSES {
            self.recent.pop_front();
        }
        if let Some(late) = late {
            return self.only_paused(late);
        }
        let rest = pass.saturating_sub(step);
        if rest > self.tick {
            self.pause += rest - self.tick;
            self.steps = (self.steps + step.min(self.tick)).min(STEPS);
            return;
        }
        // A world that keeps up works a pause off in the time its steps leave. If they
        // leave less than a tenth of a tick, or it is slow already, they are the reason
        // that it stays late. Otherwise short pauses would add up until it stops.
        let caught_up = if self.slow.is_some() {
            self.tick - rest
        } else {
            self.tick.saturating_sub(pass).max(self.tick / 10)
        };
        let left = caught_up.saturating_sub(self.pause);
        self.pause = self.pause.saturating_sub(caught_up);
        self.steps = self.steps.saturating_sub(left);
    }
    /// The world is `late` for no other reason than a pause, or not late at all.
    pub fn only_paused(&mut self, late: Duration) {
        self.pause = late;
        self.steps = Duration::ZERO;
    }
    /// How far to move the clock, given how late the next tick is. It follows the load
    /// quickly down and slowly up, and steers to [`MARGIN`] of lateness over the next
    /// passes. That much work waiting keeps the processor busy when passes are uneven.
    pub fn give(&mut self, behind: Duration) -> Duration {
        let tick = self.tick.as_secs_f64();
        let excused = self.pause + self.steps;
        // The next tick is due one tick after the last. A slow clock moves it by this much
        // anyway, so that part is no lateness. Below zero the clock is slower than needed.
        let planned = self.period - tick;
        let late = behind.as_secs_f64() - planned - MARGIN.as_secs_f64();
        let over = late.min((late - excused.as_secs_f64()).max(0.));
        let load = self.load();
        let want = if load > tick || over > 0. {
            tick.max(load + over / PASSES as f64)
        } else {
            tick
        };
        let follow = if want > self.period { 0.5 } else { 0.15 };
        self.period += (want - self.period) * follow;
        if self.period < tick * 1.005 {
            self.period = tick;
        }
        // One step can be far longer than those before it.
        let hard = behind.saturating_sub((excused + self.tick).max(LATE));
        let more = Duration::from_secs_f64(self.period - tick).max(hard);
        self.given += more;
        // Lateness that the clock has given away needs no excuse any more. Otherwise a
        // slow database would excuse any delay after it.
        self.pause = self.pause.min(behind.saturating_sub(more));
        more
    }
    /// True when the world becomes slow, and false when it has kept up for a second.
    pub fn changed(&mut self, tick: u64, hz: u32, more: Duration) -> Option<bool> {
        if !more.is_zero() {
            return self.slow.replace(tick).is_none().then_some(true);
        }
        let since = self.slow?;
        (tick.saturating_sub(since) >= u64::from(hz)).then(|| {
            self.slow = None;
            false
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const TICK: Duration = Duration::from_micros(16_667);
    fn ms(n: u64) -> Duration {
        Duration::from_millis(n)
    }
    struct Ran {
        worst: Duration,
        last: Duration,
        given: Duration,
        rate: f64,
    }
    /// Runs `ticks` passes. `pause` is the extra time the database takes in each.
    fn run(ticks: u32, step: Duration, rest: Duration, pause: fn(u32) -> u64) -> Ran {
        let mut pace = Pace::new(60);
        let (mut behind, mut worst) = <(Duration, Duration)>::default();
        for n in 1..=ticks {
            let more = pace.give(behind);
            pace.changed(n.into(), 60, more);
            // The clock can move past now. The world then waits.
            behind = behind.saturating_sub(more);
            worst = worst.max(behind);
            let pass = step + rest + ms(pause(n));
            behind = (behind + pass).saturating_sub(TICK);
            pace.passed(pass, step, behind.is_zero().then_some(behind));
        }
        Ran {
            worst,
            last: behind,
            given: pace.given,
            rate: pace.rate(),
        }
    }
    #[test]
    fn the_clock_follows_the_measured_time_of_a_pass() {
        // 3 ms of each pass are the commit. What fits in a tick costs no speed at all.
        for step in [1, 8, 12, 13] {
            let ran = run(2_000, ms(step), ms(3), |_| 0);
            assert_eq!((ran.given, ran.rate), (Duration::ZERO, 1.), "{step} ms");
        }
        for step in [14, 17, 30, 97, 397, 2_997] {
            let ran = run(2_000, ms(step), ms(3), |_| 0);
            let fits = 1_000. / 60. / (step + 3) as f64;
            assert!(
                (ran.rate / fits - 1.).abs() < 0.03,
                "{step} ms: {}",
                ran.rate
            );
            assert!(ran.worst <= LATE, "{step} ms: {:?}", ran.worst);
        }
    }
    #[test]
    fn a_slow_database_slows_a_world_and_does_not_stop_it() {
        let ran = run(2_000, ms(4), ms(30), |_| 0);
        assert!((ran.rate - 0.49).abs() < 0.02, "{}", ran.rate);
        assert!(ran.worst < ms(150), "{:?}", ran.worst);
        let often: [fn(u32) -> u64; 4] = [
            |n| if n % 2 == 0 { 20 } else { 0 },
            |n| if n % 5 < 2 { 20 } else { 0 },
            |n| if n % 5 == 0 { 40 } else { 0 },
            |n| if n % 20 == 0 { 40 } else { 0 },
        ];
        for step in [12, 14, 20, 50] {
            for (kind, pause) in often.into_iter().enumerate() {
                let worst = run(20_000, ms(step), ms(3), pause).worst;
                assert!(worst < ms(150), "{step} ms, {kind}: {worst:?}");
            }
        }
    }
    #[test]
    fn a_database_that_was_slow_excuses_nothing_later() {
        // Without a bound, 1,000 slow commits would excuse 13 s of lateness.
        let mut pace = Pace::new(60);
        let mut behind = Duration::ZERO;
        let mut worst = Duration::ZERO;
        for n in 0..2_000 {
            let (step, rest) = if n < 1_000 { (4, 30) } else { (60 + n % 40, 3) };
            let more = pace.give(behind);
            behind = behind.saturating_sub(more);
            worst = worst.max(behind);
            behind = (behind + ms(step + rest)).saturating_sub(TICK);
            pace.passed(ms(step + rest), ms(step), None);
        }
        assert!(worst < ms(150), "{worst:?}");
    }
    #[test]
    fn uneven_steps_cost_no_more_speed_than_their_mean() {
        // From half to one and a half times the mean, in no order. A long pass is longer
        // than all the lateness allowed, so after some of them the writer has to wait.
        for (mean, least) in [(30u64, 0.99), (100, 0.96), (300, 0.93)] {
            let mut pace = Pace::new(60);
            let (mut behind, mut spent) = <(Duration, Duration)>::default();
            for n in 0..6_000u64 {
                let more = pace.give(behind);
                behind = behind.saturating_sub(more);
                let odd = (n * 7_919 + n * n * 104_729) % 1_000;
                let pass = Duration::from_micros(mean * (500 + odd));
                spent += pass;
                behind = (behind + pass).saturating_sub(TICK);
                pace.passed(pass, pass - ms(3), behind.is_zero().then_some(behind));
            }
            let busy = spent.as_secs_f64() / (TICK * 6_000 + pace.given).as_secs_f64();
            assert!(busy > least, "{mean} ms: busy for {busy:.3} of the time");
        }
    }
    #[test]
    fn a_pause_of_a_world_that_keeps_up_costs_no_speed() {
        for step in [1, 8, 12] {
            let pause = |n| if n % 1_000 == 100 { 450 } else { 0 };
            let ran = run(5_000, ms(step), ms(3), pause);
            assert!(ran.worst > ms(430), "{step} ms: {:?}", ran.worst);
            assert_eq!((ran.last, ran.given), Default::default(), "{step} ms");
        }
    }
    #[test]
    fn a_long_pause_still_counts_as_lag() {
        // Also while steps are slow.
        let long = |n| if n == 300 { 700 } else { 0 };
        for step in [4, 20] {
            assert!(run(400, ms(step), ms(3), long).worst >= ms(500));
        }
    }
    #[test]
    fn normal_speed_returns_soon_after_a_fight() {
        let mut pace = Pace::new(60);
        for _ in 0..100 {
            pace.give(Duration::ZERO);
            pace.passed(ms(200), ms(197), None);
        }
        assert!(pace.rate() < 0.1);
        for _ in 0..60 {
            pace.give(Duration::ZERO);
            pace.passed(ms(5), ms(2), Some(Duration::ZERO));
        }
        assert_eq!(pace.rate(), 1.);
    }
    #[test]
    fn being_slow_is_said_once_and_taken_back_once() {
        let mut pace = Pace::new(60);
        let said: Vec<_> = (0..200)
            .filter_map(|t| {
                let more = if (20..60).contains(&t) { ms(1) } else { ms(0) };
                pace.changed(t, 60, more).map(|slow| (t, slow))
            })
            .collect();
        assert_eq!(said, [(20, true), (119, false)]);
    }
}
