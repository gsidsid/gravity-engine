//! Collision shapes, marks and checkpoints follow the design origin.
//! Impulses move the mass centre, which can be elsewhere after a break.
use super::{Bulk, Path, Rotation, Vec3, strike};
use serde::Deserialize;

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Balance {
    /// Offset in metres and moments about the centre in kg m², body axes.
    pub center: Vec3,
    pub rotational: Vec3,
}

impl Balance {
    pub fn valid(self) -> bool {
        self.center.norm() <= 200. && self.rotational.iter().all(|v| (1e-9..=1e18).contains(v))
    }
}

#[derive(Clone, Copy)]
pub(crate) struct Motion {
    balance: Option<Balance>,
    initial_spin: Vec3,
    body_rate: Vec3,
}

impl Motion {
    pub fn new(path: &Path, body_rate: Vec3, balance: Option<Balance>) -> Self {
        Self {
            balance,
            initial_spin: path.spin,
            body_rate,
        }
    }

    pub fn response(&self, bulk: Bulk, path: &Path, t: &strike::Touch) -> strike::Response {
        let response = bulk.at(path, t);
        match self.balance {
            Some(b) => response.about(b.center, b.rotational),
            None => response,
        }
    }

    /// Keep the supplied end rate, plus impulses in scene axes. The
    /// checkpoint spin limit must never change the centre's velocity.
    pub fn omega(&self, path: &Path) -> Vec3 {
        let turn = path.spin - self.initial_spin;
        let added = path.to.rotation.inverse_transform_vector(&turn);
        (self.body_rate + added).map(|v| v.clamp(-20., 20.))
    }

    /// Recast from the contact pose. The velocity of the origin changes
    /// immediately by dv - dw × offset. At the far end of the leg both
    /// the offset and its rotational velocity have changed. Apply only
    /// the difference to preserve the accepted ballistic path.
    pub fn apply(&self, path: &mut Path, (dv, dw): (Vec3, Vec3), rest: f64, away: Vec3) {
        let before = path.to.rotation;
        let old_drift = self
            .balance
            .map(|b| before * self.omega(path).cross(&b.center));
        path.to.rotation = Rotation::from_scaled_axis(dw * rest) * before;
        path.spin += dw;
        path.velocity[0] += dv;
        path.velocity[1] += dv;
        path.to.translation.vector += dv * rest + away;
        if let (Some(b), Some(drift)) = (self.balance, old_drift) {
            let next = path.to.rotation * self.omega(path).cross(&b.center);
            path.velocity[0] -= dw.cross(&(path.from.rotation * b.center));
            path.to.translation.vector += before * b.center - path.to.rotation * b.center;
            path.velocity[1] += drift - next;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use gravity_contact::strike::Isometry;

    #[test]
    fn successive_blows_move_the_centre_by_their_linear_impulses_only() {
        let center = Vec3::new(-1.3, 0.7, 2.4);
        let balance = Balance {
            center,
            rotational: Vec3::repeat(50.),
        };
        let mut path = Path {
            from: Isometry::identity(),
            to: Isometry::from_parts(Vec3::x().into(), Rotation::from_euler_angles(0.2, 0.3, 0.4)),
            velocity: [Vec3::new(3., 2., -1.); 2],
            spin: Vec3::new(0.3, 1.5, -0.2),
        };
        let motion = Motion::new(&path, path.spin, Some(balance));
        let projected = |p: &Path| {
            let r = p.to.rotation;
            (
                p.to.translation.vector + r * center,
                p.velocity[1] + r * motion.omega(p).cross(&center),
            )
        };
        let (mut position, mut velocity) = projected(&path);
        for (dv, dw, dt) in [
            (Vec3::x(), Vec3::z() * -1.8, 0.016),
            (-Vec3::z(), Vec3::y() * 2., 0.013),
            (Vec3::zeros(), Vec3::x() * 80., 0.002),
        ] {
            motion.apply(&mut path, (dv, dw), dt, Vec3::zeros());
            position += dv * dt;
            velocity += dv;
            let (next, speed) = projected(&path);
            assert!((next - position).norm() < 1e-10);
            assert!((speed - velocity).norm() < 1e-10);
        }
        assert!(motion.omega(&path).iter().any(|v| v.abs() == 20.));
    }
}
