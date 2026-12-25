//! When to leave, and when to arrive. A bounded grid of departure and arrival times
//! between two measured, coasting bodies around one primary. Each cell is a pair of
//! instantaneous velocity changes joined by a conic with less than one revolution.
//! The answer is a seed for a finite burn planner. It authorizes nothing.
use crate::{Decision, Job, fleet::Context};
use gravity_dynamics::{Body, basis, coast};
use gravity_fleet::Observation;
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use ricemath_orbit::{Direction, lambert};
use serde::{Deserialize, Serialize};

/// `gravity_dynamics::coast` accepts at most a week, so longer coasts are chained.
const LEG_US: i64 = 604_800_000_000;
pub const MAX_COAST_US: i64 = 64 * LEG_US;
pub const MAX_CELLS: usize = 65_536;
/// Most transfers tried while refining one window.
pub const MAX_REFINE: u32 = 600;
/// Largest accepted gap between the target and the propagated arrival, as a
/// fraction of the target's distance from the primary.
pub const MISS: f64 = 1e-8;

/// A measured state in the primary's inertial frame. The body is assumed to coast.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fix {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub r_m: Vec3,
    pub v_m_s: Vec3,
}
impl Fix {
    fn at(&self, mu: f64, at_us: i64) -> Result<Fix, Reason> {
        let (r, v) =
            drift(mu, self.r_m, self.v_m_s, at_us - self.at_us).map_err(|_| Reason::NoSolution)?;
        Ok(Fix {
            at_us,
            r_m: r,
            v_m_s: v,
        })
    }
    fn body(&self) -> Body {
        Body {
            r_m: self.r_m,
            v_m_s: self.v_m_s,
            mass_kg: 1.,
        }
    }
    /// Smallest distance to the primary's center on the coast from here to `end`.
    fn lowest(&self, mu: f64, end: &Fix) -> Option<f64> {
        let (n1, n2) = (self.r_m.norm(), end.r_m.norm());
        let (out1, out2) = (
            self.r_m.dot(&self.v_m_s) >= 0.,
            end.r_m.dot(&end.v_m_s) >= 0.,
        );
        // Below one revolution, these are the paths that include periapsis.
        let turns = match (out1, out2) {
            (false, true) => true,
            (true, false) => false,
            (true, true) => n2 < n1,
            (false, false) => n2 > n1,
        };
        // 1/a is zero or less on an open path, which never comes around again.
        let inverse = 2. / n1 - self.v_m_s.norm_squared() / mu;
        let seconds = (end.at_us - self.at_us) as f64 / 1e6;
        let around =
            inverse > 0. && seconds * (mu * inverse.powi(3)).sqrt() >= std::f64::consts::TAU;
        let ends = n1.min(n2);
        if turns || around {
            Some(basis(&self.body(), mu)?.periapsis_m.min(ends))
        } else {
            Some(ends)
        }
    }
}
fn legs(us: i64) -> u32 {
    ((us - 1).max(0) / LEG_US + 1) as u32
}
fn drift(mu: f64, r: Vec3, v: Vec3, mut us: i64) -> Result<(Vec3, Vec3), String> {
    let (mut r, mut v) = (<[f64; 3]>::from(r), <[f64; 3]>::from(v));
    while us > 0 {
        let step = us.min(LEG_US);
        (r, v) = coast(mu, r, v, step as f64 / 1e6)?;
        us -= step;
    }
    Ok((r.into(), v.into()))
}

