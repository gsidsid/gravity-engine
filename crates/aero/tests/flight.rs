//! Lifting surfaces, automatic hull drag and weather in a complete flight.
mod common;
use common::*;
use gravity_aero::{
    Control, Member, Providers, Scenario, Simulation,
    hull::{Hinge, weights},
};
use gravity_assembly::{Port, Socket};
use gravity_dynamics::PointMass;
use gravity_environment::{
    Air, RotatingAir,
    medium::{Gas, Medium, Substance},
    planet::{Climate, Definition, Kind, Placed, Systems},
    wing::{Flap, Wing},
};
use gravity_spatial::{Vec3, rotation};
use std::collections::BTreeMap;

const ZERO: PointMass = PointMass(0.);
fn air(density_kg_m3: f64) -> RotatingAir {
    RotatingAir {
        origin: Air {
            density_kg_m3,
            sound_m_s: 340.,
            temperature_k: 288.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        },
        omega_rad_s: Vec3::zeros(),
    }
}
fn fly(sim: &mut Simulation, us: i64, stick: Vec3, rho: f64) {
    let cmd = Control {
        stick,
        ..Default::default()
    };
    let env = Providers {
        gravity: &ZERO,
        air: &air(rho),
    };
    sim.advance_in(sim.now() + us, &cmd, env).unwrap();
}
/// The launch craft in empty space without any aerodynamic data, at 120 m/s.
fn bare() -> Scenario {
    let mut sc = isolated();
    sc.model.craft.cells[0].facet = None;
    sc.initial.attitude_xyzw = [0., 0., 0., 1.];
    sc.initial.velocity_m_s = Vec3::x() * 120.;
    sc
}
fn plane() -> Scenario {
    let mut sc = bare();
    let flap = Some(Flap {
        effectiveness: 0.5,
        limit_rad: 0.35,
        rate_rad_s: 1.2,
        mix: None,
    });
    let part = |offset_m: Vec3, normal, area_m2| Wing {
        offset_m,
        normal,
        forward: Vec3::x(),
        area_m2,
        aspect_ratio: 4.,
        camber: 0.,
        stall_rad: 0.28,
        drag: 0.01,
        flap,
    };
    sc.model.craft.wings = vec![
        part(Vec3::new(-0.2, 0., -2.), Vec3::y(), 4.),
        part(Vec3::new(-0.2, 0., 2.), Vec3::y(), 4.),
        part(Vec3::new(-3.5, 0., 0.), Vec3::y(), 2.),
        part(Vec3::new(-3.5, 0., 0.), Vec3::z(), 2.),
    ];
    sc
}

#[test]
fn every_hull_has_drag_in_air_and_none_in_vacuum() {
    let mut sim = bare().start().unwrap();
    let env = Providers {
        gravity: &ZERO,
        air: &air(1.),
    };
    let s = sim.sample_in(env).unwrap();
    // A box of 3 by 1.6 by 1.6 m: pressure on its front, suction behind it and
    // friction along its sides.
    let w = weights(120. / 340., 0.);
    let along = 4. * 3. * 1.6;
    let expected = 0.5 * 120_f64.powi(2) * (2.56 * (w[0] + w[6] + w[3]) + along * w[4]);
    assert!((s.aero_force_n + Vec3::x() * expected).norm() < 1e-5 * expected);
    fly(&mut sim, 2_000_000, Vec3::zeros(), 1.);
    assert!(sim.sample().unwrap().velocity_m_s.x < 110.);

    let mut sim = bare().start().unwrap();
    fly(&mut sim, 2_000_000, Vec3::zeros(), 0.);
    assert_eq!(sim.sample().unwrap().velocity_m_s, Vec3::x() * 120.);
}

