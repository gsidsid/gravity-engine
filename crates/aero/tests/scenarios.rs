mod common;
use common::*;
use gravity_aero::{Control, Effect, Scenario, Simulation, terrain::Elevation};
use gravity_spatial::Vec3;

fn entry() -> Scenario {
    case(include_str!("../../../examples/surface/entry.json"))
}
fn landing() -> Scenario {
    case(include_str!("../../../examples/surface/landing.json"))
}
fn drive(mut sim: Simulation, sc: &Scenario) -> Simulation {
    for leg in &sc.segments {
        sim.advance(sim.now() + leg.duration_us, &leg.control)
            .unwrap();
    }
    sim
}

#[test]
fn launch_with_manual_pitch_program_hands_a_real_orbit_to_flight() {
    let sc = launch();
    let mut sim = sc.start().unwrap();
    assert!(sim.orbital_vehicle().is_err());
    sim = drive(sim, &sc);
    let state = sim.sample().unwrap();
    assert!(state.periapsis_m > sc.model.planet.air.top_m() + 2000.);
    assert!((state.apoapsis_m.unwrap() - state.periapsis_m).abs() < 1.);
    assert_eq!(state.fuel_mg, 305601128);
    assert!(sim.maximum().smooth_steps > 6000 && sim.maximum().contact_steps > 400);
    let mut conic = sim.orbital_vehicle().unwrap();
    let period =
        std::f64::consts::TAU * (state.position_m.norm().powi(3) / sc.model.planet.mu_m3_s2).sqrt();
    let t = sim.now() + (period * 1e6).round() as i64;
    conic.advance(t, &mut vec![]).unwrap();
    let expected = conic.state().unwrap();
    sim.advance(t, &Control::default()).unwrap();
    let end = sim.sample().unwrap();
    assert!((end.position_m - expected.r_m).norm() < 1e-4);
    assert!((end.velocity_m_s - expected.v_m_s).norm() < 1e-6);
    assert_eq!(end.mass_kg, expected.mass_kg);
    assert!((end.position_m - state.position_m).norm() < 0.1);
    assert_eq!(
        sim.balance().unwrap().spent_mg + end.fuel_mg,
        sc.initial.fuel_mg
    );
    // The same inputs on a heavier assembly miss the atmosphere clearance.
    let mut loaded = sc;
    loaded.model.craft.members[0].dry_kg += 150.;
    let result = loaded.run().unwrap();
    assert!(result.final_state.periapsis_m < loaded.model.planet.air.top_m());
}

#[test]
fn bare_and_exhausted_protection_have_causal_feed_loss() {
    let shield = entry();
    let bare = case(include_str!("../../../examples/surface/entry-bare.json"));
    let mut thin = shield.clone();
    thin.model.craft.cells[0].coating.as_mut().unwrap().mass_kg = 2.;
    for (index, sc) in [shield, bare, thin].into_iter().enumerate() {
        let mut state = sc.start().unwrap();
        let events = state
            .advance(state.now() + 160_000_000, &Control::default())
            .unwrap();
        if index == 0 {
            assert_eq!(events.len(), 1);
            assert!(matches!(
                events[0].effect,
                Effect::AblationBegan { cell: 1 }
            ));
            assert_eq!(state.maximum().skin_k, 1250.);
            assert!((21.61..21.62).contains(&state.balance().unwrap().coating_lost_kg));
        } else {
            assert_eq!(events.len(), if index == 1 { 1 } else { 3 });
            if index == 2 {
                assert!(matches!(
                    events[1].effect,
                    Effect::CoatingExhausted { cell: 1 }
                ));
                assert_eq!(state.balance().unwrap().coating_lost_kg, 2.);
            }
            assert!(matches!(
                events.last().unwrap().effect,
                Effect::ThermalLimit { cell: 1, .. }
            ));
            assert!(state.maximum().skin_k > 2600.);
        }
        let end = state.sample().unwrap();
        assert_eq!(end.connected, index == 0);
        assert!(state.balance().unwrap().heat_residual_j.abs() < 1e-4);
        let powered = Control {
            throttle_ppm: 100_000,
            ..Default::default()
        };
        state.advance(state.now() + 1_000_000, &powered).unwrap();
        assert_eq!(
            end.fuel_mg - state.vehicle().fuel_mg(),
            if index == 0 { 2_400_000 } else { 0 }
        );
    }
}

