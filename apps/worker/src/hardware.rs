//! Optional lumped equipment model for the flight sandbox. The caller supplies
//! one *accepted* interval of the trajectory, including mean aerodynamic power
//! (W), mean dynamic pressure (Pa), actual mass changes (kg) and the vehicle's
//! velocity relative to the air in the same inertial axes as its nose.
//!
//! Descent owns the equivalent shell, ground contact and all consumables.
//! This parallel estimate partitions the same input among four pieces of
//! hardware. It never adds its temperatures to the shell or spends fuel or
//! coating again. Each pair uses gravity-environment for radiation and
//! conservative skin-to-core conduction. The two inner nodes represent the
//! cabin wall and pod wall, not the air or the entire contents of the tanks.
//!
//! Numerical envelope: 0..120 s including vacuum warp, 0..500 kg of coating.
//! Hold inputs constant over one step. Use short steps around load reversals,
//! exhaustion and atmospheric entry. The angular weights, capacities, ratings
//! and overload times are illustrative coefficients for this vehicle. They
//! are not material qualification data, a shock solver or an impact model.
//! At each step boundary the host applies returned thrust and RCS fractions
//! to the *next* command. A failed drive still permits unpowered flight.

use gravity_environment::Thermal;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

const COLD: f64 = 295.;
const SIGMA: f64 = 5.670_374_419e-8;
use crate::descent::{LIFT_EXHAUST, VENTRAL_N};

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

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Hardware {
    nose: Part,
    cabin: Part,
    pod: Part,
    drive: Part,
    thrust_fraction: f64,
    rcs_fraction: f64,
    failed: bool,
}

#[derive(Deserialize)]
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
        if self.temp_k >= self.limit_k {
            self.integrity = 0.;
        }
    }

    // Cumulative overstress. At 90% temperature rise, material loses 1/20
    // of its strength per second. At twice rated pressure it loses 1/2 per
    // second. Reaching the absolute temperature limit breaks the component.
    fn advance(&mut self, temp_k: f64, pressure_ratio: f64, dt: f64) {
        let fatigue = |heat: f64| ((heat - 0.8).max(0.) * 5.).powi(2) / 5.;
        let start = fatigue(self.heat);
        self.temp_k = temp_k;
        self.refresh();
        let rate = (start + fatigue(self.heat)) * 0.5 + (pressure_ratio - 1.).max(0.).powi(2) * 0.5;
        self.integrity = (self.integrity - dt * rate).max(0.);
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
        }
    }
}

impl Hardware {
    fn parts(self) -> [Part; 4] {
        [self.nose, self.cabin, self.pod, self.drive]
    }

    fn check(&self) -> Result<(), String> {
        for (part, reference) in self.parts().into_iter().zip(Self::default().parts()) {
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
    fn refresh(&mut self) {
        for part in [
            &mut self.nose,
            &mut self.cabin,
            &mut self.pod,
            &mut self.drive,
        ] {
            part.refresh();
        }
        self.failed =
            self.nose.integrity == 0. || self.cabin.integrity == 0. || self.pod.integrity == 0.;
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

    fn shock(&mut self, specific_j_kg: f64, shares: [f64; 4]) {
        // Contact energy per unit mass, apportioned by first-contact face.
        // A 5 m/s impact carries 12.5 J/kg, a 50 m/s impact 1250 J/kg.
        let strength_j_kg = [90., 150., 90., 70.];
        for ((p, f), rated) in [
            &mut self.nose,
            &mut self.cabin,
            &mut self.pod,
            &mut self.drive,
        ]
        .into_iter()
        .zip(shares)
        .zip(strength_j_kg)
        {
            p.integrity = (p.integrity - specific_j_kg * f / rated).max(0.);
        }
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

    fn advance(&self) -> Result<Hardware, String> {
        self.validate()?;
        let mut state = self.prior.unwrap_or_default();
        state.check()?;
        state.refresh();
        if self.step_s == 0. || state.failed {
            return Ok(state);
        }

        let axis = Vec3::from(self.nose);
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
        power[3] += 0.0023 * 0.5 * twice_reference_energy / self.step_s;
        let loaded = net_w > 0. || self.burned_kg > 0. || self.dynamic_pressure_pa > 0.;
        let transient = state.parts().iter().any(|p| p.temp_k != COLD);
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
                state.nose.advance(forward.skin_k, pressure[0], dt);
                state.cabin.advance(forward.core_k, pressure[1], dt);
                state.pod.advance(aft.core_k, pressure[2], dt);
                state.drive.advance(aft.skin_k, pressure[3], dt);
                state.refresh();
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
            let incidence = self.up.map_or(0., |up| -axis.dot(&Vec3::from(up)));
            state.shock(
                0.5 * self.impact_m_s.powi(2),
                Exposure::new(incidence).shares(),
            );
            state.refresh();
        }
        state.check()?;
        Ok(state)
    }
}

pub(super) fn run(input: &str) -> Result<String, String> {
    if input.len() > 4096 {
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
        }
    }

    fn close(a: f64, b: f64, tol: f64) {
        assert!((a - b).abs() <= tol, "{a} vs {b} within {tol}");
    }

    #[test]
    fn balanced_coast_and_warning_from_available_temperature_rise() {
        let mut idle = request(120.).advance().unwrap();
        for part in idle.parts() {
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
        for p in sink.parts() {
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
            prior: Some(stressed),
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
            prior: Some(fired),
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
            prior: Some(front),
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
                        ..q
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
        for (a, b) in coarse.parts().into_iter().zip(q.prior.unwrap().parts()) {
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
        assert!(run(&" ".repeat(4097)).is_err());
        assert_eq!(run(&sample.to_string()).unwrap(), good);
    }
}
