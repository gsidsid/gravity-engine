//! Hardware available to the sandbox vehicle. Translation and lift are
//! independent of its attitude jets and its longitudinal rocket. These
//! quantities are all in the inertial frame except for the support points.
use super::{Deserialize, Rotation, Vec3};
use gravity_spatial::rotation;

pub(crate) const VENTRAL_N: f64 = 260_000.;
pub(crate) const LIFT_EXHAUST: f64 = 345. * 9.80665;
const TRANSLATION_N: f64 = 16_000.;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Input {
    attitude_xyzw: [f64; 4],
    /// A tail lander has no midships lift jets or deployable belly feet.
    belly: bool,
    extension: f64,
    ventral: f64,
    /// Ratios along body X and Z to the positive Y component. The four
    /// matched vanes are linked, so this setting creates no moment.
    #[serde(default)]
    vanes: [f64; 2],
    trim_n: [f64; 3],
    /// Net force from the remaining members of unbalanced attitude couples.
    #[serde(default)]
    jet_force_n: Vec3,
}

#[derive(Clone, Copy)]
pub(super) struct Kit {
    pub normal: Vec3,
    pub lift_axis: Vec3,
    pub ready: bool,
    pose: Option<Rotation>,
    feet: Option<(f64, f64)>,
    pub lift_n: f64,
    pub trim_n: Vec3,
}

impl Kit {
    pub fn read(request: Option<&Input>, nose: Vec3) -> Result<Self, String> {
        let Some(p) = request else {
            return Ok(Self {
                normal: nose,
                lift_axis: nose,
                ready: true,
                pose: None,
                feet: None,
                lift_n: 0.,
                trim_n: Vec3::zeros(),
            });
        };
        let q = rotation(p.attitude_xyzw)?;
        let trim_n = Vec3::from(p.trim_n);
        let [forward, lateral] = p.vanes;
        let slope = forward.hypot(lateral);
        if !(0. ..=0.33400001).contains(&slope)
            || !(0. ..=1.).contains(&p.extension)
            || !(0. ..=1.).contains(&p.ventral)
            || (!p.belly && (p.ventral != 0. || p.extension != 0. || slope > 0.))
            || (q * Vec3::x() - nose).norm() > 1e-5
            || trim_n.norm() > TRANSLATION_N + 1e-6
            || p.jet_force_n.norm() > 500_000.
        {
            return Err("invalid landing configuration or lift jet command".into());
        }
        Ok(Self {
            lift_axis: q * Vec3::new(forward, 1., lateral).normalize(),
            normal: if p.belly { q * Vec3::y() } else { nose },
            ready: !p.belly || p.extension == 1.,
            pose: Some(q),
            feet: p.belly.then(|| linkage(p.extension)),
            lift_n: VENTRAL_N * p.ventral,
            trim_n: trim_n + p.jet_force_n,
        })
    }
    pub fn bound(&self) -> f64 {
        if self.pose.is_some() { 15. } else { 0. }
    }

    // The radial changes even when the vehicle is inertially stationary.
    // Re-evaluate it at every sweep sample, including the accepted point.
    pub fn height(&self, position: Vec3) -> f64 {
        let Some(pose) = self.pose else {
            return 0.;
        };
        let local = pose.inverse_transform_vector(&position.normalize());
        // Convex support along the local vertical. In addition to the feet
        // cover nose, wing tips, dorsal fin and nacelles during a bank. No
        // rotation of the ship (or its aerodynamic nose) to simulate lift.
        let a = local.x;
        let b = local.y;
        let c = local.z.abs();
        let mut height = (a * 12. + b.hypot(c) * 1.21 + 4.55 * c)
            .max(-a * 12. + b.hypot(c) * 0.96)
            .max(9.95 * c + 0.62 * b.abs() + 4.2 * a)
            .max(6.9 * a - 4.42 * b)
            .max(2.19 * b.abs() + a.abs() * 4.6);
        if let Some((foot, axle)) = self.feet {
            let lead = 2.35 * c - (6.15 - axle) * a;
            let aft = 4.55 * c + (5.10 - axle) * a;
            height = height.max(b * foot + lead.max(aft) + 0.69 * a.abs() + 0.38 * c);
        }
        height
    }
}

// Same linkage profile as undercarriage/layout.ts. Extension is mechanical
// progress, not linear height. The doors clear the carrier in the first fifth.
fn linkage(progress: f64) -> (f64, f64) {
    let ease = |x: f64| {
        let t = x.clamp(0., 1.);
        t * t * (3. - 2. * t)
    };
    let door = 2.72 * ease(progress / 0.2);
    let angle = 1.58_f64.atan2(0.53) * ease((progress - 0.2) / 0.8);
    let length = 1.58_f64.hypot(0.53);
    let height = 2.65_f64
        .max(2.52 + length * angle.sin())
        .max(2.596 + 0.525 * door.sin() + 0.033 * door.cos().abs());
    (height, length * angle.cos() - 0.53)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn feet_and_door_clearances_agree_with_model() {
        assert_eq!(linkage(0.).0, 2.65);
        assert!((linkage(0.1).0 - 3.116).abs() < 0.002);
        let (h, x) = linkage(1.);
        assert!((h - 4.1).abs() < 1e-12 && x.abs() < 1e-12);
    }
}
