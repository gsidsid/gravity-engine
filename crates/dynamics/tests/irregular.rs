//! Gravity, spin and ground of bodies that are not round.
use gravity_dynamics::{
    Body, PointMass, Thrust,
    attractor::{Approach, Attractor, Limit, Round, approach},
    coast,
    encounters::{Course, Path, Reason, Sweep, Track, guard},
    integrate,
    irregular::{Definition, Irregular, Mesh, Shape, Spin},
};
use gravity_spatial::Vec3;
use serde::Deserialize;

fn still(epoch_us: i64) -> Spin {
    Spin {
        epoch_us,
        attitude_xyzw: [0., 0., 0., 1.],
        spin_rad_s: Vec3::zeros(),
        precession_rad_s: Vec3::zeros(),
    }
}
fn body(mu_m3_s2: f64, mesh: Mesh, spin: Spin) -> Irregular {
    Irregular::new(Definition {
        mu_m3_s2,
        mesh,
        spin,
    })
    .unwrap()
}
fn at(r_m: Vec3, v_m_s: Vec3) -> Body {
    Body {
        r_m,
        v_m_s,
        mass_kg: 1.,
    }
}
/// Two overlapping balls seen from a point in the neck.
fn two_lobes(level: u32) -> Mesh {
    let lobes = [
        (Vec3::new(1500., 100., 0.), 1700.),
        (Vec3::new(-1300., -200., 150.), 1450f64),
    ];
    Mesh::star(level, |u| {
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
fn directions(n: usize) -> impl Iterator<Item = Vec3> {
    (0..n).map(move |k| {
        let z = 1. - (2 * k + 1) as f64 / n as f64;
        let (s, c) = (k as f64 * 2.399963).sin_cos();
        Vec3::new(c, s, 0.) * (1. - z * z).sqrt() + Vec3::z() * z
    })
}

#[derive(Deserialize)]
struct Reference {
    mu_m3_s2: f64,
    volume_m3: f64,
    center_m: Vec3,
    mesh: Mesh,
    samples: Vec<Sample>,
    orbits: Vec<Orbit>,
}
#[derive(Deserialize)]
struct Sample {
    r_m: Vec3,
    potential_m2_s2: f64,
    pull_m_s2: Vec3,
}
#[derive(Deserialize)]
struct Orbit {
    name: String,
    spin_rad_s: Vec3,
    precession_rad_s: Vec3,
    r_m: Vec3,
    v_m_s: Vec3,
    points: Vec<Point>,
}
#[derive(Deserialize)]
struct Point {
    t_s: f64,
    r_m: Vec3,
    v_m_s: Vec3,
}

#[test]
fn matches_the_independent_reference() {
    let data: Reference = serde_json::from_str(include_str!("irregular.json")).unwrap();
    let shape = Shape::new(&data.mesh).unwrap();
    assert!((shape.volume_m3() / data.volume_m3 - 1.).abs() < 1e-12);
    assert!((shape.origin_m() - data.center_m).norm() < 1e-8);
    let asteroid = body(data.mu_m3_s2, data.mesh.clone(), still(0));
    let (mut pull, mut potential) = (0f64, 0f64);
    for s in &data.samples {
        let got = asteroid.field().at(s.r_m);
        pull = pull.max((got.acceleration_m_s2 - s.pull_m_s2).norm() / s.pull_m_s2.norm());
        potential = potential.max((got.potential_m2_s2 / s.potential_m2_s2 - 1.).abs());
    }
    println!("pull within {pull:.2e}, potential within {potential:.2e}");
    assert!(pull < 1e-9 && potential < 1e-9);
    let epoch = 1_700_000_000_000_000;
    for o in &data.orbits {
        let spin = Spin {
            spin_rad_s: o.spin_rad_s,
            precession_rad_s: o.precession_rad_s,
            ..still(epoch)
        };
        let asteroid = body(data.mu_m3_s2, data.mesh.clone(), spin);
        let start = at(o.r_m, o.v_m_s);
        for p in &o.points {
            let end = asteroid.coast(epoch, start, p.t_s).unwrap();
            let (dr, dv) = ((end.r_m - p.r_m).norm(), (end.v_m_s - p.v_m_s).norm());
            println!("{:9} {:8} s  {dr:.2e} m  {dv:.2e} m/s", o.name, p.t_s);
            assert!(dr < 1e-3 && dv < 1e-6, "{}", o.name);
        }
    }
}

#[test]
fn series_and_closed_form_agree_where_they_meet() {
    let asteroid = body(500., two_lobes(3), still(0));
    let outer = asteroid.shape().outer_radius_m();
    let mut worst = 0f64;
    for (k, u) in directions(200).enumerate() {
        let r = u * outer * (2.0 + 2. * (k % 20) as f64 / 20.);
        let (a, b) = (asteroid.field().at(r), asteroid.field().exact(r));
        worst = worst
            .max((a.acceleration_m_s2 - b.acceleration_m_s2).norm() / b.acceleration_m_s2.norm());
        worst = worst.max((a.potential_m2_s2 / b.potential_m2_s2 - 1.).abs());
    }
    println!("{worst:.2e}");
    assert!(worst < 1e-10);
}

#[test]
fn a_fine_ball_pulls_as_a_point_and_a_shell_of_it_as_a_solid() {
    let (mu, radius) = (4e3, 900.);
    let ball = body(mu, Mesh::star(4, |_| radius).unwrap(), still(0));
    let mean = ball.shape().mean_radius_m();
    for u in directions(40) {
        let far = ball.field().at(u * radius * 1.5).acceleration_m_s2;
        let point = -u * mu / (radius * 1.5).powi(2);
        assert!((far - point).norm() / point.norm() < 2e-4);
        let deep = ball.field().at(u * radius * 0.4).acceleration_m_s2;
        let solid = -u * mu * radius * 0.4 / mean.powi(3);
        assert!((deep - solid).norm() / solid.norm() < 2e-3);
    }
}

#[test]
fn no_place_pulls_harder_than_the_bound() {
    for mesh in [
        two_lobes(3),
        Mesh::star(3, |_| 700.).unwrap(),
        Mesh::star(3, |u| {
            1. / (u.component_div(&Vec3::new(3000., 500., 400.))).norm()
        })
        .unwrap(),
    ] {
        let asteroid = body(700., mesh, still(0));
        let shape = asteroid.shape();
        let mut highest = 0f64;
        for (v, n) in shape.vertices_m().iter().map(|v| (*v, v.normalize())) {
            for lift in [0., 1., 50., 2000.] {
                let r = v + n * lift;
                let g = asteroid.pull(0, 0., r).norm();
                assert!(g <= asteroid.strongest_m_s2(r.norm()));
                highest = highest.max(g);
            }
        }
        println!("{:.3} of the bound", highest / asteroid.strongest_m_s2(0.));
    }
}

/// In axes that turn with the body the field is steady, so this is conserved.
fn jacobi(asteroid: &Irregular, at_us: i64, s: &Body) -> f64 {
    let q = asteroid.attitude(at_us, 0.);
    let u = asteroid
        .field()
        .at(q.inverse_transform_vector(&s.r_m))
        .potential_m2_s2;
    0.5 * s.v_m_s.norm_squared() - u - asteroid.omega_rad_s(&q).dot(&s.r_m.cross(&s.v_m_s))
}

#[test]
fn ticks_and_long_coasts_agree_and_keep_the_jacobi_constant() {
    let spin = Spin {
        precession_rad_s: Vec3::z() * 1.5e-4,
        ..still(77)
    };
    let asteroid = body(5000., two_lobes(1), spin);
    let r = asteroid.shape().outer_radius_m() * 1.3;
    let start = at(Vec3::y() * r, Vec3::x() * (5000. / r).sqrt());
    let mut ticked = start;
    let (mut now, step, end) = (0i64, 16_667, 16_667 * 60_000);
    while now < end {
        ticked = asteroid.coast(now, ticked, step as f64 / 1e6).unwrap();
        now += step;
    }
    let whole = asteroid.coast(0, start, end as f64 / 1e6).unwrap();
    let (dr, dv) = (
        (ticked.r_m - whole.r_m).norm(),
        (ticked.v_m_s - whole.v_m_s).norm(),
    );
    let drift = |s: &Body| (jacobi(&asteroid, end, s) / jacobi(&asteroid, 0, &start) - 1.).abs();
    println!(
        "{dr:.2e} m, {dv:.2e} m/s, Jacobi {:.1e} ticked, {:.1e} whole",
        drift(&ticked),
        drift(&whole)
    );
    assert!(dr < 1e-5 && dv < 1e-8);
    assert!(drift(&ticked) < 1e-9 && drift(&whole) < 1e-9);
    // Back to the start.
    let back = asteroid.coast(end, whole, -end as f64 / 1e6).unwrap();
    assert!((back.r_m - start.r_m).norm() < 1e-5);
}

#[test]
fn round_keeps_the_bits_of_the_closed_forms() {
    let mu = 1e11;
    let primary: &dyn Attractor = &Round {
        mu_m3_s2: mu,
        radius_m: 1e5,
        omega_rad_s: Vec3::z() * 1e-4,
    };
    let s = Body {
        r_m: Vec3::new(2e5, 3e3, -7e3),
        v_m_s: Vec3::new(-20., 650., 90.),
        mass_kg: 900.,
    };
    for dt in [0.016667, 1., 777.7, -50., 90_000.] {
        let (r, v) = coast(mu, s.r_m.into(), s.v_m_s.into(), dt).unwrap();
        let out = primary.coast(5, s, dt).unwrap();
        assert_eq!((r, v), (out.r_m.into(), out.v_m_s.into()));
        assert_eq!(out.mass_kg, s.mass_kg);
    }
    let thrust = Thrust {
        force_n: Vec3::new(100., 2000., -5.),
        exhaust_m_s: 3000.,
    };
    assert_eq!(
        integrate(s, &PointMass(mu), 7.3, Some(thrust), 60).unwrap(),
        primary.burn(5, s, 7.3, thrust, 60).unwrap()
    );
}

#[test]
fn up_follows_weight_and_spin_can_throw_things_off() {
    let mesh = || {
        Mesh::star(3, |u| {
            1. / (u.component_div(&Vec3::new(800., 400., 400.))).norm()
        })
        .unwrap()
    };
    let slow = body(30., mesh(), still(0));
    let tip = slow.ground(0, Vec3::x() * 1000.);
    assert!((tip.altitude_m - 200.).abs() < 1. && tip.up.unwrap().x > 0.999);
    assert!(tip.hold_m_s2 > 0. && tip.velocity_m_s == Vec3::zeros());
    // Away from the axes, weight leans away from both the normal and the radius.
    let side = slow.ground(0, Vec3::new(500., 500., 0.));
    let up = side.up.unwrap();
    assert!(up.angle(&side.normal) > 0.05 && up.angle(&side.point_m) > 0.05);
    assert!(slow.ground(0, Vec3::x() * 500.).altitude_m < -100.);
    // One turn in 25 minutes. The tips let go, the waist still holds.
    let fast = body(
        30.,
        mesh(),
        Spin {
            spin_rad_s: Vec3::z() * 4.2e-4,
            ..still(0)
        },
    );
    let tip = fast.ground(0, Vec3::x() * 1000.);
    assert!(tip.hold_m_s2 < 0. && tip.up.unwrap().x < 0.);
    assert!(fast.ground(0, Vec3::z() * 1000.).hold_m_s2 > 0.);
    assert!((tip.velocity_m_s.y - 800. * 4.2e-4).abs() < 1e-3);
}

#[test]
fn an_approach_stops_at_the_real_surface() {
    let spin = Spin {
        precession_rad_s: Vec3::new(0., 2e-4, 3e-4),
        ..still(0)
    };
    let asteroid = body(5000., two_lobes(2), spin);
    let outer = asteroid.shape().outer_radius_m();
    let mut landed = 0;
    let mut waist = f64::INFINITY;
    for (k, u) in directions(24).enumerate() {
        let side = u.cross(&Vec3::new(0.3, 0.8, -0.5)).normalize();
        let start = at(u * outer * 1.2, -u * 1.5 + side * (k % 6) as f64 * 0.4);
        let found = approach(&asteroid, 0, start, 4000., Limit::Ground(5.), &mut 20_000).unwrap();
        let until = match found {
            Approach::Reaches(t) => {
                let s = asteroid.coast(0, start, t).unwrap();
                let height = asteroid.ground((t * 1e6) as i64, s.r_m).altitude_m;
                assert!((height - 5.).abs() < 2e-3, "{height}");
                landed += 1;
                waist = waist.min(s.r_m.norm());
                t
            }
            Approach::Clear => 4000.,
            Approach::Budget(_) => panic!("work ran out"),
        };
        let mut s = start;
        for step in 0..40 {
            let t = until * step as f64 / 40.;
            let at_us = (until * (step - 1) as f64 / 40. * 1e6) as i64;
            if step > 0 {
                s = asteroid.coast(at_us, s, until / 40.).unwrap();
            }
            assert!(asteroid.ground((t * 1e6) as i64, s.r_m).altitude_m > 4.99);
        }
    }
    println!("{landed} of 24 land, the lowest at {waist:.0} m of {outer:.0} m");
    assert!((8..24).contains(&landed) && waist < 0.6 * outer);
    let start = at(Vec3::x() * outer * 3., -Vec3::x());
    // The distance to a ball about the center has a closed form on a round body.
    let round = Round {
        mu_m3_s2: 5000.,
        radius_m: 10.,
        omega_rad_s: Vec3::zeros(),
    };
    let fall = at(Vec3::x() * 9000., Vec3::y() * 0.3);
    let ball = approach(&round, 0, fall, 20_000., Limit::Radius(4000.), &mut 20_000).unwrap();
    let Approach::Reaches(t) = ball else {
        panic!("{ball:?}")
    };
    assert!((round.coast(0, fall, t).unwrap().r_m.norm() - 4000.).abs() < 2e-3);
    let short = approach(&asteroid, 0, start, 4000., Limit::Ground(5.), &mut 1).unwrap();
    assert!(matches!(short, Approach::Budget(t) if t > 0.));
}

#[test]
fn bad_meshes_and_spins_are_refused_and_good_ones_survive_saving() {
    let good = two_lobes(1);
    let refuse = |change: &dyn Fn(&mut Mesh)| {
        let mut mesh = good.clone();
        change(&mut mesh);
        Shape::new(&mesh).unwrap_err()
    };
    assert!(refuse(&|m| m.triangles.truncate(70)).contains("closed"));
    assert!(refuse(&|m| m.triangles.iter_mut().for_each(|t| t.swap(0, 1))).contains("inward"));
    assert!(refuse(&|m| m.triangles[3].swap(0, 1)).contains("twice"));
    assert!(refuse(&|m| m.triangles[3][0] = 9999).contains("missing"));
    assert!(refuse(&|m| m.vertices_m[0].x = f64::NAN).contains("1e9"));
    assert!(refuse(&|m| m.vertices_m[0] = m.vertices_m[12]).contains("degenerate"));
    let mut spin = still(0);
    spin.spin_rad_s.x = 0.2;
    let define = |mu_m3_s2, spin| Definition {
        mu_m3_s2,
        mesh: good.clone(),
        spin,
    };
    assert!(Irregular::new(define(1., spin)).is_err());
    assert!(Irregular::new(define(0., still(0))).is_err());

    let asteroid = Irregular::new(define(5000., still(i64::MAX - 5))).unwrap();
    let text = serde_json::to_string(&asteroid).unwrap();
    let bytes = bincode::serialize(&asteroid).unwrap();
    let from_text: Irregular = serde_json::from_str(&text).unwrap();
    let from_bytes: Irregular = bincode::deserialize(&bytes).unwrap();
    let r = Vec3::new(3000., 500., 10.);
    assert_eq!(from_bytes, asteroid);
    assert_eq!(from_bytes.fingerprint(), asteroid.fingerprint());
    assert_eq!(from_bytes.pull(9, 0., r), asteroid.pull(9, 0., r));
    // serde_json may round the last bit of a number.
    let pull = asteroid.pull(9, 0., r);
    assert!((from_text.pull(9, 0., r) - pull).norm() < 1e-14 * pull.norm());
    let broken = text.replacen("\"mu_m3_s2\":5000.0", "\"mu_m3_s2\":-1.0", 1);
    assert!(serde_json::from_str::<Irregular>(&broken).is_err());
}

/// A mesh placed anywhere in the author's axes gives the same body about its center.
#[test]
fn the_author_origin_does_not_matter() {
    let mesh = two_lobes(2);
    let mut moved = mesh.clone();
    let by = Vec3::new(4e5, -2e5, 7e4);
    moved.vertices_m.iter_mut().for_each(|v| *v += by);
    let (a, b) = (Shape::new(&mesh).unwrap(), Shape::new(&moved).unwrap());
    assert!((b.origin_m() - a.origin_m() - by).norm() < 1e-6);
    assert!((a.inertia_m2() - b.inertia_m2()).norm() / a.inertia_m2().norm() < 1e-9);
    assert!((a.inner_radius_m() - b.inner_radius_m()).abs() < 1e-6);
    let ball = Shape::new(&Mesh::star(4, |_| 10.).unwrap()).unwrap();
    assert!((ball.inertia_m2()[(0, 0)] - 40.).abs() < 0.3);
}

#[test]
fn a_sweep_of_two_courses_stops_before_they_meet() {
    let spin = Spin {
        precession_rad_s: Vec3::new(0., 2e-4, 3e-4),
        ..still(0)
    };
    let asteroid = body(5000., two_lobes(1), spin);
    let r = asteroid.outer_radius_m() * 1.4;
    let v = (5000. / r).sqrt();
    // Both reach the same place at this time. One of them is integrated back from there.
    let meet = 1234.5;
    let end = |v_m_s| at(Vec3::new(0., r, 0.), v_m_s);
    let epoch = 9_000_000;
    let back = |s| {
        asteroid
            .coast(epoch + (meet * 1e6) as i64, s, -meet)
            .unwrap()
    };
    let track = |id, start, extent_m| Track {
        id,
        revision: 3,
        start,
        path: Path::Line,
        extent_m,
        error_m: 1e-6,
    };
    let a = track(1, back(end(Vec3::x() * v)), 5.);
    let b = track(2, back(end(Vec3::new(-0.7, 0., 0.7) * v)), 5.);
    let course = |t| Course::new(&asteroid, epoch, t, 3000.).unwrap();
    let hit = guard(&course(&a), &course(&b), 3000., &mut 5000)
        .unwrap()
        .unwrap();
    // They touch ten metres apart, a little before the centers meet.
    println!("{hit:?}");
    assert!(hit.reason != Reason::Budget && hit.from_s < meet && meet - hit.from_s < 20.);
    // Half an orbit behind on the same path, the second craft stays away.
    let far = track(2, at(-a.start.r_m, -a.start.v_m_s), 5.);
    let mut budget = 5000;
    let clear = guard(&course(&a), &course(&far), 3000., &mut budget).unwrap();
    assert!(clear.is_none(), "{clear:?}");
    // A plain line and a course can be swept against each other too.
    let line = track(4, at(Vec3::new(0., r, 40.), Vec3::zeros()), 45.);
    let hit = guard(&course(&a), &line, 3000., &mut 5000)
        .unwrap()
        .unwrap();
    assert!(hit.from_s < meet);
    assert!(guard(&course(&a), &course(&a), 10., &mut 50).is_err());
    assert!(course(&a).at(3001.).is_err());
}
