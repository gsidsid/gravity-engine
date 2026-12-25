//! Free-flight projection. Own-craft controls, resource flow and propagation
//! use the same Vehicle as the authority. Unknown traffic, constraints and
//! future service changes are deliberately absent from this approximation.
use super::*;
use bincode::Options;
use gravity_dynamics::attractor::Attractor;
use gravity_flight::{Plan, Power, Record, Vector, Vehicle};
use std::sync::Arc;

#[derive(Clone, Serialize)]
pub struct Flight {
    ship: Vehicle,
    deadline_us: Option<i64>,
    #[serde(skip_serializing_if = "Around::is_point")]
    around: Around,
}
/// What the craft orbits, as disclosed to the pilot. None is a point mass.
#[derive(Clone, Default)]
struct Around(Option<Arc<dyn Attractor>>);
impl Around {
    fn is_point(&self) -> bool {
        self.0.is_none()
    }
}
/// Forecasts are only ever written, as cache keys.
impl Serialize for Around {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        self.0.as_ref().map(|p| p.fingerprint()).serialize(s)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Edit {
    Schedule {
        plan: Plan,
    },
    Cancel {
        plan: String,
    },
    Feed {
        enabled: bool,
    },
    Manual {
        value: Power,
        #[serde(with = "gravity_runtime::instant")]
        until_us: i64,
    },
    Neutral,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Reading {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub frame: String,
    pub position_m: Vector,
    pub velocity_m_s: Vector,
    pub mass_kg: f64,
    pub fuel_mg: u64,
    pub spent_mg: u64,
    pub firing: bool,
    pub planned: bool,
    pub deadline_reached: bool,
    pub records: Vec<Record>,
}
impl Flight {
    pub fn new(ship: Vehicle, deadline_us: Option<i64>) -> Result<Self, String> {
        ship.validate()?;
        if (ship.burning() && ship.active().is_none() && deadline_us.is_none())
            || deadline_us.is_some_and(|t| t <= ship.now() || t > ship.now() + 500_000)
        {
            return Err("invalid manual deadline".into());
        }
        Ok(Self {
            ship,
            deadline_us,
            around: Around::default(),
        })
    }
    /// Fly around an attractor instead of a point mass.
    pub fn around(mut self, primary: Arc<dyn Attractor>) -> Result<Self, String> {
        // Also refuses a craft whose saved coast is a two-body arc.
        self.ship.fits(primary.as_ref())?;
        self.around = Around(Some(primary));
        Ok(self)
    }
    pub fn from_cut(bytes: &[u8], deadline_us: Option<i64>) -> Result<Self, String> {
        if bytes.len() > 64 * 1024 {
            return Err("cut exceeds flight budget".into());
        }
        let ship = bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(64 * 1024)
            .reject_trailing_bytes()
            .deserialize(bytes)
            .map_err(|e| e.to_string())?;
        Self::new(ship, deadline_us)
    }
}
impl Predictor for Flight {
    type Edit = Edit;
    type Reading = Reading;
    fn validate(&self, source: &Source) -> Result<(), String> {
        self.ship.validate()?;
        if self.ship.now() != source.at_us
            || self.ship.revision != source.revision.0
            || self.ship.config != source.config.0
        {
            return Err("stale observation cut".into());
        }
        Ok(())
    }
    fn step(&mut self, stage: &Stage<Edit>, meter: &mut Meter<'_>) -> Result<Reading, String> {
        let mut records = vec![];
        let mut deadline_reached = false;
        let s = &mut self.ship;
        while s.now() < stage.at_us {
            meter.charge(1)?;
            let upper = self.deadline_us.unwrap_or(stage.at_us).min(stage.at_us);
            let at = s.next_boundary(upper);
            match &self.around.0 {
                Some(primary) => {
                    // An integrated coast takes steps of up to two minutes.
                    meter.charge(((at - s.now()) / 60_000_000) as u32)?;
                    s.arrive_in(at, primary.as_ref(), &mut records)?;
                }
                None => s.arrive(at, &mut records)?,
            }
            if Some(at) == self.deadline_us {
                s.set_manual(None)?;
                self.deadline_us = None;
                deadline_reached = true;
            }
            if at < stage.at_us {
                s.start_due(&mut records)?;
            }
        }
        if let Some(edit) = &stage.edit {
            match edit {
                Edit::Schedule { plan } => s.admit(plan.clone(), s.now() + 1)?,
                Edit::Cancel { plan } => {
                    if !s.cancel(Some(plan), "CANCELLED", &mut records)? {
                        return Err("unknown plan".into());
                    }
                }
                Edit::Feed { enabled } => s.set_feed(*enabled, &mut records)?,
                Edit::Neutral => {
                    s.set_manual(None)?;
                    self.deadline_us = None;
                }
                Edit::Manual { value, until_us } => {
                    if *until_us <= s.now()
                        || *until_us > s.now() + 500_000
                        || !s.set_manual(Some(value.clone()))?
                    {
                        return Err("invalid manual request".into());
                    }
                    self.deadline_us = Some(*until_us);
                }
            }
        }
        // At the same instant, feed loss and cancellation precede ignition.
        s.start_due(&mut records)?;
        let body = s.state()?;
        Ok(Reading {
            at_us: s.now(),
            frame: s.frame.clone(),
            position_m: body.r_m,
            velocity_m_s: body.v_m_s,
            mass_kg: body.mass_kg,
            fuel_mg: s.fuel_mg(),
            spent_mg: s.spent_mg(),
            firing: s.burning(),
            planned: s.scheduled(),
            deadline_reached,
            records,
        })
    }
}

/// An observed inertial state, never a handle into live simulation. A passive
/// ephemeris is conditional on the target making no unobserved maneuvers.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Target {
    pub handle: Id,
    pub frame: String,
    #[serde(with = "gravity_runtime::instant")]
    pub observed_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub valid_until_us: i64,
    pub position_m: Vector,
    pub velocity_m_s: Vector,
    pub uncertainty_m: f64,
    /// Without this, a forecast reports its extrapolation error as unknown.
    #[serde(default)]
    pub unseen: Option<Unseen>,
}
/// Disclosed limits on what the observation does not show. An assumption of the
/// caller, never read from the live target.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Unseen {
    /// Largest error in the measured velocity.
    pub velocity_m_s: f64,
    /// Largest acceleration from anything except the primary's gravity.
    pub acceleration_m_s2: f64,
}
/// How far the target may be from its predicted position. Solver rounding and
/// the observer's own craft are not included.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum Extrapolation {
    /// No limits were disclosed, or the primary is not a point mass.
    Unknown,
    /// Holds for every motion inside the disclosed limits.
    Within { radius_m: f64 },
    /// This method finds no finite radius. The target may still be bounded.
    Unbounded,
}
impl Unseen {
    fn check(&self) -> bool {
        (0.0..=1e9).contains(&self.velocity_m_s) && (0.0..=1e6).contains(&self.acceleration_m_s2)
    }
    /// Comparison bound for e'' = w^2 e + a, where w^2 = 2 mu / r^3 is the
    /// strongest tidal rate at any radius the real target can have reached.
    fn spread(&self, fix_m: f64, w2: f64, t: f64) -> Option<f64> {
        let q = w2 * t * t;
        // Fix, velocity and acceleration terms of one power series. Only basic
        // arithmetic, so native and WASM builds round identically.
        let mut term = [
            fix_m,
            self.velocity_m_s * t,
            self.acceleration_m_s2 * t * t / 2.,
        ];
        let mut sum = 0.;
        for k in 0..256 {
            let next = term.iter().sum::<f64>();
            sum += next;
            let n = (2 * k) as f64;
            if q < (n + 1.) * (n + 2.) / 2. && next <= sum * 1e-16 {
                return Some(sum);
            }
            for (i, x) in term.iter_mut().enumerate() {
                let n = n + i as f64;
                *x *= q / ((n + 1.) * (n + 2.));
            }
        }
        None
    }
    /// The tidal rate depends on how far the target may have strayed, so widen
    /// the radius until it contains the spread it implies. Before that radius is
    /// reached the bound holds, so the target cannot be the first to cross it.
    fn extrapolate(&self, fix_m: f64, mu: f64, lowest_m: f64, t: f64) -> Extrapolation {
        // Nothing has moved yet, however poor the fix is.
        if t == 0. {
            return Extrapolation::Within { radius_m: fix_m };
        }
        let mut radius_m = fix_m;
        for _ in 0..64 {
            let r = lowest_m - radius_m;
            if r <= 0. {
                break;
            }
            let Some(spread) = self.spread(fix_m, 2. * mu / (r * r * r), t) else {
                break;
            };
            if spread <= radius_m {
                return Extrapolation::Within { radius_m };
            }
            radius_m = spread * (1. + 1e-6);
        }
        Extrapolation::Unbounded
    }
}
/// A lower limit on the radius of a conic between two of its states.
fn lowest_radius(mu: f64, start: (Vector, Vector), end: (Vector, Vector), t: f64) -> f64 {
    let (r, v) = start;
    let energy = v.norm_squared() / 2. - mu / r.norm();
    let half_period = if energy < 0. {
        let a = -mu / (2. * energy);
        std::f64::consts::PI * a * (a / mu).sqrt()
    } else {
        f64::INFINITY
    };
    let mut lowest = r.norm().min(end.0.norm());
    // Radial speed changes sign at most once within half a period.
    if t >= half_period || (r.dot(&v) <= 0. && end.0.dot(&end.1) >= 0.) {
        let h2 = r.cross(&v).norm_squared();
        let eccentricity = (1. + 2. * energy * h2 / (mu * mu)).max(0.).sqrt();
        lowest = lowest.min(h2 / mu / (1. + eccentricity));
    }
    lowest * (1. - 1e-9)
}
#[derive(Clone, Serialize)]
pub struct Pursuit {
    pub flight: Flight,
    pub target: Option<Target>,
}
#[derive(Clone, Serialize, Debug)]
pub struct Relative {
    pub handle: Id,
    pub range_m: f64,
    pub range_rate_m_s: Option<f64>,
    pub position_m: Vector,
    pub velocity_m_s: Vector,
    /// Uncertainty of the original fix. It does not grow with time.
    pub measurement_uncertainty_m: f64,
    pub extrapolation: Extrapolation,
    /// False means extrapolated outside the signal's validity window.
    pub inside_observation_window: bool,
}
#[derive(Clone, Serialize, Debug)]
pub struct View {
    pub own: Reading,
    pub relative: Option<Relative>,
}
impl Predictor for Pursuit {
    type Edit = Edit;
    type Reading = View;
    fn validate(&self, source: &Source) -> Result<(), String> {
        self.flight.validate(source)?;
        if let Some(t) = &self.target
            && (t.frame != self.flight.ship.frame
                || t.observed_us != source.at_us
                || t.valid_until_us < source.at_us
                || t.handle.0 == 0
                || !(0.0..=1e12).contains(&t.uncertainty_m)
                || t.unseen.is_some_and(|u| !u.check())
                || !(1.0..=1e21).contains(&t.position_m.norm())
                || !t.velocity_m_s.norm().is_finite())
        {
            return Err("stale or incompatible signal".into());
        }
        Ok(())
    }
    fn step(&mut self, stage: &Stage<Edit>, meter: &mut Meter<'_>) -> Result<View, String> {
        let own = self.flight.step(stage, meter)?;
        let Some(t) = &self.target else {
            return Ok(View {
                own,
                relative: None,
            });
        };
        meter.charge(1)?;
        let dt = stage
            .at_us
            .checked_sub(t.observed_us)
            .ok_or("target time overflow")?;
        let (mu, dt_s) = (self.flight.ship.mu_m3_s2, dt as f64 / 1e6);
        let around = &self.flight.around.0;
        let (p, v) = if let Some(primary) = around {
            meter.charge((dt / 60_000_000) as u32)?;
            let seen = gravity_dynamics::Body {
                r_m: t.position_m,
                v_m_s: t.velocity_m_s,
                mass_kg: 1.,
            };
            let end = primary.coast(t.observed_us, seen, dt_s)?;
            (end.r_m, end.v_m_s)
        } else {
            let (p, v) =
                gravity_dynamics::coast(mu, t.position_m.into(), t.velocity_m_s.into(), dt_s)?;
            (Vector::from(p), Vector::from(v))
        };
        // The bound below rests on the tide of a point mass.
        let unseen = t.unseen.filter(|_| around.is_none());
        let extrapolation = unseen.map_or(Extrapolation::Unknown, |u| {
            let lowest = lowest_radius(mu, (t.position_m, t.velocity_m_s), (p, v), dt_s);
            u.extrapolate(t.uncertainty_m, mu, lowest, dt_s)
        });
        let position_m = p - own.position_m;
        let velocity_m_s = v - own.velocity_m_s;
        let range_m = position_m.norm();
        let range_rate_m_s = position_m
            .try_normalize(1e-12)
            .map(|normal| normal.dot(&velocity_m_s));
        if !range_m.is_finite()
            || !velocity_m_s.norm().is_finite()
            || range_rate_m_s.is_some_and(|x| !x.is_finite())
        {
            return Err("relative state outside projection range".into());
        }
        Ok(View {
            own,
            relative: Some(Relative {
                handle: t.handle,
                range_m,
                range_rate_m_s,
                position_m,
                velocity_m_s,
                measurement_uncertainty_m: t.uncertainty_m,
                extrapolation,
                inside_observation_window: stage.at_us <= t.valid_until_us,
            }),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lowest_radius_matches_a_dense_scan_through_every_turn() {
        let mu = 1e11;
        let r = Vector::new(200_000., 0., 0.);
        // Falling, climbing, tangential from either end, and unbound inward.
        for v in [
            Vector::new(-250., 550., 0.),
            Vector::new(250., 550., 0.),
            Vector::new(0., 550., 0.),
            Vector::new(0., 800., 0.),
            Vector::new(-900., 700., 0.),
        ] {
            let mut scanned = r.norm();
            for second in 1..=2_600 {
                let t = second as f64;
                let (p, q) = gravity_dynamics::coast(mu, r.into(), v.into(), t).unwrap();
                let end = (Vector::from(p), Vector::from(q));
                scanned = scanned.min(end.0.norm());
                let lowest = lowest_radius(mu, (r, v), end, t);
                assert!(
                    lowest <= scanned,
                    "{lowest} above {scanned} at {t} s for {v}"
                );
                // Exact before half a period, where the limit may dive early to a
                // periapsis still ahead, and again once every turn is behind.
                if t < 500. || second == 2_600 {
                    assert!(
                        lowest >= scanned * 0.9999,
                        "{lowest} below {scanned} at {t} s"
                    );
                }
            }
        }
    }
}
