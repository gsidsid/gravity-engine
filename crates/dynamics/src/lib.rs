//! Motion providers for non-rotating SI frames. A sampled endpoint never certifies a clear sweep.
use gravity_spatial::{Cartesian, Vec3};
use nalgebra::SVector;
use ode_solvers::{Dop853, Rk4, System, dop_shared::OutputType};
use serde::{Deserialize, Serialize};

#[cfg(feature = "flight")]
pub mod flight;
#[cfg(feature = "flight")]
pub use flight::flight;

#[derive(Copy, Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Body {
    pub r_m: Vec3,
    pub v_m_s: Vec3,
    pub mass_kg: f64,
}

impl Body {
    fn check(&self) -> Result<(), String> {
        if self
            .r_m
            .iter()
            .chain(self.v_m_s.iter())
            .all(|v| v.is_finite())
            && self.mass_kg > 0.
            && self.mass_kg.is_finite()
        {
            Ok(())
        } else {
            Err("nonfinite state or invalid mass".into())
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Thrust {
    pub force_n: Vec3,
    pub exhaust_m_s: f64,
}

/// The callback receives stage time and immutable trial state. It cannot spend resources.
pub trait Field {
    fn acceleration(&self, t_s: f64, body: &Body) -> Vec3;
}

impl<F: Fn(f64, &Body) -> Vec3> Field for F {
    fn acceleration(&self, t_s: f64, body: &Body) -> Vec3 {
        self(t_s, body)
    }
}

#[derive(Debug, Clone, Copy)]
pub struct PointMass(pub f64);
impl Field for PointMass {
    fn acceleration(&self, _: f64, s: &Body) -> Vec3 {
        if self.0 == 0. {
            return Vec3::zeros();
        }
        -self.0 * s.r_m / s.r_m.norm().powi(3)
    }
}

type State = SVector<f64, 8>;
struct Trial<'a> {
    field: &'a dyn Field,
    thrust: Option<Thrust>,
    scale: State,
}

impl Trial<'_> {
    fn decode(&self, y: &State) -> Body {
        let s = y.component_mul(&self.scale);
        Body {
            r_m: s.fixed_rows::<3>(0).into(),
            v_m_s: s.fixed_rows::<3>(3).into(),
            mass_kg: s[6],
        }
    }
}

impl System<f64, State> for Trial<'_> {
    fn system(&self, _: f64, y: &State, dy: &mut State) {
        let body = self.decode(y);
        // The pinned DOP853 tableau reports c_12=0 to System. Treat time as
        // an integrated coordinate so moving sources see the same stage as position.
        dy[7] = 1.;
        let mut a = self.field.acceleration(y[7] * self.scale[7], &body);
        dy[6] = 0.;
        if let Some(l) = self.thrust {
            a += l.force_n / body.mass_kg;
            dy[6] = -l.force_n.norm() / l.exhaust_m_s;
        }
        dy.fixed_rows_mut::<3>(0).copy_from(&body.v_m_s);
        dy.fixed_rows_mut::<3>(3).copy_from(&a);
        dy.component_div_assign(&self.scale);
    }
}

