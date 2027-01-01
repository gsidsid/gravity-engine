//! Optional lumped equipment model for the flight sandbox. The caller supplies
//! one *accepted* interval of the trajectory, including mean aerodynamic power
//! (W), mean dynamic pressure (Pa), actual mass changes (kg) and the vehicle's
//! velocity relative to the air in the same inertial axes as its nose.
//!
//! Descent owns the equivalent shell, ground contact and all consumables.
//! This parallel estimate partitions the same input among four pieces of
//! hardware. It never adds its temperatures to the shell or spends fuel or
//! coating again. The parts of the craft wear out on their own, see `harm`,
//! and the reserve of each node follows from them. Each pair uses gravity-environment for radiation and
//! conservative skin-to-core conduction. The two inner nodes represent the
//! cabin wall and pod wall, not the air or the entire contents of the tanks.
//!
//! Numerical envelope: 0..120 s including vacuum warp, 0..500 kg of coating.
//! Hold inputs constant over one step. Use short steps around load reversals,
//! exhaustion and atmospheric entry. The angular weights, capacities, ratings
//! and overload times are illustrative coefficients for this vehicle. They
//! are not material qualification data, a shock solver or an impact model.
//! At each step boundary the host applies returned thrust and RCS fractions
//! to the *next* command. Designs with explicit engines fail only when
//! no bank remains. Legacy designs can glide with their drive offline.

use gravity_environment::Thermal;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

const COLD: f64 = 295.;
const SIGMA: f64 = 5.670_374_419e-8;
use crate::airframe::{PARTS_LIMIT, design};
use crate::descent::{LIFT_EXHAUST, VENTRAL_N};
use crate::harm::{Blow, Frame, Harm, Hit, Level, Load, Mark, System};

use crate::sandbox::{Drive, EXHAUST};
const LATENT: f64 = 12_000_000.;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Part {
    temp_k: f64,
    limit_k: f64,
    // Fraction of allowable *rise* above the nominal bus temperature. A
    // perfectly cold cabin should not have a warning just for being 295 K.
    heat: f64,
    integrity: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Hardware {
    nose: Part,
    cabin: Part,
    pod: Part,
    drive: Part,
    thrust_fraction: f64,
    rcs_fraction: f64,
    failed: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    failure: Option<System>,
    /// In the order of the parts of the airframe. Left out while the craft is as built.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    parts: Vec<Level>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    marks: Vec<Mark>,
    /// Share of the dry mass that broke off.
    #[serde(default, skip_serializing_if = "whole")]
    shed: f64,
}
fn whole(shed: &f64) -> bool {
    *shed == 0.
}

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    #[serde(default)]
    drive: Drive,
    prior: Option<Hardware>,
    step_s: f64,
    nose: [f64; 3],
    velocity_m_s: [f64; 3],
    heat_w: f64,
    dynamic_pressure_pa: f64,
    // Remaining at END of interval, plus actual losses during this interval.
    fuel_kg: f64,
    burned_kg: f64,
    // Subset of the measured tank loss attributable to the lift jets.
    // A legacy request represents a main-only burn.
    #[serde(default)]
    lift_burned_kg: f64,
    coating_kg: f64,
    ablated_kg: f64,
    // Supply speed relative to terrain only on the leading edge of a crash.
    // If no surface normal is known, distribute the shock as a side impact.
    #[serde(default)]
    impact_m_s: f64,
    up: Option<[f64; 3]>,
    /// Height of the mass centre on its legs.
    #[serde(default)]
    support_m: f64,
    /// What the hull ran into, in body axes, with the dry mass of the whole craft.
    #[serde(default)]
    hits: Vec<Hit>,
    #[serde(default)]
    dry_kg: f64,
    /// Parts of the airframe, with the roof of the craft in the axes of its nose.
    #[serde(default)]
    parts: Option<Box<RawValue>>,
    #[serde(default)]
    roof: Option<[f64; 3]>,
}

impl Part {
    fn cold(limit_k: f64) -> Self {
        Self {
            temp_k: COLD,
            limit_k,
            heat: 0.,
            integrity: 1.,
        }
    }

    fn refresh(&mut self) {
        self.heat = ((self.temp_k - COLD) / (self.limit_k - COLD)).clamp(0., 1.);
    }
}

impl Default for Hardware {
    fn default() -> Self {
        Self {
            nose: Part::cold(1350.),
            cabin: Part::cold(460.),
            pod: Part::cold(475.),
            drive: Part::cold(1150.),
            thrust_fraction: 1.,
            rcs_fraction: 1.,
            failed: false,
            failure: None,
            parts: vec![],
            marks: vec![],
            shed: 0.,
        }
    }
}

