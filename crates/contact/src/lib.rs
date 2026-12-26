//! Local f64 contact islands. No ownership of world time or persistent entity handles.
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use rapier3d_f64::prelude::*;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, sync::Mutex};

pub mod query;
mod rigid;
pub mod strike;
pub use rigid::{ImpactPoint, Placed};

#[derive(Serialize, Deserialize, Default, Clone)]
struct Solver {
    islands: IslandManager,
    broad: DefaultBroadPhase,
    narrow: NarrowPhase,
    bodies: RigidBodySet,
    shapes: ColliderSet,
    joints: ImpulseJointSet,
    multibody: MultibodyJointSet,
    ccd: CCDSolver,
}

/// Opaque replay capsule for this exact solver build. Never use a Rapier arena key as a public ID.
#[derive(Clone, Serialize, Deserialize)]
pub struct Cut(Vec<u8>);

pub struct Island {
    state: Solver,
    index: BTreeMap<u64, RigidBodyHandle>,
    pipe: PhysicsPipeline,
    query: QueryPipeline,
    frame: u64,
    at_us: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Contact {
    pub ids: [u64; 2],
    pub impulse_ns: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Observation {
    pub motion: Motion,
    pub omega_rad_s: Vec3,
    pub orientation_xyzw: [f64; 4],
    pub kinetic_j: f64,
}

#[derive(Copy, Clone, Default)]
pub struct Wrench {
    pub force_n: Vec3,
    pub torque_nm: Vec3,
}

/// Adds up the push between two bodies over one step. A fast approach makes the
/// solver split the step, and each part overwrites the impulses of the one before.
#[derive(Default)]
struct Pushes(Mutex<BTreeMap<[u64; 2], f64>>);
impl EventHandler for Pushes {
    fn handle_collision_event(
        &self,
        _: &RigidBodySet,
        _: &ColliderSet,
        _: CollisionEvent,
        _: Option<&ContactPair>,
    ) {
    }
    fn handle_contact_force_event(
        &self,
        _: f64,
        _: &RigidBodySet,
        shapes: &ColliderSet,
        pair: &ContactPair,
        _: f64,
    ) {
        let mut pushes = self.0.lock().unwrap();
        *pushes.entry(ids(shapes, pair)).or_default() += pair.total_impulse_magnitude();
    }
}
fn ids(shapes: &ColliderSet, pair: &ContactPair) -> [u64; 2] {
    let mut ids = [pair.collider1, pair.collider2].map(|h| shapes[h].user_data as u64);
    ids.sort();
    ids
}

impl Island {
    pub fn new(frame: u64, at_us: i64) -> Self {
        Self {
            state: Solver::default(),
            index: BTreeMap::new(),
            pipe: PhysicsPipeline::new(),
            query: QueryPipeline::new(),
            frame,
            at_us,
        }
    }

    fn add(
        &mut self,
        id: u64,
        body: RigidBodyBuilder,
        shape: ColliderBuilder,
    ) -> Result<(), String> {
        if self.index.contains_key(&id) {
            return Err(format!("duplicate body {id}"));
        }
        // Sleep discards nonzero linear and angular velocity below Rapier's
        // default thresholds. Only an explicit motion handoff may retire a
        // coasting body, even if no force has been applied for many seconds.
        let body = self
            .state
            .bodies
            .insert(body.can_sleep(false).user_data(id.into()));
        self.index.insert(id, body);
        self.state.shapes.insert_with_parent(
            shape
                .user_data(id.into())
                .active_events(ActiveEvents::CONTACT_FORCE_EVENTS),
            body,
            &mut self.state.bodies,
        );
        self.state.bodies[body].recompute_mass_properties_from_colliders(&self.state.shapes);
        self.query.update(&self.state.shapes);
        Ok(())
    }

    pub fn add_sphere(
        &mut self,
        id: u64,
        motion: Motion,
        radius_m: f64,
        mass_kg: f64,
    ) -> Result<(), String> {
        self.promote(
            id,
            motion,
            radius_m,
            mass_kg,
            Rotation::identity(),
            Vec3::zeros(),
        )
    }

    pub fn promote(
        &mut self,
        id: u64,
        motion: Motion,
        radius_m: f64,
        mass_kg: f64,
        orientation: Rotation,
        omega_rad_s: Vec3,
    ) -> Result<(), String> {
        motion.validate()?;
        if !omega_rad_s.norm().is_finite()
            || !(0.0..=1e-9).contains(&(orientation.quaternion().norm() - 1.).abs())
        {
            return Err("invalid rotation or spin".into());
        }
        if motion.frame != self.frame || motion.at_us != self.at_us {
            return Err("contact frame or time mismatch".into());
        }
        if !(1e-6..=1e5).contains(&radius_m) || !(1e-6..=1e12).contains(&mass_kg) {
            return Err("radius_m or mass_kg outside supported range".into());
        }
        self.add(
            id,
            RigidBodyBuilder::dynamic()
                .position(Isometry::from_parts(
                    motion.position_m.coords.into(),
                    orientation,
                ))
                .linvel(motion.velocity_m_s)
                .angvel(omega_rad_s)
                .ccd_enabled(true),
            ColliderBuilder::ball(radius_m).mass(mass_kg),
        )
    }

    /// Apply exactly one explicitly bounded load to each body for this interval.
    pub fn step(
        &mut self,
        dt_us: i64,
        loads: &BTreeMap<u64, Wrench>,
    ) -> Result<Vec<Contact>, String> {
        self.step_with_pgs(dt_us, loads, 1)
    }
    /// Increase the number of internal projected Gauss-Seidel iterations
    /// for loaded contacts without splitting the physical interval. Pin this
    /// setting in the caller's profile when a replay needs a nondefault value.
    pub fn step_with_pgs(
        &mut self,
        dt_us: i64,
        loads: &BTreeMap<u64, Wrench>,
        iterations: usize,
    ) -> Result<Vec<Contact>, String> {
        if !(1..=64).contains(&iterations) {
            return Err("internal contact iterations outside 1..=64".into());
        }
        if !(1..=16667).contains(&dt_us) {
            return Err("dt_us outside 1..=16667".into());
        }
        let until = self
            .at_us
            .checked_add(dt_us)
            .ok_or("contact instant overflow")?;
        for (id, w) in loads {
            if !self.index.contains_key(id)
                || !w
                    .force_n
                    .iter()
                    .chain(w.torque_nm.iter())
                    .all(|v| v.is_finite())
            {
                return Err(format!("invalid wrench or unknown body {id}"));
            }
        }
        let s = &mut self.state;
        for (&id, &key) in &self.index {
            let b = &mut s.bodies[key];
            b.reset_forces(false);
            b.reset_torques(false);
            if let Some(load) = loads.get(&id) {
                b.add_force(load.force_n, true);
                b.add_torque(load.torque_nm, true);
            }
        }
        let params = IntegrationParameters {
            dt: dt_us as f64 * 1e-6,
            max_ccd_substeps: 8,
            num_internal_pgs_iterations: iterations,
            num_internal_stabilization_iterations: iterations.max(2),
            ..Default::default()
        };
        let pushes = Pushes::default();
        self.pipe.step(
            &Vec3::zeros(),
            &params,
            &mut s.islands,
            &mut s.broad,
            &mut s.narrow,
            &mut s.bodies,
            &mut s.shapes,
            &mut s.joints,
            &mut s.multibody,
            &mut s.ccd,
            Some(&mut self.query),
            &(),
            &pushes,
        );
        // The broad phase keeps a scratch table whose true size is only partly
        // saved, and later saves record it. Continue from what a save would hold,
        // so that a running island and a restored one stay equal byte for byte.
        let saved = bincode::serialize(&s.broad).map_err(|e| e.to_string())?;
        s.broad = bincode::deserialize(&saved).map_err(|e| e.to_string())?;
        self.at_us = until;
        // Bodies may meet and part again within the step, or touch without a push.
        let mut pushes = pushes.0.into_inner().unwrap();
        for pair in s.narrow.contact_pairs() {
            if pair.has_any_active_contact {
                pushes.entry(ids(&s.shapes, pair)).or_default();
            }
        }
        let facts = pushes
            .into_iter()
            .map(|(ids, impulse_ns)| Contact { ids, impulse_ns })
            .collect();
        Ok(facts)
    }

    pub fn observe(&self, id: u64) -> Result<Observation, String> {
        let b = &self.state.bodies[*self.index.get(&id).ok_or("unknown body")?];
        let motion = Motion {
            frame: self.frame,
            at_us: self.at_us,
            position_m: *b.center_of_mass(),
            velocity_m_s: *b.linvel(),
        };
        motion.validate()?;
        Ok(Observation {
            motion,
            omega_rad_s: *b.angvel(),
            orientation_xyzw: gravity_spatial::canonical(b.rotation()),
            kinetic_j: b.kinetic_energy(),
        })
    }
    pub fn ray(
        &self,
        origin: Point,
        direction: Vec3,
        range_m: f64,
    ) -> Result<Option<(u64, f64)>, String> {
        if !origin.coords.iter().all(|v| v.is_finite())
            || !direction.norm().is_finite()
            || !(0.0..=1e9).contains(&range_m)
        {
            return Err("invalid ray".into());
        }
        let ray = Ray::new(origin, direction.try_normalize(1e-12).ok_or("zero ray")?);
        let s = &self.state;
        Ok(self
            .query
            .cast_ray(
                &s.bodies,
                &s.shapes,
                &ray,
                range_m,
                true,
                QueryFilter::default().exclude_sensors(),
            )
            .map(|(h, t)| (s.shapes[h].user_data as u64, t)))
    }
    pub fn overlaps(&self) -> Vec<[u64; 2]> {
        let mut pairs: Vec<_> = self
            .state
            .narrow
            .intersection_pairs()
            .filter(|p| p.2)
            .map(|(a, b, _)| {
                let mut ids = [a, b].map(|h| self.state.shapes[h].user_data as u64);
                ids.sort();
                ids
            })
            .collect();
        pairs.sort();
        pairs
    }
    pub fn cut(&self) -> Result<Cut, String> {
        bincode::serialize(&(self.frame, self.at_us, &self.state))
            .map(Cut)
            .map_err(|e| e.to_string())
    }
    pub fn restore(cut: &Cut) -> Result<Self, String> {
        let (frame, at_us, state): (u64, i64, Solver) =
            bincode::deserialize(&cut.0).map_err(|e| e.to_string())?;
        let mut local = Self::new(frame, at_us);
        for (key, b) in state.bodies.iter() {
            if local.index.insert(b.user_data as u64, key).is_some() {
                return Err("duplicate restore ID".into());
            }
        }
        local.query.update(&state.shapes);
        local.state = state;
        Ok(local)
    }
}

#[derive(Serialize, Debug)]
pub struct Probe {
    pub x_m: f64,
    pub contact: bool,
    pub restored: bool,
    pub initial_j: f64,
    pub final_j: f64,
    pub cut_bytes: usize,
}

/// A moving sphere crosses a 10 mm barrier in one step unless CCD intervenes.
pub fn probe() -> Result<Probe, String> {
    let mut island = Island::new(1, 0);
    let motion = Motion {
        position_m: Point::new(-1., 0., 0.),
        velocity_m_s: Vec3::x() * 150.,
        frame: 1,
        at_us: 0,
    };
    island.add_sphere(1, motion, 0.1, 2.)?;
    island.add(
        2,
        RigidBodyBuilder::fixed(),
        ColliderBuilder::cuboid(0.005, 1., 1.),
    )?;
    let initial_j = island.observe(1)?.kinetic_j;
    let loads = BTreeMap::new();
    let mut contact = !island.step(16666, &loads)?.is_empty();
    let cut = island.cut()?;
    let mut replay = Island::restore(&cut)?;
    for _ in 0..3 {
        let facts = island.step(16667, &loads)?;
        contact |= !facts.is_empty();
        if facts != replay.step(16667, &loads)? || replay.observe(1)? != island.observe(1)? {
            return Err("solver replay mismatch".into());
        }
    }
    let end = island.observe(1)?;
    let x_m = end.motion.position_m.x;
    if !contact || x_m >= 0. || end.kinetic_j > initial_j {
        return Err(format!("CCD failure: {end:?}, contact={contact}"));
    }
    Ok(Probe {
        x_m,
        contact,
        restored: true,
        initial_j,
        final_j: end.kinetic_j,
        cut_bytes: cut.0.len(),
    })
}

#[derive(Debug, Serialize)]
pub struct Mechanism {
    pub tip: Observation,
    pub sensor_us: String,
    pub ray_hit: u64,
    pub restored: bool,
}

/// A motorized linear slide on a moving base, crossing a contactless limit detector.
pub fn mechanism() -> Result<Mechanism, String> {
    let mut island = Island::new(1, 0);
    let base_velocity = Vec3::y() * 0.3;
    island.add(
        10,
        RigidBodyBuilder::kinematic_velocity_based().linvel(base_velocity),
        ColliderBuilder::ball(0.01),
    )?;
    island.add(
        11,
        RigidBodyBuilder::dynamic().linvel(base_velocity),
        ColliderBuilder::ball(0.05).mass(1.),
    )?;
    island.add(
        12,
        RigidBodyBuilder::kinematic_velocity_based()
            .translation(Vec3::x() * 0.25)
            .linvel(base_velocity),
        ColliderBuilder::ball(0.025).sensor(true),
    )?;
    let joint = PrismaticJointBuilder::new(Vec3::x_axis())
        .limits([0., 0.5])
        .motor_velocity(1., 1.)
        .motor_max_force(20.)
        .contacts_enabled(false);
    island
        .state
        .joints
        .insert(island.index[&10], island.index[&11], joint, true);
    let mut sensor = None;
    for i in 0..240 {
        island.step(8333, &BTreeMap::new())?;
        if island.overlaps().contains(&[11, 12]) {
            sensor.get_or_insert(island.at_us);
        }
        if i == 90 {
            island = Island::restore(&island.cut()?)?;
        }
    }

    let tip = island.observe(11)?;
    let ray_hit = island
        .ray(Point::new(1., 0.6, 0.), -Vec3::x(), 2.)?
        .ok_or("missing slide")?
        .0;
    let sensor_us = sensor.ok_or("sensor failed")?.to_string();
    Ok(Mechanism {
        tip,
        sensor_us,
        ray_hit,
        restored: true,
    })
}
/// Linear narrow-phase test for transient triggers. This returns no physical impulse.
pub fn sphere_cast(
    a: Motion,
    ra: f64,
    b: Motion,
    rb: f64,
    seconds: f64,
) -> Result<Option<(f64, Vec3)>, String> {
    use rapier3d_f64::parry::query::{ShapeCastOptions, ShapeCastStatus, cast_shapes};
    a.validate()?;
    b.validate()?;
    if a.frame != b.frame
        || a.at_us != b.at_us
        || !(1e-6..=1e5).contains(&ra)
        || !(1e-6..=1e5).contains(&rb)
        || !(0.0..=3600.).contains(&seconds)
    {
        return Err("invalid cast".into());
    }
    let offset = Isometry::new(b.position_m - a.position_m, Vec3::zeros());
    let Some(hit) = cast_shapes(
        &Isometry::identity(),
        &a.velocity_m_s,
        &Ball::new(ra),
        &offset,
        &b.velocity_m_s,
        &Ball::new(rb),
        ShapeCastOptions::with_max_time_of_impact(seconds),
    )
    .map_err(|_| "unsupported cast")?
    else {
        return Ok(None);
    };
    match hit.status {
        ShapeCastStatus::Converged | ShapeCastStatus::PenetratingOrWithinTargetDist => Ok(Some((
            hit.time_of_impact,
            hit.normal1
                .into_inner()
                .try_normalize(1e-12)
                .ok_or("undefined contact normal")?,
        ))),
        _ => Err("unresolved cast".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn thin_wall_ccd_and_restart() {
        let p = probe().unwrap();
        assert!(p.contact && p.restored && p.final_j < p.initial_j);
    }
    #[test]
    fn transient_trigger_sweep() {
        let target = Motion {
            position_m: Point::origin(),
            velocity_m_s: Vec3::y(),
            frame: 2,
            at_us: 0,
        };
        let moving = Motion {
            position_m: Point::new(-100., 0., 0.),
            velocity_m_s: Vec3::new(20000., 1., 0.),
            ..target
        };
        let (time, normal) = sphere_cast(moving, 0.01, target, 0.01, 0.01)
            .unwrap()
            .unwrap();
        assert!((time - 99.98 / 20000.).abs() < 1e-10);
        assert!((normal - Vec3::x()).norm() < 1e-10);
        let miss = Motion {
            position_m: Point::new(-100., 0.03, 0.),
            ..moving
        };
        assert!(
            sphere_cast(miss, 0.01, target, 0.01, 0.01)
                .unwrap()
                .is_none()
        );
    }
    #[test]
    fn moving_linear_stage() {
        let stage = mechanism().unwrap();
        let end = stage.tip;
        assert!((end.motion.position_m.y - 0.6).abs() < 0.001);
        assert!((end.motion.position_m.x - 0.5).abs() < 0.01);
        assert_eq!(stage.ray_hit, 11);
    }
}