#[test]
fn control_surfaces_turn_a_craft_that_has_them() {
    for axis in 0..3 {
        let stick = Vec3::ith(axis, 0.5);
        let turn = |sc: Scenario, rho| {
            let mut sim = sc.start().unwrap();
            // Well inside one swing of the nose about the flow.
            fly(&mut sim, 100_000, stick, rho);
            let b = sim.balance().unwrap();
            assert!(b.momentum_residual_ns.norm() < 1e-6 && b.spin_residual_nms.norm() < 1e-6);
            sim.sample().unwrap()
        };
        let (with, without) = (turn(plane(), 1.), turn(bare(), 1.));
        assert!(with.spin_rad_s[axis] > 0.1, "{axis} {}", with.spin_rad_s);
        assert!(with.wings.iter().any(|w| w.flap_rad != 0.));
        assert!(without.spin_rad_s.norm() < 1e-9 && without.wings.is_empty());
        // In vacuum the flaps move and do nothing.
        let space = turn(plane(), 0.);
        assert_eq!(space.spin_rad_s, Vec3::zeros());
        assert!(space.wings.iter().any(|w| w.flap_rad != 0.));
    }
}

#[test]
fn wings_lift_steady_the_nose_and_stall() {
    // Start 6 degrees nose up. The tail brings the nose back to the flow.
    let mut sc = plane();
    sc.initial.attitude_xyzw = [0., 0., 0.05, (1_f64 - 0.0025).sqrt()];
    let mut sim = sc.start().unwrap();
    let env = Providers {
        gravity: &ZERO,
        air: &air(1.),
    };
    let first = sim.sample_in(env).unwrap();
    assert!((first.wings[0].angle_rad - 0.1).abs() < 0.001 && first.wings[0].stall == 0.);
    assert!(first.aero_force_n.y > 10_000. && first.aero_torque_nm.z < 0.);
    fly(&mut sim, 6_000_000, Vec3::zeros(), 1.);
    let last = sim.sample_in(env).unwrap();
    assert!(
        last.wings[0].angle_rad.abs() < 0.03,
        "{}",
        last.wings[0].angle_rad
    );
    // Holding the stick back keeps an angle to the flow and curves the path up.
    let mut climb = plane().start().unwrap();
    fly(&mut climb, 2_000_000, Vec3::z() * 0.5, 1.);
    let v = climb.sample().unwrap().velocity_m_s;
    assert!(v.y > 10. && v.z.abs() < 1e-6, "{v}");

    let mut sc = plane();
    sc.initial.attitude_xyzw = [0., 0., 0.25, (1_f64 - 0.0625).sqrt()];
    let stalled = sc.start().unwrap().sample_in(env).unwrap();
    assert_eq!(stalled.wings[0].stall, 1.);
    // Five times the angle, far less than five times the lift, more drag.
    assert!(stalled.aero_force_n.y < 2.5 * first.aero_force_n.y);
    assert!(stalled.aero_force_n.x < 2. * first.aero_force_n.x);
}

/// The craft with two wings and two tail fins that are ordinary parts.
fn parts_only() -> Scenario {
    let mut sc = bare();
    let craft = &mut sc.model.craft;
    let fin = |id, center_m, half_extents_m| Member {
        id,
        dry_kg: 20.,
        half_extents_m,
        center_m,
        orientation_xyzw: None,
        sockets: BTreeMap::new(),
        form: None,
        lifting: true,
        hinge: None,
    };
    let first = craft.members.iter().map(|m| m.id).max().unwrap() + 1;
    let wing = Vec3::new(0.8, 0.05, 1.);
    let tail = Vec3::new(0.4, 0.03, 0.8);
    let parts = [
        (Vec3::new(-0.4, 0., 1.8), wing),
        (Vec3::new(-0.4, 0., -1.8), wing),
        (Vec3::new(-1.9, 0., 0.9), tail),
        (Vec3::new(-1.9, 0., -0.9), tail),
    ];
    let hull = craft.members[0].id;
    for (i, (at, half)) in parts.into_iter().enumerate() {
        let id = first + i as u32;
        craft.members.push(fin(id, at, half));
        let side = Vec3::z() * at.z.signum();
        let socket = |offset_m, outward| Socket {
            kind: "fin".into(),
            offset_m,
            outward,
        };
        let root = at - side * half.z;
        let main = &mut craft.members[0];
        main.sockets
            .insert(900 + id, socket((root - main.center_m).into(), side));
        craft
            .members
            .last_mut()
            .unwrap()
            .sockets
            .insert(1, socket((root - at).into(), -side));
        craft
            .welds
            .push([Port(hull.into(), 900 + id), Port(id.into(), 1)]);
    }
    sc
}