impl Hardware {
    fn nodes(&self) -> [Part; 4] {
        [self.nose, self.cabin, self.pod, self.drive]
    }

    fn with(mut self, harm: Harm, frame: &Frame) -> Self {
        if self.failed {
            self.failure = harm.breach(frame).or(self.failure);
        }
        let shed = harm.shed(frame);
        let (parts, marks) = if harm.is_none() {
            (vec![], vec![])
        } else {
            (harm.parts, harm.marks)
        };
        Self {
            parts,
            marks,
            shed,
            ..self
        }
    }

    fn check(&self) -> Result<(), String> {
        for (part, reference) in self.nodes().into_iter().zip(Self::default().nodes()) {
            if part.limit_k != reference.limit_k
                || !(1. ..=1e6).contains(&part.temp_k)
                || !(0. ..=1.).contains(&part.integrity)
                || !(0. ..=1.).contains(&part.heat)
            {
                return Err("invalid component temperature, rating or integrity".into());
            }
        }
        if !(0. ..=1.).contains(&self.thrust_fraction) || !(0. ..=1.).contains(&self.rcs_fraction) {
            return Err("invalid actuator reserve".into());
        }
        Ok(())
    }

    // Regenerate all indicators from physical state, also on a zero-time
    // checkpoint read. A stale UI cache cannot repair a part or bypass a trip.
    fn refresh(&mut self, reserve: [f64; 4], frame: &Frame) {
        for (part, left) in [
            &mut self.nose,
            &mut self.cabin,
            &mut self.pod,
            &mut self.drive,
        ]
        .into_iter()
        .zip(reserve)
        {
            part.refresh();
            part.integrity = if part.temp_k >= part.limit_k {
                0.
            } else {
                left
            };
        }
        self.failure = if self.nose.integrity == 0. {
            Some(System::Hull)
        } else if self.cabin.integrity == 0. {
            Some(System::Cockpit)
        } else if self.pod.integrity == 0. {
            Some(System::Tank)
        } else if frame.powered() && self.drive.integrity == 0. {
            Some(System::Engine)
        } else {
            None
        };
        self.failed = self.failure.is_some();
        self.thrust_fraction = if self.failed {
            0.
        } else {
            self.pod.integrity.min(self.drive.integrity)
        };
        self.rcs_fraction = if self.failed {
            0.
        } else {
            self.cabin.integrity
        };
    }
}

#[derive(Clone, Copy)]
struct Exposure {
    fore: f64,
    side: f64,
    aft: f64,
}

impl Exposure {
    fn new(cosine: f64) -> Self {
        let c = cosine.clamp(-1., 1.);
        Self {
            fore: c.max(0.).powi(2),
            side: 1. - c * c,
            aft: c.min(0.).powi(2),
        }
    }

    // Each orientation sums to one. Pressure acts on an exposed projected
    // area, but scalar heat and contact energy are only apportioned once.
    fn shares(self) -> [f64; 4] {
        let fore = [0.96, 0.01, 0.02, 0.01];
        let side = [0.12, 0.18, 0.56, 0.14];
        let aft = [0.02, 0.04, 0.14, 0.80];
        std::array::from_fn(|i| self.fore * fore[i] + self.side * side[i] + self.aft * aft[i])
    }

    fn pressure_ratio(self, q: f64) -> [f64; 4] {
        [
            q * (self.fore + 0.4 * self.side + 0.1 * self.aft) / 120_000.,
            q * (0.2 * self.fore + 0.9 * self.side + 0.3 * self.aft) / 70_000.,
            q * (0.2 * self.fore + self.side + 0.5 * self.aft) / 50_000.,
            q * (0.1 * self.fore + 0.4 * self.side + self.aft) / 45_000.,
        ]
    }
}

// Direct wall loading is split equally around conservative conduction. Net
// radiation is relative to a nominal 295 K environment (sunlight and onboard
// loads), so an idle vehicle starts at radiative equilibrium in vacuum.
// Thermal takes integer microseconds. Scale *all* rates together for the exact
// interval. Bound the work to 20 solver substeps per pair per outer slice.
fn advance_pair(mut nodes: Thermal, dt: f64, skin_w: f64, core_w: f64) -> Result<Thermal, String> {
    let us = (dt * 1e6).ceil().clamp(1., 20_000.) as i64;
    let scale = dt * 1e6 / us as f64;
    let half = 0.5 * core_w * dt / nodes.core_j_k;
    nodes.core_k += half;
    nodes.conductance_w_k *= scale;
    nodes.radiating_m2 *= scale;
    let input = skin_w * scale + nodes.radiating_m2 * SIGMA * COLD.powi(4);
    nodes.advance(us, input, f64::MAX)?;
    nodes.core_k += half;
    Ok(nodes)
}

