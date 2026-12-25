//! Closed-interval conservative interaction tests. A possible hit warrants activation,
//! never an impulse. Review the whole changed suffix after invalidating participants.
use super::{Body, Vec3, attractor::Attractor, basis, coast};
mod index;
pub mod rolling;
pub use index::SweepIndex;

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub enum Path {
    Line,
    Conic { mu: f64, rate: f64 },
}

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Track {
    pub id: u64,
    pub revision: u64,
    pub start: Body,
    pub path: Path,
    pub extent_m: f64,
    pub error_m: f64,
}
impl Track {
    pub fn at(&self, t: f64) -> Result<Body, String> {
        let mut s = self.start;
        match self.path {
            Path::Line => s.r_m += s.v_m_s * t,
            Path::Conic { mu, rate } => {
                let (r, v) = coast(mu, s.r_m.into(), s.v_m_s.into(), t * rate)?;
                s.r_m = r.into();
                s.v_m_s = v.into();
            }
        }
        s.check()?;
        Ok(s)
    }
    fn acceleration_bound(&self) -> Result<f64, String> {
        self.start.check()?;
        if !(self.extent_m >= 0. && self.error_m >= 0.) {
            return Err("negative or undefined radius or error".into());
        }
        match self.path {
            Path::Line => Ok(0.),
            Path::Conic { mu, rate } if (1.0..=100.).contains(&rate) => {
                let peri = basis(&self.start, mu)
                    .ok_or("no certified lower radius")?
                    .periapsis_m;
                Ok(rate * rate * mu / (peri * peri))
            }
            _ => Err("unsupported time mapping".into()),
        }
    }
}

/// A path with a known bound on its acceleration.
pub trait Sweep {
    /// Stable identity and trajectory revision.
    fn source(&self) -> (u64, u64);
    /// Radius of the ball that holds the craft, and the error of its path.
    fn size_m(&self) -> (f64, f64);
    fn at(&self, t: f64) -> Result<Body, String>;
    fn acceleration_bound(&self) -> Result<f64, String>;
}
impl Sweep for Track {
    fn source(&self) -> (u64, u64) {
        (self.id, self.revision)
    }
    fn size_m(&self) -> (f64, f64) {
        (self.extent_m, self.error_m)
    }
    fn at(&self, t: f64) -> Result<Body, String> {
        Track::at(self, t)
    }
    fn acceleration_bound(&self) -> Result<f64, String> {
        Track::acceleration_bound(self)
    }
}