/// Integrate one smooth interval. Each caller splits at all command edges and model limits.
/// Adaptive coasts scale SI components before testing relative error. RK4 scales time
/// to an integral number of equal-width steps, as ode_solvers rounds step counts up.
pub fn integrate(
    mut body: Body,
    field: &dyn Field,
    dt_s: f64,
    thrust: Option<Thrust>,
    hz: u32,
) -> Result<Body, String> {
    body.check()?;
    if !(dt_s.abs() <= 604800. && (1..=1000).contains(&hz)) {
        return Err("invalid integration interval or cadence".into());
    }
    let steps = (dt_s.abs() * hz as f64).ceil();
    if let Some(load) = thrust
        && !(load.exhaust_m_s > 0.
            && load.exhaust_m_s.is_finite()
            && dt_s >= 0.
            && steps <= 216000.
            && load.force_n.norm() * dt_s / load.exhaust_m_s < body.mass_kg)
    {
        return Err("invalid burn or insufficient mass or step budget".into());
    }
    if dt_s == 0. {
        return Ok(body);
    }
    let mut y = State::zeros();
    y.fixed_rows_mut::<3>(0).copy_from(&body.r_m);
    y.fixed_rows_mut::<3>(3).copy_from(&body.v_m_s);
    y[6] = body.mass_kg;
    let mut scale = State::zeros();
    scale.fixed_rows_mut::<3>(0).fill(body.r_m.norm().max(1.));
    scale.fixed_rows_mut::<3>(3).fill(body.v_m_s.norm().max(1.));
    scale[6] = body.mass_kg;
    scale[7] = dt_s.abs();
    y.component_div_assign(&scale);
    let trial = Trial {
        field,
        thrust,
        scale,
    };
    let result = if thrust.is_some() {
        let mut solver = Rk4::new(
            UniformStep {
                trial: &trial,
                h: dt_s / steps,
            },
            0.,
            y,
            steps,
            1.,
        );
        solver.integrate().map_err(|e| e.to_string())?;
        *solver.y_out().last().ok_or("no RK4 endpoint")?
    } else {
        let mut solver = Dop853::from_param(
            UniformStep {
                trial: &trial,
                h: dt_s.signum(),
            },
            0.,
            dt_s.abs(),
            1.,
            y,
            1e-12,
            1e-14,
            0.9,
            0.,
            0.333,
            6.,
            dt_s.abs().min(120.),
            0.,
            10000,
            1000,
            OutputType::Sparse,
        );
        solver.integrate().map_err(|e| e.to_string())?;
        *solver.y_out().last().ok_or("no DOP853 endpoint")?
    };
    let initial = body.mass_kg;
    body = trial.decode(&result);
    body.mass_kg = initial - thrust.map_or(0., |l| l.force_n.norm() * dt_s / l.exhaust_m_s);
    body.check()?;
    Ok(body)
}

struct UniformStep<'a> {
    trial: &'a Trial<'a>,
    h: f64,
}
impl System<f64, State> for UniformStep<'_> {
    fn system(&self, t: f64, y: &State, d: &mut State) {
        self.trial.system(t * self.h, y, d);
        *d *= self.h;
    }
}

pub fn coast(
    mu: f64,
    position: [f64; 3],
    velocity: [f64; 3],
    dt_s: f64,
) -> Result<Cartesian, String> {
    let s = Body {
        r_m: position.into(),
        v_m_s: velocity.into(),
        mass_kg: 1.,
    };
    s.check()?;
    if !(mu.is_finite() && mu > 0. && dt_s.abs() <= 604800. && s.r_m.norm() > 0.) {
        return Err("invalid gravity, position or horizon".into());
    }
    if s.r_m.cross(&s.v_m_s).norm() > 1e-12 * s.r_m.norm() * s.v_m_s.norm()
        && let Ok(out) = ricemath_orbit::propagate(
            ricemath_orbit::State {
                r: position,
                v: velocity,
            },
            dt_s,
            mu,
        )
        && out.r.iter().chain(out.v.iter()).all(|x| x.is_finite())
    {
        return Ok((out.r, out.v));
    }
    let out = integrate(s, &PointMass(mu), dt_s, None, 60)?;
    Ok((out.r_m.into(), out.v_m_s.into()))
}

pub mod attractor;
pub mod eclipse;
pub mod encounters;
pub mod irregular;
pub mod perturbations;

/// Linear ephemeris in the field's inertial frame, relative to integration start.
#[derive(Debug, Clone, Copy)]
pub struct Primary {
    pub mu_m3_s2: f64,
    pub start_m: Vec3,
    pub velocity_m_s: Vec3,
}
/// Stable ID ordering also fixes the order of floating-point summation.
pub struct Ephemerides(pub std::collections::BTreeMap<u64, Primary>);
impl Field for Ephemerides {
    fn acceleration(&self, t: f64, s: &Body) -> Vec3 {
        self.0
            .values()
            .map(|p| {
                let d = p.start_m + p.velocity_m_s * t - s.r_m;
                d * (p.mu_m3_s2 / d.norm().powi(3))
            })
            .sum()
    }
}

