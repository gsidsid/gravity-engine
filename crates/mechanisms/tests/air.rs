#![cfg(feature = "air")]

use gravity_environment::{
    Air, RotatingAir,
    facets::{Coefficient, Facet},
};
use gravity_mechanisms::{Cause, Effect, Harness, Heat, Scenario, Simulation, air::Airframe};
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

fn pair() -> Scenario {
    let mut sc: Scenario =
        serde_json::from_str(include_str!("../../../examples/mechanisms/latch.json")).unwrap();
    sc.initial_orders.clear();
    sc.model.drives.clear();
    sc.model.harness = Harness::default();
    let g = &mut sc.model.groups[0];
    g.velocity_m_s = Vec3::x() * 50.;
    g.spin_rad_s = Vec3::z();
    sc
}

fn air() -> RotatingAir {
    RotatingAir {
        origin: Air {
            density_kg_m3: 1.2,
            temperature_k: 290.,
            sound_m_s: 345.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        },
        omega_rad_s: Vec3::zeros(),
    }
}

fn facet() -> Facet {
    Facet {
        offset_m: Vec3::zeros(),
        normal: Vec3::x(),
        area_m2: 0.01,
        nose_radius_m: 1.,
        heat_coefficient: 0.005,
        curve: vec![Coefficient {
            mach: 0.,
            drag: 1.,
            lift_slope: 0.,
        }],
    }
}

fn panels() -> Airframe {
    Airframe {
        facets: BTreeMap::from([(11, vec![facet()]), (22, vec![facet()])]),
        shadow_range_m: 5.,
    }
}

#[test]
fn a_rotating_fragment_keeps_shadowing_until_it_physically_clears_the_flow() {
    let mut sc = pair();
    sc.model.cadence_hz = 1000;
    let front = &mut sc.model.groups[0].members[1];
    front.core_limit_k = 290.05;
    front.failure = gravity_mechanisms::Failure::Fracture;
    for member in &mut sc.model.groups[0].members {
        member.heat = Heat::Insulated {
            capacity_j_k: 1.,
            temperature_k: 290.,
        };
    }
    let mut sim = Simulation::new(sc.model).unwrap();
    let rig = panels();
    let air = air();
    let provider = |state: &Simulation| rig.evaluate(state, &air).map(|(fields, _)| fields);
    let (fields, sites) = rig.evaluate(&sim, &air).unwrap();
    assert!(sites[0].shadowed && !sites[0].exposed && sites[1].exposed);
    assert_eq!(fields.loads[0].heat_mw, 0);
    assert_eq!(fields.loads[0].force_n, Vec3::zeros());
    assert!(fields.loads[1].heat_mw > 6_000);
    let epoch = sim.now();
    let log = sim
        .advance_with_provider(epoch + 10_000, &provider, &[])
        .unwrap();
    let failure = log
        .iter()
        .find(|e| {
            matches!(
                e.effect,
                Effect::Failure {
                    member: 22,
                    cause: Cause::CoreLimit,
                    ..
                }
            )
        })
        .unwrap();
    assert!((7000..8000).contains(&(failure.at_us - epoch)));
    assert_eq!(sim.sample().unwrap().bodies.len(), 2);
    assert!(rig.evaluate(&sim, &air).unwrap().1[0].shadowed);
    let mut branch = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let events = sim
        .advance_with_provider(epoch + 150_000, &provider, &[])
        .unwrap();
    assert_eq!(
        events,
        branch
            .advance_with_provider(epoch + 150_000, &provider, &[])
            .unwrap()
    );
    assert_eq!(sim.cut().unwrap(), branch.cut().unwrap());
    let (fields, sites) = rig.evaluate(&sim, &air).unwrap();
    assert!(sites[0].exposed && !sites[0].shadowed);
    assert!(fields.loads[0].force_n.x < -10.);
    let state = sim.sample().unwrap();
    assert!(state.members[&11].core_k > 290.2);
    assert!(state.members[&22].core_k > state.members[&11].core_k);
    assert!(state.audit.exchange.external_work_j < -100.);
    assert!(state.audit.heat_residual_j.abs() < 1e-7);
    assert!(state.audit.energy_residual_j.abs() < 1e-5);
}