/// A coast around any attractor. It keeps a state every so often, so that a sweep does
/// not integrate from the start each time it looks at a later instant.
pub struct Course<'a> {
    primary: &'a dyn Attractor,
    source: (u64, u64),
    size_m: (f64, f64),
    from_us: i64,
    seconds: f64,
    step_us: i64,
    knots: Vec<Body>,
    bound: f64,
}
impl<'a> Course<'a> {
    /// Takes its first state and size from a track. The path of the track is not used.
    pub fn new(
        primary: &'a dyn Attractor,
        from_us: i64,
        track: &Track,
        seconds: f64,
    ) -> Result<Self, String> {
        if !(0.0..=604800.).contains(&seconds) || !(track.extent_m >= 0. && track.error_m >= 0.) {
            return Err("invalid course horizon, radius or error".into());
        }
        track.start.check()?;
        let step_us = ((seconds * 1e6 / 1024.).ceil() as i64).max(60_000_000);
        let step_s = step_us as f64 / 1e6;
        let mut knots = vec![track.start];
        let mut at_us = from_us;
        while knots.len() as f64 * step_s < seconds {
            knots.push(primary.coast(at_us, knots[knots.len() - 1], step_s)?);
            at_us = at_us
                .checked_add(step_us)
                .ok_or("course outside the clock")?;
        }
        // Between two knots the speed grows by at most the strongest pull anywhere.
        let ceiling = primary.strongest_m_s2(0.);
        let closest = knots
            .iter()
            .map(|k| k.r_m.norm() - (k.v_m_s.norm() + 0.5 * ceiling * step_s) * step_s)
            .fold(f64::INFINITY, f64::min);
        Ok(Self {
            bound: primary.strongest_m_s2(closest.max(0.)),
            primary,
            source: (track.id, track.revision),
            size_m: (track.extent_m, track.error_m),
            from_us,
            seconds,
            step_us,
            knots,
        })
    }
}
impl Sweep for Course<'_> {
    fn source(&self) -> (u64, u64) {
        self.source
    }
    fn size_m(&self) -> (f64, f64) {
        self.size_m
    }
    fn at(&self, t: f64) -> Result<Body, String> {
        if !(0.0..=self.seconds).contains(&t) {
            return Err("instant outside the course".into());
        }
        let step_s = self.step_us as f64 / 1e6;
        let knot = ((t / step_s) as usize).min(self.knots.len() - 1);
        let rest = t - knot as f64 * step_s;
        if rest == 0. {
            return Ok(self.knots[knot]);
        }
        let from_us = self.from_us + knot as i64 * self.step_us;
        self.primary.coast(from_us, self.knots[knot], rest)
    }
    fn acceleration_bound(&self) -> Result<f64, String> {
        Ok(self.bound)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum Reason {
    Inside,
    Possible,
    Budget,
}

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Candidate {
    /// Lower bound rounded early by caller before scheduling on the integer timeline.
    pub from_s: f64,
    pub until_s: f64,
    pub reason: Reason,
    pub sources: [(u64, u64); 2],
}
impl Candidate {
    pub fn current(&self, tracks: &[Track]) -> bool {
        self.sources
            .iter()
            .all(|&(id, rev)| tracks.iter().any(|t| t.id == id && t.revision == rev))
    }
}

pub fn guard<A: Sweep, B: Sweep>(
    a: &A,
    b: &B,
    seconds: f64,
    budget: &mut usize,
) -> Result<Option<Candidate>, String> {
    let mut sources = [a.source(), b.source()];
    if sources[0].0 == sources[1].0 || !(0.0..=604800.).contains(&seconds) {
        return Err("invalid track pair or horizon".into());
    }
    sources.sort();
    let accel = a.acceleration_bound()? + b.acceleration_bound()?;
    let ((extent_a, error_a), (extent_b, error_b)) = (a.size_m(), b.size_m());
    let reach = extent_a + extent_b;
    let pad = error_a + error_b;
    if !(accel + reach + pad).is_finite() {
        return Err("unbounded encounter".into());
    }
    let rel = |t: f64| -> Result<Vec3, String> {
        let p = a.at(t)?.r_m - b.at(t)?.r_m;
        if !p.norm_squared().is_finite() {
            return Err("unbounded separation".into());
        }
        Ok(p)
    };
    let mut stack = vec![(0., seconds, rel(0.)?, rel(seconds)?)];
    while let Some((lo, hi, p, q)) = stack.pop() {
        let stop = |reason| {
            Ok(Some(Candidate {
                from_s: lo,
                until_s: hi,
                reason,
                sources,
            }))
        };
        if *budget == 0 {
            return stop(Reason::Budget);
        }
        *budget -= 1;
        if p.norm() <= reach {
            return stop(Reason::Inside);
        }
        let d = q - p;
        let fraction = if d.norm_squared() == 0. {
            0.
        } else {
            (-p.dot(&d) / d.norm_squared()).clamp(0., 1.)
        };
        let h = hi - lo;
        let closest = (p + d * fraction).norm();
        let roundoff = 64. * f64::EPSILON * (p.norm() + q.norm() + reach);
        if closest > reach + accel * h * h / 8. + pad + roundoff {
            continue;
        }
        if h <= 1e-6 {
            return stop(Reason::Possible);
        }
        let mid = lo + h / 2.;
        let point = rel(mid)?;
        stack.push((mid, hi, point, q));
        stack.push((lo, mid, p, point));
    }
    Ok(None)
}

/// Exhaustive small-group oracle. On budget exhaustion unvisited pairs force a stop at zero.
pub fn earliest(
    tracks: &[Track],
    seconds: f64,
    mut budget: usize,
) -> Result<Vec<Candidate>, String> {
    if tracks.len() > 128 || !(0.0..=604800.).contains(&seconds) {
        return Err("invalid group size or horizon".into());
    }
    let mut items = tracks.to_vec();
    items.sort_by_key(|a| a.id);
    let mut hits = Vec::new();
    for (i, a) in items.iter().enumerate() {
        for b in &items[i + 1..] {
            if let Some(hit) = guard(a, b, seconds, &mut budget)? {
                hits.push(hit);
            }
        }
    }
    Ok(reduce(hits))
}

fn reduce(mut hits: Vec<Candidate>) -> Vec<Candidate> {
    hits.sort_by(|a, b| {
        a.from_s
            .total_cmp(&b.from_s)
            .then(a.sources.cmp(&b.sources))
    });
    if let Some(first) = hits.first().copied() {
        hits.retain(|hit| hit.from_s <= first.until_s);
    }
    hits
}

#[cfg(test)]
mod tests {
    use super::*;
    fn line(id: u64, r: Vec3, v: Vec3, extent_m: f64) -> Track {
        Track {
            id,
            revision: 1,
            start: Body {
                mass_kg: 1.,
                r_m: r,
                v_m_s: v,
            },
            path: Path::Line,
            extent_m,
            error_m: 0.,
        }
    }
    #[test]
    fn tangent_and_budget() {
        let target = line(1, Vec3::zeros(), Vec3::zeros(), 2.);
        let mut probe = line(2, Vec3::new(-100., 2., 0.), Vec3::x() * 200., 0.);
        assert!(
            guard(&target, &probe, 1., &mut 256)
                .unwrap()
                .unwrap()
                .from_s
                <= 0.5
        );
        assert_eq!(
            guard(&target, &probe, 1., &mut 1).unwrap().unwrap().reason,
            Reason::Budget
        );
        probe.start.r_m.y = 2.1;
        assert!(guard(&target, &probe, 1., &mut 256).unwrap().is_none());
        probe.error_m = f64::NAN;
        assert!(guard(&target, &probe, 1., &mut 256).is_err());
    }
    #[test]
    fn oblique_moving_targets_and_stale_suffix() {
        let mut seed = 33_u64;
        let mut random = || {
            seed = seed * 16807 % 2147483647;
            seed as f64 / 2147483647.
        };
        let drift = Vec3::new(-11., 4., 1.);
        let target = line(1, Vec3::zeros(), drift, 100.);
        for _ in 0..256 {
            let (s, c) = (random() * std::f64::consts::TAU).sin_cos();
            let b = 10. + random() * 88.;
            let v = 5000. + random() * 2e6;
            let pass = 0.1 + random() * 0.8;
            let speed = Vec3::new(c, s, 0.) * v;
            let mut probe = line(
                2,
                Vec3::new(-s, c, 0.) * b - speed * pass,
                speed + drift,
                0.,
            );
            let exact = pass - (1e4 - b * b).sqrt() / v;
            let hit = guard(&target, &probe, 1., &mut 256).unwrap().unwrap();
            assert!(hit.from_s <= exact && exact <= hit.until_s);
            probe.revision += 1;
            assert!(!hit.current(&[target, probe]));
        }
    }
    #[test]
    fn opposed_conics() {
        let r: f64 = 2e7;
        let v = 12000.;
        let mu = v * v * r;
        let angle = 50. * v / r;
        let make = |id, i: f64| Track {
            id,
            revision: 1,
            path: Path::Conic { mu, rate: 100. },
            extent_m: 300000.,
            error_m: 0.0005,
            start: Body {
                mass_kg: 1.,
                r_m: Vec3::new(r * angle.cos(), -i * r * angle.sin(), 0.),
                v_m_s: Vec3::new(v * angle.sin(), i * v * angle.cos(), 0.),
            },
        };
        let a = make(1, 1.);
        let b = make(2, -1.);
        let hit = earliest(&[b, a], 1., 256).unwrap()[0];
        let exact = (angle - (300000. / r).asin()) * r / (100. * v);
        assert!(hit.from_s <= exact && exact - hit.from_s <= 1e-6);
        assert!((a.at(hit.from_s).unwrap().v_m_s.norm() - v).abs() < 1e-7);
        let stale = line(3, Vec3::x() * r, Vec3::zeros(), 10000.);
        let mut changed = Track { extent_m: 0., ..a };
        let old = guard(&changed, &stale, 1., &mut 256).unwrap().unwrap();
        changed.start = a.at(hit.from_s).unwrap();
        changed.path = Path::Conic { mu, rate: 1. };
        changed.revision += 1;
        assert!(!old.current(&[stale, changed]));
        assert!(
            guard(&changed, &stale, 1. - hit.from_s, &mut 256)
                .unwrap()
                .is_none()
        );
    }
}
