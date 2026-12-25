//! SI, right-handed, +Z up. The frame transform is valid at one common instant.
use nalgebra::{Point3, Quaternion, UnitQuaternion, Vector3};
use serde::{Deserialize, Serialize};

pub type Vec3 = Vector3<f64>;
pub type Point = Point3<f64>;
pub type Rotation = UnitQuaternion<f64>;
pub type Cartesian = ([f64; 3], [f64; 3]);

/// Portable decimal diagnostics, including for epochs beyond the exact JS integer range.
mod decimal {
    use serde::{Deserialize, Deserializer, Serializer, de::Error};
    use std::{fmt::Display, str::FromStr};
    pub fn serialize<S: Serializer, T: Display>(value: &T, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(value)
    }
    pub fn deserialize<'de, D: Deserializer<'de>, T: FromStr + Display>(
        d: D,
    ) -> Result<T, D::Error> {
        let text = String::deserialize(d)?;
        text.parse::<T>()
            .ok()
            .filter(|x| x.to_string() == text)
            .ok_or_else(|| D::Error::custom("not a canonical decimal"))
    }
}

#[derive(Debug, Copy, Clone, PartialEq, Serialize, Deserialize)]
pub struct Motion {
    #[serde(with = "decimal")]
    pub frame: u64,
    #[serde(with = "decimal")]
    pub at_us: i64,
    pub position_m: Point,
    pub velocity_m_s: Vec3,
}

impl Motion {
    pub fn validate(&self) -> Result<(), &'static str> {
        if self
            .position_m
            .coords
            .iter()
            .chain(self.velocity_m_s.iter())
            .all(|x| x.is_finite())
        {
            Ok(())
        } else {
            Err("nonfinite motion")
        }
    }

    /// Rebase before reducing precision. Camera and target share the sampled epoch.
    pub fn render_relative(&self, camera: &Self) -> Result<[f32; 3], &'static str> {
        self.validate()?;
        camera.validate()?;
        if (self.frame, self.at_us) != (camera.frame, camera.at_us) {
            return Err("camera frame or epoch mismatch");
        }
        let delta = to_render(self.position_m - camera.position_m);
        if delta.amax() > f32::MAX as f64 {
            return Err("out of render range");
        }
        Ok(delta.cast::<f32>().into())
    }
}

pub fn from_asset(v: Vec3) -> Vec3 {
    Vec3::new(v.z, v.x, v.y)
}
pub fn to_render(v: Vec3) -> Vec3 {
    Vec3::new(v.y, v.z, v.x)
}

pub fn rotation([x, y, z, w]: [f64; 4]) -> Result<Rotation, &'static str> {
    let q = Quaternion::new(w, x, y, z);
    if !q.norm().is_finite() || q.norm() < 1e-12 {
        return Err("invalid rotation");
    }
    Ok(Rotation::new_normalize(q))
}

pub fn from_asset_rotation(q: Rotation) -> Rotation {
    Rotation::new_unchecked(Quaternion::from_parts(q.scalar(), from_asset(q.imag())))
}

pub fn canonical(q: &Rotation) -> [f64; 4] {
    let mut values: [f64; 4] = q.coords.into();
    let negative = values
        .iter()
        .rev()
        .find(|&&v| v != 0.)
        .is_some_and(|&v| v < 0.);
    for v in &mut values {
        if negative {
            *v = -*v;
        }
        if *v == 0. {
            *v = 0.;
        }
    }
    values
}

/// Accepted distance of a quaternion norm from one. It covers hundreds of products of normalized
/// rotations and costs at most eight times itself, relative to the arm, over a lift and its lower.
const NORM_SLACK: f64 = 1e-14;
/// Unit roundoff of f64.
const U: f64 = f64::EPSILON / 2.;

/// Largest distance between a computed state and the exact one, as Euclidean norms.
/// The default is an exact state.
#[derive(Debug, Copy, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct ErrorBound {
    pub position_m: f64,
    pub velocity_m_s: f64,
}

impl ErrorBound {
    fn validate(self) -> Result<Self, &'static str> {
        if [self.position_m, self.velocity_m_s]
            .iter()
            .all(|x| x.is_finite() && *x >= 0.)
        {
            Ok(self)
        } else {
            Err("invalid error bound")
        }
    }
}

/// Euclidean norm that neither overflows nor underflows before its result does.
fn length(v: Vec3) -> f64 {
    v.x.hypot(v.y).hypot(v.z)
}

#[derive(Debug, Copy, Clone)]
pub struct Frame {
    pub id: u64,
    pub origin: Motion,
    pub child_to_parent: Rotation,
    pub omega_rad_s: Vec3,
    pub acceleration_m_s2: Vec3,
}