impl Input {
    fn validate(&self) -> Result<(), String> {
        let unit = |x| (Vec3::from(x).norm() - 1.).abs() < 1e-6;
        if !unit(self.nose)
            || self.up.is_some_and(|x| !unit(x))
            || self.roof.is_some_and(|x| !unit(x))
            || self.parts.is_some() != self.roof.is_some()
            || self
                .roof
                .is_some_and(|x| Vec3::from(x).dot(&Vec3::from(self.nose)).abs() > 1e-6)
            || !(0. ..=100.).contains(&self.support_m)
            || !(0. ..=1e6).contains(&Vec3::from(self.velocity_m_s).norm())
            || !(0. ..=120.).contains(&self.step_s)
            || !(0. ..=1e12).contains(&self.heat_w)
            || !(0. ..=1e10).contains(&self.dynamic_pressure_pa)
            || !(0. ..=1e8).contains(&self.fuel_kg)
            || !(0. ..=500.).contains(&self.coating_kg)
            || !(0. ..=500.000_001 - self.coating_kg).contains(&self.ablated_kg)
            || !(0. ..=self.burned_kg).contains(&self.lift_burned_kg)
            || self.lift_burned_kg > self.step_s * VENTRAL_N / self.drive.lift_exhaust() + 1e-6
            || self.burned_kg - self.lift_burned_kg
                > self.step_s * 200_000. / self.drive.exhaust() + 1e-6
            || !(0. ..=1e6).contains(&self.impact_m_s)
            || (self.step_s == 0.
                && (self.burned_kg > 0. || self.ablated_kg > 0. || self.impact_m_s > 0.))
            || (self.step_s > 0. && self.step_s < 1e-12)
        {
            return Err("hardware interval, direction, load or consumable outside limits".into());
        }
        Ok(())
    }

    fn apply_hits(&self, harm: &mut Harm, frame: &Frame) -> Result<(), String> {
        if !self.hits.is_empty() && !(self.dry_kg.is_finite() && self.dry_kg > 0.) {
            return Err("hits need the dry mass of the craft".into());
        }
        for hit in &self.hits {
            hit.check(frame)?;
            harm.hit(frame, hit, self.dry_kg);
        }
        Ok(())
    }

