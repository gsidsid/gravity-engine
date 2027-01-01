//! A stateless, browser-local flight adapter. SI units, Earth-centered inertial
//! axes, vacuum, point gravity and a spherical absorbing surface. Commands steer
//! in the instantaneous flight frame. Prediction never spends propellant.
//! Held retrograde brakes to inertial rest. At rest it uses just enough thrust
//! to oppose gravity up to the commanded limit. Insufficient authority allows
//! radial descent, and exhaustion resumes free fall.
use crate::pull::{Centre, Pull};
use gravity_dynamics::{Body, Field, PointMass, basis, coast, integrate};
use gravity_spatial::{Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::{cell::Cell, f64::consts::TAU};

const MAX_THRUST: f64 = 200_000.;
pub(super) const EXHAUST: f64 = 460. * 9.80665;

/// A sandbox loadout, independent of the reference chemical engine and
/// of the dynamics kernel. The Survey tank holds about 9.4 km/s before
/// gravity and drag losses. Keep the planner in avionics/propellant.ts in sync.
#[derive(Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Drive {
    #[default]
    Standard,
    Kestrel,
}
impl Drive {
    pub(super) fn exhaust(self) -> f64 {
        match self {
            Self::Standard => EXHAUST,
            Self::Kestrel => 2150. * 9.80665,
        }
    }
}
const SURFACE_EPS: f64 = 1e-6;
/// Numerical zero when approaching the velocity-direction singularity, m/s.
const REST_EPS: f64 = 1e-7;
/// Below this transverse speed, aiming straight out during a near-radial
/// descent leaves less than 0.03 micrometres of drift over a 300 s tick.
const TRANSVERSE_EPS: f64 = 1e-10;

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "kebab-case")]
enum Aim {
    Prograde,
    Retrograde,
    RadialOut,
    RadialIn,
    Normal,
    AntiNormal,
    Inertial([f64; 3]),
}