/// Evenly spaced instants, both ends included. One instant needs equal ends.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Axis {
    #[serde(with = "gravity_runtime::instant")]
    pub from_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub to_us: i64,
    pub count: u16,
}
impl Axis {
    pub fn at(&self, index: u16) -> i64 {
        let gaps = i128::from(self.count.max(2) - 1);
        let span = i128::from(self.to_us) - i128::from(self.from_us);
        self.from_us + (span * i128::from(index) / gaps) as i64
    }
    fn gap(&self) -> i64 {
        (self.to_us - self.from_us) / i64::from(self.count.max(2) - 1)
    }
    fn valid(&self) -> bool {
        let gaps = i64::from(self.count) - 1;
        self.to_us
            .checked_sub(self.from_us)
            .is_some_and(|span| match gaps {
                ..0 => false,
                0 => span == 0,
                _ => span >= gaps,
            })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Query {
    pub depart: Axis,
    pub arrive: Axis,
    pub min_flight_us: i64,
    pub max_flight_us: i64,
    /// Count the velocity change that matches the target on arrival.
    pub match_velocity: bool,
    pub max_delta_v_m_s: f64,
    pub max_arrival_m_s: f64,
    /// Neither the wait before departure nor the transfer may pass closer to the
    /// primary's center. The target's own coast is not checked.
    pub clearance_m: f64,
    /// Most windows to return.
    pub keep: u8,
    /// Stop refining once times move by no more than this. Zero returns grid cells.
    pub refine_us: i64,
}

/// Why a cell holds no transfer. If neither way around the primary gives a path,
/// the later entry in this list is reported. If the paths found are all over a
/// limit, the one with the least total excess counts, and `DeltaV` is named first.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Reason {
    /// Arrival is sooner after departure than `min_flight_us`, or precedes it.
    TooShort,
    TooLong,
    /// Both ends lie on one line through the primary, so no plane is defined.
    InLine,
    NoSolution,
    /// The propagated path ends further from the target than `MISS` allows.
    Missed,
    Clearance,
    DeltaV,
    ArrivalSpeed,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub enum Cell {
    Open {
        delta_v_m_s: f64,
    },
    Rejected(Reason),
    /// The allowance ran out first. This says nothing about the transfer.
    Unsearched,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Transfer {
    #[serde(with = "gravity_runtime::instant")]
    pub depart_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub arrive_us: i64,
    pub flight_us: i64,
    /// Departure change, plus the arrival change when matching velocity.
    pub delta_v_m_s: f64,
    pub departure_m_s: Vec3,
    /// Change that would match the target, whether or not it is counted.
    pub arrival_m_s: Vec3,
    /// Speed relative to the target before any arrival change.
    pub arrival_speed_m_s: f64,
    /// Closest point of the path to the primary's center.
    pub lowest_m: f64,
    /// Gap to the coasting target after propagating the departure state.
    pub miss_m: f64,
    /// Refinement reached `refine_us`. A window at the edge of the search can
    /// still improve outside it.
    pub refined: bool,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Windows {
    /// Cheapest first. Each entry is a separate low point of the grid.
    pub ranked: Vec<Transfer>,
    /// One row per departure, one column per arrival.
    pub cells: Vec<Cell>,
    /// False when the allowance ran out. Then `ranked` covers only searched cells,
    /// and entries that are not `refined` can still improve.
    pub complete: bool,
    pub work: u32,
}

struct Problem<'a> {
    query: &'a Query,
    mu: f64,
    from: Fix,
    to: Fix,
}
impl Query {
    /// Search from the observed ship to one observed contact. A cut that no longer
    /// matches is rejected, and a missing contact holds.
    pub fn solve(
        &self,
        job: &Job,
        context: &Context,
        view: &Observation,
        handle: Id,
    ) -> Decision<Windows> {
        job.evaluate(|work| {
            if context.cut(view)? != job.cut {
                return Err("stale observation".into());
            }
            if self.depart.from_us < job.decision_us {
                return Err("departure precedes the decision".into());
            }
            let Some(target) = view.contacts.iter().find(|c| c.handle == handle.0) else {
                return Ok(None);
            };
            let ship = view.ship.state()?;
            let at_us = view.ship.now();
            let from = Fix {
                at_us,
                r_m: ship.r_m,
                v_m_s: ship.v_m_s,
            };
            let to = Fix {
                at_us,
                r_m: target.r_m,
                v_m_s: target.v_m_s,
            };
            let found = self.search(view.ship.mu_m3_s2, from, to, work.remaining())?;
            work.charge(found.work)?;
            Ok(Some(found))
        })
    }

    /// Charges one unit for each transfer tried and each started week of coasting.
    /// Rows run from the earliest departure, so an exhausted search has seen every
    /// cell before the first `Unsearched` one.
    pub fn search(&self, mu: f64, from: Fix, to: Fix, allowance: u32) -> Result<Windows, String> {
        self.check(mu, &from, &to)?;
        let problem = Problem {
            query: self,
            mu,
            from,
            to,
        };
        let (rows, columns) = (
            usize::from(self.depart.count),
            usize::from(self.arrive.count),
        );
        let mut found = Windows {
            ranked: Vec::new(),
            cells: vec![Cell::Unsearched; rows * columns],
            complete: false,
            work: 0,
        };
        let mut spend = Spend {
            left: allowance,
            used: 0,
        };
        let mut low: Vec<Option<Transfer>> = vec![None; rows * columns];
        found.complete = problem.scan(&mut found.cells, &mut low, &mut spend);
        let mut best: Vec<Transfer> = (0..low.len())
            .filter(|&i| lowest(self, &low, i))
            .filter_map(|i| low[i])
            .collect();
        best.sort_by(|a, b| order(self, a, b));
        best.truncate(self.keep.into());
        if self.refine_us > 0 {
            for transfer in &mut best {
                found.complete &= problem.refine(transfer, &mut spend);
            }
            best.sort_by(|a, b| order(self, a, b));
        }
        for t in best.into_iter().filter(|t| self.over(t).is_none()) {
            let same = |o: &Transfer| {
                (o.depart_us - t.depart_us).abs() <= self.depart.gap()
                    && (o.arrive_us - t.arrive_us).abs() <= self.arrive.gap()
            };
            if self.refine_us == 0 || !found.ranked.iter().any(same) {
                found.ranked.push(t);
            }
        }
        found.work = spend.used;
        Ok(found)
    }

    fn over(&self, t: &Transfer) -> Option<Reason> {
        if t.delta_v_m_s > self.max_delta_v_m_s {
            Some(Reason::DeltaV)
        } else if t.arrival_speed_m_s > self.max_arrival_m_s {
            Some(Reason::ArrivalSpeed)
        } else {
            None
        }
    }
    fn excess(&self, t: &Transfer) -> f64 {
        (t.delta_v_m_s - self.max_delta_v_m_s).max(0.)
            + (t.arrival_speed_m_s - self.max_arrival_m_s).max(0.)
    }

    fn check(&self, mu: f64, from: &Fix, to: &Fix) -> Result<(), String> {
        let cells = usize::from(self.depart.count) * usize::from(self.arrive.count);
        if !self.depart.valid() || !self.arrive.valid() || cells > MAX_CELLS {
            return Err("invalid transfer grid".into());
        }
        let last = self.arrive.to_us.max(self.depart.to_us);
        let first = self.depart.from_us.min(self.arrive.from_us);
        for fix in [from, to] {
            if first < fix.at_us
                || last
                    .checked_sub(fix.at_us)
                    .is_none_or(|span| span > MAX_COAST_US)
            {
                return Err("transfer grid outside the coast horizon".into());
            }
            if !(1.0..=1e14).contains(&fix.r_m.norm()) || !(0.0..=1e7).contains(&fix.v_m_s.norm()) {
                return Err("invalid body state".into());
            }
            // Also keeps every coast on the conic solver instead of the integrator.
            if (1e2..=1e23).contains(&mu) && basis(&fix.body(), mu).is_none() {
                return Err("body at rest or moving straight up or down".into());
            }
        }
        if !(1e2..=1e23).contains(&mu)
            || !(1..=MAX_COAST_US).contains(&self.min_flight_us)
            || !(self.min_flight_us..=MAX_COAST_US).contains(&self.max_flight_us)
            || ![self.max_delta_v_m_s, self.max_arrival_m_s]
                .iter()
                .all(|v| (0.0..=1e8).contains(v))
            || !(1.0..=1e14).contains(&self.clearance_m)
            || !(1..=32).contains(&self.keep)
            || !(0..=MAX_COAST_US).contains(&self.refine_us)
        {
            return Err("invalid transfer limits".into());
        }
        Ok(())
    }
}

struct Spend {
    left: u32,
    used: u32,
}
impl Spend {
    fn take(&mut self, cost: u32) -> bool {
        let paid = cost <= self.left;
        if paid {
            self.left -= cost;
            self.used += cost;
        }
        paid
    }
}
/// Total order: least speed over the limits, then cost, departure and arrival time.
/// A coarse cell just over a limit can still lead to a window inside it.
fn order(q: &Query, a: &Transfer, b: &Transfer) -> std::cmp::Ordering {
    q.excess(a)
        .total_cmp(&q.excess(b))
        .then(a.delta_v_m_s.total_cmp(&b.delta_v_m_s))
        .then(a.depart_us.cmp(&b.depart_us))
        .then(a.arrive_us.cmp(&b.arrive_us))
}
/// Strictly less speed, so equal results never keep a search moving.
fn better(q: &Query, a: &Transfer, b: &Transfer) -> bool {
    (q.excess(a), a.delta_v_m_s) < (q.excess(b), b.delta_v_m_s)
}
/// No neighbor of this cell, diagonals included, comes before it.
fn lowest(q: &Query, cells: &[Option<Transfer>], i: usize) -> bool {
    let Some(here) = &cells[i] else { return false };
    let columns = usize::from(q.arrive.count);
    let (row, column) = (i / columns, i % columns);
    let rows = cells.len() / columns;
    (row.saturating_sub(1)..=(row + 1).min(rows - 1)).all(|r| {
        (column.saturating_sub(1)..=(column + 1).min(columns - 1)).all(|c| {
            cells[r * columns + c]
                .as_ref()
                .is_none_or(|other| order(q, here, other).is_le())
        })
    })
}

impl Problem<'_> {
    /// Returns false if the allowance ran out.
    fn scan(&self, cells: &mut [Cell], low: &mut [Option<Transfer>], spend: &mut Spend) -> bool {
        let q = self.query;
        let mut targets = Vec::with_capacity(q.arrive.count.into());
        for column in 0..q.arrive.count {
            let at = q.arrive.at(column);
            if !spend.take(legs(at - self.to.at_us)) {
                return false;
            }
            targets.push((at, self.to.at(self.mu, at)));
        }
        let mut index = 0;
        for row in 0..q.depart.count {
            let at = q.depart.at(row);
            if !spend.take(legs(at - self.from.at_us)) {
                return false;
            }
            let start = self.wait(at);
            for (arrive, end) in &targets {
                if !spend.take(self.cost(at, *arrive)) {
                    return false;
                }
                cells[index] = match self.transfer(at, *arrive, start, *end) {
                    Ok(t) => {
                        low[index] = Some(t);
                        q.over(&t).map_or(
                            Cell::Open {
                                delta_v_m_s: t.delta_v_m_s,
                            },
                            Cell::Rejected,
                        )
                    }
                    Err(reason) => Cell::Rejected(reason),
                };
                index += 1;
            }
        }
        true
    }

    fn timing(&self, depart_us: i64, arrive_us: i64) -> Result<i64, Reason> {
        let flight = arrive_us - depart_us;
        if flight < self.query.min_flight_us {
            Err(Reason::TooShort)
        } else if flight > self.query.max_flight_us {
            Err(Reason::TooLong)
        } else {
            Ok(flight)
        }
    }
    fn cost(&self, depart_us: i64, arrive_us: i64) -> u32 {
        1 + self.timing(depart_us, arrive_us).map_or(0, legs)
    }

    /// Compass search on whole microseconds. It keeps the best of eight neighbors,
    /// or halves the step. It never leaves the grid's outer edges.
    fn refine(&self, best: &mut Transfer, spend: &mut Spend) -> bool {
        let q = self.query;
        let mut step = [q.depart.gap(), q.arrive.gap()];
        let mut tried = 0;
        while step.iter().any(|s| *s > q.refine_us) {
            step = step.map(|s| if s > q.refine_us { (s / 2).max(1) } else { s });
            loop {
                let center = *best;
                for (d, a) in [
                    (-1, -1),
                    (-1, 0),
                    (-1, 1),
                    (0, -1),
                    (0, 1),
                    (1, -1),
                    (1, 0),
                    (1, 1),
                ] {
                    let depart =
                        (center.depart_us + d * step[0]).clamp(q.depart.from_us, q.depart.to_us);
                    let arrive =
                        (center.arrive_us + a * step[1]).clamp(q.arrive.from_us, q.arrive.to_us);
                    if (depart, arrive) == (center.depart_us, center.arrive_us)
                        || self.timing(depart, arrive).is_err()
                    {
                        continue;
                    }
                    if tried == MAX_REFINE {
                        return true;
                    }
                    let cost = self.cost(depart, arrive)
                        + legs(depart - self.from.at_us)
                        + legs(arrive - self.to.at_us);
                    if !spend.take(cost) {
                        return false;
                    }
                    tried += 1;
                    let start = self.wait(depart);
                    let end = self.to.at(self.mu, arrive);
                    if let Ok(t) = self.transfer(depart, arrive, start, end)
                        && better(q, &t, best)
                    {
                        *best = t;
                    }
                }
                if *best == center {
                    break;
                }
            }
        }
        best.refined = true;
        true
    }

    /// The departing body's coast, unless it dips below the clearance while waiting.
    fn wait(&self, at_us: i64) -> Result<Fix, Reason> {
        let start = self.from.at(self.mu, at_us)?;
        let lowest = self
            .from
            .lowest(self.mu, &start)
            .ok_or(Reason::NoSolution)?;
        if lowest < self.query.clearance_m {
            return Err(Reason::Clearance);
        }
        Ok(start)
    }

    /// The cheaper acceptable way around the primary.
    fn transfer(
        &self,
        depart_us: i64,
        arrive_us: i64,
        start: Result<Fix, Reason>,
        end: Result<Fix, Reason>,
    ) -> Result<Transfer, Reason> {
        let flight = self.timing(depart_us, arrive_us)?;
        let (start, end) = (start?, end?);
        let (n1, n2) = (start.r_m.norm(), end.r_m.norm());
        if n1 < self.query.clearance_m || n2 < self.query.clearance_m {
            return Err(Reason::Clearance);
        }
        // Closer than this the plane, and so the velocity, is mostly rounding error.
        if start.r_m.cross(&end.r_m).norm() < 1e-9 * n1 * n2 {
            return Err(Reason::InLine);
        }
        let ways = [Direction::Prograde, Direction::Retrograde]
            .map(|way| self.conic(&start, &end, flight, way));
        match ways {
            [Ok(a), Ok(b)] => Ok(if better(self.query, &b, &a) { b } else { a }),
            [Ok(t), Err(_)] | [Err(_), Ok(t)] => Ok(t),
            [Err(a), Err(b)] => Err(a.max(b)),
        }
    }
    fn conic(
        &self,
        start: &Fix,
        end: &Fix,
        flight_us: i64,
        way: Direction,
    ) -> Result<Transfer, Reason> {
        let q = self.query;
        let path = lambert(
            start.r_m.into(),
            end.r_m.into(),
            flight_us as f64 / 1e6,
            self.mu,
            way,
        )
        .map_err(|_| Reason::NoSolution)?;
        let (v1, v2) = (Vec3::from(path.v1), Vec3::from(path.v2));
        let (r, _) = drift(self.mu, start.r_m, v1, flight_us).map_err(|_| Reason::NoSolution)?;
        let miss_m = (r - end.r_m).norm();
        if miss_m.is_nan() || miss_m > MISS * end.r_m.norm() {
            return Err(Reason::Missed);
        }
        let [depart, arrive] = [(start, v1), (end, v2)].map(|(at, v)| Fix { v_m_s: v, ..*at });
        let lowest_m = depart.lowest(self.mu, &arrive).ok_or(Reason::NoSolution)?;
        if lowest_m < q.clearance_m {
            return Err(Reason::Clearance);
        }
        let departure_m_s = v1 - start.v_m_s;
        let arrival_m_s = end.v_m_s - v2;
        let arrival_speed_m_s = arrival_m_s.norm();
        let delta_v_m_s = departure_m_s.norm()
            + if q.match_velocity {
                arrival_speed_m_s
            } else {
                0.
            };
        Ok(Transfer {
            depart_us: start.at_us,
            arrive_us: end.at_us,
            flight_us,
            delta_v_m_s,
            departure_m_s,
            arrival_m_s,
            arrival_speed_m_s,
            lowest_m,
            miss_m,
            refined: false,
        })
    }
}