impl Frame {
    fn norm_error(&self) -> f64 {
        (self.child_to_parent.quaternion().norm() - 1.).abs()
    }
    /// Relative error of one rotation: normalization (8u), two nested cross products (24u) and
    /// the departure of the stored quaternion from unit norm.
    fn rotation_error(&self) -> f64 {
        32. * U + 4. * self.norm_error()
    }
    fn check(&self, state: &Motion, frame: u64) -> Result<(), &'static str> {
        self.origin.validate()?;
        state.validate()?;
        if state.frame != frame || self.id == self.origin.frame || state.at_us != self.origin.at_us
        {
            return Err("frame or epoch mismatch");
        }
        if !self
            .omega_rad_s
            .iter()
            .chain(self.acceleration_m_s2.iter())
            .all(|x| x.is_finite())
            || !(0.0..=NORM_SLACK).contains(&self.norm_error())
        {
            return Err("invalid frame transform");
        }
        Ok(())
    }
    pub fn lift(&self, state: Motion) -> Result<Motion, &'static str> {
        self.check(&state, self.id)?;
        let offset = self.child_to_parent * state.position_m.coords;
        let result = Motion {
            position_m: self.origin.position_m + offset,
            velocity_m_s: self.origin.velocity_m_s
                + self.child_to_parent * state.velocity_m_s
                + self.omega_rad_s.cross(&offset),
            ..self.origin
        };
        result.validate()?;
        Ok(result)
    }
    pub fn lower(&self, state: Motion) -> Result<Motion, &'static str> {
        self.check(&state, self.origin.frame)?;
        let offset = state.position_m - self.origin.position_m;
        let inv = self.child_to_parent.inverse();
        let result = Motion {
            frame: self.id,
            at_us: state.at_us,
            position_m: (inv * offset).into(),
            velocity_m_s: inv
                * (state.velocity_m_s - self.origin.velocity_m_s - self.omega_rad_s.cross(&offset)),
        };
        result.validate()?;
        Ok(result)
    }

    /// `lift`, with a limit on the error of its result given the limit on its input.
    ///
    /// `lift` succeeds even when a distant origin absorbs the local position. Compare this limit
    /// with the accuracy you need. Pass it on to the next call to cover a chain of frames. The
    /// frame's own origin, rates and rotation are taken as exact.
    pub fn lift_with_bound(
        &self,
        state: Motion,
        input: ErrorBound,
    ) -> Result<(Motion, ErrorBound), &'static str> {
        let input = input.validate()?;
        let result = self.lift(state)?;
        let (turn, spin) = (self.rotation_error(), length(self.omega_rad_s));
        let arm = length(state.position_m.coords);
        let rate = length(state.velocity_m_s);
        // Each unit roundoff is applied first so that a finite state has a finite bound.
        let bound = ErrorBound {
            position_m: input.position_m
                + U * length(self.origin.position_m.coords)
                + (2. * U + turn) * arm
                + f64::MIN_POSITIVE,
            velocity_m_s: input.velocity_m_s
                + spin * input.position_m
                + (2. * U) * length(self.origin.velocity_m_s)
                + (2. * U + turn) * rate
                + (5. * U + turn) * arm * spin
                + f64::MIN_POSITIVE,
        };
        Ok((result, bound.validate()?))
    }

    /// `lower`, with a limit on the error of its result. See [`Frame::lift_with_bound`].
    pub fn lower_with_bound(
        &self,
        state: Motion,
        input: ErrorBound,
    ) -> Result<(Motion, ErrorBound), &'static str> {
        let input = input.validate()?;
        let result = self.lower(state)?;
        let (turn, spin) = (self.rotation_error(), length(self.omega_rad_s));
        let arm = length(state.position_m - self.origin.position_m);
        let rate = length(state.velocity_m_s - self.origin.velocity_m_s);
        let bound = ErrorBound {
            position_m: input.position_m + (2. * U + turn) * arm + f64::MIN_POSITIVE,
            velocity_m_s: input.velocity_m_s
                + spin * input.position_m
                + (2. * U + turn) * rate
                + (7. * U + turn) * arm * spin
                + f64::MIN_POSITIVE,
        };
        Ok((result, bound.validate()?))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn moving_rotating_frame_and_camera() {
        let origin = Motion {
            frame: 1,
            at_us: 9007199254740993,
            position_m: Point::new(1e12, 2e12, -3e12),
            velocity_m_s: Vec3::new(1., 2., 3.),
        };
        let frame = Frame {
            id: 2,
            origin,
            child_to_parent: Rotation::from_axis_angle(
                &Vec3::z_axis(),
                std::f64::consts::FRAC_PI_2,
            ),
            omega_rad_s: Vec3::z() * 0.1,
            acceleration_m_s2: Vec3::zeros(),
        };
        let local = Motion {
            frame: 2,
            position_m: Point::new(2., 0., 0.),
            velocity_m_s: Vec3::new(4., 0., 0.),
            ..origin
        };
        let global = frame.lift(local).unwrap();
        assert_eq!(global.render_relative(&origin).unwrap(), [2., 0., 0.]);
        assert!((global.velocity_m_s - Vec3::new(0.8, 6., 3.)).norm() < 1e-12);
        let recovered = frame.lower(global).unwrap();
        assert!((recovered.position_m - local.position_m).norm() < 1e-12);
        assert!((recovered.velocity_m_s - local.velocity_m_s).norm() < 1e-12);
        assert!(local.render_relative(&global).is_err());
        assert!(frame.lift(Motion { at_us: 0, ..local }).is_err());
    }
    #[test]
    fn asymmetric_socket_and_sign() {
        let q = rotation([0., 0.3, 0., 0.7]).unwrap();
        let socket = Vec3::new(2., 1., -4.);
        assert!(
            (to_render(from_asset_rotation(q) * from_asset(socket)) - q * socket).norm() < 1e-12
        );
        assert_eq!(canonical(&q), canonical(&Rotation::new_unchecked(-*q)));
        assert!(rotation([0.; 4]).is_err());
    }
}