    fn advance(&self) -> Result<Hardware, String> {
        self.validate()?;
        let known = self.parts.as_ref().map(|p| design(p.get())).transpose()?;
        let plain = Frame::default();
        let frame = known.as_ref().map_or(&plain, |d| &d.frame);
        let mut state = self.prior.clone().unwrap_or_default();
        state.check()?;
        let reserve = state.nodes().map(|p| p.integrity);
        let mut harm = Harm::new(frame, &state.parts, &state.marks, reserve)?;
        state.refresh(harm.reserve(frame), frame);
        if self.step_s == 0. || state.failed {
            // A cast can start at a closing contact. Accept its measured
            // impulse exactly once even if no thermal interval elapsed.
            if !state.failed && !self.hits.is_empty() {
                self.apply_hits(&mut harm, frame)?;
                state.refresh(harm.reserve(frame), frame);
            }
            return Ok(state.with(harm, frame));
        }

        let axis = Vec3::from(self.nose);
        let roof = Vec3::from(self.roof.unwrap_or_default());
        let own = |v: Vec3| Vec3::new(v.dot(&axis), v.dot(&roof), v.dot(&axis.cross(&roof)));
        let air = Vec3::from(self.velocity_m_s)
            .try_normalize(1e-12)
            .unwrap_or(axis);
        let face = Exposure::new(axis.dot(&air));
        let pressure = face.pressure_ratio(self.dynamic_pressure_pa);
        // Coating removed upstream already consumed latent heat. Endpoint
        // interpolation can slightly undershoot the true interval energy.
        // Clamp at zero rather than turning ablation into active cooling.
        let net_w = (self.heat_w - self.ablated_kg * LATENT / self.step_s).max(0.);
        let mut power = face.shares().map(|fraction| fraction * net_w);
        // Residual waste heat per kg of feed after regenerative cooling.
        // Both installations deposit the same J/kg (calibrated to 0.23%
        // of the reference jet energy). Kestrel expels less mass per N·s.
        let twice_reference_energy = EXHAUST.powi(2) * (self.burned_kg - self.lift_burned_kg)
            + LIFT_EXHAUST.powi(2) * self.lift_burned_kg;
        let fired = 0.0023 * 0.5 * twice_reference_energy / self.step_s;
        let airborne = std::array::from_fn(|i| match i {
            3 if fired > 0. => power[3] / (power[3] + fired),
            _ => 1.,
        });
        power[3] += fired;
        let on = frame.exposure(own(air));
        let loaded = net_w > 0. || self.burned_kg > 0. || self.dynamic_pressure_pa > 0.;
        let transient = state.nodes().iter().any(|p| p.temp_k != COLD);
        if loaded || transient {
            // Bound energy per slice to 5 MJ (~46 K at the lightest wall).
            // Extremely high fluxes trip structural failure before this work
            // budget can be exhausted. Benign warp cooling uses 0.5 s slices.
            let h = (if loaded { 0.1_f64 } else { 0.5_f64 }).min(5e6 / power.iter().sum::<f64>());
            let mut left = self.step_s;
            for _ in 0..4096 {
                let dt = h.min(left);
                let fraction = (left - 0.5 * dt) / self.step_s;
                let fuel = self.fuel_kg + fraction * self.burned_kg;
                let coating = self.coating_kg + fraction * self.ablated_kg;
                // 22 m² nose, 1300 kg/m³ coating, conductivity 0.12 W/(m K).
                // Only the first 20 kg participates in the fast skin transient.
                let thickness_m = coating / (22. * 1300.);
                let forward = advance_pair(
                    Thermal {
                        skin_k: state.nose.temp_k,
                        core_k: state.cabin.temp_k,
                        skin_j_k: 108_000. + 600. * coating.min(20.),
                        core_j_k: 220_000.,
                        conductance_w_k: 1. / (1. / 1800. + thickness_m / (22. * 0.12)),
                        radiating_m2: 14.,
                    },
                    dt,
                    power[0],
                    power[1],
                )?;
                // Roughly four percent of tank contents are thermally coupled
                // to this wall on the time scale of the short maneuver.
                let aft = advance_pair(
                    Thermal {
                        skin_k: state.drive.temp_k,
                        core_k: state.pod.temp_k,
                        skin_j_k: 220_000.,
                        core_j_k: 350_000. + 80. * fuel,
                        conductance_w_k: 550.,
                        radiating_m2: 4.,
                    },
                    dt,
                    power[3],
                    power[2],
                )?;
                let before = state.nodes().map(|p| p.heat);
                state.nose.temp_k = forward.skin_k;
                state.cabin.temp_k = forward.core_k;
                state.pod.temp_k = aft.core_k;
                state.drive.temp_k = aft.skin_k;
                state.refresh([1.; 4], frame);
                let load = Load {
                    heat: [before, state.nodes().map(|p| p.heat)],
                    airborne,
                    pressure,
                    dt,
                };
                harm.advance(frame, &on, &load);
                state.refresh(harm.reserve(frame), frame);
                left -= dt;
                if left <= 0. || state.failed {
                    break;
                }
            }
            if left > 0. && !state.failed {
                return Err("hardware step budget exceeded".into());
            }
        }
        if self.impact_m_s > 0. {
            let up = self.up.map(Vec3::from);
            let blow = Blow {
                speed_m_s: self.impact_m_s,
                up: up.map(own),
                support_m: self.support_m,
            };
            harm.strike(frame, up.map_or(0., |up| axis.dot(&up)), &blow);
            state.refresh(harm.reserve(frame), frame);
        }
        if !self.hits.is_empty() {
            self.apply_hits(&mut harm, frame)?;
            state.refresh(harm.reserve(frame), frame);
        }
        state.check()?;
        Ok(state.with(harm, frame))
    }
}