fn near_unit<const N: usize>(v: [f64; N]) -> bool {
    (v.iter().map(|x| x * x).sum::<f64>() - 1.).abs() <= 1e-6
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    #[serde(default)]
    drive: Drive,
    state: Option<State>,
    altitude_m: Option<f64>,
    eccentricity: Option<f64>,
    dry_kg: f64,
    fuel_kg: Option<f64>,
    step_s: f64,
    throttle: f64,
    aim: Aim,
    samples: usize,
    /// Over the globe, which is smaller than the planet of the older flights.
    #[serde(default)]
    globe: bool,
    /// Around another planet altogether.
    centre: Option<Centre>,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
struct State {
    position_m: [f64; 3],
    velocity_m_s: [f64; 3],
    fuel_kg: f64,
    time_s: f64,
}

#[derive(Serialize)]
struct Report {
    state: State,
    path_m: Vec<[f64; 3]>,
    altitude_m: f64,
    speed_m_s: f64,
    periapsis_m: f64,
    apoapsis_m: Option<f64>,
    period_s: Option<f64>,
    delta_v_m_s: f64,
    thrust_n: f64,
    impact: bool,
}

impl Input {
    fn initial(&self) -> Result<State, String> {
        let pull = Pull::around(self.centre, self.globe);
        if let Aim::Inertial(axis) = self.aim
            && !near_unit(axis)
        {
            return Err("inertial direction must be a finite unit vector".into());
        }
        let altitude = self.altitude_m.unwrap_or(400_000.);
        let e = self.eccentricity.unwrap_or(0.);
        let fuel = self.fuel_kg.unwrap_or(8_000.);
        if !(1.0..=1e10).contains(&self.dry_kg)
            || !(0.0..=1e10).contains(&fuel)
            || !(0.0..=1e9).contains(&altitude)
            || !(0.0..1.).contains(&e)
            || !(0.0..=300.).contains(&self.step_s)
            || !(0.0..=1.).contains(&self.throttle)
            || self.samples > 256
            || self.centre.is_some_and(|c| !c.valid())
        {
            return Err("sandbox mass, orbit, time, throttle or samples outside limits".into());
        }
        let r = pull.r + altitude;
        let state = self.state.unwrap_or(State {
            position_m: [r, 0., 0.],
            velocity_m_s: [0., (pull.mu * (1. + e) / r).sqrt(), 0.],
            fuel_kg: fuel,
            time_s: 0.,
        });
        state.check(self.dry_kg)?;
        if self.step_s > 0. && state.time_s + self.step_s == state.time_s {
            return Err("step below clock resolution".into());
        }
        Ok(state)
    }
}

impl State {
    fn body(self, dry: f64) -> Body {
        Body {
            r_m: self.position_m.into(),
            v_m_s: self.velocity_m_s.into(),
            mass_kg: self.fuel_kg + dry,
        }
    }

    fn check(self, dry: f64) -> Result<(), String> {
        let b = self.body(dry);
        if !(1.0..=1e14).contains(&b.r_m.norm())
            || !(0.0..=1e6).contains(&b.v_m_s.norm())
            || !(0.0..=1e10).contains(&self.fuel_kg)
            || !(0.0..=1e12).contains(&self.time_s)
        {
            return Err("invalid sandbox state".into());
        }
        Ok(())
    }
}

fn direction(body: &Body, aim: Aim) -> Option<[f64; 3]> {
    let r = body.r_m;
    let v = body.v_m_s;
    let axis = match aim {
        Aim::Inertial(axis) => return Some(Vec3::from(axis).normalize().into()),
        Aim::Prograde | Aim::Retrograde => v.try_normalize(1e-9)?,
        Aim::RadialIn | Aim::RadialOut => r.try_normalize(1e-9)?,
        Aim::Normal | Aim::AntiNormal => r.cross(&v).try_normalize(1e-12 * r.norm() * v.norm())?,
    };
    Some(
        match aim {
            Aim::Prograde | Aim::RadialOut | Aim::Normal => axis,
            _ => -axis,
        }
        .into(),
    )
}

/// One smooth interval, split by the caller at burnout. Constant mass flow has
/// a closed form. Use the dynamics integrator's stage time to evaluate both
/// wet mass and the continuously rotating direction without committing a trial.
fn propagate(
    b: Body,
    dt: f64,
    dry: f64,
    force: f64,
    aim: Aim,
    exhaust: f64,
    pull: Pull,
) -> Result<Body, String> {
    if dt == 0. {
        return Ok(b);
    }
    if force == 0. {
        let (r, v) = coast(pull.mu, b.r_m.into(), b.v_m_s.into(), dt)?;
        return Ok(Body {
            r_m: r.into(),
            v_m_s: v.into(),
            ..b
        });
    }
    let flow = force / exhaust;
    let undefined = Cell::new(false);
    let field = |time: f64, body: &Body| {
        let mut acceleration = PointMass(pull.mu).acceleration(time, body);
        if let Some(axis) = direction(body, aim) {
            let magnitude = force / (b.mass_kg - time * flow).max(dry);
            for i in 0..3 {
                acceleration[i] += axis[i] * magnitude;
            }
        } else {
            undefined.set(true);
        }
        acceleration
    };
    let mut out = integrate(b, &field, dt, None, 60)?;
    if undefined.get() {
        return Err("undefined steering direction".into());
    }
    out.mass_kg = (b.mass_kg - dt * flow).max(dry);
    Ok(out)
}

fn radial_motion(b: Body) -> f64 {
    b.r_m.dot(&b.v_m_s)
}

/// Bound the upward curvature of r(t) on a smooth interval. The specific
/// angular momentum magnitude is monotone for along-track thrust and constant
/// for radial and normal steering. Inertial commands require a torque bound.
/// advance guarantees r >= R/2 throughout.
fn curvature(a: Body, b: Body, dt: f64, force: f64, aim: Aim, pull: Pull) -> f64 {
    let momentum2 = |body: Body| body.r_m.cross(&body.v_m_s).norm_squared();
    let h2 = if matches!(aim, Aim::Inertial(_)) {
        // Integrate |dh/dt| <= r*thrust/m. The lower bound on r'' gives
        // an upper bound on how high r can lie above its chord.
        let accel = force / b.mass_kg;
        let r_max =
            a.r_m.norm().max(b.r_m.norm()) + (4. * pull.mu / pull.r.powi(2) + accel) * dt * dt / 8.;
        (momentum2(a).sqrt() + r_max * accel * dt).powi(2)
    } else {
        momentum2(a).max(momentum2(b))
    } * (1. + 1e-10);
    let outward = match aim {
        Aim::RadialIn | Aim::Normal | Aim::AntiNormal => 0.,
        _ => force / b.mass_kg,
    };
    let endpoint = a.r_m.norm().min(b.r_m.norm());
    let mut floor = 0.5 * pull.r;
    // For r'' <= k the radial chord overstates radius by at most k*dt²/8.
    // A better lower bound on radius tightens the next curvature bound.
    for _ in 0..4 {
        let k = (h2 - pull.mu * floor).max(0.) / floor.powi(3) + outward;
        floor = floor.max(endpoint - k * dt * dt / 8.);
    }
    (h2 - pull.mu * floor).max(0.) / floor.powi(3) + outward
}

/// Find the first sphere crossing in chronological order. A burn can have
/// both a maximum and a minimum inside one interval, even with two upward
/// endpoints. Discard a span only when the entire sweep is certified clear.
fn interval(
    b: Body,
    dt: f64,
    dry: f64,
    force: f64,
    aim: Aim,
    exhaust: f64,
    pull: Pull,
) -> Result<(Body, f64, bool), String> {
    let at = |t| propagate(b, t, dry, force, aim, exhaust, pull);
    let end = at(dt)?;
    if end.r_m.norm() > pull.r + SURFACE_EPS {
        // Until first contact r'' >= -mu/R² - thrust/min_mass. The lower
        // bound is concave, so it suffices to check the two endpoints.
        let radius = b.r_m.norm();
        let inward = pull.mu / pull.r.powi(2) + force / end.mass_kg;
        if radius + (radial_motion(b) / radius - 0.5 * inward * dt) * dt > pull.r + SURFACE_EPS
            || ((force == 0. || matches!(aim, Aim::Normal | Aim::AntiNormal))
                && basis(&b, pull.mu).is_some_and(|p| p.periapsis_m > pull.r + SURFACE_EPS))
        {
            return Ok((end, dt, false));
        }
    }
    let mut pending = vec![(0., b, dt, end)];
    for _ in 0..512 {
        let Some((mut lo, left, mut hi, mut right)) = pending.pop() else {
            return Ok((end, dt, false));
        };
        let width = hi - lo;
        let r0 = left.r_m.norm();
        let r1 = right.r_m.norm();
        let k = curvature(left, right, width, force, aim, pull);
        let sag = k * width * width / 8.;
        let descending = radial_motion(left) / r0 + k * width <= 0.;
        let ascending = radial_motion(right) / r1 - k * width >= 0.;
        if r1 > pull.r + SURFACE_EPS {
            if descending || ascending || r0.min(r1) - sag > pull.r {
                continue;
            }
        } else if descending || sag <= 0.01 * SURFACE_EPS {
            if r1 < pull.r {
                for _ in 0..48 {
                    let mid = (lo + hi) * 0.5;
                    let body = at(mid)?;
                    if body.r_m.norm() > pull.r {
                        lo = mid;
                    } else {
                        hi = mid;
                        right = body;
                    }
                }
            }
            return Ok((right, hi, true));
        }
        let mid = (lo + hi) * 0.5;
        let body = at(mid)?;
        pending.push((mid, body, hi, right));
        pending.push((lo, left, mid, body));
    }
    Err("surface search budget exceeded".into())
}

/// Bound a retrograde trial before its velocity direction becomes singular.
/// The maximum possible speed loss in t is c*t + slope*t²/2. Shortening to
/// 75% leaves a margin for the intermediate Runge-Kutta stages.
fn braking_step(
    b: Body,
    force: f64,
    dry: f64,
    dt: f64,
    speed_bound: f64,
    exhaust: f64,
    pull: Pull,
) -> f64 {
    let speed = b.v_m_s.norm();
    let r = b.r_m.norm();
    let radial = radial_motion(b) / r;
    let g_max = pull.mu / (r - speed_bound * dt).max(0.5 * pull.r).powi(2);
    // Braking contributes no positive work. Use the *local* gravity limit
    // here, so distant low-speed holds need no near-Earth step restriction.
    let v_max = speed + g_max * dt;
    let gravity = if radial <= 0. && v_max.powi(2) * (r + v_max * dt) <= pull.mu {
        // For inward motion below circular speed, z = v_rad / |v| obeys
        // z'=(1-z²)(|v|²-mu/r)/(|v| r) <= 0. Gravity aids this motion by
        // at least its initial projection, even near a low-speed descent.
        pull.mu / r.powi(2) * (radial / speed)
    } else {
        g_max
    };
    let flow = force / exhaust;
    let c = force / b.mass_kg + gravity;
    let slope = force / b.mass_kg * flow / (b.mass_kg - flow * dt).max(dry);
    let allowed = 0.75 * speed;
    if (c + 0.5 * slope * dt) * dt <= allowed {
        dt
    } else {
        let disc = (c * c + 2. * slope * allowed).sqrt();
        if c >= 0. {
            2. * allowed / (c + disc)
        } else {
            (disc - c) / slope
        }
    }
}

fn advance(q: &Input) -> Result<(State, bool), String> {
    let start = q.initial()?;
    let pull = Pull::around(q.centre, q.globe);
    let mut b = start.body(q.dry_kg);
    let mut impact = b.r_m.norm() <= pull.r + SURFACE_EPS;
    let commanded = MAX_THRUST * q.throttle;
    let exhaust = q.drive.exhaust();
    let flow = commanded / exhaust;
    let mut fuel = start.fuel_kg;
    let mut elapsed = 0.;
    let mut steps = 0;
    while !impact && elapsed < q.step_s {
        steps += 1;
        if steps > 256 {
            return Err("sandbox step budget exceeded".into());
        }
        let left = q.step_s - elapsed;
        let firing = fuel > 0. && flow > 0.;
        let force = if firing { commanded } else { 0. };
        let burnout = if firing { fuel / flow } else { f64::INFINITY };
        let mut aim = q.aim;
        let mut dt = left.min(burnout).min(if firing { 30. } else { 300. });
        if firing && matches!(aim, Aim::Retrograde) && b.v_m_s.norm() <= REST_EPS {
            let g = pull.mu / b.r_m.norm_squared();
            if force >= b.mass_kg * g {
                // Exact gravity balance at rest. dm/dt = -m*g/exhaust.
                b.v_m_s.fill(0.);
                let stop = (fuel / q.dry_kg).ln_1p() * exhaust / g;
                let hold = left.min(stop);
                fuel = if hold >= stop {
                    0.
                } else {
                    (fuel + b.mass_kg * (-hold * g / exhaust).exp_m1()).max(0.)
                };
                b.mass_kg = q.dry_kg + fuel;
                elapsed = if hold == left {
                    q.step_s
                } else {
                    elapsed + hold
                };
                continue;
            }
            // Insufficient authority at rest initiates a radial fall. Split
            // before mass loss could first make gravity balance possible.
            b.v_m_s.fill(0.);
            aim = Aim::RadialOut;
            dt = dt.min((b.mass_kg * g - force) / (flow * g));
        }
        let mass_end = (b.mass_kg - force * dt / exhaust).max(q.dry_kg);
        // Bound displacement before asking a point-gravity solver for a trial.
        // This keeps an inbound trajectory away from the central singularity.
        let speed_bound = b.v_m_s.norm()
            + 4. * pull.mu / pull.r.powi(2) * dt
            + exhaust * (b.mass_kg / mass_end).ln();
        dt = dt.min((b.r_m.norm() - 0.5 * pull.r) / speed_bound.max(1.));
        if firing && matches!(aim, Aim::Retrograde) {
            dt = braking_step(b, force, q.dry_kg, dt, speed_bound, exhaust, pull);
            // Near balance, opposing gravity and thrust can leave speed
            // almost unchanged while the heading turns rapidly. Resolve the
            // heading time scale until the descent is effectively radial.
            // Switch only the commanded axis, never the incoming momentum.
            let radius = b.r_m.norm();
            if radial_motion(b) < 0. && b.r_m.cross(&b.v_m_s).norm() <= TRANSVERSE_EPS * radius {
                aim = Aim::RadialOut;
            } else {
                // The heading changes on the current acceleration scale.
                // braking_step separately bounds acceleration during the
                // shortened interval, including the mass lost before cutoff.
                let rate = force / b.mass_kg + pull.mu / radius.powi(2);
                dt = dt.min(6. * b.v_m_s.norm() / rate);
            }
        }
        let (end, spent, hit) = interval(b, dt, q.dry_kg, force, aim, exhaust, pull)?;
        elapsed = if spent == left {
            q.step_s
        } else {
            elapsed + spent
        };
        if firing {
            fuel = if spent >= burnout {
                0.
            } else {
                (fuel - spent * flow).max(0.)
            };
        }
        impact = hit;
        b = end;
        b.mass_kg = q.dry_kg + fuel;
    }
    if impact && (b.r_m.norm() - pull.r).abs() > 2e-9 {
        b.r_m = b
            .r_m
            .try_normalize(1e-12)
            .ok_or("invalid surface crossing")?
            * pull.r;
    }
    let state = State {
        position_m: b.r_m.into(),
        velocity_m_s: b.v_m_s.into(),
        fuel_kg: fuel,
        time_s: start.time_s + elapsed,
    };
    state.check(q.dry_kg)?;
    Ok((state, impact))
}

/// Sample the osculating conic by angle. This is renderer geometry, not a
/// second simulation. Arc clipping uses the future inbound surface root.
fn report(q: &Input, state: State, impact: bool) -> Result<Report, String> {
    let pull = Pull::around(q.centre, q.globe);
    let b = state.body(q.dry_kg);
    let r = b.r_m.norm();
    let speed = b.v_m_s.norm();
    let inverse_a = 2. / r - speed * speed / pull.mu;
    let a = (inverse_a * r > 1e-12).then(|| inverse_a.recip());
    let axes = basis(&b, pull.mu);
    let peri = axes.map_or(0., |p| p.periapsis_m);
    let apo = a.map(|x| (2. * x - peri).max(peri));
    let period_s = a.map(|x| TAU * (x.powi(3) / pull.mu).sqrt());
    let mut path = Vec::with_capacity(q.samples + 1);
    if !impact && q.samples > 0 {
        path.push(state.position_m);
        if let Some(p) = axes {
            let h = b.r_m.cross(&b.v_m_s);
            let latus = h.norm_squared() / pull.mu;
            let ev = b.v_m_s.cross(&h) / pull.mu - p.radial;
            let e = ev.norm();
            let ex = ev.dot(&p.radial);
            let ey = ev.dot(&p.transverse);
            let start = (-ey).atan2(ex);
            let incoming = radial_motion(b) < 0.;
            let hits = peri <= pull.r && (a.is_some() || incoming);
            let radius_end = if hits {
                pull.r
            } else {
                (6. * pull.r).max(2. * r)
            };
            let arc = if !hits && a.is_some() {
                TAU
            } else {
                let anomaly = ((latus / radius_end - 1.) / e).clamp(-1., 1.).acos();
                (if hits { -anomaly } else { anomaly } - start).rem_euclid(TAU)
            };
            for i in 1..=q.samples {
                let (sin, cos) = (arc * i as f64 / q.samples as f64).sin_cos();
                let radius = if i == q.samples {
                    if !hits && a.is_some() { r } else { radius_end }
                } else {
                    (latus / (1. + ex * cos + ey * sin))
                        .clamp(pull.r, apo.unwrap_or(radius_end).max(pull.r))
                };
                path.push(((p.radial * cos + p.transverse * sin) * radius).into());
            }
        } else {
            let end = if radial_motion(b) <= 0. {
                pull.r
            } else {
                apo.unwrap_or((6. * pull.r).max(2. * r))
            };
            for i in 1..=q.samples {
                path.push((b.r_m * (1. + (end / r - 1.) * i as f64 / q.samples as f64)).into());
            }
        }
    }
    if path.iter().flatten().any(|v| !v.is_finite()) {
        return Err("nonfinite predicted trajectory".into());
    }
    Ok(Report {
        state,
        path_m: path,
        altitude_m: if impact { 0. } else { r - pull.r },
        speed_m_s: speed,
        periapsis_m: peri - pull.r,
        apoapsis_m: apo.map(|x| x - pull.r),
        period_s,
        delta_v_m_s: q.drive.exhaust() * (state.fuel_kg / q.dry_kg).ln_1p(),
        thrust_n: if impact || state.fuel_kg == 0. {
            0.
        } else if matches!(q.aim, Aim::Retrograde) && speed <= REST_EPS {
            (MAX_THRUST * q.throttle).min(pull.mu * b.mass_kg / r.powi(2))
        } else {
            MAX_THRUST * q.throttle
        },
        impact,
    })
}

pub(super) fn run(input: &str) -> Result<String, String> {
    if input.len() > 4096 {
        return Err("oversize sandbox input".into());
    }
    let q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let (state, impact) = advance(&q)?;
    serde_json::to_string(&report(&q, state, impact)?).map_err(|e| e.to_string())
}

const AUTHORITY: f64 = 100_f64.to_radians();
const RATE_LIMIT: f64 = 60_f64.to_radians();
/// Kilograms per second at full torque on one intact axis.
const RCS_FLOW: f64 = 0.5;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Couple {
    /// Body-axis response per full command, including cross-coupling.
    axis: Vec3,
    force: Vec3,
    flow: f64,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Pilot {
    attitude_xyzw: [f64; 4],
    omega_rad_s: [f64; 3],
    axes: [f64; 3],
    /// Fraction of nominal jet authority available to manual and assist torques.
    #[serde(default = "full_authority")]
    authority: f64,
    assist: bool,
    step_s: f64,
    rcs_kg: f64,
    /// Angular acceleration that the air gives the craft, body axes.
    #[serde(default)]
    air_rad_s2: [f64; 3],
    /// Signed valve groups +X,-X,+Y,-Y,+Z,-Z. Omitted for the stock
    /// balanced installation, for which an analytic solution suffices.
    couples: Option<[Couple; 6]>,
    /// The translation manifolds share the attitude valves' gas supply.
    /// Their requested opening is already reflected in this response.
    trim: Option<Couple>,
}

fn full_authority() -> f64 {
    1.
}

#[derive(Serialize)]
struct Attitude {
    attitude_xyzw: [f64; 4],
    omega_rad_s: [f64; 3],
    rcs_kg: f64,
    jets: [f64; 3],
    #[serde(skip_serializing_if = "Option::is_none")]
    jet_force_n: Option<Vec3>,
    #[serde(skip_serializing_if = "Option::is_none")]
    trim_duty: Option<f64>,
}

/// Attitude servos can only request real jets, including after failure.
/// Integrate their translation, fuel and moments over the same valve times.
fn mounted(p: &Pilot, groups: &[Couple; 6]) -> Result<Attitude, String> {
    if groups.iter().chain(&p.trim).any(|g| {
        g.axis.norm() > 1000. || g.force.norm() > 500_000. || !(0. ..=100.).contains(&g.flow)
    }) {
        return Err("invalid jet installation".into());
    }
    let mut attitude = Rotation::from_quaternion(p.attitude_xyzw.into());
    let mut omega = Vec3::from(p.omega_rad_s);
    let mut fuel = p.rcs_kg;
    let mut open = Vec3::zeros();
    let mut impulse = Vec3::zeros();
    let mut trimmed = 0.;
    let steps = (p.step_s * 120.).ceil().max(1.) as usize;
    let dt = p.step_s / steps as f64;
    let external = Vec3::from(p.air_rad_s2) * (dt * 0.5);
    for _ in 0..steps {
        omega += external;
        let mut rates = Vec3::zeros();
        let mut force = Vec3::zeros();
        let mut delta = Vec3::zeros();
        let mut flow = 0.;
        for i in 0..3 {
            let axis = p.axes[i];
            if fuel == 0. || p.authority == 0. || (axis == 0. && (!p.assist || omega[i] == 0.)) {
                continue;
            }
            let sign = if axis == 0. {
                -omega[i].signum()
            } else {
                axis.signum()
            };
            let group = &groups[i * 2 + usize::from(sign < 0.)];
            let room = if axis == 0. {
                omega[i].abs()
            } else {
                RATE_LIMIT - omega[i] * sign
            };
            if room <= 0. || group.flow == 0. {
                continue;
            }
            // Stop opening a valve at the requested rate. An imbalance
            // is free to push other axes beyond that pilot target.
            let mut duty = p.authority * if axis == 0. { 1. } else { axis.abs() };
            let gain = group.axis[i] * sign;
            if gain > 0. {
                duty = duty.min(room / (gain * dt));
            }
            rates[i] = sign * duty;
            force += group.force * duty;
            delta += group.axis * duty;
            flow += group.flow * duty;
        }
        // The regulator sets the openings. All commanded valves then
        // experience the same physical feed cut, including a partial step.
        if let Some(trim) = &p.trim
            && trim.flow > 0.
        {
            delta += trim.axis;
            flow += trim.flow;
        }
        let hot = if flow > 0. { dt.min(fuel / flow) } else { 0. };
        if p.trim.as_ref().is_some_and(|t| t.flow > 0.) {
            trimmed += hot;
        }
        let next = omega + delta * hot;
        // Handle the last fraction of a burn and its ballistic remainder.
        attitude *= Rotation::from_scaled_axis((omega + next) * (hot * 0.5));
        if hot < dt {
            attitude *= Rotation::from_scaled_axis(next * (dt - hot));
        }
        omega = next + external;
        fuel = (fuel - flow * hot).max(0.);
        open += rates * hot;
        impulse += force * hot;
    }
    attitude.renormalize();
    Ok(Attitude {
        attitude_xyzw: attitude.coords.into(),
        omega_rad_s: omega.into(),
        rcs_kg: fuel,
        jets: (open / p.step_s).map(|v| v.clamp(-1., 1.)).into(),
        jet_force_n: Some(impulse / p.step_s),
        trim_duty: p.trim.as_ref().map(|_| (trimmed / p.step_s).min(1.)),
    })
}

/// Body-to-inertial quaternion. Body rates and commands are right-handed
/// about +X nose, +Y up, +Z right. This adapter uses equal principal inertias.
/// Release with assist to brake individual axes, otherwise angular momentum
/// persists. Jets are the signed fractions delivered on average over the tick.
pub fn steer(input: &str) -> Result<String, String> {
    if input.len() > 4096 {
        return Err("oversize steering command".into());
    }
    let p: Pilot = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if p.trim.is_some() && p.couples.is_none()
        || !near_unit(p.attitude_xyzw)
        || !p.omega_rad_s.iter().all(|x| x.abs() <= 4. * TAU)
        || !p.axes.iter().all(|x| x.abs() <= 1.)
        || !(0. ..=1.).contains(&p.authority)
        || !(0. ..=0.25).contains(&p.step_s)
        || !(0. ..=100.).contains(&p.rcs_kg)
        || !p.air_rad_s2.iter().all(|x| x.abs() <= 1000.)
    {
        return Err("invalid steering quaternion, rates, axes, interval or propellant".into());
    }
    if let Some(groups) = &p.couples
        && p.step_s > 0.
    {
        return serde_json::to_string(&mounted(&p, groups)?).map_err(|e| e.to_string());
    }
    let mut pose = Rotation::from_quaternion(p.attitude_xyzw.into());
    // Half of the push from the air acts before the jets and half after.
    let push = Vec3::from(p.air_rad_s2) * (0.5 * p.step_s);
    let mut omega = Vec3::from(p.omega_rad_s) + push;
    let mut fuel = p.rcs_kg;
    let mut impulse = Vec3::zeros();
    let mut left = p.step_s;
    // At most three axis stops, one exhaustion and a final coast.
    for _ in 0..5 {
        if left == 0. {
            break;
        }
        let mut jets = Vec3::zeros();
        let mut targets = Vec3::zeros();
        let mut stops = [f64::INFINITY; 3];
        for i in 0..3 {
            let axis = p.axes[i];
            if fuel == 0. || p.authority == 0. {
                continue;
            }
            if axis != 0. && omega[i] * axis.signum() < RATE_LIMIT {
                jets[i] = axis * p.authority;
                targets[i] = axis.signum() * RATE_LIMIT;
            } else if axis == 0. && p.assist && omega[i] != 0. {
                jets[i] = -omega[i].signum() * p.authority;
            } else {
                continue;
            }
            stops[i] = (targets[i] - omega[i]) / (jets[i] * AUTHORITY);
        }
        let flow = RCS_FLOW * jets.abs().sum();
        let empty = if flow > 0. {
            fuel / flow
        } else {
            f64::INFINITY
        };
        let dt = stops.iter().copied().fold(left.min(empty), f64::min);
        let mut next = omega + jets * (dt * AUTHORITY);
        for i in 0..3 {
            if dt >= stops[i] {
                next[i] = targets[i];
            }
        }
        // Integrate body rates by right multiplication. Midpoint rotation
        // is exact for a fixed axis. Resolve changes of axis at 120 Hz.
        let n = (dt * 120.).ceil().max(1.) as usize;
        let h = dt / n as f64;
        for i in 0..n {
            let mid = omega + (next - omega) * ((i as f64 + 0.5) / n as f64);
            pose *= Rotation::from_scaled_axis(mid * h);
        }
        impulse += jets * dt;
        fuel = if dt >= empty {
            0.
        } else {
            (fuel - flow * dt).max(0.)
        };
        omega = next;
        left -= dt;
    }
    if left != 0. {
        return Err("steering interval did not advance".into());
    }
    omega += push;
    pose.renormalize();
    let out = Attitude {
        jet_force_n: None,
        trim_duty: None,
        attitude_xyzw: if p.step_s == 0. {
            p.attitude_xyzw
        } else {
            pose.coords.into()
        },
        omega_rad_s: omega.into(),
        rcs_kg: fuel,
        jets: if p.step_s == 0. {
            [0.; 3]
        } else {
            (impulse / p.step_s).map(|x| x.clamp(-1., 1.)).into()
        },
    };
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    const R: f64 = Pull::OLDER.r;
    const MU: f64 = Pull::OLDER.mu;
    use serde_json::{Value, json};

    fn command() -> Input {
        Input {
            drive: Drive::Standard,
            state: None,
            altitude_m: None,
            eccentricity: None,
            dry_kg: 12_000.,
            fuel_kg: None,
            step_s: 0.,
            throttle: 0.,
            aim: Aim::Prograde,
            samples: 0,
            globe: false,
            centre: None,
        }
    }

    fn fly(q: &Input) -> Report {
        let (state, impact) = advance(q).unwrap();
        report(q, state, impact).unwrap()
    }

    fn near(actual: f64, expected: f64, tolerance: f64) {
        assert!(
            (actual - expected).abs() <= tolerance,
            "{actual} != {expected} ± {tolerance}"
        );
    }

    fn radius(p: [f64; 3]) -> f64 {
        p[0].hypot(p[1]).hypot(p[2])
    }

    #[test]
    fn starts_at_periapsis_and_draws_one_orbit() {
        for e in [0., 0.2, 0.79] {
            let q = Input {
                eccentricity: Some(e),
                samples: 256,
                ..command()
            };
            let out = fly(&q);
            let r = R + 400_000.;
            let a = r / (1. - e);
            assert_eq!(out.state.position_m, [r, 0., 0.]);
            near(out.speed_m_s, (MU * (2. / r - 1. / a)).sqrt(), 1e-10);
            near(out.altitude_m, 400_000., 1e-8);
            near(out.periapsis_m, 400_000., 1e-8);
            near(out.apoapsis_m.unwrap(), 2. * a - r - R, 1e-5);
            near(out.period_s.unwrap(), TAU * (a.powi(3) / MU).sqrt(), 1e-8);
            near(out.delta_v_m_s, EXHAUST * (5_f64 / 3.).ln(), 1e-10);
            assert_eq!(out.path_m.len(), 257);
            assert_eq!(out.path_m[0], out.state.position_m);
            near(out.path_m[128][0], r - 2. * a, 1e-5);
            near(out.path_m[256][0], r, 1e-7);
            assert!(!out.impact);
        }
    }

    #[test]
    fn inertial_axis_is_fixed_in_earth_coordinates_and_rejects_bad_vectors() {
        let mut q = json!({"dry_kg":12000,"step_s":0.01,"throttle":1,"samples":0,
            "aim":{"inertial":[0,0,-1]}});
        let answer: Value = serde_json::from_str(&crate::sandbox(&q.to_string()).unwrap()).unwrap();
        near(
            answer["state"]["velocity_m_s"][2].as_f64().unwrap(),
            -0.1,
            2e-6,
        );
        for invalid in [
            json!([0, 0, 0]),
            json!([1, 1, 1]),
            json!([1, 0]),
            json!([null, 0, 0]),
        ] {
            q["aim"]["inertial"] = invalid;
            assert!(crate::sandbox(&q.to_string()).is_err());
        }
        let mut burn = Input {
            aim: Aim::Inertial([0., 0., -1.]),
            step_s: 60.,
            throttle: 1.,
            ..command()
        };
        let out = fly(&burn);
        burn.step_s = 1.;
        for _ in 0..60 {
            burn.state = Some(fly(&burn).state);
        }
        let small = burn.state.unwrap();
        for i in 0..3 {
            near(out.state.position_m[i], small.position_m[i], 1e-4);
            near(out.state.velocity_m_s[i], small.velocity_m_s[i], 1e-7);
        }
    }

    fn pilot() -> Value {
        json!({"attitude_xyzw":[0,0,0,1],"omega_rad_s":[0,0,0],"axes":[0,0,1],
               "step_s":0.25,"assist":false,"rcs_kg":100.0})
    }

    fn rotate(p: &mut Value) -> Value {
        let out: Value = serde_json::from_str(&steer(&p.to_string()).unwrap()).unwrap();
        for key in ["attitude_xyzw", "omega_rad_s", "rcs_kg"] {
            p[key] = out[key].clone();
        }
        out
    }

    #[test]
    fn body_pitch_accelerates_coasts_and_brakes_without_overshoot() {
        let mut p = pilot();
        let accelerated = rotate(&mut p);
        let angle = 0.5 * AUTHORITY * 0.25_f64.powi(2);
        near(
            accelerated["attitude_xyzw"][2].as_f64().unwrap(),
            (angle / 2.).sin(),
            1e-13,
        );
        near(
            accelerated["omega_rad_s"][2].as_f64().unwrap(),
            AUTHORITY * 0.25,
            1e-14,
        );
        near(accelerated["rcs_kg"].as_f64().unwrap(), 99.875, 1e-12);
        p["axes"] = json!([0, 0, 0]);
        let coast = rotate(&mut p);
        near(
            coast["attitude_xyzw"][2].as_f64().unwrap(),
            (1.5 * angle).sin(),
            1e-13,
        );
        assert_eq!(coast["rcs_kg"], accelerated["rcs_kg"]);
        p["assist"] = json!(true);
        let braked = rotate(&mut p);
        near(
            braked["attitude_xyzw"][2].as_f64().unwrap(),
            (2. * angle).sin(),
            1e-13,
        );
        assert_eq!(braked["omega_rad_s"][2], 0.);
        assert_eq!(braked["jets"][2], -1.);
        assert_eq!(braked["rcs_kg"], 99.75);
    }

    #[test]
    fn jet_impulse_stops_at_rate_limit_and_splits_at_rcs_exhaustion() {
        let mut p = pilot();
        p["omega_rad_s"] = json!([0, 0, 50_f64.to_radians()]);
        let capped = rotate(&mut p);
        near(capped["jets"][2].as_f64().unwrap(), 0.4, 1e-12);
        near(capped["rcs_kg"].as_f64().unwrap(), 99.95, 1e-12);
        near(
            capped["omega_rad_s"][2].as_f64().unwrap(),
            RATE_LIMIT,
            1e-14,
        );
        assert_eq!(rotate(&mut p)["rcs_kg"], capped["rcs_kg"]);
        p = pilot();
        p["axes"] = json!([1, -1, 0.5]);
        p["rcs_kg"] = json!(0.0125);
        let empty = rotate(&mut p);
        assert_eq!(empty["rcs_kg"], 0.);
        for (i, axis) in [1., -1., 0.5].into_iter().enumerate() {
            near(empty["jets"][i].as_f64().unwrap(), axis * 0.04, 1e-12);
            near(
                empty["omega_rad_s"][i].as_f64().unwrap(),
                axis * AUTHORITY * 0.01,
                1e-12,
            );
        }
        p["axes"] = json!([0, 0, 0]);
        p["assist"] = json!(true);
        assert_eq!(rotate(&mut p)["omega_rad_s"], empty["omega_rad_s"]);
    }

    #[test]
    fn the_air_turns_the_craft_and_assist_resists_it() {
        let turn = |assist: bool, push: f64| {
            let mut p = pilot();
            p["axes"] = json!([0, 0, 0]);
            p["assist"] = json!(assist);
            p["step_s"] = json!(0.025);
            p["air_rad_s2"] = json!([0, 0, push]);
            for _ in 0..40 {
                rotate(&mut p);
            }
            p["omega_rad_s"][2].as_f64().unwrap()
        };
        near(turn(false, 0.5), 0.5, 1e-12);
        assert!(turn(true, 0.5).abs() < 0.01);
        // More than the jets can hold.
        assert!(turn(true, 4.) > 2.);
        assert_eq!(turn(false, 0.), 0.);
    }

    #[test]
    fn pilot_validation_pause_and_exact_replay() {
        let mut p = pilot();
        p["axes"] = json!([0.8, -0.2, 0.7]);
        p["step_s"] = json!(0.016);
        for _ in 0..12 {
            rotate(&mut p);
        }
        let cut = p.clone();
        let replay = rotate(&mut p);
        let mut restored: Value = serde_json::from_str(&cut.to_string()).unwrap();
        assert_eq!(rotate(&mut restored), replay);
        p["step_s"] = json!(0.);
        let paused = rotate(&mut p);
        for k in ["omega_rad_s", "attitude_xyzw", "rcs_kg"] {
            assert_eq!(paused[k], replay[k]);
        }
        for (key, value) in [
            ("axes", json!([0, 2, 0])),
            ("attitude_xyzw", json!([0, 0, 0, 0])),
            ("omega_rad_s", json!([1e100, 0, 0])),
            ("rcs_kg", json!(-1)),
            ("step_s", json!(0.251)),
        ] {
            let mut bad = pilot();
            bad[key] = value;
            assert!(steer(&bad.to_string()).is_err());
        }
    }

    #[test]
    fn degraded_torque_applies_to_pilot_and_assist() {
        let mut p = json!({"attitude_xyzw":[0,0,0,1],"omega_rad_s":[0,0.5,0],"axes":[1,0,0],
            "step_s":0.25,"assist":true,"rcs_kg":100.0,"authority":0.25});
        let out: Value = serde_json::from_str(&steer(&p.to_string()).unwrap()).unwrap();
        assert_eq!(out["jets"], json!([0.25, -0.25, 0.0]));
        p["authority"] = json!(0.0);
        let out: Value = serde_json::from_str(&steer(&p.to_string()).unwrap()).unwrap();
        assert_eq!(out["rcs_kg"], p["rcs_kg"]);
        assert_eq!(out["omega_rad_s"], json!([0.0, 0.5, 0.0]));
        p["authority"] = json!(1.01);
        assert!(steer(&p.to_string()).is_err());
    }

    #[test]
    fn all_six_commands_steer_and_use_propellant() {
        let dt = 0.01;
        let base = json!({"step_s":dt,"dry_kg":12000,"samples":0,"throttle":1,"aim":"prograde"});
        let coast = fly(&Input {
            step_s: dt,
            ..command()
        });
        for (aim, axis, sign) in [
            ("prograde", 1, 1.),
            ("retrograde", 1, -1.),
            ("radial-out", 0, 1.),
            ("radial-in", 0, -1.),
            ("normal", 2, 1.),
            ("anti-normal", 2, -1.),
        ] {
            let mut q = base.clone();
            q["aim"] = json!(aim);
            let answer: Value =
                serde_json::from_str(&crate::sandbox(&q.to_string()).unwrap()).unwrap();
            let state: State = serde_json::from_value(answer["state"].clone()).unwrap();
            assert_eq!(answer["path_m"], json!([]));
            near(answer["thrust_n"].as_f64().unwrap(), MAX_THRUST, 0.);
            near(state.fuel_kg, 8000. - dt * MAX_THRUST / EXHAUST, 1e-10);
            for i in 0..3 {
                let expected = if i == axis { sign * 10. * dt } else { 0. };
                near(
                    state.velocity_m_s[i] - coast.state.velocity_m_s[i],
                    expected,
                    3e-6,
                );
            }
        }
    }

    #[test]
    fn moving_normal_burn_matches_independent_solution_and_substeps() {
        // SciPy solve_ivp DOP853, rtol=1e-13, atol=1e-14, max_step=0.125 s
        // a=-mu*r/|r|^3 + unit(r cross v)*146000/(20000-t*146000/ve).
        let q = Input {
            step_s: 120.,
            throttle: 0.73,
            aim: Aim::Normal,
            ..command()
        };
        let out = fly(&q);
        let reference_r = [6708581.507819912, 915543.0366732018, 56179.18596694161];
        let reference_v = [-1037.1514490422644, 7540.229287487017, 968.5190669635833];
        let mut small = Input { step_s: 0.5, ..q };
        for _ in 0..240 {
            small.state = Some(fly(&small).state);
        }
        for state in [out.state, small.state.unwrap()] {
            for i in 0..3 {
                near(state.position_m[i], reference_r[i], 1e-4);
                near(state.velocity_m_s[i], reference_v[i], 1e-7);
            }
            near(state.fuel_kg, 4116.211293179716, 1e-8);
            near(state.time_s, 120., 0.);
        }
    }

    #[test]
    fn burnout_switches_to_coast_at_exhaustion() {
        let mut q = Input {
            fuel_kg: Some(50.),
            step_s: 300.,
            throttle: 1.,
            ..command()
        };
        let one = fly(&q);
        assert_eq!(one.state.fuel_kg, 0.);
        assert_eq!(one.thrust_n, 0.);
        assert_eq!(one.delta_v_m_s, 0.);
        q.step_s = 50. / (MAX_THRUST / EXHAUST);
        let cutoff = fly(&q);
        q.state = Some(cutoff.state);
        q.step_s = 300. - q.step_s;
        let coast = fly(&q);
        assert_eq!(one.state, coast.state);
        q.throttle = 0.;
        assert_eq!(coast.state, fly(&q).state);
    }

    #[test]
    fn impact_stops_clock_and_spending_at_first_contact() {
        let mut q = Input {
            state: Some(State {
                position_m: [R + 1000., 0., 0.],
                velocity_m_s: [-500., 0., 0.],
                fuel_kg: 8000.,
                time_s: 42.,
            }),
            step_s: 300.,
            throttle: 1.,
            aim: Aim::RadialIn,
            samples: 50,
            ..command()
        };
        let hit = fly(&q);
        assert!(hit.impact && hit.path_m.is_empty());
        let dt = hit.state.time_s - 42.;
        assert!((1.9..2.).contains(&dt));
        assert!(hit.speed_m_s > 500.);
        near(radius(hit.state.position_m), R, 3e-9);
        near(hit.state.fuel_kg, 8000. - MAX_THRUST * dt / EXHAUST, 1e-8);
        assert_eq!(hit.thrust_n, 0.);
        q.state = Some(hit.state);
        assert_eq!(fly(&q).state, hit.state);
    }

    #[test]
    fn catches_interior_grazes_even_when_both_endpoints_clear_the_surface() {
        for offset in [-10., 10.] {
            let rp = R + offset;
            let e = 0.1;
            let a = rp / (1. - e);
            let (position_m, velocity_m_s) = coast(
                MU,
                [rp, 0., 0.],
                [0., (MU * (1. + e) / rp).sqrt(), 0.],
                -100.,
            )
            .unwrap();
            let far = coast(MU, position_m, velocity_m_s, 200.).unwrap().0;
            assert!(radius(far) > R && radius(position_m) > R);
            let mut q = Input {
                state: Some(State {
                    position_m,
                    velocity_m_s,
                    fuel_kg: 0.,
                    time_s: 0.,
                }),
                samples: 64,
                ..command()
            };
            let path = fly(&q).path_m;
            q.step_s = 200.;
            let out = fly(&q);
            assert_eq!(out.impact, offset < 0.);
            if offset < 0. {
                let anomaly = ((1. - R / a) / e).acos();
                let t = 100. - (anomaly - e * anomaly.sin()) * (a.powi(3) / MU).sqrt();
                near(out.state.time_s, t, 1e-7);
                for i in 0..3 {
                    near(path[64][i], out.state.position_m[i], 1e-4);
                }
            } else {
                near(out.state.time_s, 200., 0.);
            }
        }
    }

    #[test]
    fn upward_burn_with_two_interior_surface_crossings_stops_at_the_first() {
        // Both boundary states are outside and climbing. Independent SciPy
        // DOP853 with a sphere event and 0.0625 s maximum step finds roots at
        // 8.9030079959 and 28.3143479196 seconds.
        for step_s in [28.359037842601538, 5., 1., 0.25, 1. / 60.] {
            let mut q = Input {
                dry_kg: 8900.,
                state: Some(State {
                    position_m: [6371002.423561906, 0., 0.],
                    velocity_m_s: [1.1971242427825928, 7731.92778635025, 0.],
                    time_s: 0.,
                    fuel_kg: 4803.802981972694,
                }),
                step_s,
                throttle: 1.,
                ..command()
            };
            let mut hit = fly(&q);
            while !hit.impact && hit.state.time_s < 10. {
                q.state = Some(hit.state);
                hit = fly(&q);
            }
            assert!(hit.impact);
            near(hit.state.time_s, 8.9030079959, 1e-6);
            near(hit.state.fuel_kg, 4409.08378207, 5e-5);
            near(hit.state.position_m[1], 69420.041686, 0.01);
            near(hit.state.velocity_m_s[1], 7863.29299138, 2e-5);
        }
    }

    fn at_rest(fuel_kg: f64) -> Input {
        Input {
            aim: Aim::Retrograde,
            state: Some(State {
                position_m: [R + 400_000., 0., 0.],
                velocity_m_s: [0.; 3],
                time_s: 0.,
                fuel_kg,
            }),
            step_s: 120.,
            throttle: 1.,
            ..command()
        }
    }

    #[test]
    fn held_brake_spends_exact_weight_balancing_fuel_and_releases() {
        let mut q = at_rest(8000.);
        let g = MU / (R + 400_000.).powi(2);
        let out = fly(&q);
        let wet = 20_000. * (-g * q.step_s / EXHAUST).exp();
        near(out.state.fuel_kg, wet - q.dry_kg, 1e-10);
        near(out.thrust_n, wet * g, 1e-9);
        assert_eq!(out.state.position_m, q.state.unwrap().position_m);
        assert_eq!(out.speed_m_s, 0.);
        q.step_s = 1.;
        for _ in 0..120 {
            q.state = Some(fly(&q).state);
        }
        let held = q.state.unwrap();
        assert_eq!(held.position_m, out.state.position_m);
        near(held.fuel_kg, out.state.fuel_kg, 1e-9);
        q.throttle = 0.;
        let released = fly(&q);
        assert!(released.state.velocity_m_s[0] < -8.);
        assert_eq!(released.state.fuel_kg, held.fuel_kg);
    }

    #[test]
    fn underpowered_braking_from_rest_falls_and_spends_only_commanded_fuel() {
        let mut q = at_rest(8000.);
        q.throttle = 0.5;
        q.step_s = 20.;
        let out = fly(&q);
        near(out.state.fuel_kg, 8000. - 100_000. * 20. / EXHAUST, 1e-10);
        near(out.thrust_n, 100_000., 0.);
        assert!(out.state.velocity_m_s[0] < -70.);
        q.step_s = 1.;
        for _ in 0..20 {
            q.state = Some(fly(&q).state);
        }
        let small = q.state.unwrap();
        near(out.state.position_m[0], small.position_m[0], 1e-5);
        near(out.state.velocity_m_s[0], small.velocity_m_s[0], 1e-7);
    }

    #[test]
    fn near_balance_with_a_micrometre_per_second_of_drift_settles_without_jitter() {
        let mut q = at_rest(8000.);
        q.step_s = 30.;
        let g = MU / (R + 400_000.).powi(2);
        q.state.as_mut().unwrap().velocity_m_s = [0., 1e-6, 0.];
        for ratio in [0.999999, 1., 1.000001] {
            q.throttle = ratio * g * 20_000. / MAX_THRUST;
            let out = fly(&q);
            assert_eq!(out.speed_m_s, 0.);
            near(out.altitude_m, 400_000., 1e-5);
            near(out.thrust_n, g * (out.state.fuel_kg + q.dry_kg), 1e-5);
        }
    }

    #[test]
    fn a_large_propellant_fraction_brakes_before_the_dry_mass_limit() {
        let mut q = at_rest(500.);
        q.dry_kg = 1.;
        q.step_s = 30.;
        q.state.as_mut().unwrap().velocity_m_s = [0., 1000., 0.];
        let out = fly(&q);
        assert_eq!(out.speed_m_s, 0.);
        assert!((350. ..400.).contains(&out.state.fuel_kg));
    }

    #[test]
    fn distant_nearly_balanced_descent_uses_local_gravity() {
        let mut q = at_rest(8000.);
        let r = R + 1e9;
        q.step_s = 30.;
        q.throttle = 0.99 * MU / r.powi(2) * 20_000. / MAX_THRUST;
        let state = q.state.as_mut().unwrap();
        state.position_m = [r, 0., 0.];
        state.velocity_m_s = [-1e-6, 0., 0.];
        let out = fly(&q);
        near(out.state.time_s, 30., 0.);
        assert!(out.state.velocity_m_s[0] < -1e-4);
        assert!(out.state.fuel_kg < 8000.);
    }

    #[test]
    fn exhaustion_in_hold_splits_free_fall_at_the_mass_limit() {
        let q = at_rest(100.);
        let out = fly(&q);
        let start = q.state.unwrap();
        let g = MU / (R + 400_000.).powi(2);
        let stop = EXHAUST / g * (12_100_f64 / 12_000.).ln();
        let (r, v) = coast(MU, start.position_m, start.velocity_m_s, q.step_s - stop).unwrap();
        assert_eq!(out.state.fuel_kg, 0.);
        assert_eq!(out.thrust_n, 0.);
        near(out.state.position_m[0], r[0], 1e-6);
        near(out.state.velocity_m_s[0], v[0], 1e-8);
    }

    #[test]
    fn retrograde_reaches_rest_inside_a_tick_without_flipping_the_axis() {
        let mut q = at_rest(11453.16099833764);
        q.dry_kg = 10_800.;
        q.step_s = 270.;
        let start = q.state.as_mut().unwrap();
        start.position_m = [27187040.8871, 0., 0.];
        start.velocity_m_s = [0., 2439.404760832, 0.];
        let out = fly(&q);
        assert_eq!(out.speed_m_s, 0.);
        assert!((1800. ..2200.).contains(&out.state.fuel_kg));
        assert!((6000. ..8000.).contains(&out.thrust_n));
        q.step_s = 1.;
        for _ in 0..270 {
            q.state = Some(fly(&q).state);
        }
        let small = q.state.unwrap();
        assert_eq!(small.velocity_m_s, [0.; 3]);
        near(out.state.fuel_kg, small.fuel_kg, 1e-5);
        for i in 0..3 {
            near(out.state.position_m[i], small.position_m[i], 0.001);
        }
    }

    #[test]
    fn escaping_and_radial_paths_remain_finite() {
        let mut q = Input {
            samples: 64,
            ..command()
        };
        let mut s = q.initial().unwrap();
        s.velocity_m_s = [2000., 12_000., 0.];
        q.state = Some(s);
        let out = fly(&q);
        assert!(out.apoapsis_m.is_none() && out.period_s.is_none());
        assert!(out.path_m.windows(2).all(|p| radius(p[1]) > radius(p[0])));
        near(radius(out.path_m[64]), 6. * R, 1e-7);
        s.velocity_m_s = [-200., 0., 0.];
        q.state = Some(s);
        near(radius(fly(&q).path_m[64]), R, 1e-7);
        q.aim = Aim::Normal;
        q.step_s = 10.;
        q.throttle = 1.;
        assert!(advance(&q).is_err());
    }

    #[test]
    fn checkpoints_roundtrip_and_path_density_cannot_affect_motion() {
        let mut q =
            json!({"dry_kg":12000,"step_s":0.125,"throttle":0.36,"aim":"normal","samples":0});
        let execute = |q: &Value| -> Value {
            serde_json::from_str(&crate::sandbox(&q.to_string()).unwrap()).unwrap()
        };
        for i in 0..64 {
            let checkpoint = execute(&q);
            q["samples"] = json!(i * 4);
            assert_eq!(execute(&q)["state"], checkpoint["state"]);
            q["state"] = checkpoint["state"].clone();
            q["step_s"] = json!(0.);
            q["fuel_kg"] = json!(0.);
            q["altitude_m"] = json!(0.);
            assert_eq!(execute(&q)["state"], checkpoint["state"]);
            q["step_s"] = json!(0.125);
        }
        assert_eq!(q["state"]["time_s"], 8.);
    }

    #[test]
    fn rejects_malformed_states_and_unbounded_work() {
        let q = json!({"dry_kg":12000,"step_s":0.125,"throttle":0.36,"aim":"normal","samples":0});
        for (key, bad) in [
            ("step_s", json!(-1)),
            ("step_s", json!(301)),
            ("samples", json!(257)),
            ("throttle", json!(1.1)),
            ("throttle", json!(-0.1)),
            ("dry_kg", json!(0)),
            ("fuel_kg", json!(-10)),
            ("eccentricity", json!(1)),
            ("altitude_m", json!(-100)),
            ("aim", json!("sideways")),
            (
                "state",
                json!({"position_m":[0,0,0],"velocity_m_s":[0,0,0],"fuel_kg":1,"time_s":0}),
            ),
            (
                "state",
                json!({"position_m":[0,0,7000000],"velocity_m_s":[0,0,0],"fuel_kg":1,"time_s":-1}),
            ),
            ("surprise", json!(5)),
        ] {
            let mut bad_q = q.clone();
            bad_q[key] = bad;
            assert!(crate::sandbox(&bad_q.to_string()).is_err(), "{bad_q}");
        }
        assert!(crate::sandbox(&" ".repeat(4097)).is_err());
        assert!(crate::sandbox(&q.to_string().replace("12000", "1e999")).is_err());
    }

    #[cfg(feature = "surface")]
    #[test]
    fn orbits_and_burns_over_the_globe() {
        let globe = Pull::GLOBE;
        let near_globe = Input {
            altitude_m: Some(100_000.),
            samples: 64,
            globe: true,
            ..command()
        };
        let start = fly(&near_globe);
        let r = globe.r + 100_000.;
        near(start.speed_m_s, (globe.mu / r).sqrt(), 1e-9);
        let period = start.period_s.unwrap();
        near(period, TAU * (r.powi(3) / globe.mu).sqrt(), 1e-6);
        let mut state = start.state;
        for _ in 0..10 {
            let out = fly(&Input {
                state: Some(state),
                step_s: period / 10.,
                globe: true,
                ..command()
            });
            near(out.altitude_m, 100_000., 1e-3);
            state = out.state;
        }
        let gap = Vec3::from(state.position_m) - Vec3::from(start.state.position_m);
        near(gap.norm(), 0., 0.01);
        // Long steps with the engine on stay inside the step budget, and end
        // on the ground of the globe or above it.
        for aim in [Aim::Prograde, Aim::Retrograde, Aim::RadialIn, Aim::Normal] {
            for throttle in [0.05, 1.] {
                let (mut state, mut hit) = (start.state, false);
                for _ in 0..10 {
                    (state, hit) = advance(&Input {
                        state: Some(state),
                        step_s: 300.,
                        throttle,
                        aim,
                        globe: true,
                        ..command()
                    })
                    .unwrap();
                    assert!(radius(state.position_m) >= globe.r - 1e-6);
                    if hit {
                        near(radius(state.position_m), globe.r, 1e-6);
                        break;
                    }
                }
                assert_eq!(hit, matches!(aim, Aim::Retrograde | Aim::RadialIn));
            }
        }
    }
}
