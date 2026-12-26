//! Bodies whose surface and pull a ball cannot describe. See docs/irregular-bodies.md.
mod pull;
mod shape;

use crate::{Body, Vec3, attractor::*, integrate};
use gravity_spatial::Rotation;
use nalgebra::{Quaternion, UnitQuaternion};
pub use pull::{Pull, Sample};
use serde::{Deserialize, Serialize};
pub use shape::{Foot, MAX_TRIANGLES, Mesh, Shape};
use std::sync::Arc;

/// A steady spin, optionally carried around a fixed axis. The second part describes
/// tumbling bodies with two equal moments of inertia.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Spin {
    /// Instant at which body and inertial axes differ by `attitude_xyzw` alone.
    #[serde(with = "epoch")]
    pub epoch_us: i64,
    pub attitude_xyzw: [f64; 4],
    /// Along an axis fixed in the body, in body axes.
    pub spin_rad_s: Vec3,
    /// Along an axis fixed in space, in inertial axes.
    pub precession_rad_s: Vec3,
}

/// Decimal strings, as in the other recorded formats. JSON numbers lose large instants.
mod epoch {
    use serde::{Deserialize, Deserializer, Serializer, de::Error};
    pub fn serialize<S: Serializer>(v: &i64, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&v.to_string())
    }
    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<i64, D::Error> {
        String::deserialize(d)?.parse().map_err(D::Error::custom)
    }
}

/// Everything an author supplies, and all that is saved.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub mu_m3_s2: f64,
    pub mesh: Mesh,
    pub spin: Spin,
}

struct Compiled {
    definition: Definition,
    shape: Shape,
    pull: Pull,
    start: Rotation,
    turn: f64,
    fingerprint: u64,
}

/// A compiled body. Clones share it.
#[derive(Clone, Serialize, Deserialize)]
#[serde(try_from = "Definition", into = "Definition")]
pub struct Irregular(Arc<Compiled>);

impl std::fmt::Debug for Irregular {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Irregular")
            .field("mu_m3_s2", &self.0.definition.mu_m3_s2)
            .field("triangles", &self.0.shape.triangles().len())
            .field("spin", &self.0.definition.spin)
            .finish()
    }
}
impl PartialEq for Irregular {
    fn eq(&self, other: &Self) -> bool {
        Arc::ptr_eq(&self.0, &other.0) || self.0.definition == other.0.definition
    }
}
impl TryFrom<Definition> for Irregular {
    type Error = String;
    fn try_from(definition: Definition) -> Result<Self, String> {
        Self::new(definition)
    }
}
impl From<Irregular> for Definition {
    fn from(body: Irregular) -> Self {
        body.0.definition.clone()
    }
}

fn turned(rate: Vec3, seconds: f64) -> Rotation {
    let speed = rate.norm();
    if speed == 0. {
        return Rotation::identity();
    }
    let (sin, cos) = libm::sincos(0.5 * speed * seconds);
    UnitQuaternion::new_unchecked(Quaternion::from_parts(cos, rate * (sin / speed)))
}

impl Irregular {
    pub fn new(definition: Definition) -> Result<Self, String> {
        let shape = Shape::new(&definition.mesh)?;
        let pull = Pull::new(&shape, definition.mu_m3_s2)?;
        let spin = &definition.spin;
        let start = gravity_spatial::rotation(spin.attitude_xyzw)?;
        let turn = spin.spin_rad_s.norm() + spin.precession_rad_s.norm();
        if !(0.0..=0.1).contains(&turn) {
            return Err("spin outside 0 to 0.1 rad/s".into());
        }
        let numbers = [definition.mu_m3_s2]
            .into_iter()
            .chain(spin.attitude_xyzw)
            .chain(spin.spin_rad_s.iter().copied())
            .chain(spin.precession_rad_s.iter().copied())
            .chain(shape.vertices_m().iter().flat_map(|v| [v.x, v.y, v.z]))
            .map(f64::to_bits);
        let corners = shape.triangles().iter().flatten().map(|&k| u64::from(k));
        let fingerprint = digest(numbers.chain([spin.epoch_us as u64]).chain(corners));
        Ok(Self(Arc::new(Compiled {
            fingerprint,
            definition,
            shape,
            pull,
            start,
            turn,
        })))
    }
    pub fn definition(&self) -> &Definition {
        &self.0.definition
    }
    pub fn shape(&self) -> &Shape {
        &self.0.shape
    }
    /// Gravity in body axes.
    pub fn field(&self) -> &Pull {
        &self.0.pull
    }
    fn elapsed(&self, at_us: i64, after_s: f64) -> f64 {
        (i128::from(at_us) - i128::from(self.0.definition.spin.epoch_us)) as f64 / 1e6 + after_s
    }
    /// Body axes to inertial axes.
    pub fn attitude(&self, at_us: i64, after_s: f64) -> Rotation {
        let spin = &self.0.definition.spin;
        let t = self.elapsed(at_us, after_s);
        turned(spin.precession_rad_s, t) * self.0.start * turned(spin.spin_rad_s, t)
    }
    /// Turn rate in inertial axes.
    pub fn omega_rad_s(&self, attitude: &Rotation) -> Vec3 {
        let spin = &self.0.definition.spin;
        spin.precession_rad_s + attitude * spin.spin_rad_s
    }
}

