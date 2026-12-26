//! Canonical state, observations and integral diagnostics. All vectors are
//! inertial unless a field explicitly refers to the body. Payloads are for
//! the authority or an authorized branch; they are not public broadcasts.
use crate::{
    Failure, Model, VERSION,
    control::{Actuators, Orientation},
    model::Compiled,
};
use gravity_contact::Island;
use gravity_dynamics::Body;
use gravity_flight::Vehicle;
use gravity_spatial::{Vec3, rotation};
use nalgebra::Matrix3;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct CellState {
    pub id: u32,
    pub skin_k: f64,
    pub core_k: f64,
    pub coating_kg: f64,
    pub failed: bool,
    pub ablation_started: bool,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Default, PartialEq)]
pub struct Flux {
    pub gravity_ns: Vec3,
    pub aero_ns: Vec3,
    pub thrust_ns: Vec3,
    /// Momentum that leaves with the carrier velocity; exhaust reaction
    /// is already included once in thrust_ns.
    pub transported_ns: Vec3,
    pub external_torque_nms: Vec3,
    pub transported_spin_nms: Vec3,
    /// Net reaction inferred from solved momentum in constrained intervals.
    pub contact_ns: Vec3,
    pub contact_torque_nms: Vec3,
    pub aerodynamic_j: f64,
    pub dissipated_j: f64,
    pub radiated_j: f64,
}

