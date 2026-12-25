use crate::{Form, Id, Port, Socket, VERSION};
use gravity_assembly::{Part, Pose};
use gravity_networks::Network;
use gravity_spatial::{Point, Vec3, rotation};
use rapier3d_f64::prelude::SharedShape;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Numeric IDs used in JSON must also be exactly representable by the browser.
/// Runtime Ids and instants use canonical decimal strings.
const MAX_SAFE: u64 = (1 << 53) - 1;
pub(crate) fn check_id(id: u64) -> Result<(), String> {
    (1..=MAX_SAFE)
        .contains(&id)
        .then_some(())
        .ok_or_else(|| format!("invalid local ID {id}"))
}

fn default_pgs() -> usize {
    // The calibration in tests/contacts.rs resolves a symmetric flat
    // impact to 10 µN·s without subdividing the microsecond event.
    16
}
fn identity() -> [f64; 4] {
    [0., 0., 0., 1.]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Model {
    pub version: u32,
    pub frame: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub cadence_hz: u32,
    #[serde(default)]
    pub extra_solver_iterations: usize,
    /// Rapier internal PGS iterations, with at least two unbiased passes.
    /// The mechanisms profile defaults to 16 for simultaneous impacts.
    #[serde(default = "default_pgs")]
    pub pgs_iterations: usize,
    #[serde(default)]
    pub acceleration_m_s2: Vec3,
    pub groups: Vec<Group>,
    #[serde(default)]
    pub boundaries: Vec<Boundary>,
    #[serde(default)]
    pub joints: Vec<Joint>,
    #[serde(default)]
    pub drives: Vec<Drive>,
    #[serde(default)]
    pub harness: Harness,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Group {
    /// Member poses are instantaneous poses in the model frame.
    pub members: Vec<Member>,
    #[serde(default)]
    pub welds: Vec<u64>,
    #[serde(default)]
    pub velocity_m_s: Vec3,
    #[serde(default)]
    pub spin_rad_s: Vec3,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Member {
    pub id: u64,
    pub position_m: Vec3,
    #[serde(default = "identity")]
    pub orientation_xyzw: [f64; 4],
    pub half_extents_m: Vec3,
    #[serde(default)]
    pub form: Option<Form>,
    pub dry_kg: f64,
    #[serde(default)]
    pub sockets: BTreeMap<u32, Socket>,
    pub heat: Heat,
    pub core_limit_k: f64,
    pub damage_limit_j: f64,
    pub failure: Failure,
}
impl Member {
    pub(crate) fn part(&self, mass_kg: f64) -> Result<Part, String> {
        Ok(Part {
            id: self.id,
            pose: Pose::from_parts(self.position_m.into(), rotation(self.orientation_xyzw)?),
            half_extents_m: self.half_extents_m,
            mass_kg,
            sockets: self.sockets.clone(),
            damage_j: 0.,
            last_contact: None,
        })
    }
}

/// An insulated calorimeter or the optional two-node radiating material.
/// Damage is a history of energy absorbed, never a second energy sink.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", deny_unknown_fields)]
pub enum Heat {
    Insulated {
        capacity_j_k: f64,
        temperature_k: f64,
    },
    #[cfg(feature = "radiation")]
    Radiating(gravity_environment::Thermal),
}

pub(crate) struct HeatStep {
    pub value: Heat,
    pub roundoff_k: f64,
    pub hit_us: Option<i64>,
    pub emitted_j: f64,
}

// A tiny increment can be below an ulp of the original temperature. Carry
// that difference with the material, including through splits and cuts.
fn heated(old: f64, delta: f64, roundoff: f64) -> (f64, f64) {
    if delta == 0. {
        return (old, roundoff);
    }
    let y = delta - roundoff;
    let updated = old + y;
    (updated, (updated - old) - y)
}

impl Heat {
    pub fn core_k(self) -> f64 {
        match self {
            Self::Insulated { temperature_k, .. } => temperature_k,
            #[cfg(feature = "radiation")]
            Self::Radiating(t) => t.core_k,
        }
    }
    pub fn stored_j(self) -> f64 {
        match self {
            Self::Insulated {
                temperature_k,
                capacity_j_k,
            } => temperature_k * capacity_j_k,
            #[cfg(feature = "radiation")]
            Self::Radiating(t) => t.skin_k * t.skin_j_k + t.core_k * t.core_j_k,
        }
    }
    pub(crate) fn deposit(&mut self, j: f64, roundoff_k: &mut f64) -> Result<(), String> {
        if !(0.0..=1e18).contains(&j) {
            return Err("invalid deposited heat".into());
        }
        match self {
            Self::Insulated {
                temperature_k,
                capacity_j_k,
            } => {
                (*temperature_k, *roundoff_k) =
                    heated(*temperature_k, j / *capacity_j_k, *roundoff_k);
            }
            #[cfg(feature = "radiation")]
            Self::Radiating(t) => t.skin_k += j / t.skin_j_k,
        }
        self.validate()
    }
    pub(crate) fn validate(self) -> Result<(), String> {
        let valid = match self {
            Self::Insulated {
                capacity_j_k,
                temperature_k,
            } => (1e-3..=1e12).contains(&capacity_j_k) && (1.0..=1e9).contains(&temperature_k),
            #[cfg(feature = "radiation")]
            Self::Radiating(mut t) => t.advance(1, 0., f64::MAX)?.is_none(),
        };
        if valid && self.stored_j().is_finite() {
            Ok(())
        } else {
            Err("invalid material".into())
        }
    }
    /// Return the first microsecond at the core limit and energy emitted.
    pub(crate) fn trial(
        self,
        us: i64,
        power_mw: u64,
        limit: f64,
        roundoff_k: f64,
    ) -> Result<HeatStep, String> {
        let mut next = HeatStep {
            value: self,
            hit_us: None,
            roundoff_k,
            emitted_j: 0.,
        };
        match &mut next.value {
            Self::Insulated {
                capacity_j_k,
                temperature_k,
            } => {
                let old = *temperature_k;
                let project = |dt: i64| {
                    let joules = power_mw as f64 * dt as f64 * 1e-9;
                    heated(old, joules / *capacity_j_k, roundoff_k)
                };
                // Test the same representable temperature that commit will
                // use. Rounding a difference and applying ceil can add 1 µs.
                if power_mw > 0 && project(us).0 >= limit {
                    let (mut low, mut high) = (0, us);
                    while high - low > 1 {
                        let mid = low + (high - low) / 2;
                        if project(mid).0 >= limit {
                            high = mid;
                        } else {
                            low = mid;
                        }
                    }
                    next.hit_us = Some(high);
                }
                (*temperature_k, next.roundoff_k) = project(next.hit_us.unwrap_or(us));
            }
            #[cfg(feature = "radiation")]
            Self::Radiating(t) => {
                let power = power_mw as f64 * 1e-3;
                next.hit_us = t.advance(us, power, limit)?;
                next.emitted_j = (self.stored_j()
                    + power * (next.hit_us.unwrap_or(us) as f64 * 1e-6)
                    - next.value.stored_j())
                .max(0.);
            }
        }
        next.value.validate()?;
        Ok(next)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Failure {
    Isolate,
    Fracture,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Boundary {
    pub id: u64,
    pub position_m: Vec3,
    #[serde(default = "identity")]
    pub orientation_xyzw: [f64; 4],
    pub half_extents_m: Vec3,
    #[serde(default)]
    pub form: Option<Form>,
}
impl Boundary {
    pub(crate) fn shape(&self) -> Result<(Pose, SharedShape), String> {
        if !(0.0..=1e7).contains(&self.position_m.norm())
            || !self.half_extents_m.iter().all(|x| (1e-5..=1e4).contains(x))
        {
            return Err(format!("invalid boundary {}", self.id));
        }
        let h = self.half_extents_m;
        let shape = match &self.form {
            Some(f) => f.shape()?,
            None => SharedShape::cuboid(h.x, h.y, h.z),
        };
        Ok((
            Pose::from_parts(self.position_m.into(), rotation(self.orientation_xyzw)?),
            shape,
        ))
    }
}

/// A weld is either latched, freely detached or permanently severed.
/// Ratings are magnitudes of the transmitted wrench and normal-impact impulse.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Joint {
    pub id: u64,
    pub ports: [Port; 2],
    pub capture_speed_m_s: f64,
    pub capture_spin_rad_s: f64,
    #[serde(default)]
    pub key: Option<Key>,
    pub force_limit_n: f64,
    pub torque_limit_nm: f64,
    pub impulse_limit_ns: f64,
    pub moment_limit_nms: f64,
    #[serde(default)]
    pub piston: Option<Piston>,
}
impl Joint {
    pub(crate) fn sorted(&self) -> [Port; 2] {
        let mut edge = self.ports;
        edge.sort();
        edge
    }
    pub(crate) fn owner(&self) -> u64 {
        self.ports[0].0
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Key {
    /// One unit tangent in each member frame. The two must point together.
    pub tangents: [Vec3; 2],
    pub tolerance_rad: f64,
}

/// Closed-cycle gas piston on ports[0]. The incoming dose stays on this
/// member after firing. Stored nJ pays for kinetic work and local heat.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Piston {
    pub gas: Id,
    pub energy: Id,
    /// Elapsed active metering time required for a complete dose.
    #[serde(with = "gravity_runtime::instant")]
    pub fill_us: i64,
    pub dose_mg: u64,
    pub charge_nj: u64,
    pub pump_nj: u64,
    pub efficiency: f64,
    pub max_impulse_ns: f64,
    #[serde(default)]
    pub priority: u16,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Meter {
    pub input: Id,
    /// Electrical control overhead when enabled. The motive power comes
    /// through the external force port and is measured independently.
    pub power_mw: u64,
    #[serde(default)]
    pub priority: u16,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Drive {
    pub id: u64,
    pub member: u64,
    /// Member-local point. Force and pure torque are member-local vectors.
    pub point_m: Point,
    pub force_n: Vec3,
    #[serde(default)]
    pub torque_nm: Vec3,
    #[serde(default)]
    pub meter: Option<Meter>,
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Harness {
    pub network: Network,
    /// Each store or outlet belongs to one member.
    pub mounts: BTreeMap<Id, u64>,
    /// Every cross-member link must designate its physical coupler.
    pub gates: BTreeMap<Id, u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Order {
    pub seq: Id,
    pub command: Command,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "snake_case")]
pub enum Command {
    Stop {
        drive: u64,
    },
    CancelPrime {
        joint: u64,
    },
    Detach {
        joint: u64,
        powered: bool,
    },
    Dock {
        joint: u64,
    },
    Prime {
        joint: u64,
    },
    Drive {
        drive: u64,
        level_ppm: u32,
        #[serde(with = "gravity_runtime::instant")]
        duration_us: i64,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Segment {
    #[serde(with = "gravity_runtime::instant")]
    pub duration_us: i64,
    /// Admitted exactly at the right edge of this segment.
    #[serde(default)]
    pub orders: Vec<Order>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub model: Model,
    #[serde(default)]
    pub initial_orders: Vec<Order>,
    pub segments: Vec<Segment>,
    #[serde(default)]
    pub trace_every: u32,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Spec {
    pub version: u32,
    pub frame: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub cadence_hz: u32,
    #[serde(default)]
    pub extra_solver_iterations: usize,
    #[serde(default = "default_pgs")]
    pub pgs_iterations: usize,
    pub acceleration_m_s2: Vec3,
    pub members: BTreeMap<u64, Member>,
    pub joints: BTreeMap<u64, Joint>,
    pub edges: BTreeMap<[Port; 2], u64>,
    pub drives: BTreeMap<u64, Drive>,
    pub boundaries: BTreeMap<u64, Boundary>,
    pub harness: Harness,
}

impl Spec {
    pub fn compile(m: &Model) -> Result<Self, String> {
        let mut s = Self {
            version: m.version,
            frame: m.frame,
            epoch_us: m.epoch_us,
            cadence_hz: m.cadence_hz,
            extra_solver_iterations: m.extra_solver_iterations,
            pgs_iterations: m.pgs_iterations,
            acceleration_m_s2: m.acceleration_m_s2,
            members: BTreeMap::new(),
            joints: BTreeMap::new(),
            edges: BTreeMap::new(),
            drives: BTreeMap::new(),
            boundaries: BTreeMap::new(),
            harness: m.harness.clone(),
        };
        if m.groups.is_empty()
            || m.groups.len() > 512
            || m.groups
                .iter()
                .any(|g| g.members.is_empty() || g.welds.len() + 1 != g.members.len())
        {
            return Err("each group must be a nonempty welded tree".into());
        }
        let mut assigned = BTreeSet::new();
        for g in &m.groups {
            for p in &g.members {
                if s.members.insert(p.id, p.clone()).is_some() {
                    return Err(format!("duplicate member {}", p.id));
                }
            }
            for &id in &g.welds {
                if !assigned.insert(id) {
                    return Err("duplicate initial weld".into());
                }
            }
        }
        for j in &m.joints {
            if s.joints.insert(j.id, j.clone()).is_some()
                || s.edges.insert(j.sorted(), j.id).is_some()
            {
                return Err(format!("duplicate joint ID or port pair {}", j.id));
            }
        }
        for d in &m.drives {
            if s.drives.insert(d.id, *d).is_some() {
                return Err(format!("duplicate drive {}", d.id));
            }
        }
        for b in &m.boundaries {
            if s.boundaries.insert(b.id, b.clone()).is_some() {
                return Err(format!("duplicate boundary {}", b.id));
            }
        }
        s.validate()?;
        Ok(s)
    }

    pub fn validate(&self) -> Result<(), String> {
        check_id(self.frame)?;
        if self.version != VERSION
            || self.extra_solver_iterations > 64
            || !(1..=64).contains(&self.pgs_iterations)
            || !(60..=100_000).contains(&self.cadence_hz)
            || !(0.0..=1e6).contains(&self.acceleration_m_s2.norm())
            || !(1..=512).contains(&self.members.len())
            || self.boundaries.len() > 128
            || self.drives.len() > 128
            || self.joints.len() > 1024
            || self.joints.len() != self.edges.len()
        {
            return Err("invalid mechanism version, clock, acceleration or size".into());
        }
        for (&id, p) in &self.members {
            check_id(id)?;
            if p.id != id
                || p.sockets.len() > 64
                || !(1e-4..=1e9).contains(&p.dry_kg)
                || !(1e-9..=1e18).contains(&p.damage_limit_j)
                || !(1.0..=1e9).contains(&p.core_limit_k)
                || p.heat.core_k() >= p.core_limit_k
            {
                return Err(format!("invalid member or thermal limit {id}"));
            }
            p.heat.validate()?;
        }
        for (&id, b) in &self.boundaries {
            check_id(id)?;
            if b.id != id || self.members.contains_key(&id) {
                return Err(format!("duplicate body {id}"));
            }
            b.shape()?;
        }
        self.harness.validate(self)?;
        let mut pistons = 0;
        for (&id, j) in &self.joints {
            check_id(id)?;
            if j.id != id
                || self.edges.get(&j.sorted()) != Some(&id)
                || j.ports[0].0 == j.ports[1].0
                || !(0.0..=1e5).contains(&j.capture_speed_m_s)
                || !(0.0..=1e4).contains(&j.capture_spin_rad_s)
                || ![
                    j.force_limit_n,
                    j.torque_limit_nm,
                    j.impulse_limit_ns,
                    j.moment_limit_nms,
                ]
                .iter()
                .all(|v| (1e-9..=1e18).contains(v))
            {
                return Err(format!("invalid coupler or rating {id}"));
            }
            for (i, Port(member, socket)) in j.ports.into_iter().enumerate() {
                let port = self
                    .members
                    .get(&member)
                    .and_then(|p| p.sockets.get(&socket))
                    .ok_or_else(|| format!("unknown joint socket {id}"))?;
                if let Some(key) = &j.key {
                    let t = key.tangents[i];
                    if !(0.0..=1e-9).contains(&(t.norm() - 1.).abs())
                        || !(0.0..=1e-9).contains(&t.dot(&port.outward).abs())
                        || !(0.0..=std::f64::consts::PI).contains(&key.tolerance_rad)
                    {
                        return Err(format!("invalid socket key {id}"));
                    }
                }
            }
            if let Some(p) = j.piston {
                pistons += 1;
                if !(1..=10_000_000).contains(&p.fill_us)
                    || !(1..=MAX_SAFE).contains(&p.dose_mg)
                    || !(1..=MAX_SAFE).contains(&p.charge_nj)
                    || p.pump_nj > MAX_SAFE
                    || p.priority >= 32768
                    || !(1e-12..=1.).contains(&p.efficiency)
                    || !(1e-9..=1e12).contains(&p.max_impulse_ns)
                {
                    return Err(format!("invalid piston {id}"));
                }
                self.harness.check(p.gas, j.owner(), "mg")?;
                self.harness.check(p.energy, j.owner(), "nJ")?;
            }
        }
        if pistons > 128 {
            return Err("piston count".into());
        }
        for (&id, d) in &self.drives {
            check_id(id)?;
            if d.id != id
                || !self.members.contains_key(&d.member)
                || !(0.0..=1e4).contains(&d.point_m.coords.norm())
                || !(0.0..=1e12).contains(&d.force_n.norm())
                || !(0.0..=1e12).contains(&d.torque_nm.norm())
            {
                return Err(format!("invalid drive {id}"));
            }
            if let Some(e) = d.meter {
                if !(1..=1_000_000_000_000).contains(&e.power_mw) || e.priority >= 32768 {
                    return Err(format!("invalid meter {id}"));
                }
                self.harness.check(e.input, d.member, "nJ")?;
            }
        }
        Ok(())
    }
}

impl Harness {
    fn check(&self, port: Id, member: u64, unit: &str) -> Result<(), String> {
        if self.mounts.get(&port) != Some(&member)
            || self
                .network
                .ports
                .get(&port)
                .is_none_or(|p| p.dimension != unit)
        {
            return Err(format!("unbound {unit} endpoint {}", port.0));
        }
        Ok(())
    }
    fn validate(&self, s: &Spec) -> Result<(), String> {
        self.network.clone().step(1, &[])?;
        if !self.network.ports.keys().eq(self.mounts.keys())
            || self
                .gates
                .keys()
                .any(|k| !self.network.links.contains_key(k))
        {
            return Err("incomplete store mounts or unknown link".into());
        }
        let mut energy = 0u64;
        let mut gas = 0u64;
        for (id, p) in &self.network.ports {
            if !s.members.contains_key(&self.mounts[id]) || p.capacity > MAX_SAFE {
                return Err(format!("invalid mount or unsafe quantity {}", id.0));
            }
            match &*p.dimension {
                "mg" => gas = gas.checked_add(p.units).ok_or("gas balance overflow")?,
                "nJ" => {
                    energy = energy
                        .checked_add(p.units)
                        .ok_or("electrical balance overflow")?
                }
                _ => return Err(format!("unknown store unit {}", p.dimension)),
            }
        }
        if gas > MAX_SAFE || energy > MAX_SAFE {
            return Err("inventory total outside exact interface range".into());
        }
        for (&id, l) in &self.network.links {
            let a = self.mounts[&l.from];
            let b = self.mounts[&l.to];
            if l.per_sec > MAX_SAFE || l.per_sec == 0 {
                return Err(format!("invalid throughput {}", id.0));
            }
            if let Some(j) = self.gates.get(&id) {
                let j = s.joints.get(j).ok_or("missing physical gate")?;
                let k = j.ports.map(|p| p.0);
                if a == b || !k.contains(&a) || !k.contains(&b) {
                    return Err("link bypasses physical endpoints".into());
                }
            } else if a != b {
                return Err("unbound cross-member link".into());
            }
        }
        Ok(())
    }
}

impl Piston {
    /// Cumulative metered gas, stored work and pump supply. Taking the
    /// difference of two exact products carries every fractional quantum.
    pub(crate) fn meter(self, progress: i64) -> Result<[u64; 3], String> {
        if self.fill_us <= 0 || !(0..=self.fill_us).contains(&progress) {
            return Err("invalid charge progress".into());
        }
        Ok([self.dose_mg, self.charge_nj, self.pump_nj]
            .map(|v| (u128::from(v) * progress as u128 / self.fill_us as u128) as u64))
    }
    pub(crate) fn due(self, progress: i64, dt: i64) -> Result<[u64; 3], String> {
        let old = self.meter(progress)?;
        let new = self.meter(progress.checked_add(dt).ok_or("charge duration overflow")?)?;
        Ok(std::array::from_fn(|i| new[i] - old[i]))
    }
}
