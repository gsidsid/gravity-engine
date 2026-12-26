//! Promote before entering the swept surface envelope. No ballistic solver
//! touches a rigid coordinate while this group is active.
use crate::{
    Effect, Event, Impact, Model,
    control::Orientation,
    model::Compiled,
    solver::ResultStep,
    state::{Near, Run},
    terrain::{BODY, LOCAL},
};
use gravity_contact::{ImpactPoint, Island, Placed};
use gravity_dynamics::Body;
use gravity_spatial::{Motion, Vec3, rotation};
use nalgebra::Matrix3;
use std::collections::BTreeMap;

impl Compiled {
    /// Check the actual shapes at the initial cut. A non-negative center
    /// altitude alone would still permit deeply embedded assemblies.
    pub fn check_placement(
        &self,
        planet: &crate::Planet,
        position: Vec3,
        q: gravity_spatial::Rotation,
    ) -> Result<(), String> {
        use nalgebra::Isometry3;
        use rapier3d_f64::parry::query::contact;
        if position.norm() > self.ground.outer_radius_m + self.hull_radius_m {
            return Ok(());
        }
        // A craft deep inside a shape touches none of its triangles.
        if self.ground.buried(planet, position, 0.) {
            return Err("initial assembly penetrates collision terrain".into());
        }
        let ground = Isometry3::from_parts((-position).into(), self.ground.pose(planet, 0.));
        let hull = Isometry3::from_parts((-(q * self.dry_center.coords)).into(), q);
        let parts = self
            .hull
            .as_compound()
            .ok_or("expected an assembly collider")?;
        for (_, shape) in self.ground.shapes() {
            for (pose, member) in parts.shapes() {
                let witness = contact(&ground, shape.as_ref(), &(hull * pose), member.as_ref(), 0.)
                    .map_err(|_| "unsupported initial terrain query")?;
                if witness.is_some_and(|hit| !hit.dist.is_finite() || hit.dist < -0.001) {
                    return Err("initial assembly penetrates collision terrain".into());
                }
            }
        }
        Ok(())
    }
}

impl Run {
    pub fn guard(
        &mut self,
        m: &Model,
        c: &Compiled,
        until: i64,
        events: &mut Vec<Event>,
    ) -> Result<(), String> {
        let start = self.now();
        let dt = until.checked_sub(start).ok_or("guard time overflow")? as f64 * 1e-6;
        let b = self.vehicle.state()?;
        let elapsed = start
            .checked_sub(m.epoch_us)
            .ok_or("terrain epoch overflow")? as f64
            * 1e-6;
        let room = c.ground.room(&m.planet, b.r_m, c.hull_radius_m, elapsed);
        let (distance, speed) = (room.gap_m, b.v_m_s.norm() + room.ground_m_s);
        // The center may move at most v0*dt + amax*dt²/2. The assembly
        // sphere covers every attitude, and the outer envelope includes
        // all rotations of the authoritative terrain.
        let remaining = distance - speed * dt - 0.5 * m.acceleration_bound_m_s2 * dt * dt;
        if self.near.is_some() {
            // A short remainder of a split cadence must not retire the
            // island immediately before another full guard would admit it.
            let width = 1. / f64::from(m.cadence_hz) + 1e-6;
            let clear = distance - speed * width - 0.5 * m.acceleration_bound_m_s2 * width.powi(2);
            if clear > 0.5 && self.support.is_none() {
                self.near = None;
                self.event(Effect::Retire, events);
            }
        } else if remaining <= 0.025 {
            let o = self.orientation(m, c)?;
            let origin_m = b.r_m;
            let mut island = Island::new(LOCAL, start);
            c.ground
                .install(&mut island, &m.planet, origin_m, elapsed)?;
            island.insert(
                BODY,
                Placed {
                    center: Motion {
                        frame: LOCAL,
                        at_us: start,
                        position_m: (b.r_m - origin_m).into(),
                        velocity_m_s: b.v_m_s,
                    },
                    attitude: o.attitude,
                    spin: o.attitude * o.omega_body,
                    inertia: c.props(b.mass_kg, self.add_inertia(m)),
                    shape: c.hull.clone(),
                    layers: 1,
                    sensor: false,
                },
            )?;
            self.near = Some(Near { island, origin_m });
            self.check_contact(m, c)?;
            self.event(Effect::Promote, events);
        }
        Ok(())
    }

    pub fn check_contact(&self, m: &Model, c: &Compiled) -> Result<(), String> {
        let Some(near) = &self.near else {
            if self.support.is_some() {
                return Err("support with no contact solver".into());
            }
            return Ok(());
        };
        let s = near.island.observe(BODY)?;
        let body = self.vehicle.state()?;
        let o = self.orientation(m, c)?;
        let keys = c.ground.shapes().map(|(id, _)| id).chain([BODY]);
        if !near.island.ids().eq(keys)
            || near.island.at_us() != self.now()
            || near.island.frame() != LOCAL
            || (s.motion.position_m.coords + near.origin_m - body.r_m).norm() > 1e-5
            || (s.motion.velocity_m_s - body.v_m_s).norm() > 1e-7
            || (near.island.mass(BODY)? - body.mass_kg).abs() > body.mass_kg * 1e-9
            || (s.omega_rad_s - o.attitude * o.omega_body).norm() > 1e-6
            || rotation(s.orientation_xyzw)?.angle_to(&o.attitude) > 1e-7
        {
            return Err("inconsistent solver handoff".into());
        }
        Ok(())
    }
}