#[test]
fn moving_terrain_touchdown_overload_and_depletion_survive_cadence_changes() {
    for hz in [60, 120, 240] {
        let mut sc = landing();
        sc.model.cadence_hz = hz;
        let nominal = sc.run().unwrap();
        let point = nominal
            .events
            .iter()
            .find_map(|e| match e.effect {
                Effect::Touch(p) => Some(p),
                _ => None,
            })
            .unwrap();
        assert_eq!(point.surface_id, 2);
        assert!((0.80..0.83).contains(&point.closing_m_s));
        assert!(point.point_m.y > 60. && point.points > 1 && point.normal.x > 0.99);
        let end = &nominal.final_state;
        assert_eq!(end.fuel_mg, 24_800_000);
        assert!(end.support.unwrap().slip_m_s < 0.001);
        assert!(end.surface_speed_m_s < 0.001 && end.velocity_m_s.y > 19.);
        assert!(nominal.maximum.penetration_m < 0.001);
        assert!(!end.impact_limit_exceeded && end.connected);
        sc.initial.fuel_mg = 10_000_000;
        let starved = sc.run().unwrap();
        let empty = starved
            .events
            .iter()
            .find(|e| e.effect == Effect::FuelExhausted)
            .unwrap();
        let shock = starved
            .events
            .iter()
            .find(|e| matches!(e.effect, Effect::ImpactLimit { .. }))
            .unwrap();
        assert!(empty.at_us < shock.at_us);
        assert!(starved.maximum.impulse_ns > 30_000.);
        assert!(starved.maximum.penetration_m < 0.01);
        assert_eq!(starved.final_state.fuel_mg, 0);
        assert!(starved.final_state.impact_limit_exceeded && !starved.final_state.connected);
    }
}

#[test]
fn exact_resume_during_thrust_ablation_and_loaded_contact() {
    for (sc, point) in [
        (launch(), 33_123_456),
        (entry(), 85_678_901),
        (landing(), 3_200_000),
    ] {
        let mut s = sc.start().unwrap();
        let mut elapsed = 0;
        let mut restored: Option<Simulation> = None;
        for seg in &sc.segments {
            let end = elapsed + seg.duration_us;
            if elapsed <= point && point < end {
                s.advance(sc.model.epoch_us + point, &seg.control).unwrap();
                let snapshot = s.cut().unwrap();
                let c = Simulation::restore(&snapshot).unwrap();
                assert_eq!(s.sample().unwrap(), c.sample().unwrap());
                assert_eq!(c.cut().unwrap(), snapshot);
                restored = Some(c);
            }
            let events = s.advance(sc.model.epoch_us + end, &seg.control).unwrap();
            if let Some(c) = &mut restored {
                assert_eq!(
                    events,
                    c.advance(sc.model.epoch_us + end, &seg.control).unwrap()
                );
                assert_eq!(s.sample().unwrap(), c.sample().unwrap());
                assert_eq!(s.cut().unwrap(), c.cut().unwrap());
            }
            elapsed = end;
        }
        assert!(restored.is_some());
    }
}

#[test]
fn optional_models_and_replaceable_views_do_not_change_authoritative_samples() {
    let mut sc = isolated();
    sc.model.craft.wheel = None;
    sc.model.craft.cells.clear();
    sc.initial.velocity_m_s = Vec3::y() * 700.;
    let mut sim = sc.start().unwrap();
    let passive = sim.orbital_vehicle().unwrap();
    let before = sim.cut().unwrap();
    for _ in 0..80 {
        let _ = sim.sample().unwrap();
    }
    assert_eq!(sim.cut().unwrap(), before);
    let mut handoff =
        Simulation::from_vehicle(sc.model, passive, [0., 0., 0., 1.], Vec3::zeros(), 290.).unwrap();
    let t = sim.now() + 100_000;
    handoff.advance(t, &Control::default()).unwrap();
    sim.advance(t, &Control::default()).unwrap();
    assert_eq!(handoff.sample().unwrap(), sim.sample().unwrap());
    let mut sc = launch();
    sc.trace_every_ticks = 0;
    let a = sc.run().unwrap();
    sc.trace_every_ticks = 7;
    let b = sc.run().unwrap();
    assert!(a.trace.is_empty() && !b.trace.is_empty());
    assert_eq!(a.final_state, b.final_state);
    assert_eq!(a.events, b.events);
    assert_eq!(a.balance, b.balance);
}

#[test]
fn invalid_terrain_schema_and_malformed_controls_are_refused() {
    let mut sc = landing();
    sc.model.planet.terrain.as_mut().unwrap().tiles[0].heights_mm = Elevation::Flat(2300);
    assert!(sc.start().is_err());
    let mut sc = landing();
    sc.segments[0].control.gimbal_rad = [0.2, 0.];
    assert!(sc.start().is_err());
    let mut sc = landing();
    let copy = sc.model.craft.cells[0].clone();
    sc.model.craft.cells.push(copy);
    assert!(sc.start().is_err());
    assert!(
        serde_json::from_str::<Control>(r#"{"throttle_ppm":0,"override_velocity":true}"#).is_err()
    );
}

#[test]
fn terrain_authority_rejects_embedded_boxes_on_sphere_and_rotating_pad() {
    let mut sc = launch();
    sc.initial.position_m.x -= 0.1;
    assert!(sc.start().err().unwrap().contains("penetrates"));
    let mut sc = landing();
    sc.initial.position_m.x = sc.model.planet.radius_m + 3.5;
    assert!(sc.start().is_ok());
    sc.initial.position_m.x -= 0.1;
    assert!(sc.start().is_err());
}
