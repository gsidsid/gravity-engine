//! Landing on, resting on and leaving a body that is not round.
use gravity_aero::{Control, Effect, Scenario, Simulation};
use gravity_dynamics::{
    attractor::{Attractor, Ground},
    irregular::{Definition, Irregular, Mesh, Spin},
};
use gravity_spatial::{Rotation, Vec3, canonical};

fn case(data: &str) -> Scenario {
    serde_json::from_str(data).unwrap()
}

/// Half the length of the craft along its thrust line.
const LEG_M: f64 = 1.5;

/// Two overlapping balls seen from a point in the neck.
fn two_lobes() -> Mesh {
    let lobes = [
        (Vec3::new(1500., 100., 0.), 1700.),
        (Vec3::new(-1300., -200., 150.), 1450f64),
    ];
    Mesh::star(2, |u| {
        lobes
            .iter()
            .map(|(c, r)| {
                let d = u.dot(c);
                let inside = d * d - c.norm_squared() + r * r;
                if inside < 0. { 0. } else { d + inside.sqrt() }
            })
            .fold(0., f64::max)
    })
    .unwrap()
}
/// The spin axis leans against the body axes, and the epoch is not that of the flight.
fn world(mu_m3_s2: f64, mesh: Mesh, rate: f64) -> Scenario {
    let mut sc = case(include_str!("../../../examples/surface/landing.json"));
    let body = Irregular::new(Definition {
        mu_m3_s2,
        mesh,
        spin: Spin {
            epoch_us: sc.model.epoch_us - 7_000_000_000,
            attitude_xyzw: canonical(&Rotation::from_scaled_axis(Vec3::new(0.3, -0.2, 0.9))),
            spin_rad_s: Vec3::new(0.1, 0., 1.).normalize() * rate,
            precession_rad_s: Vec3::zeros(),
        },
    })
    .unwrap();
    let p = &mut sc.model.planet;
    p.mu_m3_s2 = mu_m3_s2;
    p.radius_m = body.shape().mean_radius_m();
    p.omega_rad_s = body.omega_rad_s(&body.attitude(sc.model.epoch_us, 0.));
    p.air.layers.clear();
    p.terrain = None;
    p.body = Some(body);
    sc.segments.clear();
    sc.trace_every_ticks = 0;
    sc
}
fn lobes() -> Scenario {
    world(5000., two_lobes(), 1.6e-4)
}
fn body(sc: &Scenario) -> &Irregular {
    sc.model.planet.body.as_ref().unwrap()
}
/// Middle of the level triangle that scores highest.
fn site(sc: &Scenario, score: impl Fn(Vec3) -> f64) -> Ground {
    let (body, at) = (body(sc), sc.model.epoch_us);
    let q = body.attitude(at, 0.);
    let shape = body.shape();
    let mut best: Option<(f64, Ground)> = None;
    for (t, n) in shape.triangles().iter().zip(shape.normals()) {
        let middle = t
            .iter()
            .map(|&k| shape.vertices_m()[k as usize])
            .sum::<Vec3>()
            / 3.;
        let ground = body.ground(at, q * (middle + n * 0.01));
        let level = ground.up.unwrap().dot(&ground.normal).abs();
        if level > 0.95 && best.is_none_or(|(s, _)| score(middle) > s) {
            best = Some((score(middle), ground));
        }
    }
    best.unwrap().1
}
/// Stand the craft upright over a place, moving with it apart from a sink rate.
fn above(sc: &mut Scenario, ground: &Ground, gap_m: f64, sink_m_s: f64) {
    let r = ground.point_m + ground.normal * (LEG_M + gap_m);
    let omega = sc.model.planet.omega_rad_s;
    sc.initial.position_m = r;
    sc.initial.velocity_m_s = omega.cross(&r) - ground.normal * sink_m_s;
    sc.initial.spin_rad_s = omega;
    let q = Rotation::rotation_between(&Vec3::x(), &ground.normal).unwrap();
    sc.initial.attitude_xyzw = canonical(&q);
}
fn seconds(sim: &Simulation, s: f64) -> i64 {
    sim.now() + (s * 1e6) as i64
}

