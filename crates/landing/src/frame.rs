//! Inertial and rotating primary frames. Subtract integer epochs before
//! forming seconds, so adjacent microseconds above 2^53 remain distinct.
use gravity_coupling::Resolution;
use gravity_dynamics::Body;
use gravity_spatial::{Rotation, Vec3};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub(crate) struct Frame {
    epoch_us: i64,
    spin_rad_s: f64,
}
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub(crate) struct Anchor {
    pub position: Vec3,
    pub attitude: Rotation,
}
#[derive(Clone, Copy)]
pub(crate) struct State {
    pub p: Vec3,
    pub v: Vec3,
    pub q: Rotation,
    pub w: Vec3,
}
impl Anchor {
    pub fn still(self) -> State {
        State {
            p: self.position,
            v: Vec3::zeros(),
            q: self.attitude,
            w: Vec3::zeros(),
        }
    }
}

impl Frame {
    pub fn new(epoch_us: i64, spin_rad_s: f64) -> Self {
        Self {
            epoch_us,
            spin_rad_s,
        }
    }
    pub fn at(self, t: i64) -> Rotation {
        let elapsed = i128::from(t) - i128::from(self.epoch_us);
        let delta = elapsed.div_euclid(1_000_000);
        let micros = elapsed.rem_euclid(1_000_000);
        let spin = |s: f64| Rotation::from_axis_angle(&Vec3::z_axis(), s * self.spin_rad_s);
        spin(delta as f64) * spin(micros as f64 * 1e-6)
    }
    pub fn omega(self) -> Vec3 {
        Vec3::z() * self.spin_rad_s
    }
    pub fn lower(self, q: Rotation, body: Body, attitude: Rotation, spin: Vec3) -> State {
        let inverse = q.inverse();
        State {
            p: inverse * body.r_m,
            v: inverse * (body.v_m_s - self.omega().cross(&body.r_m)),
            q: inverse * attitude,
            w: inverse * (spin - self.omega()),
        }
    }
    pub fn lift(self, q: Rotation, state: State) -> Resolution {
        let position_m = q * state.p;
        let mut attitude = q * state.q;
        attitude.renormalize();
        Resolution::Moved {
            position_m,
            velocity_m_s: q * state.v + self.omega().cross(&position_m),
            attitude,
            spin: q * state.w + self.omega(),
        }
    }
}
