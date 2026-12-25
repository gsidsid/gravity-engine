use super::*;
use gravity_contact::{Island, Placed};
use gravity_environment::Thermal;
use gravity_spatial::Motion;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Deposition {
    pub source: [Revision; 2],
    pub member: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub fractional_us: f64,
    pub point_m: Point,
    pub normal: Vec3,
    pub impulse_ns: Vec3,
    pub heat_j: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Resolution {
    pub local: Deposition,
    pub other_heat_j: f64,
    pub impact_speed_m_s: f64,
    pub pre_kinetic_j: f64,
    pub post_kinetic_j: f64,
    pub momentum_error_ns: f64,
    pub angular_error_nms: f64,
    /// Residual normalized by incoming momentum times separation plus spin.
    pub angular_relative: f64,
    pub target_velocity_m_s: Vec3,
    pub target_spin_rad_s: Vec3,
    pub incident_velocity_m_s: Vec3,
    pub incident_spin_rad_s: Vec3,
}
impl Witness<'_> {
    /// Consume the verified geometry once in a Rapier island moving with the
    /// target's pre-impact velocity. This terminal impulse probe resolves 1 µs.
    /// Return the impulses and velocities for a host's physical transition.
    pub fn resolve(self, versions: [Revision; 2], absorb_ppm: u32) -> Result<Resolution, String> {
        if !self.current(versions) || absorb_ppm > 1_000_000 {
            return Err("stale contact or invalid energy split".into());
        }
        let velocity = self.ball.v_m_s - self.body.v_m_s;
        let surface_velocity = self.spin.cross(&(self.point_m.coords - self.body.r_m));
        if (velocity - surface_velocity).dot(&self.normal) >= -1e-9 {
            return Err("non-closing contact".into());
        }
        let [particle, target] = versions.map(|r| r.body);
        let mut island = Island::new(self.frame, self.time_us);
        let rest = Motion {
            frame: self.frame,
            at_us: self.time_us,
            position_m: Point::origin(),
            velocity_m_s: Vec3::zeros(),
        };
        let inertia = self.hull.mass(self.body.mass_kg)?;
        island.insert(
            target,
            Placed {
                center: rest,
                attitude: self.attitude,
                spin: self.spin,
                shape: self.hull.shape.clone(),
                inertia,
                layers: 1,
                sensor: false,
            },
        )?;
        island.add_sphere(
            particle,
            Motion {
                position_m: (self.ball.r_m - self.body.r_m).into(),
                velocity_m_s: velocity,
                ..rest
            },
            self.radius_m,
            self.ball.mass_kg,
        )?;
        let pre = island.observe(target)?.kinetic_j + island.observe(particle)?.kinetic_j;
        island.step(1, &BTreeMap::new())?;
        let a = island.observe(particle)?;
        let b = island.observe(target)?;
        let post = a.kinetic_j + b.kinetic_j;
        let impulse_ns = b.motion.velocity_m_s * self.body.mass_kg;
        let error = (impulse_ns + (a.motion.velocity_m_s - velocity) * self.ball.mass_kg).norm();
        let tensor = inertia.reconstruct_inertia_matrix();
        let spin = |q: Rotation, omega: Vec3| q * (tensor * (q.inverse() * omega));
        let angular_before = (self.ball.r_m - self.body.r_m).cross(&(self.ball.mass_kg * velocity))
            + spin(self.attitude, self.spin);
        let angular_after = a
            .motion
            .position_m
            .coords
            .cross(&(self.ball.mass_kg * a.motion.velocity_m_s))
            + 0.4 * self.ball.mass_kg * self.radius_m.powi(2) * a.omega_rad_s
            + b.motion.position_m.coords.cross(&impulse_ns)
            + spin(
                gravity_spatial::rotation(b.orientation_xyzw)?,
                b.omega_rad_s,
            );
        let angular_error_nms = (angular_before - angular_after).norm();
        // Bound finite-step angular drift against a characteristic scale.
        // Incoming angular momentum alone can be zero on a central collision.
        let scale = (self.ball.r_m - self.body.r_m).norm() * self.ball.mass_kg * velocity.norm()
            + spin(self.attitude, self.spin).norm();
        let angular_relative = angular_error_nms / scale.max(1e-12);
        if !pre.is_finite()
            || !post.is_finite()
            || post > pre * (1. + 1e-10)
            || !(0.0..=1e-4).contains(&angular_relative)
            || !error.is_finite()
            || error > 1e-7 * (impulse_ns.norm() + 1.)
            || impulse_ns.norm() <= 1e-12
            || !island.manifolds()?.iter().any(|m| m.impulse_ns > 0.)
        {
            return Err("unresolved contact impulse or energy".into());
        }
        let lost = (pre - post).max(0.);
        let heat_j = lost * absorb_ppm as f64 / 1e6;
        let local = Deposition {
            source: versions,
            member: self.member,
            at_us: self.time_us,
            fractional_us: self.fraction_us,
            point_m: self.point_m,
            normal: self.normal,
            impulse_ns,
            heat_j,
        };
        Ok(Resolution {
            local,
            other_heat_j: lost - heat_j,
            impact_speed_m_s: (velocity - surface_velocity).norm(),
            pre_kinetic_j: pre,
            post_kinetic_j: post,
            momentum_error_ns: error,
            angular_error_nms,
            angular_relative,
            target_velocity_m_s: self.body.v_m_s + b.motion.velocity_m_s,
            target_spin_rad_s: b.omega_rad_s,
            incident_velocity_m_s: self.body.v_m_s + a.motion.velocity_m_s,
            incident_spin_rad_s: a.omega_rad_s,
        })
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Cell {
    pub thermal: Thermal,
    pub skin_limit_k: f64,
    pub impulse_limit_ns: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Failure {
    Thermal,
    Impulse,
    Both,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Consequence {
    pub member: u64,
    pub received_j: f64,
    pub impulse_ns: Vec3,
    pub skin_k: f64,
    pub failure: Option<Failure>,
}
/// A local cause sequence and last application time protect single delivery.
/// Simultaneous inputs are accumulated in stable source order before limits
/// are evaluated. Failure dispositions belong to the enclosing application.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Exposure {
    subject: u64,
    last_sequence: u64,
    last_revision: u64,
    last_us: Option<i64>,
    cells: BTreeMap<u64, Cell>,
}
impl Exposure {
    pub fn new(subject: u64, cells: BTreeMap<u64, Cell>) -> Result<Self, String> {
        if subject == 0 || !(1..=512).contains(&cells.len()) {
            return Err("invalid exposure geometry".into());
        }
        for c in cells.values() {
            if !(1.0..=1e7).contains(&c.skin_limit_k)
                || !(1e-6..=1e16).contains(&c.impulse_limit_ns)
            {
                return Err("invalid material limit".into());
            }
            let mut probe = c.thermal;
            probe.advance(1, 0., f64::MAX)?;
        }
        Ok(Self {
            subject,
            last_sequence: 0,
            last_revision: 0,
            last_us: None,
            cells,
        })
    }
    pub fn cell(&self, id: u64) -> Option<&Cell> {
        self.cells.get(&id)
    }
    pub fn post(
        &mut self,
        sequence: u64,
        events: &[Deposition],
    ) -> Result<Vec<Consequence>, String> {
        if self.last_sequence.checked_add(1) != Some(sequence)
            || !(1..=1024).contains(&events.len())
        {
            return Err("out-of-order cause or deposition budget".into());
        }
        let at = events[0].at_us;
        let target_revision = events[0].source[1].version;
        if target_revision <= self.last_revision {
            return Err("stale or repeated contact".into());
        }
        if self.last_us.is_some_and(|t| t > at) {
            return Err("past deposition".into());
        }
        let mut incoming = events.to_vec();
        incoming.sort_by_key(|d| (d.member, d.source[0].body, d.source[0].version));
        let mut seen = BTreeSet::new();
        let mut sum = BTreeMap::<u64, (f64, Vec3)>::new();
        for d in incoming {
            if d.source[1].body != self.subject
                || d.source[1].version != target_revision
                || d.source[0].body == 0
                || d.source[0].version == 0
                || d.at_us != at
                || !(0.0..1.).contains(&d.fractional_us)
                || !seen.insert(d.source[0].body)
                || d.source[0].body == self.subject
                || !(0.0..=1e30).contains(&d.heat_j)
                || !d.impulse_ns.norm().is_finite()
                || !d.point_m.coords.norm().is_finite()
                || !(0.0..=1e-8).contains(&(d.normal.norm_squared() - 1.).abs())
            {
                return Err("unverified or duplicate exposure".into());
            }
            let entry = sum.entry(d.member).or_default();
            entry.0 += d.heat_j;
            entry.1 += d.impulse_ns;
        }
        let mut effects = Vec::with_capacity(sum.len());
        for (id, (received_j, impulse_ns)) in sum {
            let c = self.cells.get(&id).ok_or("unknown member")?;
            let skin_k = c.thermal.skin_k + received_j / c.thermal.skin_j_k;
            if !skin_k.is_finite() || !impulse_ns.norm().is_finite() {
                return Err("material range exceeded".into());
            }
            let failure = match (
                skin_k >= c.skin_limit_k,
                impulse_ns.norm() >= c.impulse_limit_ns,
            ) {
                (true, true) => Some(Failure::Both),
                (false, true) => Some(Failure::Impulse),
                (true, false) => Some(Failure::Thermal),
                _ => None,
            };
            effects.push(Consequence {
                member: id,
                received_j,
                impulse_ns,
                skin_k,
                failure,
            });
        }
        for e in &effects {
            self.cells.get_mut(&e.member).unwrap().thermal.skin_k = e.skin_k;
        }
        self.last_revision = target_revision;
        self.last_sequence = sequence;
        self.last_us = Some(at);
        Ok(effects)
    }
}