#[test]
fn a_craft_of_parts_glides_and_a_saved_copy_follows_it() {
    let env = Providers {
        gravity: &ZERO,
        air: &air(1.),
    };
    let mut sc = parts_only();
    sc.initial.attitude_xyzw = [0., 0., 0.05, (1_f64 - 0.0025).sqrt()];
    let mut sim = sc.start().unwrap();
    let first = sim.sample_in(env).unwrap();
    let mut plain = bare();
    plain.initial.attitude_xyzw = sc.initial.attitude_xyzw;
    let plain = plain.start().unwrap().sample_in(env).unwrap();
    // The wings lift far more than the box, and the tail turns the nose down.
    assert!(first.aero_force_n.y > 5. * plain.aero_force_n.y.abs());
    assert!(first.aero_torque_nm.z < 0. && first.aero_force_n.x < 0.);
    fly(&mut sim, 500_000, Vec3::zeros(), 1.);
    let mut copy = Simulation::restore(&sim.cut().unwrap()).unwrap();
    fly(&mut sim, 1_500_000, Vec3::zeros(), 1.);
    fly(&mut copy, 1_500_000, Vec3::zeros(), 1.);
    assert!(sim.cut().unwrap() == copy.cut().unwrap());
    // The nose swings about the flow, less and less.
    let mut widest = [0_f64; 2];
    for i in 0..60 {
        let now = sim.sample().unwrap();
        let nose = rotation(now.attitude_xyzw).unwrap() * Vec3::x();
        let off = nose.angle(&now.velocity_m_s);
        widest[i / 30] = widest[i / 30].max(off);
        fly(&mut sim, 100_000, Vec3::zeros(), 1.);
    }
    println!("widest swing: {widest:?}");
    assert!(widest[0] < 0.05 && widest[1] < 0.7 * widest[0]);
    let b = sim.balance().unwrap();
    assert!(b.momentum_residual_ns.norm() < 1e-6 && b.spin_residual_nms.norm() < 1e-6);

    // Authored facets and lifting parts would count the same air twice.
    let mut both = parts_only();
    both.model.craft.cells = launch().model.craft.cells;
    assert!(both.start().is_err());
}

#[test]
fn a_saved_flight_continues_with_its_flaps_in_motion() {
    let stick = Vec3::new(0.3, -0.2, 1.);
    let mut whole = plane().start().unwrap();
    fly(&mut whole, 100_000, stick, 1.);
    let mid = whole.sample().unwrap().wings[2].flap_rad;
    assert!(mid.abs() > 0.05 && mid.abs() < 0.2);
    let mut saved = Simulation::restore(&whole.cut().unwrap()).unwrap();
    fly(&mut whole, 900_000, stick, 1.);
    fly(&mut saved, 900_000, stick, 1.);
    assert_eq!(whole.sample().unwrap(), saved.sample().unwrap());
    assert!(whole.cut().unwrap() == saved.cut().unwrap());
}

#[test]
fn bad_wings_and_sticks_are_refused() {
    let mut sc = plane();
    sc.model.craft.wings[1].normal = Vec3::x();
    assert!(sc.start().is_err());
    let mut sc = plane();
    let w = sc.model.craft.wings[0];
    sc.model.craft.wings = vec![w; 17];
    assert!(sc.start().is_err());
    let mut sim = plane().start().unwrap();
    for bad in [1.5, f64::NAN] {
        let cmd = Control {
            stick: Vec3::x() * bad,
            ..Default::default()
        };
        assert!(sim.advance(sim.now() + 1000, &cmd).is_err());
    }
}

