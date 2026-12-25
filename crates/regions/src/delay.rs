//! Opt-in light-time delay. An authority records where sources and blocking
//! bodies were. A receiver then sees each source where it was when the light
//! arriving now left it. Nothing here writes to an earlier time.
//!
//! One inertial frame, straight rays at the vacuum speed of light, spherical
//! bodies. Only basic arithmetic and square roots, so a restored or ported
//! authority repeats every bit.
use super::{Id, Receiver, Signal, V, View};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, VecDeque};

pub const LIGHT_M_S: f64 = 299_792_458.;
/// Recorded motion must stay slower than this, so that one emission time exists
/// for every arrival.
pub const MAX_SPEED_M_S: f64 = 0.9 * LIGHT_M_S;
const MAX_POSITION_M: f64 = 1e16;
/// Curved motion of a blocking body is resolved to this distance.
const GRAZE_M: f64 = 1e-3;

/// A recorded state. `value` holds from this instant until the next knot.
/// Position between knots is the cubic that matches both ends.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Knot<T> {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub position_m: V,
    pub velocity_m_s: V,
    pub value: T,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Emission {
    pub watts: f64,
    pub channel: u16,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Extent {
    pub radius_m: f64,
}
trait Recorded: Copy {
    fn valid(&self) -> bool;
    fn follows(&self, _before: &Self) -> bool {
        true
    }
}
impl Recorded for Emission {
    fn valid(&self) -> bool {
        self.watts.is_finite() && self.watts >= 0.
    }
}
impl Recorded for Extent {
    fn valid(&self) -> bool {
        (0.0..=1e16).contains(&self.radius_m)
    }
    fn follows(&self, before: &Self) -> bool {
        self == before
    }
}

fn seconds(from_us: i64, to_us: i64) -> f64 {
    (to_us as i128 - from_us as i128) as f64 / 1e6
}

/// The cubic between two knots, in seconds after the first.
#[derive(Clone, Copy)]
struct Arc {
    p: V,
    v: V,
    b: V,
    c: V,
    h: f64,
}
impl Arc {
    fn new<T>(a: &Knot<T>, z: &Knot<T>) -> Self {
        let h = seconds(a.at_us, z.at_us);
        let mean = (z.position_m - a.position_m) / h;
        Self {
            p: a.position_m,
            v: a.velocity_m_s,
            b: mean * 3. - a.velocity_m_s * 2. - z.velocity_m_s,
            c: a.velocity_m_s + z.velocity_m_s - mean * 2.,
            h,
        }
    }
    fn position(&self, t: f64) -> V {
        let s = t / self.h;
        self.p + (self.v + (self.b + self.c * s) * s) * t
    }
    fn velocity(&self, t: f64) -> V {
        let s = t / self.h;
        self.v + (self.b * 2. + self.c * (3. * s)) * s
    }
    /// Velocity is a quadratic Bezier curve, so it never exceeds its controls.
    fn top_speed(&self) -> f64 {
        let end = self.v + self.b * 2. + self.c * 3.;
        let middle = self.v + self.b;
        self.v.norm().max(middle.norm()).max(end.norm())
    }
    /// Acceleration is linear, so an end is the largest.
    fn top_acceleration(&self) -> f64 {
        let start = self.b * (2. / self.h);
        let end = start + self.c * (6. / self.h);
        start.norm().max(end.norm())
    }
}

/// Append-only motion with a fixed number of knots. The oldest is dropped when
/// full, and that loss is remembered.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Path<T> {
    knots: VecDeque<Knot<T>>,
    trimmed: bool,
    ended: bool,
}
impl<T: Recorded> Path<T> {
    fn new() -> Self {
        Self {
            knots: VecDeque::new(),
            trimmed: false,
            ended: false,
        }
    }
    fn push(&mut self, k: Knot<T>, cap: usize) -> Result<(), String> {
        if self.ended {
            return Err("signal history already ended".into());
        }
        if !k.position_m.iter().all(|x| x.abs() <= MAX_POSITION_M)
            || !k.velocity_m_s.iter().all(|x| x.is_finite())
            || k.velocity_m_s.norm() > MAX_SPEED_M_S
            || !k.value.valid()
        {
            return Err("invalid signal history".into());
        }
        if let Some(last) = self.knots.back() {
            if k.at_us < last.at_us {
                return Err("signal history cannot be rewritten".into());
            }
            if !k.value.follows(&last.value) {
                return Err("a blocking body cannot change size".into());
            }
            // Two knots at one instant express an impulse or a switch.
            let continuous = if k.at_us == last.at_us {
                k.position_m == last.position_m
            } else {
                Arc::new(last, &k).top_speed() <= MAX_SPEED_M_S
            };
            if !continuous {
                return Err("signal history jumps".into());
            }
        }
        if self.knots.len() == cap {
            self.knots.pop_front();
            self.trimmed = true;
        }
        self.knots.push_back(k);
        Ok(())
    }
    fn newest_us(&self) -> Option<i64> {
        self.knots.back().map(|k| k.at_us)
    }
    /// Refuse a saved history that recording could not have produced.
    fn check(&self, cap: usize) -> Result<(), String> {
        // Knots are only dropped to make room, so a trimmed history is full.
        let len = self.knots.len();
        if len == 0 || len > cap || (self.trimmed && len < cap) {
            return Err("invalid signal history".into());
        }
        let mut again = Self::new();
        self.knots.iter().try_for_each(|k| again.push(*k, cap))
    }
}