impl Flux {
    pub(crate) fn add(&mut self, v: &Flux) {
        self.gravity_ns += v.gravity_ns;
        self.aero_ns += v.aero_ns;
        self.thrust_ns += v.thrust_ns;
        self.transported_ns += v.transported_ns;
        self.external_torque_nms += v.external_torque_nms;
        self.transported_spin_nms += v.transported_spin_nms;
        self.contact_ns += v.contact_ns;
        self.contact_torque_nms += v.contact_torque_nms;
        self.aerodynamic_j += v.aerodynamic_j;
        self.dissipated_j += v.dissipated_j;
        self.radiated_j += v.radiated_j;
    }
    pub(crate) fn impulse(&self) -> Vec3 {
        self.gravity_ns + self.aero_ns + self.thrust_ns - self.transported_ns + self.contact_ns
    }
    pub(crate) fn angular_impulse(&self) -> Vec3 {
        self.external_torque_nms - self.transported_spin_nms + self.contact_torque_nms
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Balance {
    pub flux: Flux,
    pub spent_mg: u64,
    pub remaining_mg: u64,
    pub coating_lost_kg: f64,
    pub latent_j: f64,
    pub stored_heat_change_j: f64,
    pub heat_residual_j: f64,
    pub mass_residual_kg: f64,
    pub momentum_residual_ns: Vec3,
    pub spin_residual_nms: Vec3,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Impact {
    pub surface_id: u32,
    pub point_m: Vec3,
    pub normal: Vec3,
    pub impulse_ns: f64,
    pub closing_m_s: f64,
    pub slip_m_s: f64,
    pub penetration_m: f64,
    pub points: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Effect {
    Promote,
    Retire,
    Ignition,
    Cutoff,
    FuelExhausted,
    BatteryExhausted,
    WheelLimited,
    WheelRecovered,
    AblationBegan {
        cell: u32,
    },
    CoatingExhausted {
        cell: u32,
    },
    Touch(Impact),
    Separation,
    ThermalLimit {
        cell: u32,
        member: u32,
        skin_k: f64,
        core_k: f64,
        effect: Failure,
    },
    ImpactLimit {
        impulse_ns: f64,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Event {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub effect: Effect,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct WingState {
    pub flap_rad: f64,
    /// Angle of attack.
    pub angle_rad: f64,
    /// Separated fraction of the flow, 0 to 1.
    pub stall: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Telemetry {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    pub attitude_xyzw: [f64; 4],
    pub spin_rad_s: Vec3,
    /// Inertial intrinsic angular momentum including rotor momentum.
    pub angular_momentum_nms: Vec3,
    pub wheel_body_nms: Vec3,
    pub wheel_available: bool,
    pub lost_jets: u16,
    pub center_in_datum_m: Vec3,
    pub inertia_kg_m2: Matrix3<f64>,
    pub battery_mj: f64,
    pub gimbal_rad: [f64; 2],
    /// One entry for each wing, in authored order.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub wings: Vec<WingState>,
    /// Angle of each hinged member, by ascending member ID.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub hinges_rad: Vec<f64>,
    pub mass_kg: f64,
    pub fuel_mg: u64,
    /// Physical propellant after the fractional ledger debit.
    pub usable_fuel_kg: f64,
    pub connected: bool,
    pub thrust_n: f64,
    pub propulsion_body_n: Vec3,
    pub propulsion_body_nm: Vec3,
    pub altitude_m: f64,
    pub vertical_m_s: f64,
    pub surface_speed_m_s: f64,
    pub airspeed_m_s: f64,
    pub density_kg_m3: f64,
    pub mach: f64,
    pub dynamic_pressure_pa: f64,
    pub aero_force_n: Vec3,
    pub aero_torque_nm: Vec3,
    pub aerodynamic_w: f64,
    pub exposed_cells: Vec<u32>,
    pub cells: Vec<CellState>,
    pub contact_solver: bool,
    pub support: Option<Impact>,
    pub impact_limit_exceeded: bool,
    /// Instantaneous two-body diagnostics above spherical datum. These do
    /// not imply a clear path or provide propagated atmospheric motion.
    pub periapsis_m: f64,
    pub apoapsis_m: Option<f64>,
    pub specific_orbital_energy_j_kg: f64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Extremes {
    pub altitude_m: f64,
    pub dynamic_pressure_pa: f64,
    pub aerodynamic_w: f64,
    pub skin_k: f64,
    pub core_k: f64,
    pub spin_rad_s: f64,
    pub impulse_ns: f64,
    pub penetration_m: f64,
    pub smooth_steps: u64,
    pub contact_steps: u64,
    pub trial_steps: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Report {
    pub version: u32,
    pub frame: String,
    pub initial: Telemetry,
    pub final_state: Telemetry,
    pub maximum: Extremes,
    pub balance: Balance,
    pub events: Vec<Event>,
    pub trace: Vec<Telemetry>,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Near {
    pub island: Island,
    pub origin_m: Vec3,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Run {
    pub vehicle: Vehicle,
    pub attitude_xyzw: [f64; 4],
    pub angular_nms: Vec3,
    pub actuators: Actuators,
    pub cells: Vec<CellState>,
    pub flux: Flux,
    pub near: Option<Near>,
    pub support: Option<Impact>,
    pub impact_limit_exceeded: bool,
    pub throttle_ppm: u32,
    pub jets_ppm: [u32; crate::JET_SLOTS],
    pub initial_body: Body,
    pub initial_spin_nms: Vec3,
    pub initial_temperature_k: f64,
    pub initial_spent_mg: u64,
    pub initial_fuel_mg: u64,
    pub maximum: Extremes,
}

#[derive(Clone, Serialize)]
pub struct Simulation {
    pub(crate) model: Model,
    pub(crate) run: Run,
    #[serde(skip)]
    pub(crate) compiled: Arc<Compiled>,
}

impl<'de> Deserialize<'de> for Simulation {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        #[serde(deny_unknown_fields)]
        struct Stored {
            model: Model,
            run: Run,
        }
        let Stored { mut model, run } = Stored::deserialize(d)?;
        let compiled = Arc::new(model.compile().map_err(serde::de::Error::custom)?);
        let result = Self {
            model,
            run,
            compiled,
        };
        result.validate().map_err(serde::de::Error::custom)?;
        Ok(result)
    }
}

impl Run {
    pub fn now(&self) -> i64 {
        self.vehicle.now()
    }
    pub fn add_inertia(&self, model: &Model) -> f64 {
        (self.vehicle.mass_kg() - self.vehicle.dry_kg) * model.fuel_inertia()
            + self
                .cells
                .iter()
                .zip(&model.craft.cells)
                .map(|(c, k)| c.coating_kg * k.shell_inertia())
                .sum::<f64>()
    }
    pub fn orientation(&self, model: &Model, compiled: &Compiled) -> Result<Orientation, String> {
        let attitude = rotation(self.attitude_xyzw)?;
        let inertia = compiled.dry_inertia + Matrix3::identity() * self.add_inertia(model);
        let omega_body = inertia.cholesky().ok_or("singular wet inertia")?.solve(
            &(attitude.inverse_transform_vector(&self.angular_nms) - self.actuators.wheel_nms),
        );
        if !omega_body.norm().is_finite() {
            return Err("angular momentum beyond model".into());
        }
        Ok(Orientation {
            position_m: self.vehicle.state()?.r_m,
            attitude,
            inertia,
            omega_body,
            planet_spin: model.planet.omega_rad_s,
        })
    }
    pub fn event(&self, effect: Effect, out: &mut Vec<Event>) {
        out.push(Event {
            at_us: self.now(),
            effect,
        });
    }
}

impl Simulation {
    pub fn now(&self) -> i64 {
        self.run.now()
    }
    pub fn model(&self) -> &Model {
        &self.model
    }
    pub fn vehicle(&self) -> &Vehicle {
        &self.run.vehicle
    }
    pub fn maximum(&self) -> &Extremes {
        &self.run.maximum
    }
    pub fn balance(&self) -> Result<Balance, String> {
        let s = &self.run;
        let v = &s.vehicle;
        let b = v.state()?;
        let (mut stored, mut latent, mut lost) = (0., 0., 0.);
        for (cell, k) in s.cells.iter().zip(&self.model.craft.cells) {
            stored += (cell.skin_k - s.initial_temperature_k) * k.skin_j_k
                + (cell.core_k - s.initial_temperature_k) * k.core_j_k;
            if let Some(f) = k.coating {
                lost += f.mass_kg - cell.coating_kg;
                latent += (f.mass_kg - cell.coating_kg) * f.latent_j_kg;
            }
        }
        let f = s.flux;
        let spent = v
            .spent_mg()
            .checked_sub(s.initial_spent_mg)
            .ok_or("stale propellant ledger")?;
        let fuel_kg = v.mass_kg() - v.dry_kg;
        Ok(Balance {
            flux: f,
            spent_mg: spent,
            remaining_mg: v.fuel_mg(),
            coating_lost_kg: lost,
            latent_j: latent,
            stored_heat_change_j: stored,
            heat_residual_j: f.aerodynamic_j + f.dissipated_j - f.radiated_j - latent - stored,
            mass_residual_kg: b.mass_kg
                - self.compiled.dry_kg
                - fuel_kg
                - s.cells.iter().map(|c| c.coating_kg).sum::<f64>(),
            momentum_residual_ns: b.v_m_s * b.mass_kg
                - s.initial_body.v_m_s * s.initial_body.mass_kg
                - f.impulse(),
            spin_residual_nms: s.angular_nms - s.initial_spin_nms - f.angular_impulse(),
        })
    }
    pub fn report(
        &self,
        initial: Telemetry,
        events: Vec<Event>,
        trace: Vec<Telemetry>,
    ) -> Result<Report, String> {
        Ok(Report {
            version: VERSION,
            frame: self.model.planet.frame.clone(),
            initial,
            final_state: self.sample()?,
            maximum: self.run.maximum.clone(),
            balance: self.balance()?,
            events,
            trace,
        })
    }
}