#[test]
fn co_rotation_with_mounted_offsets_and_air_expiry_have_no_hidden_impulse() {
    let mut sc = pair();
    let mut air = air();
    let g = &mut sc.model.groups[0];
    g.velocity_m_s = Vec3::zeros();
    g.spin_rad_s = Vec3::z() * 2.;
    air.omega_rad_s = g.spin_rad_s;
    let mut sim = Simulation::new(sc.model).unwrap();
    let mut rig = panels();
    for facets in rig.facets.values_mut() {
        facets[0].offset_m = Vec3::new(0.2, 0.03, -0.1);
    }
    for field in rig.evaluate(&sim, &air).unwrap().0.loads {
        assert_eq!(field.heat_mw, 0);
        assert!(field.force_n.norm() < 1e-15 && field.torque_nm.norm() < 1e-15);
    }
    let before = sim.cut().unwrap();
    air.origin.until_us = sim.now() + 2_500;
    let end = sim.now() + 5_000;
    let obs = rig.evaluate(&sim, &air).unwrap().0;
    assert_eq!(obs.valid_until_us, air.origin.until_us);
    assert!(sim.advance_with_fields(end, &obs, &[]).is_err());
    let provider = |state: &Simulation| rig.evaluate(state, &air).map(|(f, _)| f);
    assert!(sim.advance_with_provider(end, &provider, &[]).is_err());
    assert_eq!(sim.cut().unwrap(), before);
    rig.shadow_range_m = 0.01;
    assert!(rig.evaluate(&sim, &air).is_err());
    rig.shadow_range_m = 5.;
    rig.facets.insert(22, vec![facet(); 256]);
    assert!(rig.evaluate(&sim, &air).is_err());
}

#[test]
fn aerodynamic_drag_and_heat_converge_against_the_integrated_square_law() {
    let mut previous = (f64::INFINITY, f64::INFINITY);
    for cadence in [1000, 4000, 16000] {
        let mut sc = pair();
        sc.model.cadence_hz = cadence;
        sc.model.joints.clear();
        let g = &mut sc.model.groups[0];
        g.welds.clear();
        g.members.truncate(1);
        g.velocity_m_s = Vec3::x() * 100.;
        g.spin_rad_s = Vec3::zeros();
        let material = g.members[0].heat;
        let mass = g.members[0].dry_kg;
        let speed = g.velocity_m_s.x;
        let mut air = air();
        air.origin.density_kg_m3 = 1.;
        let mut rig = panels();
        rig.facets.remove(&22);
        let surface = &mut rig.facets.get_mut(&11).unwrap()[0];
        surface.heat_coefficient = 0.1;
        let drag = air.origin.density_kg_m3 * surface.curve[0].drag * surface.area_m2 / (2. * mass);
        let heating = surface.heat_coefficient
            * (air.origin.density_kg_m3 / surface.nose_radius_m).sqrt()
            * surface.area_m2;
        let denominator = 1. + drag * speed;
        let expected_speed = speed / denominator;
        let expected_heat = heating * speed.powi(2) / (2. * drag) * (1. - 1. / denominator.powi(2));
        let mut sim = Simulation::new(sc.model).unwrap();
        let provider = |state: &Simulation| rig.evaluate(state, &air).map(|(f, _)| f);
        let end = sim.now() + 1_000_000;
        sim.advance_with_provider(end, &provider, &[]).unwrap();
        let s = sim.sample().unwrap();
        let v = s.members[&11].velocity_m_s;
        let absorbed = s.members[&11].stored_heat_j - material.stored_j();
        let dv = (v - expected_speed * Vec3::x()).norm();
        let dj = (absorbed - expected_heat).abs();
        assert!(dv < previous.0 && dj < previous.1, "{cadence}: {dv}, {dj}");
        assert!(dv < 0.001 && dj < 0.1);
        assert!(s.audit.heat_residual_j.abs() < 1e-7);
        assert!(s.audit.energy_residual_j.abs() < 1e-5);
        previous = (dv, dj);
    }
}