/// Where a source appears to be and what it was sending then.
struct Apparent {
    position_m: V,
    emission: Emission,
    delay_s: f64,
}
enum Seen {
    Arrived(Apparent),
    /// Emitted before the source existed or after it ended.
    Dark,
    Beyond,
    Missing(Missing),
}
impl Path<Emission> {
    /// Solve c * delay = |source(now - delay) - receiver|. The light front
    /// outruns any recorded motion, so the residual falls along the history and
    /// crosses zero once.
    fn seen(&self, now: i64, at: V, max_m: f64) -> Seen {
        let ahead =
            |k: &Knot<Emission>| LIGHT_M_S * seconds(k.at_us, now) - (k.position_m - at).norm();
        let next = self.knots.partition_point(|k| ahead(k) >= 0.);
        if next == 0 {
            // The light left before the oldest knot, so it travelled farther
            // than light has since then.
            let oldest = LIGHT_M_S * seconds(self.knots[0].at_us, now);
            return match self.trimmed {
                false => Seen::Dark,
                true if oldest >= max_m => Seen::Beyond,
                true => Seen::Missing(Missing::Trimmed),
            };
        }
        if next == self.knots.len() {
            // Also when it left exactly at the newest knot, since a switch may
            // still be recorded at that instant.
            return if self.ended {
                Seen::Dark
            } else {
                Seen::Missing(Missing::Unrecorded)
            };
        }
        let knot = &self.knots[next - 1];
        let arc = Arc::new(knot, &self.knots[next]);
        let age = seconds(knot.at_us, now);
        let (mut lo, mut hi, mut t) = (0., arc.h, 0.);
        // Newton steps, kept inside a shrinking bracket.
        for _ in 0..80 {
            let ray = arc.position(t) - at;
            let range = ray.norm();
            let left = LIGHT_M_S * (age - t) - range;
            if left >= 0. {
                lo = t;
            } else {
                hi = t;
            }
            let closing = if range > 0. {
                ray.dot(&arc.velocity(t)) / range
            } else {
                0.
            };
            let mut step = t + left / (LIGHT_M_S + closing);
            if !(lo..=hi).contains(&step) {
                step = lo + (hi - lo) / 2.;
            }
            if (step - t).abs() <= 4. * f64::EPSILON * age {
                t = step;
                break;
            }
            t = step;
        }
        let position_m = arc.position(t);
        let distance = (position_m - at).norm();
        if distance > max_m {
            return Seen::Beyond;
        }
        Seen::Arrived(Apparent {
            position_m,
            emission: knot.value,
            delay_s: distance / LIGHT_M_S,
        })
    }
}
enum Shade {
    Clear,
    Blocked,
    Missing(Missing),
}
impl Path<Extent> {
    /// Does the body touch the light on its way? Times are seconds before (so
    /// negative) or at reception. `toward` points from the receiver back to the
    /// source. The light is always at `-LIGHT_M_S * t` along it.
    fn shades(&self, now: i64, at: V, toward: V, delay_s: f64) -> Shade {
        // Signed distance by which the body leads the light. It only grows,
        // because the light is faster. Contact needs it within one radius.
        let time = |k: &Knot<Extent>| seconds(now, k.at_us);
        let lead = |k: &Knot<Extent>| toward.dot(&(k.position_m - at)) + LIGHT_M_S * time(k);
        let radius = self.knots[0].value.radius_m;
        // The knot that closes the first arc where contact can happen.
        let first = self
            .knots
            .partition_point(|k| lead(k) < -radius || time(k) < -delay_s);
        let mut missing = Shade::Clear;
        if first == 0 && self.trimmed {
            let k = &self.knots[0];
            if lead(k) > -radius && time(k) > -delay_s {
                missing = Shade::Missing(Missing::Trimmed);
            }
        }
        for i in first.max(1)..self.knots.len() {
            let (a, z) = (&self.knots[i - 1], &self.knots[i]);
            if lead(a) > radius || time(a) >= 0. {
                return missing;
            }
            if z.at_us > a.at_us && touches(a, z, time(a), at, toward, delay_s) {
                return Shade::Blocked;
            }
        }
        let last = &self.knots[self.knots.len() - 1];
        if !self.ended && lead(last) < radius && time(last) < 0. {
            missing = Shade::Missing(Missing::Unrecorded);
        }
        missing
    }
}
fn touches(a: &Knot<Extent>, z: &Knot<Extent>, start: f64, at: V, toward: V, delay_s: f64) -> bool {
    let arc = Arc::new(a, z);
    let radius = a.value.radius_m;
    let lo = (-delay_s - start).max(0.);
    let hi = (-start).min(arc.h);
    if lo > hi {
        return false;
    }
    let gap = |t: f64| arc.position(t) - at + toward * (LIGHT_M_S * (start + t));
    let bend = arc.top_acceleration() / 8.;
    // Between two instants the body strays from its chord by at most
    // bend * h^2. Split only where that could change the answer.
    let mut todo = vec![(lo, hi, 0)];
    while let Some((lo, hi, depth)) = todo.pop() {
        let (p, q) = (gap(lo), gap(hi));
        let d = q - p;
        let f = if d.norm_squared() > 0. {
            (-p.dot(&d) / d.norm_squared()).clamp(0., 1.)
        } else {
            0.
        };
        let nearest = (p + d * f).norm();
        let stray = bend * (hi - lo) * (hi - lo);
        if nearest - stray > radius {
            continue;
        }
        if nearest + stray <= radius {
            return true;
        }
        if stray <= GRAZE_M || depth == 48 {
            if nearest <= radius {
                return true;
            }
            continue;
        }
        let middle = lo + (hi - lo) / 2.;
        todo.push((middle, hi, depth + 1));
        todo.push((lo, middle, depth + 1));
    }
    false
}

