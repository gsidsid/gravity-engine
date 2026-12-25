//! Assemble member loads and recover transmitted weld reactions. The cluster
//! routine solves the Newton-Euler subtree equations for a rigid tree.
use crate::{Assembly, BodyState, FieldLoad, Joint, Simulation, Stress};
use gravity_assembly::Load;
use gravity_contact::{ImpactPoint, Island, Wrench};
use gravity_spatial::{Rotation, Vec3};
use std::collections::{BTreeMap, BTreeSet};

pub(crate) type Points = Vec<(ImpactPoint, [u32; 2])>;
pub(crate) type Stresses = BTreeMap<u64, Stress>;
pub(crate) type MemberLoads = BTreeMap<u64, Load>;

pub(crate) struct Forces {
    pub external: BTreeMap<u64, Wrench>,
    pub before: BTreeMap<u64, BodyState>,
    solver: BTreeMap<u64, Wrench>,
    correct: bool,
}

pub(crate) struct Candidate {
    pub island: Island,
    pub points: Points,
    pub loads: Stresses,
}

impl Joint {
    pub(crate) fn exceeds(&self, s: Stress) -> bool {
        s.force_n > self.force_limit_n
            || s.torque_nm > self.torque_limit_nm
            || s.impulse_ns > self.impulse_limit_ns
            || s.moment_nms > self.moment_limit_nms
    }
}

impl Assembly {
    pub(crate) fn sum(&self, loads: &MemberLoads) -> Load {
        let mut total = Load::default();
        for (member, l) in loads {
            total.force_n += l.force_n;
            total.torque_nm += l.torque_nm + (self.centers[member] - self.center).cross(&l.force_n);
        }
        total
    }
    fn angular_acceleration(&self, torque: Vec3, omega: Vec3) -> Result<Vec3, String> {
        let rhs = torque - omega.cross(&(self.inertia * omega));
        let alpha = self
            .inertia
            .cholesky()
            .ok_or("invalid inertia")?
            .solve(&rhs);
        if !alpha.norm().is_finite() {
            return Err("nonfinite angular acceleration".into());
        }
        Ok(alpha)
    }
}

impl Simulation {
    fn applied(
        &self,
        island: &Island,
        on: &BTreeSet<u64>,
        fields: &[FieldLoad],
    ) -> Result<BTreeMap<u64, MemberLoads>, String> {
        let mut result = BTreeMap::<u64, MemberLoads>::new();
        for id in on {
            let drive = self.spec.drives[id];
            let level = self.drives[id].level_ppm as f64 * 1e-6;
            let member = drive.member;
            let root = self.roots[&member];
            let b = &self.bodies[&root];
            let p = &b.local.parts()[&member];
            let force = p.pose.rotation * drive.force_n * level;
            let torque = p.pose.rotation * drive.torque_nm * level
                + (p.pose * drive.point_m - b.centers[&member]).cross(&force);
            let w = result.entry(root).or_default().entry(member).or_default();
            w.force_n += force;
            w.torque_nm += torque;
        }
        for field in fields {
            if field.force_n == Vec3::zeros() && field.torque_nm == Vec3::zeros() {
                continue;
            }
            let member = field.member;
            let root = self.roots[&member];
            let b = &self.bodies[&root];
            let q = island.datum(root)?.rotation;
            let force = q.inverse_transform_vector(&field.force_n);
            let lever = b.local.parts()[&member].pose * field.point_m - b.centers[&member];
            let w = result.entry(root).or_default().entry(member).or_default();
            w.force_n += force;
            w.torque_nm += q.inverse_transform_vector(&field.torque_nm) + lever.cross(&force);
        }
        Ok(result)
    }

    /// Uniform acceleration cancels from all internal reactions. For a
    /// shock, run the same linear balance in impulse units with omega=0.
    pub(crate) fn reactions(
        &self,
        root: u64,
        omega: Vec3,
        loads: &MemberLoads,
        shock: bool,
        out: &mut Stresses,
    ) -> Result<(), String> {
        let b = &self.bodies[&root];
        if b.ids.len() < 2 {
            return Ok(());
        }
        let total = b.sum(loads);
        let alpha = b.angular_acceleration(total.torque_nm, omega)?;
        let mut cluster = b.local.clone();
        cluster.omega_rad_s = omega;
        for link in cluster.reactions(root, total.force_n / b.mass, alpha, loads)? {
            let mut ports = [link.parent, link.child];
            ports.sort();
            let id = self.spec.edges.get(&ports).ok_or("unrated weld")?;
            let (f, t) = (link.force_n.norm(), link.torque_nm.norm());
            let value = if shock {
                Stress {
                    impulse_ns: f,
                    moment_nms: t,
                    ..Default::default()
                }
            } else {
                Stress {
                    force_n: f,
                    torque_nm: t,
                    ..Default::default()
                }
            };
            value.validate()?;
            out.entry(*id).or_default().combine(value);
        }
        Ok(())
    }