/// A craft 800 m above a small world that has one storm or none.
fn stormy(mut sc: Scenario, severity: f64) -> Scenario {
    let launch = launch();
    let p = &mut sc.model.planet;
    *p = launch.model.planet;
    p.terrain = None;
    p.world = Some(Definition {
        version: gravity_environment::planet::VERSION,
        radius_m: p.radius_m,
        spin_rad_s: p.omega_rad_s.z,
        relief_m: 100.,
        range_m: 5000.,
        sea_fraction: 0.3,
        seed: 5,
        climate: Climate {
            seed: 9,
            equator_k: 295.,
            pole_k: 260.,
            lapse_k_per_km: 6.,
            humidity: 0.5,
            wind_east_m_s: 3.,
            wind_north_m_s: 0.,
            gust_m_s: 0.5,
            cell_m: 5000.,
            mixing_height_m: 8000.,
        },
        air: std::mem::take(&mut p.air),
        grades: vec![],
        landform: None,
        roads: None,
        weather: Some(Systems {
            biomes: BTreeMap::new(),
            placed: vec![Placed {
                kind: Kind::Gale,
                severity,
                direction: [1., 0., 0.],
                radius_m: 12_000.,
                drift_m_s: [0.; 2],
                from_us: -600_000_000,
                until_us: 1_800_000_000,
            }],
            ..Systems::temperate(30_000.)
        }),
        medium: None,
        globe: None,
        places: vec![],
        seasons: None,
        veil: None,
        facing: None,
    });
    sc.initial.position_m = Vec3::x() * (p.radius_m + 800.);
    // Fly north, so the nose is along inertial +Z and up is +X.
    sc.initial.attitude_xyzw = [0.5, 0.5, 0.5, 0.5];
    let q = rotation(sc.initial.attitude_xyzw).unwrap();
    let up = sc.initial.position_m;
    sc.initial.velocity_m_s = q * Vec3::x() * 120. + p.omega_rad_s.cross(&up);
    sc
}

#[test]
fn a_storm_shakes_a_winged_craft_and_a_calm_day_does_not() {
    let shake = |severity| {
        let mut sim = stormy(plane(), severity).start().unwrap();
        let mut sum = 0.;
        for _ in 0..40 {
            sim.advance(sim.now() + 50_000, &Control::default())
                .unwrap();
            sum += sim.sample().unwrap().spin_rad_s.norm();
        }
        sum / 40.
    };
    let (calm, storm) = (shake(0.), shake(1.));
    println!("mean spin: calm {calm}, storm {storm}");
    assert!(storm > 2. * calm, "{calm} {storm}");
}

#[test]
fn a_world_supplies_the_air_and_must_match_the_planet() {
    let sc = stormy(plane(), 1.);
    let sim = sc.start().unwrap();
    assert!(!sim.model().planet.air.layers.is_empty());
    assert!(sim.sample().unwrap().density_kg_m3 > 0.1);
    let copy = Simulation::restore(&sim.cut().unwrap()).unwrap();
    assert_eq!(copy.sample().unwrap(), sim.sample().unwrap());

    // The same with a gas and a liquid of its own.
    let mut strange = sc.clone();
    strange.model.planet.world.as_mut().unwrap().medium = Some(Medium {
        gas: Gas::NITROGEN,
        condensate: Some(Substance::METHANE),
        ..Medium::EARTH
    });
    let mut sim = strange.start().unwrap();
    let mut copy = Simulation::restore(&sim.cut().unwrap()).unwrap();
    let medium = |s: &Simulation| s.model().planet.world.as_ref().unwrap().medium;
    assert!(medium(&sim).is_some() && medium(&copy) == medium(&sim));
    for s in [&mut sim, &mut copy] {
        s.advance(s.now() + 200_000, &Control::default()).unwrap();
    }
    assert!(copy.cut().unwrap() == sim.cut().unwrap());

    let mut bad = sc.clone();
    bad.model.planet.omega_rad_s *= 2.;
    assert!(bad.start().is_err());
    let mut bad = sc.clone();
    bad.model.planet.air = launch().model.planet.air;
    bad.model.planet.air.layers[0].density_kg_m3 = 0.9;
    assert!(bad.start().is_err());

    let mut airless = sc;
    airless
        .model
        .planet
        .world
        .as_mut()
        .unwrap()
        .air
        .layers
        .clear();
    let mut sim = airless.start().unwrap();
    sim.advance(sim.now() + 500_000, &Control::default())
        .unwrap();
    let s = sim.sample().unwrap();
    assert_eq!((s.density_kg_m3, s.aero_force_n), (0., Vec3::zeros()));
    assert_eq!(s.spin_rad_s, Vec3::zeros());
}