#[test]
fn a_craft_lands_at_the_waist_and_on_a_tip_and_turns_with_the_ground() {
    let base = lobes();
    let outer = body(&base).outer_radius_m();
    for (name, place) in [
        ("waist", site(&base, |p| -p.norm())),
        ("tip", site(&base, |p| p.norm())),
    ] {
        let share = place.point_m.norm() / outer;
        assert!(if name == "tip" {
            share > 0.9
        } else {
            share < 0.45
        });
        assert!(place.hold_m_s2 > 1e-4, "{name} {}", place.hold_m_s2);
        let mut sc = base.clone();
        above(&mut sc, &place, 2., 0.4);
        let mut sim = sc.start().unwrap();
        let start = sim.sample().unwrap();
        assert!(
            (start.altitude_m - 3.5).abs() < 1e-6,
            "{}",
            start.altitude_m
        );
        assert!((start.vertical_m_s + 0.4).abs() < 0.03);
        // Far below the outer radius, but the contact solver is not needed yet.
        sim.advance(seconds(&sim, 3.), &Control::default()).unwrap();
        assert!(!sim.sample().unwrap().contact_solver);
        let events = sim.advance(seconds(&sim, 7.), &Control::default()).unwrap();
        let touch = events
            .iter()
            .find_map(|e| match e.effect {
                Effect::Touch(hit) => Some(hit),
                _ => None,
            })
            .unwrap();
        assert!(
            (0.38..0.45).contains(&touch.closing_m_s) && touch.normal.dot(&place.normal) > 0.999
        );
        let settled = sim.sample().unwrap();
        let q = body(&sc).attitude(sim.now(), 0.);
        let mark = q.inverse_transform_vector(&settled.position_m);
        sim.advance(seconds(&sim, 8.), &Control::default()).unwrap();
        let rest = sim.sample().unwrap();
        let q = body(&sc).attitude(sim.now(), 0.);
        let moved = (q.inverse_transform_vector(&rest.position_m) - mark).norm();
        println!(
            "{name}: {:.0} m out, moved {moved:.1e} m in 8 s while the ground went {:.2} m, {:.1e} m/s left",
            place.point_m.norm(),
            place.velocity_m_s.norm() * 8.,
            rest.surface_speed_m_s
        );
        // With so little weight it rocks from edge to edge for about a minute, by
        // millimetres.
        assert!(rest.support.is_some() && rest.surface_speed_m_s < 5e-3 && moved < 0.02);
        assert!((0.0..0.02).contains(&(rest.altitude_m - LEG_M + 1e-3)));
        assert!(rest.connected && !rest.impact_limit_exceeded);
        assert!(sim.maximum().penetration_m < 1e-3);
        let balance = sim.balance().unwrap();
        assert!(balance.momentum_residual_ns.norm() < 1e-6);
    }
}

#[test]
fn a_fast_spin_throws_a_resting_craft_off_the_tip() {
    let ellipsoid =
        |half: Vec3| Mesh::star(2, move |u| 1. / u.component_div(&half).norm()).unwrap();
    let mut sc = world(30., ellipsoid(Vec3::new(800., 400., 400.)), 2e-3);
    let place = site(&sc, |p| p.norm());
    assert!(place.hold_m_s2 < -1e-3);
    above(&mut sc, &place, 1e-4, 0.);
    let mut sim = sc.start().unwrap();
    sim.advance(seconds(&sim, 20.), &Control::default())
        .unwrap();
    let away = sim.sample().unwrap();
    let free = 0.5 * -place.hold_m_s2 * 400.;
    println!(
        "{:.3} m off the ground, {free:.3} m expected",
        away.altitude_m - LEG_M
    );
    assert!(away.support.is_none() && away.altitude_m - LEG_M > 0.8 * free);
}

#[test]
fn a_craft_leaves_the_waist_and_then_flies_as_the_attractor_says() {
    let mut sc = lobes();
    let place = site(&sc, |p| -p.norm());
    above(&mut sc, &place, 0.01, 0.);
    let mut sim = sc.start().unwrap();
    let mut events = sim.advance(seconds(&sim, 6.), &Control::default()).unwrap();
    assert!(sim.sample().unwrap().support.is_some());
    let burn = Control {
        throttle_ppm: 400_000,
        ..Default::default()
    };
    events.extend(sim.advance(seconds(&sim, 1.), &burn).unwrap());
    events.extend(sim.advance(seconds(&sim, 1.), &Control::default()).unwrap());
    for wanted in [Effect::Promote, Effect::Separation, Effect::Retire] {
        assert!(events.iter().any(|e| e.effect == wanted), "{wanted:?}");
    }
    assert!(sim.orbital_vehicle().is_err());
    let (from, start) = (sim.now(), sim.vehicle().state().unwrap());
    sim.advance(seconds(&sim, 150.), &Control::default())
        .unwrap();
    let vehicle = sim.orbital_vehicle().unwrap();
    let (flown, direct) = (
        vehicle.state().unwrap(),
        body(&sc).coast(from, start, 150.).unwrap(),
    );
    let (dr, dv) = (
        (flown.r_m - direct.r_m).norm(),
        (flown.v_m_s - direct.v_m_s).norm(),
    );
    println!(
        "{:.0} m out, {dr:.1e} m and {dv:.1e} m/s apart",
        flown.r_m.norm()
    );
    assert!(dr < 1e-6 && dv < 1e-8);
}