impl Attractor for Irregular {
    fn mu_m3_s2(&self) -> f64 {
        self.0.definition.mu_m3_s2
    }
    fn fingerprint(&self) -> u64 {
        self.0.fingerprint
    }
    fn pull(&self, at_us: i64, after_s: f64, r_m: Vec3) -> Vec3 {
        let q = self.attitude(at_us, after_s);
        q * self
            .0
            .pull
            .at(q.inverse_transform_vector(&r_m))
            .acceleration_m_s2
    }
    fn strongest_m_s2(&self, closest_m: f64) -> f64 {
        let shape = &self.0.shape;
        // No body of this density and volume pulls harder anywhere than the solid of
        // greatest attraction, which beats the ball by (3/5) 5^(1/3).
        let near = 1.026 * self.mu_m3_s2() / shape.mean_radius_m().powi(2);
        let height = closest_m - shape.outer_radius_m();
        if height > 0. {
            near.min(self.mu_m3_s2() / height.powi(2))
        } else {
            near
        }
    }
    fn outer_radius_m(&self) -> f64 {
        self.0.shape.outer_radius_m()
    }
    fn turn_rad_s(&self) -> f64 {
        self.0.turn
    }
    fn ground(&self, at_us: i64, r_m: Vec3) -> Ground {
        let q = self.attitude(at_us, 0.);
        let foot = self.0.shape.foot(q.inverse_transform_vector(&r_m));
        let point_m = q * foot.point_m;
        let omega = self.omega_rad_s(&q);
        let velocity_m_s = omega.cross(&point_m);
        // The spin axis itself is carried around when the body precesses.
        let swing = self.0.definition.spin.precession_rad_s.cross(&omega);
        let felt = q * self.0.pull.at(foot.point_m).acceleration_m_s2
            - omega.cross(&velocity_m_s)
            - swing.cross(&point_m);
        let normal = q * foot.normal;
        Ground {
            point_m,
            normal,
            altitude_m: foot.altitude_m,
            velocity_m_s,
            up: (-felt).try_normalize(0.),
            hold_m_s2: -felt.dot(&normal),
        }
    }
    /// One kick at the midpoint covers a tick of ordinary flight. Its error is third
    /// order in the angle moved, and it uses no system math. Longer or faster coasts
    /// go to the adaptive integrator.
    fn coast(&self, from_us: i64, body: Body, dt_s: f64) -> Result<Body, String> {
        let bend = body.v_m_s.norm() * dt_s.abs() / (0.25 * body.r_m.norm());
        if dt_s.abs() <= 0.05 && bend <= 0.01 && self.0.turn * dt_s.abs() <= 0.001 {
            body.check()?;
            let half = 0.5 * dt_s;
            let middle = body.r_m + body.v_m_s * half;
            let v_m_s = body.v_m_s + self.pull(from_us, half, middle) * dt_s;
            let out = Body {
                r_m: middle + v_m_s * half,
                v_m_s,
                ..body
            };
            out.check()?;
            return Ok(out);
        }
        integrate(body, &Since(self, from_us), dt_s, None, 60)
    }
}
