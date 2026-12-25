use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture};
use gravity_environment::column::Layer;
use gravity_fleet::Access;
use gravity_landing::{
    Landing,
    example::{EPOCH, RADIUS, SPIN, primary},
};
use gravity_spatial::{Rotation, Vec3};

fn place(p: &mut Physical, id: u64, n: Vec3, lateral: f64, height: f64, speed: f64) {
    let tangent = if n.z.abs() > 0.99 {
        Vec3::x()
    } else {
        Vec3::z().cross(&n).normalize()
    };
    let site = n * (RADIUS + 2.25 + height) + tangent * lateral;
    let omega = Vec3::z() * SPIN;
    let rig = p.rigs.get_mut(&id).unwrap();
    rig.orientation = Rotation::rotation_between(&Vec3::x(), &tangent).unwrap();
    rig.spin = omega;
    p.fleet
        .ships
        .get_mut(&id)
        .unwrap()
        .vehicle
        .set_motion(site, omega.cross(&site) - n * speed)
        .unwrap();
}

fn site(n: Vec3, count: u32) -> Landing {
    let mut world = fixture(EPOCH, count, 0, 4, Access::Isolated).unwrap();
    let mut d = primary();
    d.grades[0].direction = n.into();
    place(&mut world, 1, n, 0., 0.031, 0.1);
    Landing::new(world, d).unwrap()
}

#[test]
fn land_on_an_edge_corner_and_pole() {
    for n in [
        Vec3::x(),
        Vec3::z(),
        Vec3::new(1., 1., 0.).normalize(),
        Vec3::new(1., 1., 1.).normalize(),
    ] {
        let mut seed = site(n, 2);
        place(&mut seed.space, 1, n, -2.47, 0.031, 0.1);
        place(&mut seed.space, 2, n, 2.47, 0.031, 0.1);
        let mut w = Domain::new(EPOCH, 60, seed).unwrap();
        let mut counts = [0; 2];
        for _ in 0..190 {
            let (next, effects) = w.propose(&[]).unwrap();
            for e in effects.events {
                if e.kind == "TOUCHDOWN" {
                    counts[e.subject as usize - 1] += 1
                }
            }
            w = next;
        }
        assert_eq!(counts, [1, 1], "support flips at {n:?}");
        for id in 1..=2 {
            let p = w.model.observe(id as u32, id).unwrap();
            let body = p.flight.ship.state().unwrap();
            assert!(p.landed && !p.lost, "site {n:?}: ship {id} not parked");
            assert!((body.r_m.norm() - RADIUS - 2.25).abs() < 0.001);
            assert!((body.v_m_s - (Vec3::z() * SPIN).cross(&body.r_m)).norm() < 1e-8);
        }
    }
}

#[test]
fn a_hard_impact_and_out_of_budget_sweep_are_local_losses() {
    let mut candidate = site(Vec3::x(), 3);
    place(&mut candidate.space, 1, Vec3::x(), 0., 1., 175.);
    place(&mut candidate.space, 2, Vec3::x(), 10., 1., 199_000.);
    let mut reference = Domain::new(EPOCH, 60, candidate.space.clone()).unwrap();
    let mut w = Domain::new(EPOCH, 60, candidate).unwrap();
    let mut down = Vec::new();
    for _ in 0..30 {
        let (next, events) = w.propose(&[]).unwrap();
        down.extend(
            events
                .events
                .into_iter()
                .filter(|e| e.kind == "SURFACE_IMPACT")
                .map(|e| e.subject),
        );
        w = next;
        reference = reference.propose(&[]).unwrap().0;
        w.validate().unwrap();
    }
    down.sort_unstable();
    assert_eq!(down, [1, 2]);
    for id in [1, 2] {
        let pilot = w.model.observe(id as u32, id).unwrap();
        assert!(pilot.lost && !pilot.flight.ship.connected() && !w.model.on_surface_solver(id));
        assert_eq!(pilot.flight.ship.state().unwrap().v_m_s, Vec3::zeros());
        assert_eq!(pilot.flight.ship.fuel_mg(), 40_000_000);
    }
    assert_eq!(
        w.model.space.fleet.ships[&3].vehicle,
        reference.model.fleet.ships[&3].vehicle
    );
}

#[test]
fn fast_tangent_crosses_tiles_without_an_impact_or_sudden_stop() {
    let mut model = site(Vec3::x(), 1);
    let x = RADIUS + 2.41;
    model
        .space
        .fleet
        .ships
        .get_mut(&1)
        .unwrap()
        .vehicle
        .set_motion(Vec3::x() * x, Vec3::y() * 1000.)
        .unwrap();
    let mut w = Domain::new(EPOCH, 60, model).unwrap();
    for _ in 0..8 {
        let (next, events) = w.propose(&[]).unwrap();
        assert!(events.events.is_empty());
        w = next;
        let state = w.model.space.fleet.ships[&1].vehicle.state().unwrap();
        assert!(state.v_m_s.norm() > 999.99);
        assert!((state.r_m.norm() - x).abs() < 0.001);
    }
}

#[test]
fn touching_a_parked_ship_wakes_it_before_impulse_transfer() {
    let mut w = Domain::new(EPOCH, 60, site(Vec3::x(), 3)).unwrap();
    for _ in 0..180 {
        w = w.propose(&[]).unwrap().0
    }
    assert!(w.model.landed(1));
    place(&mut w.model.space, 2, Vec3::x(), 0., 0.52, 0.49);
    let mut wake = false;
    for _ in 0..30 {
        w = w.propose(&[]).unwrap().0;
        wake |= !w.model.landed(1);
    }
    assert!(wake);
    assert!(w.model.space.contacts >= 2);
    assert!(w.model.space.rigs[&2].last_hit_us.is_some());
    let [a, b] = [1, 2].map(|id| w.model.space.fleet.ships[&id].vehicle.state().unwrap());
    assert!((a.r_m - b.r_m).norm() > 0.49);
    assert!(!w.model.space.is_grounded(1) && !w.model.space.is_grounded(2));
}

#[test]
fn primary_identity_is_validated_before_first_use() {
    let space = fixture(EPOCH, 1, 0, 4, Access::Isolated).unwrap();
    let mut wrong = primary();
    wrong.radius_m += 1.;
    assert!(Landing::new(space.clone(), wrong).is_err());
    let mut atmospheric = primary();
    let layer = Layer {
        height_m: 0.,
        density_kg_m3: 1.,
        sound_m_s: 342.,
        temperature_k: 290.,
        wind_m_s: Vec3::zeros(),
    };
    atmospheric.air.layers = vec![
        layer,
        Layer {
            height_m: 8_000.,
            density_kg_m3: 0.,
            ..layer
        },
    ];
    assert!(atmospheric.clone().build().is_ok());
    assert!(Landing::new(space, atmospheric).is_err());
}