pub(super) fn run(input: &str) -> Result<String, String> {
    if input.len() > 16_384 + PARTS_LIMIT {
        return Err("oversize hardware request".into());
    }
    let q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    serde_json::to_string(&q.advance()?).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn request(dt: f64) -> Input {
        Input {
            drive: Drive::Standard,
            prior: None,
            step_s: dt,
            nose: [1., 0., 0.],
            velocity_m_s: [7500., 0., 0.],
            heat_w: 0.,
            dynamic_pressure_pa: 0.,
            fuel_kg: 2500.,
            burned_kg: 0.,
            lift_burned_kg: 0.,
            coating_kg: 0.,
            ablated_kg: 0.,
            impact_m_s: 0.,
            up: None,
            support_m: 0.,
            hits: vec![],
            dry_kg: 0.,
            parts: None,
            roof: None,
        }
    }

    fn close(a: f64, b: f64, tol: f64) {
        assert!((a - b).abs() <= tol, "{a} vs {b} within {tol}");
    }

    #[test]
    fn balanced_coast_and_warning_from_available_temperature_rise() {
        let mut idle = request(120.).advance().unwrap();
        for part in idle.nodes() {
            assert_eq!((part.heat, part.temp_k, part.integrity), (0., 295., 1.));
        }
        idle.cabin.temp_k = (idle.cabin.limit_k + COLD) / 2.;
        // Input diagnostics are not authoritative. A paused frame recovers
        // both heat and actuator limits without inducing wear.
        idle.drive.integrity = 0.75;
        let out = Input {
            prior: Some(idle),
            ..request(0.)
        }
        .advance()
        .unwrap();
        assert_eq!((out.cabin.heat, out.cabin.integrity), (0.5, 1.));
        assert_eq!(out.thrust_fraction, 0.75);
        assert!(!out.failed);
    }

    #[test]
    fn power_is_partitioned_once_and_conduction_cannot_create_energy() {
        for c in -100..=100 {
            let portions = Exposure::new(f64::from(c) / 100.).shares();
            assert!(portions.iter().all(|&x| x >= 0.));
            close(portions.iter().sum(), 1., 3e-16);
        }
        // Check the core source split, the implicit pair and the fractional
        // clock independently, with radiation disabled for this closed test.
        let dt = 0.048_000_123_7;
        let before = Thermal {
            skin_k: 910.,
            core_k: 300.,
            skin_j_k: 140_000.,
            core_j_k: 90_000.,
            conductance_w_k: 3000.,
            radiating_m2: 0.,
        };
        let after = advance_pair(before, dt, 120_000., 50_000.).unwrap();
        let stored = (after.skin_k - before.skin_k) * before.skin_j_k
            + (after.core_k - before.core_k) * before.core_j_k;
        close(stored, 170_000. * dt, 5e-6);
        assert!(after.core_k > before.core_k && after.skin_k < before.skin_k);
    }

    #[test]
    fn real_coating_changes_insulation_before_any_ablator_is_lost() {
        let mut q = request(6.);
        q.heat_w = 12e6;
        let exposed = q.advance().unwrap();
        q.coating_kg = 500.;
        let protected = q.advance().unwrap();
        assert!(protected.cabin.temp_k < exposed.cabin.temp_k);
        assert!(protected.nose.heat > 0.5 && protected.cabin.heat < 0.1);
        q.ablated_kg = 6.;
        q.coating_kg = 494.;
        let sink = q.advance().unwrap();
        for p in sink.nodes() {
            close(p.temp_k, COLD, 1e-10);
        }
        // More upstream latent energy than the sampled input must not turn
        // this into a spurious refrigerator.
        q.heat_w = 11.5e6;
        assert_eq!(q.advance().unwrap().nose.temp_k, sink.nose.temp_k);
    }

    #[test]
    fn directional_heat_and_fuel_wet_mass_affect_distinct_nodes() {
        let mut q = request(4.);
        q.heat_w = 20e6;
        let front = q.advance().unwrap();
        q.nose = [0., 1., 0.];
        let side = q.advance().unwrap();
        q.fuel_kg = 0.;
        let empty = q.advance().unwrap();
        q.nose = [-1., 0., 0.];
        let aft = q.advance().unwrap();
        assert!(front.nose.temp_k > side.nose.temp_k && side.nose.temp_k > aft.nose.temp_k);
        assert!(aft.drive.temp_k > side.drive.temp_k && side.drive.temp_k > front.drive.temp_k);
        assert!(side.cabin.heat > front.cabin.heat && side.pod.heat > aft.pod.heat);
        assert!(empty.pod.temp_k > side.pod.temp_k);
    }

    #[test]
    fn overload_derates_real_authority_and_does_not_heal_on_coast() {
        let mut q = request(1.);
        q.dynamic_pressure_pa = 100_000.;
        let axial = q.advance().unwrap();
        assert_eq!((axial.thrust_fraction, axial.rcs_fraction), (1., 1.));
        q.nose = [0., 1., 0.];
        let stressed = q.advance().unwrap();
        // Twice rated pod pressure for one second costs half its reserve.
        close(stressed.pod.integrity, 0.5, 2e-14);
        close(stressed.thrust_fraction, 0.5, 2e-14);
        assert!(stressed.rcs_fraction < 1. && stressed.rcs_fraction > 0.9);
        let coast = Input {
            prior: Some(stressed.clone()),
            ..request(120.)
        }
        .advance()
        .unwrap();
        assert_eq!(coast.pod.integrity, stressed.pod.integrity);
        let failed = Input {
            step_s: 1.01,
            prior: Some(coast),
            ..q
        }
        .advance()
        .unwrap();
        assert!(failed.failed);
        assert_eq!(
            (
                failed.pod.integrity,
                failed.thrust_fraction,
                failed.rcs_fraction
            ),
            (0., 0., 0.)
        );
    }

    #[test]
    fn jet_heat_tracks_mass_loss_then_conducts_into_tank_after_cutoff() {
        let fired = Input {
            burned_kg: 120. * 200_000. / EXHAUST,
            ..request(120.)
        }
        .advance()
        .unwrap();
        assert!(fired.drive.heat > 0.5 && fired.drive.heat < 0.8);
        assert_eq!((fired.thrust_fraction, fired.nose.heat), (1., 0.));
        let coast = Input {
            prior: Some(fired.clone()),
            ..request(120.)
        }
        .advance()
        .unwrap();
        assert!(coast.drive.temp_k < fired.drive.temp_k && coast.pod.temp_k > fired.pod.temp_k);
    }

    #[test]
    fn directional_crash_and_drive_only_failure() {
        let mut q = request(0.01);
        q.impact_m_s = 16.;
        q.up = Some([1., 0., 0.]);
        let tail = q.advance().unwrap();
        assert!(!tail.failed);
        assert_eq!((tail.drive.integrity, tail.thrust_fraction), (0., 0.));
        assert!(tail.rcs_fraction > 0.);
        q.nose = [-1., 0., 0.];
        let front = q.advance().unwrap();
        assert!(front.failed && front.nose.integrity == 0.);
        assert!(front.drive.integrity > 0.);
        let freeze = Input {
            prior: Some(front.clone()),
            ..request(10.)
        }
        .advance()
        .unwrap();
        assert_eq!(
            serde_json::to_string(&front).unwrap(),
            serde_json::to_string(&freeze).unwrap()
        );
    }

    #[test]
    fn finer_histories_agree_and_checkpoints_replay_exactly() {
        let mut q = request(8.);
        q.nose = [0., 1., 0.];
        q.heat_w = 10e6;
        q.dynamic_pressure_pa = 54_000.;
        let coarse = q.advance().unwrap();
        q.step_s = 1. / 64.;
        let mut restored = None;
        for i in 0..512 {
            let next = q.advance().unwrap();
            if i == 244 {
                restored =
                    Some(serde_json::from_str(&serde_json::to_string(&next).unwrap()).unwrap());
            } else if let Some(saved) = restored {
                restored = Some(
                    Input {
                        prior: Some(saved),
                        ..q.clone()
                    }
                    .advance()
                    .unwrap(),
                );
            }
            q.prior = Some(next);
        }
        assert_eq!(
            serde_json::to_string(&restored).unwrap(),
            serde_json::to_string(&q.prior).unwrap()
        );
        for (a, b) in coarse.nodes().into_iter().zip(q.prior.unwrap().nodes()) {
            close(a.temp_k, b.temp_k, 0.01);
            close(a.integrity, b.integrity, 1e-11);
        }
    }

    #[test]
    fn simultaneous_jets_have_independent_flow_limits_and_measured_heat() {
        let mut q = request(0.25);
        let ventral = q.step_s * VENTRAL_N / LIFT_EXHAUST;
        let main = q.step_s * 200_000. / EXHAUST;
        q.lift_burned_kg = ventral;
        q.burned_kg = main + ventral;
        let combined = q.advance().unwrap();
        q.burned_kg += 0.01;
        assert!(q.advance().is_err());
        q.burned_kg = ventral + 0.01;
        q.lift_burned_kg = q.burned_kg;
        assert!(q.advance().is_err());
        q.burned_kg = main;
        assert!(q.advance().is_err());
        q.lift_burned_kg = main;
        let lifting = q.advance().unwrap();
        q.lift_burned_kg = 0.;
        let accelerating = q.advance().unwrap();
        assert!(lifting.drive.temp_k > COLD);
        assert!(lifting.drive.temp_k < accelerating.drive.temp_k);
        assert!(combined.drive.temp_k > accelerating.drive.temp_k);
    }

    /// A blunt body in three sections with a wing on each side, tail first in the list.
    fn winged(dt: f64) -> Input {
        let block = |x: [f64; 2], y: f64, z: [f64; 2]| {
            let mut points = vec![];
            for x in x {
                for y in [-y, y] {
                    points.extend(z.map(|z| [x, y, z]));
                }
            }
            points
        };
        let body = [[-10., -6.], [-6., 4.], [4., 8.], [8., 10.]];
        let mut parts: Vec<Value> = body
            .into_iter()
            .map(|x| json!({"points_m": block(x, 1.5, [-1.5, 1.5])}))
            .collect();
        for z in [[-6., -1.5], [1.5, 6.]] {
            parts.push(json!({"points_m": block([-4., 1.], 0.1, z), "lifting": true}));
        }
        let text = serde_json::to_string(&parts).unwrap();
        Input {
            parts: Some(RawValue::from_string(text).unwrap()),
            roof: Some([0., 1., 0.]),
            ..request(dt)
        }
    }

    #[test]
    fn every_part_keeps_its_own_damage_on_the_side_that_was_loaded() {
        // Belly first into air that is too dense for the wings and the middle.
        let mut q = winged(1.);
        q.velocity_m_s = [100., -300., 0.];
        q.dynamic_pressure_pa = 90_000.;
        let out = q.advance().unwrap();
        assert_eq!(out.parts.len(), 6);
        assert!(out.parts[1].damage > 0.05 && out.parts[1].damage < 1.);
        assert_eq!(out.pod.integrity, 1. - out.parts[1].damage);
        assert!(out.parts[1].from.y < 0. && out.parts[1].from.x > 0.);
        assert_eq!(out.parts[3], Level::default());
        // Both wings alike, and nothing heals.
        close(out.parts[4].damage, out.parts[5].damage, 1e-12);
        let text = serde_json::to_string(&out).unwrap();
        let coast = Input {
            prior: Some(serde_json::from_str(&text).unwrap()),
            ..winged(60.)
        };
        assert_eq!(coast.advance().unwrap().parts, out.parts);
    }

    #[test]
    fn a_wing_tip_strike_stays_at_the_wing_and_a_harder_one_spreads() {
        let mut q = winged(0.01);
        // The right wing hangs low.
        let (s, c) = 0.7_f64.sin_cos();
        q.up = Some([0., c, -s]);
        let mut last = 0.;
        for (speed, broken) in [(4., 0), (12., 1), (25., 3)] {
            q.impact_m_s = speed;
            let out = q.advance().unwrap();
            let [left, right] = [out.parts[4].damage, out.parts[5].damage];
            assert!(right > left, "{speed}: {right} {left}");
            let gone = out.parts.iter().filter(|p| p.damage == 1.).count();
            assert!(gone >= broken, "{speed}: {:?}", out.parts);
            let all: f64 = out.parts.iter().map(|p| p.damage).sum();
            assert!(all > last);
            last = all;
            let mark = out.marks[0];
            assert_eq!(mark.part, 5);
            assert!(mark.at_m.z == 6. && mark.size_m >= 0.5);
        }
        q.impact_m_s = 4.;
        let light = q.advance().unwrap();
        assert!(!light.failed && light.nose.integrity == 1.);
        // Long legs keep the hull off the ground, and it still takes the shock.
        q.support_m = 20.;
        let held = q.advance().unwrap();
        assert!(held.marks.is_empty() && held.parts[5].damage > 0.);
    }

    /// Which parts are still on the craft.
    fn held(h: &Hardware) -> Vec<usize> {
        let parts = h.parts.iter().enumerate();
        parts.filter(|(_, p)| p.away == 0).map(|p| p.0).collect()
    }

    #[test]
    fn overloaded_wings_bend_and_then_snap_off_whole() {
        let mut q = winged(0.05);
        q.velocity_m_s = [100., -300., 0.];
        q.dynamic_pressure_pa = 110_000.;
        let mut bent = 0.;
        let mut out = q.advance().unwrap();
        for _ in 0..200 {
            if out.parts[4].away > 0 {
                break;
            }
            assert_eq!((out.shed, held(&out).len()), (0., 6));
            // The wind comes from below and pushes the wings up.
            assert!(out.parts[4].bend.y > bent, "{:?}", out.parts[4]);
            bent = out.parts[4].bend.y;
            q.prior = Some(out);
            out = q.advance().unwrap();
        }
        assert!(bent > 0.3 && out.parts[4].damage < 1.);
        // Each is a solid piece of its own.
        let mut away = [out.parts[4].away, out.parts[5].away];
        away.sort_unstable();
        assert_eq!(away, [1, 2]);
        assert!(!out.failed && out.shed > 0.1 && out.shed < 0.6);
        assert_eq!(held(&out), [0, 1, 2, 3]);
        // They take no more harm and come through a checkpoint.
        let text = serde_json::to_string(&out).unwrap();
        q.prior = Some(serde_json::from_str(&text).unwrap());
        let later = q.advance().unwrap();
        assert_eq!(later.parts[4], out.parts[4]);
        assert!(later.parts[1].damage > out.parts[1].damage);
    }

    #[test]
    fn a_tree_harms_the_wing_that_it_meets() {
        let mut q = winged(0.01);
        let trunk = |energy_j: f64| {
            serde_json::json!([{
                "part": 4, "at_m": [0.5, 0., -6.], "normal": [-1., 0., 0.],
                "speed_m_s": 30., "energy_j": energy_j, "width_m": 0.6, "kind": "trunk",
            }])
        };
        q.dry_kg = 20_000.;
        q.hits = serde_json::from_value(trunk(2e4)).unwrap();
        let brushed = q.advance().unwrap();
        assert!(brushed.parts[4].damage > 0. && brushed.parts[4].damage < 0.2);
        assert_eq!(brushed.parts[0].damage, 0.);
        assert_eq!(held(&brushed).len(), 6);
        q.hits = serde_json::from_value(trunk(1.5e6)).unwrap();
        let torn = q.advance().unwrap();
        assert!(torn.parts[4].away > 0 && torn.parts[5].away == 0);
        assert_eq!((torn.marks.len(), torn.marks[0].part), (1, 4));
        // The same tree does nothing to a wing that is gone.
        q.prior = Some(torn.clone());
        assert_eq!(q.advance().unwrap().parts[1].damage, torn.parts[1].damage);
        q.dry_kg = 0.;
        assert!(q.advance().is_err());
    }

    #[test]
    fn a_craft_that_breaks_in_two_keeps_the_heavier_half() {
        let mut q = winged(0.01);
        let mut level = Level::default();
        let mut worn = q.advance().unwrap();
        worn.parts = vec![level; 6];
        level.damage = 0.9999;
        worn.parts[2] = level;
        worn.cabin.integrity = 0.0001;
        q.prior = Some(worn);
        q.nose = [0., 1., 0.];
        q.roof = Some([-1., 0., 0.]);
        q.velocity_m_s = [100., 0., 0.];
        q.dynamic_pressure_pa = 100_000.;
        let out = q.advance().unwrap();
        // The broken section is debris, the nose ahead of it a piece, the rest flies on.
        assert_eq!(held(&out), [0, 1, 4, 5]);
        assert_eq!((out.parts[2].away, out.parts[3].away), (u8::MAX, 1));
        assert!(out.failed && out.nose.integrity == 0.);
    }

    #[test]
    fn a_craft_without_a_sound_part_keeps_one() {
        let mut q = winged(0.01);
        q.up = Some([0., 1., 0.]);
        q.impact_m_s = 300.;
        let out = q.advance().unwrap();
        assert!(out.parts.iter().all(|p| p.damage == 1.));
        assert_eq!(held(&out).len(), 1);
        // Marks with a number that no piece can have are refused.
        let mut bad = out.clone();
        bad.parts[0].away = 9;
        q.prior = Some(bad);
        assert!(q.advance().is_err());
    }

    #[test]
    fn the_windward_side_chars_first_and_an_old_flight_keeps_its_wear() {
        let mut q = winged(6.);
        q.heat_w = 14e6;
        let out = q.advance().unwrap();
        assert!(out.parts[3].soot > 0.05 && out.parts[3].from.x > 0.);
        assert_eq!(out.parts[1].soot, 0.);
        let mut old = q.advance().unwrap();
        old.parts.clear();
        old.pod.integrity = 0.75;
        let read = Input {
            prior: Some(old),
            ..winged(0.)
        }
        .advance()
        .unwrap();
        assert_eq!((read.pod.integrity, read.parts[1].damage), (0.75, 0.25));
        assert_eq!(read.parts[4].damage, 0.);
        let mut bad = read.clone();
        bad.parts.pop();
        let bad = Input {
            prior: Some(bad),
            ..winged(0.)
        };
        assert!(bad.advance().is_err());
        assert!(
            Input {
                roof: None,
                ..winged(0.)
            }
            .advance()
            .is_err()
        );
    }

    #[test]
    fn structural_trip_persists_and_bad_frames_are_rejected() {
        let extreme = Input {
            heat_w: 1e12,
            ..request(120.)
        }
        .advance()
        .unwrap();
        assert!(extreme.failed && extreme.nose.heat == 1.);
        let sample = json!({"step_s":0.25,"nose":[1.,0.,0.],"velocity_m_s":[0.,0.,0.],"heat_w":0.,
            "dynamic_pressure_pa":0.,"fuel_kg":20.,"burned_kg":0.,"coating_kg":2.,"ablated_kg":0.});
        let good = crate::hardware(&sample.to_string()).unwrap();
        for (key, bad) in [
            ("step_s", json!(120.01)),
            ("nose", json!([0., 0., 0.])),
            ("velocity_m_s", json!([0., 0., 1.1e6])),
            ("up", json!([0., 2., 0.])),
            ("burned_kg", json!(12.)),
            ("ablated_kg", json!(499.)),
            ("heat_w", json!(-1.)),
            ("dynamic_pressure_pa", Value::Null),
            ("unexpected", json!(true)),
        ] {
            let mut frame = sample.clone();
            frame[key] = bad;
            assert!(run(&frame.to_string()).is_err(), "{key}");
        }
        let mut frame = sample.clone();
        frame["prior"] = serde_json::from_str(&good).unwrap();
        frame["prior"]["pod"]["integrity"] = json!(2.);
        assert!(run(&frame.to_string()).is_err());
        assert!(run(&" ".repeat(49_153)).is_err());
        assert_eq!(run(&sample.to_string()).unwrap(), good);
    }
}