/// The craft of parts with an elevon behind each wing.
fn hinged() -> Scenario {
    let mut sc = parts_only();
    let craft = &mut sc.model.craft;
    let wings: Vec<u32> = craft.members[craft.members.len() - 4..][..2]
        .iter()
        .map(|m| m.id)
        .collect();
    for (i, wing) in wings.into_iter().enumerate() {
        let host = craft.members.iter_mut().find(|m| m.id == wing).unwrap();
        let line = host.center_m - Vec3::x() * host.half_extents_m.x;
        let half = Vec3::new(0.15, 0.03, 0.9);
        let id = 700 - i as u32;
        let socket = |offset_m: Vec3, outward| Socket {
            kind: "elevon".into(),
            offset_m: offset_m.into(),
            outward,
        };
        host.sockets
            .insert(2, socket(line - host.center_m, -Vec3::x()));
        craft.members.push(Member {
            id,
            dry_kg: 5.,
            half_extents_m: half,
            center_m: line - Vec3::x() * half.x,
            orientation_xyzw: None,
            sockets: BTreeMap::from([(1, socket(Vec3::x() * half.x, Vec3::x()))]),
            form: None,
            lifting: true,
            hinge: Some(Hinge {
                pivot_m: line,
                axis: Vec3::z(),
                travel_rad: [-0.35, 0.35],
                rate_rad_s: 1.2,
                mix: None,
            }),
        });
        craft.welds.push([Port(wing.into(), 2), Port(id.into(), 1)]);
    }
    sc
}

#[test]
fn hinged_members_steer_and_a_saved_copy_follows_them() {
    for axis in [0, 2] {
        for sign in [1., -1.] {
            let mut sim = hinged().start().unwrap();
            let mut rest = hinged().start().unwrap();
            fly(&mut sim, 400_000, Vec3::ith(axis, sign), 1.);
            fly(&mut rest, 400_000, Vec3::zeros(), 1.);
            let (a, b) = (sim.sample().unwrap(), rest.sample().unwrap());
            assert!(sign * (a.spin_rad_s - b.spin_rad_s)[axis] > 0.05);
            assert_eq!(a.hinges_rad.len(), 2);
            assert!(
                a.hinges_rad
                    .iter()
                    .all(|h| h.abs() > 0.3 && h.abs() <= 0.35)
            );
            assert!(b.hinges_rad.iter().all(|h| *h == 0.));
        }
    }
    // Saved while the hinges move.
    let stick = Vec3::new(0.4, 0., 0.6);
    let mut whole = hinged().start().unwrap();
    fly(&mut whole, 100_000, stick, 1.);
    let mid = whole.sample().unwrap().hinges_rad;
    assert!(mid.iter().any(|h| (0.05..0.2).contains(&h.abs())));
    let mut saved = Simulation::restore(&whole.cut().unwrap()).unwrap();
    fly(&mut whole, 900_000, stick, 1.);
    fly(&mut saved, 900_000, stick, 1.);
    assert_eq!(whole.sample().unwrap(), saved.sample().unwrap());
    assert!(whole.cut().unwrap() == saved.cut().unwrap());
    let b = whole.balance().unwrap();
    assert!(b.momentum_residual_ns.norm() < 1e-6 && b.spin_residual_nms.norm() < 1e-6);

    // Hinges need the loads that come from parts, and room beside the wings.
    let mut both = hinged();
    both.model.craft.cells = launch().model.craft.cells;
    assert!(both.start().is_err());
    let mut many = hinged();
    many.model.craft.wings = std::iter::repeat_with(|| plane().model.craft.wings)
        .flatten()
        .take(15)
        .collect();
    assert!(many.start().is_err());
}
