//! A shared world around a body that is not round, such as an asteroid.
//!
//! Every craft and wreck feels the pull of the real shape, and a craft is lost where
//! it reaches the real ground. The wreck then stays at that place and turns with it.
//! The origin of the contact solver falls in the same field.
use super::*;
use crate::damage::{Damage, Wear};
use gravity_dynamics::{attractor::Attractor, irregular::Irregular};
use gravity_spatial::Rotation;

/// What a world around such a body keeps besides the ships: the body, and what the
/// world kept about damage before.
#[derive(Clone, Serialize, Deserialize)]
#[serde(bound(deserialize = "W: Wear"))]
pub struct Around<W> {
    body: Irregular,
    wear: W,
}
impl<W: Wear> Wear for Around<W> {
    /// Regions carry craft along two-body orbits.
    fn empty() -> Result<Self, String> {
        Err("regions need a round planet".into())
    }
    fn damage(&self) -> Option<&Damage> {
        self.wear.damage()
    }
    fn damage_mut(&mut self) -> Option<&mut Damage> {
        self.wear.damage_mut()
    }
    fn body(&self) -> Option<&Irregular> {
        Some(&self.body)
    }
}

/// Turn a place on the ground with the body. Returns the turn, the place and its velocity.
pub(crate) fn carry(body: &Irregular, from: i64, to: i64, r_m: Vec3) -> (Rotation, Vec3, Vec3) {
    let end = body.attitude(to, 0.);
    let turn = end * body.attitude(from, 0.).inverse();
    let r_m = turn * r_m;
    (turn, r_m, body.omega_rad_s(&end).cross(&r_m))
}

impl<W: Wear> Space<W> {
    /// The same ships around a body that is not round. It takes the place of the
    /// planet, whose gravitational parameter must be the same. The largest ball inside
    /// it hides beacons from sensors. A survey population needs a round planet.
    pub fn around(self, body: Irregular) -> Result<Space<Around<W>>, String> {
        if self.wear.body().is_some() || self.survey.is_some() {
            return Err("this world cannot move to another body".into());
        }
        if self.rigs.keys().any(|&id| self.is_grounded(id)) {
            return Err("a lost craft still rests on the round planet".into());
        }
        let now = self.now();
        let orbit = self.reference.at(now)?;
        let radius = body.shape().inner_radius_m().max(1.);
        let mut world = self.with(|wear| Around { body, wear });
        world.reference = Reference {
            epoch: now,
            orbit,
            ..world.reference
        };
        world.fleet.primary_radius_m = radius;
        for ship in world.fleet.ships.values_mut() {
            reanchor(&mut ship.vehicle)?;
        }
        world.validate(now)?;
        Ok(world)
    }
    /// Motion of the contact origin at an instant.
    pub(crate) fn origin(&self, at: i64) -> Result<Body, String> {
        if self.wear.body().is_none() {
            return self.reference.at(at);
        }
        if at != self.reference.epoch {
            return Err("stale contact origin".into());
        }
        Ok(self.reference.orbit)
    }
    /// Move the contact origin on. It coasts like any craft.
    pub(crate) fn origin_after(&self, from: i64, to: i64) -> Result<Body, String> {
        match self.wear.body() {
            None => self.reference.at(to),
            Some(body) => body.coast(from, self.origin(from)?, (to - from) as f64 / 1e6),
        }
    }
    /// Upper bound on the pull outside the primary.
    pub(crate) fn strongest_m_s2(&self) -> f64 {
        match self.wear.body() {
            None => self.reference.mu / self.fleet.primary_radius_m.powi(2),
            Some(body) => body.strongest_m_s2(0.),
        }
    }
    /// Where a ball of this radius comes to rest if it may reach the primary within
    /// `dt` seconds. `None` if it stays clear.
    pub(crate) fn reaches(
        &self,
        at: i64,
        b: &Body,
        radius: f64,
        dt: f64,
        acceleration: f64,
    ) -> Option<Vec3> {
        let pad = 0.5 * acceleration * dt * dt;
        let clear = b.r_m.norm() - radius - b.v_m_s.norm() * dt - pad;
        let Some(body) = self.wear.body() else {
            let lower = self.fleet.primary_radius_m;
            return (clear < lower).then(|| b.r_m.normalize() * (lower + radius));
        };
        if clear > body.outer_radius_m() {
            return None;
        }
        // The ground stands still in turning axes, where the craft also feels the
        // spin. The added percent covers how these grow within the interval.
        let ground = body.ground(at, b.r_m);
        let past = b.v_m_s - body.omega_rad_s(&body.attitude(at, 0.)).cross(&b.r_m);
        let w = body.turn_rad_s();
        let turning = 2. * w * past.norm() + 2. * w * w * b.r_m.norm();
        let reach = past.norm() * dt + 0.505 * (acceleration + turning) * dt * dt;
        (ground.altitude_m - radius < reach).then(|| ground.point_m + ground.normal * radius)
    }
}

/// Coasts under a body start at the present instant, not at an older one.
pub(crate) fn reanchor(vehicle: &mut gravity_flight::Vehicle) -> Result<(), String> {
    let b = vehicle.state()?;
    vehicle.set_motion(b.r_m, b.v_m_s)
}