/// Fixed storage, chosen once. Receivers may not look farther than `reach_m`.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Limits {
    pub sources: usize,
    pub bodies: usize,
    /// Knots kept for each source and body.
    pub knots: usize,
    pub reach_m: f64,
}
impl Limits {
    fn check(&self) -> Result<(), String> {
        if !(1..=65536).contains(&self.sources)
            || self.bodies > 256
            || !(2..=65536).contains(&self.knots)
            || (self.sources + self.bodies) * self.knots > 1 << 20
            || !(0.0..=1e16).contains(&self.reach_m)
        {
            return Err("invalid signal history limits".into());
        }
        Ok(())
    }
}

/// Why the archive cannot say what a receiver sees. For the host only.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Missing {
    /// The answer is older than the retained history.
    Trimmed,
    /// The host has not recorded far enough yet.
    Unrecorded,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Arrival {
    pub handle: Id,
    /// From the receiver to where the source was.
    pub direction: V,
    /// One way. The light left this long before `View::at`.
    pub delay_s: f64,
}
/// What the recipient gets. `arrivals` follows the order of `view.hits`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Delayed {
    pub view: View,
    pub arrivals: Vec<Arrival>,
}
/// `missing` names global entities, including hidden ones. It cannot be
/// serialized, so that it is not sent to a recipient by accident.
#[derive(Clone, Debug, PartialEq)]
pub struct Observation {
    pub delayed: Delayed,
    pub missing: BTreeMap<Id, Missing>,
}