impl Near {
    pub fn resolve(
        &mut self,
        model: &Model,
        c: &Compiled,
        start: &Body,
        o: &Orientation,
        step: &mut ResultStep,
    ) -> Result<Option<Impact>, String> {
        let dt = step
            .until
            .checked_sub(self.island.at_us())
            .ok_or("contact clock overflow")?;
        let before = self.island.observe(BODY)?;
        let new_film = step.cells.iter().map(|s| s.coating_kg).sum::<f64>();
        let dry_after = c.dry_kg + new_film;
        let mut new_inertia = step
            .cells
            .iter()
            .zip(&model.craft.cells)
            .map(|(s, k)| s.coating_kg * k.shell_inertia())
            .sum::<f64>();
        // The ledger posts fuel on arrival and film separately. Use the
        // actual combined end mass in Rapier, independent of posting order.
        let end_mass = step.body.mass_kg;
        let fuel_after = (end_mass - dry_after).max(0.);
        new_inertia += model.fuel_inertia() * fuel_after;
        let old_inertia = (o.inertia - c.dry_inertia).trace() / 3.;
        let changed = (end_mass - start.mass_kg).abs() > 1e-12;
        if changed {
            self.island.refresh_mass(
                BODY,
                c.props(
                    (start.mass_kg + end_mass) * 0.5,
                    (old_inertia + new_inertia) * 0.5,
                ),
                before.omega_rad_s,
            )?;
        }
        self.island
            .step(dt, &BTreeMap::from([(BODY, step.wrench)]))?;
        let after = self.island.observe(BODY)?;
        let q = rotation(after.orientation_xyzw)?;
        if changed {
            self.island
                .refresh_mass(BODY, c.props(end_mass, new_inertia), after.omega_rad_s)?;
        }
        let contacts = self.island.manifolds()?;
        let pos = after.motion.position_m.coords + self.origin_m;
        let elapsed = (step.until - model.epoch_us) as f64 * 1e-6;
        if c.ground.buried(&model.planet, pos, elapsed) {
            return Err("unresolved surface penetration".into());
        }
        let inertia = c.dry_inertia + Matrix3::identity() * new_inertia;
        let total = q
            * (inertia * q.inverse_transform_vector(&after.omega_rad_s) + step.actuators.wheel_nms);
        step.flux.contact_ns = after.motion.velocity_m_s * end_mass
            - start.v_m_s * start.mass_kg
            - step.flux.impulse();
        step.flux.contact_torque_nms = total - step.momentum - step.flux.angular_impulse();
        step.body.r_m = pos;
        step.body.v_m_s = after.motion.velocity_m_s;
        step.attitude_xyzw = after.orientation_xyzw;
        step.momentum = total;
        Ok(observation(
            &contacts,
            self.origin_m,
            model,
            start,
            before.omega_rad_s,
            step,
            after.omega_rad_s,
        ))
    }
}

fn observation(
    contacts: &[ImpactPoint],
    origin: Vec3,
    model: &Model,
    start: &Body,
    old_spin: Vec3,
    solved: &ResultStep,
    new_spin: Vec3,
) -> Option<Impact> {
    let mut record = None;
    let mut strongest = 0.;
    let mut total = 0.;
    let mut points = 0;
    let mut penetration: f64 = 0.;
    for hit in contacts {
        if hit.ids[1] != BODY || hit.impulse_ns <= 0. {
            continue;
        }
        total += hit.impulse_ns;
        penetration = penetration.max(-hit.distance_m);
        points += 1;
        if hit.impulse_ns <= strongest {
            continue;
        }
        strongest = hit.impulse_ns;
        let point = hit.point_m.coords + origin;
        let base = model.planet.omega_rad_s.cross(&point);
        let before = start.v_m_s + old_spin.cross(&(point - start.r_m)) - base;
        let after = solved.body.v_m_s + new_spin.cross(&(point - solved.body.r_m)) - base;
        let tangent = after - hit.normal * after.dot(&hit.normal);
        record = Some(Impact {
            surface_id: hit.ids[0] as u32,
            point_m: point,
            normal: hit.normal,
            impulse_ns: 0.,
            closing_m_s: (-before.dot(&hit.normal)).max(0.),
            slip_m_s: tangent.norm(),
            penetration_m: 0.,
            points: 0,
        });
    }
    if let Some(ref mut r) = record {
        r.impulse_ns = total;
        r.points = points;
        r.penetration_m = penetration;
    }
    record
}
