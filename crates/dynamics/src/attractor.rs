//! What a craft orbits. `Round` keeps the closed forms. `irregular::Irregular` integrates.
//! Positions are inertial, about the mass center. Instants are absolute microseconds.
use crate::{Body, Field, PointMass, Thrust, Vec3, coast, integrate};

/// The surface nearest to a place, in inertial axes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ground {
    pub point_m: Vec3,
    pub normal: Vec3,
    /// Distance to the surface. Negative inside.
    pub altitude_m: f64,
    /// Velocity of the ground at that point.
    pub velocity_m_s: Vec3,
    /// Against the pull felt by something that turns with the ground at that point.
    /// None where nothing is felt.
    pub up: Option<Vec3>,
    /// Weight of a resting kilogram along the normal. Negative where the spin throws
    /// loose things off.
    pub hold_m_s2: f64,
}

pub trait Attractor: Send + Sync {
    fn mu_m3_s2(&self) -> f64;
    /// Differs between attractors that move a craft differently. For caches.
    fn fingerprint(&self) -> u64;
    /// Pull at `after_s` seconds past the instant.
    fn pull(&self, at_us: i64, after_s: f64, r_m: Vec3) -> Vec3;
    /// Upper bound on the pull everywhere at least this far from the center.
    fn strongest_m_s2(&self, closest_m: f64) -> f64;
    /// No ground lies beyond this distance from the center.
    fn outer_radius_m(&self) -> f64;
    /// Upper bound on the turn rate.
    fn turn_rad_s(&self) -> f64;
    fn ground(&self, at_us: i64, r_m: Vec3) -> Ground;
    fn coast(&self, from_us: i64, body: Body, dt_s: f64) -> Result<Body, String> {
        integrate(body, &Since(self, from_us), dt_s, None, 60)
    }
    fn burn(
        &self,
        from_us: i64,
        body: Body,
        dt_s: f64,
        thrust: Thrust,
        hz: u32,
    ) -> Result<Body, String> {
        integrate(body, &Since(self, from_us), dt_s, Some(thrust), hz)
    }
}

/// FNV-1a over words.
pub(crate) fn digest(words: impl IntoIterator<Item = u64>) -> u64 {
    words.into_iter().fold(0xcbf2_9ce4_8422_2325, |hash, word| {
        word.to_le_bytes().iter().fold(hash, |h, &byte| {
            (h ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3)
        })
    })
}

/// An attractor as a field whose time starts at an instant.
pub struct Since<'a, A: ?Sized>(pub &'a A, pub i64);
impl<A: Attractor + ?Sized> Field for Since<'_, A> {
    fn acceleration(&self, t_s: f64, body: &Body) -> Vec3 {
        self.0.pull(self.1, t_s, body.r_m)
    }
}

/// A ball that pulls as a point, with the results of `coast` and `PointMass` bit for bit.
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Round {
    pub mu_m3_s2: f64,
    pub radius_m: f64,
    pub omega_rad_s: Vec3,
}
impl Attractor for Round {
    fn mu_m3_s2(&self) -> f64 {
        self.mu_m3_s2
    }
    fn fingerprint(&self) -> u64 {
        let w = self.omega_rad_s;
        digest([self.mu_m3_s2, self.radius_m, w.x, w.y, w.z].map(f64::to_bits))
    }
    fn pull(&self, _: i64, t_s: f64, r_m: Vec3) -> Vec3 {
        let at = Body {
            r_m,
            v_m_s: Vec3::zeros(),
            mass_kg: 1.,
        };
        PointMass(self.mu_m3_s2).acceleration(t_s, &at)
    }
    fn strongest_m_s2(&self, closest_m: f64) -> f64 {
        self.mu_m3_s2 / closest_m.powi(2)
    }
    fn outer_radius_m(&self) -> f64 {
        self.radius_m
    }
    fn turn_rad_s(&self) -> f64 {
        self.omega_rad_s.norm()
    }
    fn ground(&self, at_us: i64, r_m: Vec3) -> Ground {
        let normal = r_m.try_normalize(0.).unwrap_or_else(Vec3::x);
        let point_m = normal * self.radius_m;
        let velocity_m_s = self.omega_rad_s.cross(&point_m);
        let felt = self.pull(at_us, 0., point_m) - self.omega_rad_s.cross(&velocity_m_s);
        Ground {
            point_m,
            normal,
            altitude_m: r_m.norm() - self.radius_m,
            velocity_m_s,
            up: (-felt).try_normalize(0.),
            hold_m_s2: -felt.dot(&normal),
        }
    }
    fn coast(&self, _: i64, body: Body, dt_s: f64) -> Result<Body, String> {
        let (r, v) = coast(self.mu_m3_s2, body.r_m.into(), body.v_m_s.into(), dt_s)?;
        Ok(Body {
            r_m: r.into(),
            v_m_s: v.into(),
            ..body
        })
    }
}

/// What a coast must stay clear of.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Limit {
    /// The ground, with room for a ball of this radius.
    Ground(f64),
    /// A ball about the mass center.
    Radius(f64),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Approach {
    /// Clear over the whole coast.
    Clear,
    /// Clear until this many seconds, and within a millimetre of the limit there.
    Reaches(f64),
    /// Clear until this many seconds. The work ran out there.
    Budget(f64),
}

/// First time a coast comes to the limit. Each step is short enough that the bounds on
/// pull and turn rate rule out a touch inside it. The budget counts steps.
pub fn approach(
    primary: &dyn Attractor,
    from_us: i64,
    body: Body,
    seconds: f64,
    limit: Limit,
    budget: &mut usize,
) -> Result<Approach, String> {
    let outer = primary.outer_radius_m();
    let (closest, turn) = match limit {
        Limit::Ground(margin) => (outer + margin, primary.turn_rad_s()),
        Limit::Radius(radius) => (radius, 0.),
    };
    if !(0.0..=604800.).contains(&seconds) || !(0.0..=1e21).contains(&closest) {
        return Err("invalid approach horizon or limit".into());
    }
    let (mut t, mut s) = (0., body);
    loop {
        let r = s.r_m.norm();
        let at_us = from_us
            .checked_add((t * 1e6) as i64)
            .ok_or("approach time overflow")?;
        // Away from the outer ball the ground cannot come closer by turning.
        let (gap, turn) = match limit {
            Limit::Ground(margin) if r - closest <= 0.01 * outer => {
                (primary.ground(at_us, s.r_m).altitude_m - margin, turn)
            }
            _ => (r - closest, 0.),
        };
        if gap <= 1e-3 {
            return Ok(Approach::Reaches(t));
        }
        if t >= seconds {
            return Ok(Approach::Clear);
        }
        if *budget == 0 {
            return Ok(Approach::Budget(t));
        }
        *budget -= 1;
        // The craft stays inside the gap, so nothing it meets is closer to the center.
        let pull = primary.strongest_m_s2((r - gap).max(0.));
        let speed = s.v_m_s.norm() + turn * (r + gap);
        // speed h + pull h²/2 = gap, in the form that does not cancel.
        let h = 2. * gap / (speed + (speed * speed + 2. * pull * gap).sqrt());
        if h.is_nan() || h <= 0. {
            return Err("unresolved approach".into());
        }
        let h = h.min(seconds - t);
        s = primary.coast(at_us, s, h)?;
        t += h;
    }
}