#[derive(Debug, Clone, Copy)]
pub struct OrbitalBasis {
    pub radial: Vec3,
    pub normal: Vec3,
    pub transverse: Vec3,
    pub prograde: Vec3,
    pub inclination_rad: f64,
    pub periapsis_m: f64,
}
pub fn basis(body: &Body, mu: f64) -> Option<OrbitalBasis> {
    if !mu.is_finite() || mu <= 0. || body.check().is_err() {
        return None;
    }
    let r = body.r_m;
    let v = body.v_m_s;
    let radial = r.try_normalize(1e-12)?;
    let h = r.cross(&v);
    let normal = h.try_normalize(1e-12 * r.norm() * v.norm())?;
    let e = (v.cross(&h) / mu - radial).norm();
    let periapsis_m = h.norm_squared() / mu / (1. + e);
    if !(periapsis_m.is_finite() && periapsis_m > 0.) {
        return None;
    }
    Some(OrbitalBasis {
        radial,
        normal,
        transverse: normal.cross(&radial),
        prograde: v.normalize(),
        inclination_rad: h.x.hypot(h.y).atan2(h.z),
        periapsis_m,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conic_energy_and_reverse() {
        let mu: f64 = 1e11;
        for f in [
            0.92,
            1.05,
            2_f64.sqrt() - 1e-9,
            2_f64.sqrt(),
            2_f64.sqrt() + 1e-9,
            1.9,
        ] {
            let r = Vec3::x() * 200000.;
            let v = Vec3::new(0., 0.6, 0.8) * (f * (mu / r.norm()).sqrt());
            let (p, u) = coast(mu, r.into(), v.into(), 3600.).unwrap();
            let energy = |r: Vec3, v: Vec3| v.norm_squared() / 2. - mu / r.norm();
            assert!((energy(p.into(), u.into()) - energy(r, v)).abs() < 1e-6);
            assert!((Vec3::from(p).cross(&Vec3::from(u)) - r.cross(&v)).norm() < 0.001);
            let (rr, vv) = coast(mu, p, u, -3600.).unwrap();
            assert!((Vec3::from(rr) - r).norm() < 1e-4);
            assert!((Vec3::from(vv) - v).norm() < 1e-6);
        }
    }
    #[test]
    fn linear_primary_and_radial_fallback() {
        let body = Body {
            mass_kg: 1.,
            r_m: Vec3::x() * 200000.,
            v_m_s: Vec3::zeros(),
        };
        let mu = 1e11;
        assert!(basis(&body, mu).is_none());
        let (r, v) = coast(mu, body.r_m.into(), body.v_m_s.into(), 1.).unwrap();
        assert!((r[0] - 199998.75).abs() < 1e-4 && (v[0] + 2.5).abs() < 1e-4);
        let orbit = Body {
            v_m_s: Vec3::y() * (mu / body.r_m.norm()).sqrt(),
            ..body
        };
        let drift = Vec3::new(12., -8., 24.);
        let field = Ephemerides(
            [(
                3,
                Primary {
                    mu_m3_s2: mu,
                    start_m: Vec3::zeros(),
                    velocity_m_s: drift,
                },
            )]
            .into(),
        );
        let moved = integrate(
            Body {
                v_m_s: orbit.v_m_s + drift,
                ..orbit
            },
            &field,
            3600.,
            None,
            60,
        )
        .unwrap();
        let (r, v) = coast(mu, orbit.r_m.into(), orbit.v_m_s.into(), 3600.).unwrap();
        assert!((moved.r_m - 3600. * drift - Vec3::from(r)).norm() < 0.001);
        assert!((moved.v_m_s - drift - Vec3::from(v)).norm() < 1e-6);
    }
    #[test]
    fn vacuum_rocket_and_depletion() {
        let s = Body {
            r_m: Vec3::zeros(),
            v_m_s: Vec3::zeros(),
            mass_kg: 10.,
        };
        let burn = Thrust {
            force_n: Vec3::y() * 100.,
            exhaust_m_s: 100.,
        };
        for hz in [60, 120, 240] {
            let out = integrate(s, &PointMass(0.), 5., Some(burn), hz).unwrap();
            assert_eq!(out.mass_kg, 5.);
            assert!((out.v_m_s.y - 100. * 2_f64.ln()).abs() < 1e-9);
        }
        assert!(integrate(s, &PointMass(0.), 10., Some(burn), 60).is_err());
    }
}