#[test]
fn a_cut_during_contact_continues_the_same_flight() {
    let mut sc = lobes();
    let place = site(&sc, |p| p.norm());
    above(&mut sc, &place, 0.05, 0.3);
    let mut sim = sc.start().unwrap();
    sim.advance(seconds(&sim, 0.7), &Control::default())
        .unwrap();
    assert!(sim.sample().unwrap().support.is_some());
    let mut copy = Simulation::restore(&sim.cut().unwrap()).unwrap();
    for sim in [&mut sim, &mut copy] {
        sim.advance(seconds(sim, 1.), &Control::default()).unwrap();
    }
    assert_eq!(sim.cut().unwrap(), copy.cut().unwrap());
    // Scenarios survive JSON as well.
    let text = serde_json::to_string(&sc).unwrap();
    assert!(case(&text).start().is_ok());
}

#[test]
fn bodies_that_do_not_fit_their_planet_or_the_craft_are_refused() {
    let base = lobes();
    let refuse = |change: &dyn Fn(&mut Scenario)| {
        let mut sc = base.clone();
        change(&mut sc);
        sc.start().err().unwrap()
    };
    assert!(refuse(&|s| s.model.planet.mu_m3_s2 *= 1.01).contains("differ"));
    assert!(refuse(&|s| s.model.planet.radius_m *= 9.).contains("differ"));
    assert!(refuse(&|s| s.model.planet.omega_rad_s.x += 1e-6).contains("differ"));
    assert!(
        refuse(&|s| {
            // The pull may reach about 27 m/s².
            *s = world(1e8, two_lobes(), 1.6e-4);
            s.model.acceleration_bound_m_s2 = 20.;
        })
        .contains("acceleration bound")
    );
    assert!(
        refuse(&|s| {
            let landing = case(include_str!("../../../examples/surface/landing.json"));
            s.model.planet.terrain = landing.model.planet.terrain;
        })
        .contains("raised patch")
    );
    assert!(
        refuse(&|s| {
            let world = serde_json::json!({
                "version": gravity_environment::planet::VERSION, "radius_m": 2000., "spin_rad_s": 0.,
                "relief_m": 100., "range_m": 5000., "sea_fraction": 0.3, "seed": 5,
                "climate": {
                    "seed": 9, "equator_k": 295., "pole_k": 260., "lapse_k_per_km": 6.,
                    "humidity": 0.5, "wind_east_m_s": 3., "wind_north_m_s": 0.,
                    "gust_m_s": 0.5, "cell_m": 5000., "mixing_height_m": 8000.
                },
                "air": {"layers": []}, "grades": []
            });
            s.model.planet.world = Some(serde_json::from_value(world).unwrap());
        })
        .contains("worlds are round")
    );
    assert!(
        refuse(&|s| {
            let mut definition = body(s).definition().clone();
            definition.spin.precession_rad_s = Vec3::x() * 1e-5;
            s.model.planet.body = Some(Irregular::new(definition).unwrap());
        })
        .contains("steady spin")
    );
    // Deep inside, where no triangle is touched, and across the surface.
    assert!(refuse(&|s| s.initial.position_m = Vec3::new(20., 30., 0.)).contains("penetrates"));
    let place = site(&base, |p| -p.norm());
    assert!(refuse(&|s| above(s, &place, -0.1, 0.)).contains("penetrates"));
    let mut fine = base.clone();
    above(&mut fine, &place, 0.01, 0.);
    assert!(fine.start().is_ok());
}

/// The layout grew with `Planet::body`, so older cuts must fail by their number.
#[test]
fn a_cut_from_before_such_bodies_is_refused_by_its_version() {
    let sim = lobes().start().unwrap();
    let mut cut = sim.cut().unwrap();
    assert!(Simulation::restore(&cut).is_ok());
    for old in 2..5u32 {
        cut[..4].copy_from_slice(&old.to_le_bytes());
        let reason = Simulation::restore(&cut).err().unwrap();
        assert!(reason.contains(&format!("has version {old}")), "{reason}");
    }
}
