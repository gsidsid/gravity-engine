use crate::{Failure, Heat, Id, VERSION, model::Spec};
use gravity_assembly::Cluster;
use gravity_contact::Island;
use gravity_networks::Network;
use gravity_spatial::{Point, Vec3, canonical};
use nalgebra::Matrix3;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    Arrive,
    Contact,
    Consequences,
    Orders,
    Settlement,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Cause {
    EnergyLimit,
    CoreLimit,
    Overload,
    Fracture,
    Release,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    Failed,
    NotAttached,
    AlreadyAttached,
    Occupied,
    Cycle,
    Incompatible,
    Misaligned,
    PointSpeed,
    RelativeSpin,
    Interference,
    NoPiston,
    Uncharged,
    AlreadyCharged,
    AlreadyRequested,
    MissingSupply,
    PumpWork,
    MovingMassClearance,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct Stress {
    pub force_n: f64,
    pub torque_nm: f64,
    pub impulse_ns: f64,
    pub moment_nms: f64,
}
impl Stress {
    pub(crate) fn combine(&mut self, x: Self) {
        self.force_n = self.force_n.max(x.force_n);
        self.torque_nm = self.torque_nm.max(x.torque_nm);
        self.impulse_ns = self.impulse_ns.max(x.impulse_ns);
        self.moment_nms = self.moment_nms.max(x.moment_nms);
    }
    pub(crate) fn validate(&self) -> Result<(), String> {
        if [
            self.force_n,
            self.torque_nm,
            self.impulse_ns,
            self.moment_nms,
        ]
        .iter()
        .all(|x| (0.0..=1e30).contains(x))
        {
            Ok(())
        } else {
            Err("nonfinite joint stress".into())
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Effect {
    Supplied {
        drive: u64,
        on: bool,
    },
    Charged {
        joint: u64,
        gas_mg: u64,
        stored_nj: u64,
    },
    Transfer {
        body: u64,
        datum_shift_m: Vec3,
        spin_work_j: f64,
        heat_j: f64,
    },
    Waiting {
        joint: u64,
        reason: Reason,
    },
    Touch {
        members: [u64; 2],
        point_m: Point,
        normal: Vec3,
        closing_m_s: f64,
        impulse_ns: f64,
        heat_j: f64,
    },
    Released {
        episode: u64,
        members: [u64; 2],
        impulse_ns: f64,
        heat_j: f64,
    },
    Failure {
        member: u64,
        cause: Cause,
        damage_j: f64,
        core_k: f64,
        effect: Failure,
    },
    Overload {
        joint: u64,
        load: Stress,
    },
    Split {
        joint: u64,
        cause: Cause,
        children: [u64; 2],
        point_m: Point,
        impulse_on_second_ns: Vec3,
        work_j: f64,
        heat_j: f64,
    },
    Joined {
        joint: u64,
        body: u64,
        speed_m_s: f64,
        spin_rad_s: f64,
        heat_j: f64,
    },
    Stopped {
        drive: u64,
    },
    Started {
        drive: u64,
        level_ppm: u32,
    },
    Priming {
        joint: u64,
    },
    Cancelled {
        joint: u64,
    },
    Refused {
        reason: Reason,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Event {
    pub id: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub round: u16,
    pub phase: Phase,
    pub parent: Option<u64>,
    pub order: Option<Id>,
    pub effect: Effect,
}

#[derive(Default)]
pub(crate) struct Journal {
    pub events: Vec<Event>,
    pub round: u16,
    pub order: Option<Id>,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct JointState {
    pub latched: bool,
    pub broken: bool,
    pub ready: bool,
    #[serde(with = "gravity_runtime::instant")]
    pub filled_us: i64,
    pub pending: bool,
    pub waiting: Option<Reason>,
    pub spent_mg: u64,
    pub peak: Stress,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct DriveState {
    pub level_ppm: u32,
    #[serde(with = "gravity_runtime::instant")]
    pub expires_us: i64,
    pub supplied: bool,
    pub consumed_nj: u64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub(crate) struct Interior {
    pub heat: Heat,
    pub roundoff_k: f64,
    pub damage_j: f64,
    pub failure: Option<Cause>,
    pub last_contact: Option<u64>,
}
impl Interior {
    pub(crate) fn deposit(&mut self, j: f64) -> Result<(), String> {
        self.heat.deposit(j, &mut self.roundoff_k)
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Touch {
    pub episode: u64,
    pub members: [u64; 2],
    #[serde(with = "gravity_runtime::instant")]
    pub began_us: i64,
    pub impulse_ns: f64,
    pub heat_j: f64,
    pub max_closing_m_s: f64,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct Totals {
    pub mass_kg: f64,
    pub momentum_ns: Vec3,
    pub angular_momentum_nms: Vec3,
    pub kinetic_j: f64,
    pub thermal_j: f64,
    pub gas_mg: u64,
    pub chamber_mg: u64,
    pub spent_mg: u64,
    pub bus_nj: u64,
    pub chamber_nj: u64,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct Exchange {
    pub external_work_j: f64,
    #[serde(default, with = "crate::fields::count")]
    pub external_heat_nj: u128,
    pub external_impulse_ns: Vec3,
    pub external_moment_nms: Vec3,
    pub boundary_impulse_ns: Vec3,
    pub boundary_moment_nms: Vec3,
    pub electronics_nj: u64,
    pub pump_nj: u64,
    pub stroke_nj: u64,
    pub emitted_j: f64,
    pub contact_heat_j: f64,
    pub contact_sink_j: f64,
    pub pump_heat_j: f64,
    pub pump_work_j: f64,
    pub stroke_heat_j: f64,
    pub stroke_work_j: f64,
    pub capture_heat_j: f64,
    /// Largest instantaneous conservation errors around splits or joins.
    pub peak_edit_mass_error_kg: f64,
    pub peak_edit_momentum_error_ns: f64,
    pub peak_edit_angular_error_nms: f64,
    pub peak_edit_work_error_j: f64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Audit {
    pub start: Totals,
    pub current: Totals,
    pub exchange: Exchange,
    pub mass_residual_kg: f64,
    pub momentum_residual_ns: Vec3,
    pub angular_residual_nms: Vec3,
    pub heat_residual_j: f64,
    pub energy_residual_j: f64,
    pub gas_residual_mg: i64,
    pub electrical_residual_nj: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BodyState {
    pub id: u64,
    pub members: Vec<u64>,
    pub center_m: Point,
    pub velocity_m_s: Vec3,
    pub spin_rad_s: Vec3,
    pub inertia_kg_m2: Matrix3<f64>,
    pub mass_kg: f64,
    pub kinetic_j: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct MemberState {
    pub id: u64,
    pub body: u64,
    /// Member datum position and its instantaneous point velocity.
    pub position_m: Point,
    pub velocity_m_s: Vec3,
    pub attitude_xyzw: [f64; 4],
    pub mass_kg: f64,
    pub damage_j: f64,
    pub core_k: f64,
    pub stored_heat_j: f64,
    pub failure: Option<Cause>,
    pub last_contact: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Snapshot {
    pub version: u32,
    pub frame: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub last_order: Id,
    pub last_event: u64,
    pub revision: u64,
    pub steps: u64,
    pub bodies: Vec<BodyState>,
    pub members: BTreeMap<u64, MemberState>,
    pub joints: BTreeMap<u64, JointState>,
    pub drives: BTreeMap<u64, DriveState>,
    pub contacts: Vec<Touch>,
    pub network: Network,
    pub audit: Audit,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Report {
    pub version: u32,
    pub initial: Snapshot,
    pub final_state: Snapshot,
    pub events: Vec<Event>,
    pub trace: Vec<Snapshot>,
}

/// Local geometry is expressed in the root member frame. Only Island owns
/// live motion. The immutable local copy is used to derive mass properties
/// and to recover the corresponding member index from each contact manifold.
#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Assembly {
    pub local: Cluster,
    pub ids: Vec<u64>,
    pub centers: BTreeMap<u64, Point>,
    pub inertia: Matrix3<f64>,
    pub center: Point,
    pub mass: f64,
    pub radius: f64,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Simulation {
    pub(crate) spec: Spec,
    pub(crate) island: Island,
    pub(crate) bodies: BTreeMap<u64, Assembly>,
    pub(crate) roots: BTreeMap<u64, u64>,
    pub(crate) members: BTreeMap<u64, Interior>,
    pub(crate) joints: BTreeMap<u64, JointState>,
    pub(crate) drives: BTreeMap<u64, DriveState>,
    pub(crate) contacts: BTreeMap<[u64; 2], Touch>,
    pub(crate) bus: Network,
    pub(crate) last_order: Id,
    pub(crate) last_event: u64,
    pub(crate) revision: u64,
    pub(crate) steps: u64,
    pub(crate) start: Totals,
    pub(crate) exchange: Exchange,
}

impl Simulation {
    pub fn now(&self) -> i64 {
        self.island.at_us()
    }
    pub fn revision(&self) -> u64 {
        self.revision
    }
    pub fn network(&self) -> &Network {
        &self.bus
    }
    pub fn body_of(&self, member: u64) -> Option<u64> {
        self.roots.get(&member).copied()
    }
    /// Ordered, observer-filterable ray hits in the current solver frame.
    /// Public hit IDs denote bodies, never transient backend handles.
    pub fn ray(
        &self,
        query: gravity_contact::query::Query,
        origin: Point,
        direction: Vec3,
        range_m: f64,
    ) -> Result<gravity_contact::query::Results, String> {
        query.ray(&self.island, origin, direction, range_m)
    }

    pub(crate) fn event(
        &mut self,
        journal: &mut Journal,
        phase: Phase,
        parent: Option<u64>,
        effect: Effect,
    ) -> Result<u64, String> {
        if journal.events.len() >= 32768 {
            return Err("mechanism event budget".into());
        }
        self.last_event = self
            .last_event
            .checked_add(1)
            .filter(|&n| n < 1 << 53)
            .ok_or("event history exhausted")?;
        journal.events.push(Event {
            id: self.last_event,
            at_us: self.now(),
            round: journal.round,
            phase,
            parent,
            order: journal.order,
            effect,
        });
        Ok(self.last_event)
    }

    pub(crate) fn current_body(&self, id: u64) -> Result<BodyState, String> {
        let b = self.bodies.get(&id).ok_or("missing rigid assembly")?;
        let o = self.island.observe(id)?;
        let q = self.island.datum(id)?.rotation.to_rotation_matrix();
        let inertia = q.matrix() * b.inertia * q.matrix().transpose();
        let kinetic = 0.5
            * (o.omega_rad_s.dot(&(inertia * o.omega_rad_s))
                + b.mass * o.motion.velocity_m_s.norm_squared());
        Ok(BodyState {
            id,
            members: b.ids.clone(),
            center_m: o.motion.position_m,
            velocity_m_s: o.motion.velocity_m_s,
            spin_rad_s: o.omega_rad_s,
            inertia_kg_m2: inertia,
            mass_kg: b.mass,
            kinetic_j: kinetic,
        })
    }

    pub(crate) fn totals(&self) -> Result<Totals, String> {
        let mut a = Totals::default();
        for &id in self.bodies.keys() {
            let b = self.current_body(id)?;
            let momentum = b.velocity_m_s * b.mass_kg;
            a.mass_kg += b.mass_kg;
            a.momentum_ns += momentum;
            a.angular_momentum_nms +=
                b.inertia_kg_m2 * b.spin_rad_s + b.center_m.coords.cross(&momentum);
            a.kinetic_j += b.kinetic_j;
        }
        for state in self.members.values() {
            a.thermal_j += state.heat.stored_j()
        }
        for p in self.bus.ports.values() {
            let x = match p.dimension.as_str() {
                "nJ" => &mut a.bus_nj,
                "mg" => &mut a.gas_mg,
                _ => return Err("unsupported inventory dimension".into()),
            };
            *x = x.checked_add(p.units).ok_or("inventory overflow")?;
        }
        for (&id, j) in &self.joints {
            if j.filled_us > 0 {
                let p = self.spec.joints[&id].piston.ok_or("orphan charge")?;
                let [gas, charged, _] = p.meter(j.filled_us)?;
                a.chamber_mg = a.chamber_mg.checked_add(gas).ok_or("gas overflow")?;
                a.chamber_nj = a.chamber_nj.checked_add(charged).ok_or("energy overflow")?;
            }
            a.spent_mg = a
                .spent_mg
                .checked_add(j.spent_mg)
                .ok_or("spent gas overflow")?;
        }
        Ok(a)
    }

    pub fn audit(&self) -> Result<Audit, String> {
        let a = self.start;
        let b = self.totals()?;
        let x = self.exchange;
        let incident = x.external_heat_nj as f64 * 1e-9;
        let heat_in = x.electronics_nj as f64 * 1e-9
            + incident
            + x.pump_heat_j
            + x.stroke_heat_j
            + x.capture_heat_j
            + x.contact_heat_j;
        let heat_change = b.thermal_j - a.thermal_j;
        let absorbed = i128::from(a.bus_nj) - i128::from(b.bus_nj) - i128::from(b.chamber_nj);
        let electrical = absorbed
            - i128::from(x.electronics_nj)
            - i128::from(x.pump_nj)
            - i128::from(x.stroke_nj);
        let gas = i128::from(a.gas_mg)
            - i128::from(b.gas_mg)
            - i128::from(b.chamber_mg)
            - i128::from(b.spent_mg);
        Ok(Audit {
            start: a,
            current: b,
            exchange: x,
            mass_residual_kg: b.mass_kg - a.mass_kg,
            momentum_residual_ns: b.momentum_ns
                - a.momentum_ns
                - x.external_impulse_ns
                - x.boundary_impulse_ns,
            angular_residual_nms: b.angular_momentum_nms
                - a.angular_momentum_nms
                - x.external_moment_nms
                - x.boundary_moment_nms,
            heat_residual_j: heat_change + x.emitted_j - heat_in,
            energy_residual_j: b.kinetic_j - a.kinetic_j
                + heat_change
                + x.emitted_j
                + x.contact_sink_j
                - x.external_work_j
                - incident
                - absorbed as f64 * 1e-9,
            gas_residual_mg: gas.try_into().map_err(|_| "gas residual overflow")?,
            electrical_residual_nj: electrical
                .try_into()
                .map_err(|_| "electrical residual overflow")?,
        })
    }

    pub fn sample(&self) -> Result<Snapshot, String> {
        let mut bodies = Vec::new();
        let mut members = BTreeMap::new();
        for (&body, group) in &self.bodies {
            let state = self.current_body(body)?;
            let pose = self.island.datum(body)?;
            for (&id, part) in group.local.parts() {
                let m = &self.members[&id];
                let p = pose * part.pose;
                let point = p.translation.vector.into();
                members.insert(
                    id,
                    MemberState {
                        id,
                        body,
                        position_m: point,
                        velocity_m_s: state.velocity_m_s
                            + state.spin_rad_s.cross(&(point - state.center_m)),
                        attitude_xyzw: canonical(&p.rotation),
                        mass_kg: part.mass_kg,
                        damage_j: m.damage_j,
                        core_k: m.heat.core_k(),
                        stored_heat_j: m.heat.stored_j(),
                        failure: m.failure,
                        last_contact: m.last_contact,
                    },
                );
            }
            bodies.push(state);
        }
        Ok(Snapshot {
            version: VERSION,
            frame: self.spec.frame,
            at_us: self.now(),
            last_order: self.last_order,
            last_event: self.last_event,
            revision: self.revision,
            steps: self.steps,
            bodies,
            members,
            joints: self.joints.clone(),
            drives: self.drives.clone(),
            contacts: self.contacts.values().copied().collect(),
            network: self.bus.clone(),
            audit: self.audit()?,
        })
    }
}