/// Authority-only history of one inertial frame.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(try_from = "Saved")]
pub struct Archive {
    limits: Limits,
    sources: BTreeMap<Id, Path<Emission>>,
    bodies: BTreeMap<Id, Path<Extent>>,
    /// Everything that exists at this instant has been opened.
    #[serde(with = "gravity_runtime::instant")]
    clock_us: i64,
    /// Ended histories were dropped up to here.
    #[serde(with = "gravity_runtime::instant")]
    floor_us: i64,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Saved {
    limits: Limits,
    sources: BTreeMap<Id, Path<Emission>>,
    bodies: BTreeMap<Id, Path<Extent>>,
    /// Everything that exists at this instant has been opened.
    #[serde(with = "gravity_runtime::instant")]
    clock_us: i64,
    /// Ended histories were dropped up to here.
    #[serde(with = "gravity_runtime::instant")]
    floor_us: i64,
}
impl TryFrom<Saved> for Archive {
    type Error = String;
    fn try_from(s: Saved) -> Result<Self, String> {
        s.limits.check()?;
        if s.sources.len() > s.limits.sources || s.bodies.len() > s.limits.bodies {
            return Err("invalid signal history".into());
        }
        let cap = s.limits.knots;
        s.sources.values().try_for_each(|p| p.check(cap))?;
        s.bodies.values().try_for_each(|p| p.check(cap))?;
        // Recording and retiring both move the clock along with them.
        let sources = s.sources.values().filter_map(Path::newest_us);
        let bodies = s.bodies.values().filter_map(Path::newest_us);
        if sources.chain(bodies).any(|at| at > s.clock_us) || s.floor_us > s.clock_us {
            return Err("signal history is newer than its clock".into());
        }
        Ok(Self {
            limits: s.limits,
            sources: s.sources,
            bodies: s.bodies,
            clock_us: s.clock_us,
            floor_us: s.floor_us,
        })
    }
}
fn record<T: Recorded>(
    paths: &mut BTreeMap<Id, Path<T>>,
    id: Id,
    knot: Knot<T>,
    room: usize,
    cap: usize,
    clock_us: &mut i64,
) -> Result<(), String> {
    if let Some(path) = paths.get_mut(&id) {
        path.push(knot, cap)?;
    } else {
        // Opening one in the past could change what was already observed.
        if knot.at_us < *clock_us {
            return Err("signal history cannot start in the past".into());
        }
        if paths.len() >= room {
            return Err("signal history is full".into());
        }
        let mut path = Path::new();
        path.push(knot, cap)?;
        paths.insert(id, path);
    }
    *clock_us = knot.at_us.max(*clock_us);
    Ok(())
}
impl Archive {
    pub fn new(limits: Limits) -> Result<Self, String> {
        limits.check()?;
        Ok(Self {
            limits,
            sources: BTreeMap::new(),
            bodies: BTreeMap::new(),
            clock_us: i64::MIN,
            floor_us: i64::MIN,
        })
    }
    /// Declare that everything existing up to `now` has been opened. Recording
    /// does this too, so it is only needed when nothing was recorded.
    pub fn advance(&mut self, now: i64) {
        self.clock_us = self.clock_us.max(now);
    }
    /// The first knot is when the source begins to exist. It may not be earlier
    /// than anything already recorded, for a source or a body.
    pub fn record_source(&mut self, id: Id, knot: Knot<Emission>) -> Result<(), String> {
        let l = self.limits;
        let clock = &mut self.clock_us;
        record(&mut self.sources, id, knot, l.sources, l.knots, clock)
    }
    pub fn record_body(&mut self, id: Id, knot: Knot<Extent>) -> Result<(), String> {
        let l = self.limits;
        let clock = &mut self.clock_us;
        record(&mut self.bodies, id, knot, l.bodies, l.knots, clock)
    }
    /// The source stops at its newest knot. Light already sent still arrives.
    pub fn end_source(&mut self, id: Id) -> Result<(), String> {
        let path = self.sources.get_mut(&id).ok_or("unknown signal source")?;
        path.ended = true;
        Ok(())
    }
    /// The body stops blocking at its newest knot.
    pub fn end_body(&mut self, id: Id) -> Result<(), String> {
        let path = self.bodies.get_mut(&id).ok_or("unknown blocking body")?;
        path.ended = true;
        Ok(())
    }
    /// Forget ended sources and bodies once no light they affected can still
    /// reach a receiver. Earlier observations are refused from then on.
    pub fn retire(&mut self, now: i64) {
        let reach = self.limits.reach_m;
        fn gone<T>(p: &Path<T>, now: i64, reach: f64) -> bool {
            p.ended && LIGHT_M_S * seconds(p.knots[p.knots.len() - 1].at_us, now) > reach
        }
        self.sources.retain(|_, p| !gone(p, now, reach));
        self.bodies.retain(|_, p| !gone(p, now, reach));
        self.floor_us = self.floor_us.max(now);
        self.advance(now);
    }
    /// What `receiver` sees at `now`. `Receiver::position_m` is its position
    /// then. Range, flux, assignment, order and truncation are those of
    /// `Receiver::project`. No source can fail the call, hidden or not.
    ///
    /// Asking again for the same instant gives the same readings, whatever was
    /// recorded since. An entity in `missing` is the exception: it has no reading
    /// yet, or no longer.
    pub fn observe(
        &self,
        now: i64,
        revision: Id,
        receiver: &Receiver,
        cap: usize,
    ) -> Result<Observation, String> {
        receiver.project(now, revision, &[], &[], cap)?;
        if receiver.max_m > self.limits.reach_m {
            return Err("receiver looks beyond the signal history".into());
        }
        if now < self.floor_us {
            return Err("signal history was retired".into());
        }
        if now > self.clock_us {
            return Err("signal history has not reached this time".into());
        }
        let at = receiver.position_m;
        let mut apparent = Vec::new();
        let mut arrivals = BTreeMap::new();
        let mut missing = BTreeMap::new();
        for (&entity, &handle) in &receiver.scope {
            let Some(path) = self.sources.get(&entity) else {
                continue;
            };
            let seen = match path.seen(now, at, receiver.max_m) {
                Seen::Arrived(seen) => seen,
                Seen::Dark | Seen::Beyond => continue,
                Seen::Missing(why) => {
                    missing.insert(entity, why);
                    continue;
                }
            };
            if seen.emission.channel != receiver.channel {
                continue;
            }
            let ray = seen.position_m - at;
            let direction = if ray.norm() > 0. {
                ray / ray.norm()
            } else {
                V::zeros()
            };
            let mut shade = Shade::Clear;
            for body in self.bodies.values() {
                match body.shades(now, at, direction, seen.delay_s) {
                    Shade::Clear => {}
                    Shade::Blocked => {
                        shade = Shade::Blocked;
                        break;
                    }
                    unknown => shade = unknown,
                }
            }
            match shade {
                Shade::Clear => {}
                Shade::Blocked => continue,
                Shade::Missing(why) => {
                    missing.insert(entity, why);
                    continue;
                }
            }
            apparent.push(Signal {
                entity,
                position_m: seen.position_m,
                watts: seen.emission.watts,
                channel: seen.emission.channel,
            });
            arrivals.insert(
                handle,
                Arrival {
                    handle,
                    direction,
                    delay_s: seen.delay_s,
                },
            );
        }
        let view = receiver.project(now, revision, &apparent, &[], cap)?;
        let arrivals = view.hits.iter().map(|h| arrivals[&h.handle]).collect();
        Ok(Observation {
            delayed: Delayed { view, arrivals },
            missing,
        })
    }
}