    pub(crate) fn stress_at(
        &self,
        island: &Island,
        on: &BTreeSet<u64>,
        fields: &[FieldLoad],
    ) -> Result<Stresses, String> {
        let loads = self.applied(island, on, fields)?;
        let mut out = Stresses::new();
        let zero = MemberLoads::new();
        for (&root, g) in &self.bodies {
            if g.ids.len() < 2 {
                continue;
            }
            let q = island.datum(root)?.rotation;
            let omega = q.inverse_transform_vector(&island.observe(root)?.omega_rad_s);
            self.reactions(
                root,
                omega,
                loads.get(&root).unwrap_or(&zero),
                false,
                &mut out,
            )?;
        }
        Ok(out)
    }
    pub(crate) fn overloaded(&self, loads: &Stresses) -> bool {
        loads.iter().any(|(id, &s)| self.spec.joints[id].exceeds(s))
    }
    pub(crate) fn forces(
        &self,
        on: &BTreeSet<u64>,
        fields: &[FieldLoad],
    ) -> Result<Forces, String> {
        let loads = self.applied(&self.island, on, fields)?;
        let mut result = Forces {
            external: BTreeMap::new(),
            before: BTreeMap::new(),
            solver: BTreeMap::new(),
            correct: false,
        };
        let zero = MemberLoads::new();
        for (&root, b) in &self.bodies {
            let state = self.current_body(root)?;
            let q = self.island.datum(root)?.rotation;
            let local = b.sum(loads.get(&root).unwrap_or(&zero));
            let external = Wrench {
                force_n: q * local.force_n + self.spec.acceleration_m_s2 * b.mass,
                torque_nm: q * local.torque_nm,
            };
            let omega = state.spin_rad_s;
            let h = state.inertia_kg_m2 * omega;
            let gyro = omega.cross(&h);
            let solver = Wrench {
                torque_nm: external.torque_nm - gyro,
                ..external
            };
            if gyro.norm() > 1e-12 * h.norm().max(1.) || external.torque_nm.norm() > 1e-12 {
                result.correct = true;
            }
            result.external.insert(root, external);
            result.solver.insert(root, solver);
            result.before.insert(root, state);
        }
        Ok(result)
    }

    /// One additional torque evaluation on a disposable free-motion trial.
    /// Rapier integrates the accepted pose and velocity in all regimes.
    /// Estimate the average gyro torque using the observed end inertia.
    fn gyro_loads(
        &self,
        predicted: &Island,
        dt: f64,
        forces: &Forces,
    ) -> Result<Option<BTreeMap<u64, Wrench>>, String> {
        let mut corrected = forces.solver.clone();
        let mut changed = false;
        for (&id, b) in &self.bodies {
            let start = &forces.before[&id];
            let spin = start.spin_rad_s;
            let h = start.inertia_kg_m2 * spin + forces.external[&id].torque_nm * dt;
            let q = predicted.datum(id)?.rotation;
            let omega = q * b
                .inertia
                .cholesky()
                .ok_or("singular gyro inertia")?
                .solve(&q.inverse_transform_vector(&h));
            let observed = predicted.observe(id)?.omega_rad_s;
            let delta = omega - observed;
            if delta.norm() <= 1e-13 * (1. + spin.norm()) {
                continue;
            }
            corrected.get_mut(&id).unwrap().torque_nm += start.inertia_kg_m2 * delta / dt;
            changed = true;
        }
        Ok(changed.then_some(corrected))
    }
    pub(crate) fn trial(
        &self,
        us: i64,
        on: &BTreeSet<u64>,
        forces: &Forces,
        fields: &[FieldLoad],
    ) -> Result<Candidate, String> {
        let mut island = self.island.clone();
        let hits = island.step_with_pgs(us, &forces.solver, self.spec.pgs_iterations)?;
        if hits.is_empty()
            && forces.correct
            && let Some(corrected) = self.gyro_loads(&island, us as f64 * 1e-6, forces)?
        {
            let mut refined = self.island.clone();
            if refined
                .step_with_pgs(us, &corrected, self.spec.pgs_iterations)?
                .is_empty()
            {
                island = refined;
            }
        }
        let points = island.indexed_manifolds()?;
        let loads = self.stress_at(&island, on, fields)?;
        Ok(Candidate {
            island,
            points,
            loads,
        })
    }

    /// Geometry and spin caps bound ambiguous fast motion independently of
    /// the outer control cadence. CCD remains enabled on each moving body.
    pub(crate) fn motion_cap(&self, initial: i64) -> Result<i64, String> {
        let mut us = initial;
        for (&id, b) in &self.bodies {
            let o = self.island.observe(id)?;
            let spin = o.omega_rad_s.norm();
            let speed = o.motion.velocity_m_s.norm() + spin * b.radius;
            if spin > 0. {
                us = us.min((20_000. / spin) as i64);
            }
            if speed > 0. {
                us = us.min((1e6 * (0.1 * b.radius).clamp(0.01, 0.25) / speed) as i64);
            }
        }
        for s in self.drives.values() {
            if s.level_ppm > 0 {
                us = us.min(
                    s.expires_us
                        .checked_sub(self.now())
                        .ok_or("lease duration overflow")?,
                );
            }
        }
        if us < 1 {
            return Err("mechanical activity exceeds time resolution".into());
        }
        Ok(us)
    }
}

pub(crate) fn member_impulse(q: Rotation, force: Vec3, lever: Vec3) -> Load {
    Load {
        force_n: q.inverse_transform_vector(&force),
        torque_nm: q.inverse_transform_vector(&lever.cross(&force)),
    }
}
