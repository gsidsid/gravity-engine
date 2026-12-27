use gravity_cosmos::{
    debris::{Drift, Fray, Guest, LOOSE, Look, mesh, strength_j_kg},
    factory::Settings,
};
use gravity_dynamics::irregular::Shape;
use gravity_spatial::Vec3;

fn fields() -> Vec<Drift> {
    let text = include_bytes!("../../../examples/systems/sol.json");
    let made = Settings::read(text).unwrap().make().unwrap();
    made.fields()
        .iter()
        .map(|f| {
            let mu = f.parent.map_or(made.star_mu(), |id| {
                made.placed(made.bodies.iter().find(|b| b.id == id).unwrap())
                    .mu_m3_s2
            });
            Drift::new(Look::of(f, mu, 1)).unwrap()
        })
        .collect()
}
/// A crowded place, with time zero.
fn busy(drift: &Drift) -> Vec3 {
    let l = drift.look();
    (0..5000)
        .map(|n| {
            let r = l.inner_m + (l.outer_m - l.inner_m) * (0.1 + 0.8 * f64::from(n) / 5000.);
            let (s, c) = (f64::from(n) * 0.7).sin_cos();
            Vec3::new(r * c, r * s, 0.)
        })
        .max_by(|a, b| drift.crowded(*a, 0.).total_cmp(&drift.crowded(*b, 0.)))
        .unwrap()
}

#[test]
fn pieces_do_not_depend_on_how_one_asks() {
    for drift in fields() {
        let l = *drift.look();
        let at = busy(&drift);
        let reach = if l.crowd_m == 0. { 60. } else { 3000. };
        let all = drift.near(at, reach, 0., 0., 3_000_000);
        assert!(!all.cut);
        if drift.crowded(at, 0.) > 0.9 && l.spacing_m < 2000. {
            assert!(
                all.pieces.len() > 20,
                "{} pieces of {l:?}",
                all.pieces.len()
            );
        }
        // Two balls agree about what lies in both.
        let aside = Vec3::new(0.3, -0.2, 0.1) * reach;
        let other = drift.near(at + aside, reach, 0., 0., 3_000_000);
        let other: std::collections::BTreeMap<_, _> = other.pieces.into_iter().collect();
        for (id, p) in &all.pieces {
            if (p.position_m - at - aside).norm() < reach {
                assert_eq!(other.get(id), Some(p));
            }
        }
        let mut sorted: Vec<_> = all.pieces.iter().map(|(_, p)| p).collect();
        sorted.sort_by(|a, b| a.position_m.x.total_cmp(&b.position_m.x));
        for (i, a) in sorted.iter().enumerate() {
            for b in &sorted[i + 1..] {
                if b.position_m.x - a.position_m.x > 2. * l.largest_m {
                    break;
                }
                let gap = (a.position_m - b.position_m).norm() - a.radius_m - b.radius_m;
                assert!(gap > -1e-3, "two pieces overlap by {gap} in {l:?}");
            }
        }
    }
}

#[test]
fn pieces_go_round_at_the_speed_they_show() {
    for drift in fields() {
        let at = busy(&drift);
        let reach = if drift.look().crowd_m == 0. {
            30.
        } else {
            2000.
        };
        let start = drift.near(at, reach, 0., 0., 3_000_000);
        for (id, p) in start.pieces.iter().take(5) {
            let later = p.position_m + p.velocity_m_s * 0.01;
            let then = drift.near(later, 1., 0., 0.01, 3_000_000);
            let q = then
                .pieces
                .iter()
                .find(|(i, _)| i == id)
                .expect("still there")
                .1;
            assert!((q.position_m - later).norm() < 0.001);
            let circle = (drift.look().mu_m3_s2 / p.position_m.xy().norm()).sqrt();
            assert!((p.velocity_m_s.norm() / circle - 1.).abs() < 0.01);
        }
    }
}

#[test]
fn shapes_are_closed_and_inside_their_ball() {
    let drift = &fields()[0];
    let near = drift.near(busy(drift), 4000., 0., 0., 3_000_000);
    for (_, p) in near.pieces.iter().take(20) {
        let m = mesh(p, 2).unwrap();
        let shape = Shape::new(&m).unwrap();
        assert!(shape.volume_m3() > 0.05 * p.radius_m.powi(3));
        for v in &m.vertices_m {
            assert!(Vec3::from(*v).norm() <= p.radius_m * 1.000_001);
        }
    }
}

/// A heavy ship ploughs through the thickest part of a belt.
fn plough(speed: f64, steps: usize) -> (Fray, usize, usize, usize) {
    let drift = &fields()[0];
    let near = drift.near(busy(drift), 6000., 0., 0., 3_000_000);
    let (_, goal) = near.pieces[near.pieces.len() / 2];
    let mut fray = Fray::new(drift, goal.position_m, 0.);
    let ahead = Vec3::z();
    let mut guest = Guest {
        position_m: goal.position_m - ahead * (goal.radius_m + 60.),
        velocity_m_s: goal.velocity_m_s + ahead * speed,
        radius_m: 12.,
        mass_kg: 4e5,
    };
    let (mut knocks, mut broken, mut most) = (0, 0, 0);
    let step = 0.02;
    for n in 0..steps {
        if n == steps / 2 {
            // A saved fray goes on as if never saved.
            let text = serde_json::to_string(&fray).unwrap();
            let back: Fray = serde_json::from_str(&text).unwrap();
            assert_eq!(back, fray);
            fray = back;
        }
        guest.position_m += guest.velocity_m_s * step;
        let before = fray.clone();
        let momentum = |f: &Fray| -> (f64, Vec3) {
            f.loose.values().fold((0., Vec3::zeros()), |(m, v), l| {
                let p = &l.piece;
                (
                    m + p.mass_kg,
                    v + p.mass_kg * (p.velocity_m_s - goal.velocity_m_s),
                )
            })
        };
        let events = fray.step(drift, (n + 1) as f64 * step, &[guest]).unwrap();
        // Newly woken pieces bring their own mass, so compare only other steps.
        if fray.taken == before.taken {
            let (m0, p0) = momentum(&before);
            let (mut m1, mut p1) = momentum(&fray);
            for d in &events.dust {
                m1 += d.mass_kg;
                p1 += d.mass_kg * (d.velocity_m_s - goal.velocity_m_s);
            }
            for k in &events.knocks {
                p1 += k.impulse_n_s;
            }
            let fall = -goal.position_m * drift.look().mu_m3_s2 / goal.position_m.norm().powi(3);
            assert!((m1 - m0).abs() <= 1e-9 * m0);
            let off = (p1 - p0 - m0 * fall * step).norm();
            assert!(
                off <= 1e-4 * m0.max(1.),
                "momentum off by {off} for {m0} kg"
            );
        }
        for k in &events.knocks {
            guest.velocity_m_s += k.impulse_n_s / guest.mass_kg;
        }
        knocks += events.knocks.len();
        broken += events.broken.len();
        most = most.max(fray.loose.len());
        assert!(fray.loose.len() <= LOOSE);
    }
    (fray, knocks, broken, most)
}

#[test]
fn a_slow_ship_pushes_and_a_fast_one_breaks() {
    let (_, knocks, broken, _) = plough(5., 1000);
    assert!(
        knocks > 0 && broken == 0,
        "{knocks} knocks, {broken} broken"
    );
    let (fray, knocks, broken, most) = plough(1500., 200);
    assert!(
        knocks > 0 && broken > 0 && most > 3,
        "{knocks} {broken} {most}"
    );

    // It is the same again.
    assert_eq!(plough(1500., 200).0, fray);
}

#[test]
fn a_fray_stays_with_its_ring_and_its_clock() {
    // The rings of Saturn turn fast enough to show errors.
    let drift = &fields()[3];
    let start = 1e9;
    let at = busy(drift);
    let mut fray = Fray::new(drift, at, start);
    // One stone far above the ring, at rest beside the anchor.
    let (_, mut stone) = drift.near(at, 60., 0., start, 3_000_000).pieces[0];
    let speed = (drift.look().mu_m3_s2 / at.norm()).sqrt();
    stone.position_m = at + Vec3::z() * 500.;
    stone.velocity_m_s = Vec3::new(-at.y, at.x, 0.) * (speed / at.norm());
    let loose = gravity_cosmos::debris::Loose {
        piece: stone,
        depth: 0,
        free_s: 0.,
    };
    fray.loose.insert(0, loose);
    for n in 1..=36_000 {
        let events = fray.step(drift, start + f64::from(n) * 0.1, &[]).unwrap();
        assert!(!events.cut);
    }
    let now = fray.loose[&0].piece.position_m - Vec3::z() * 500.;
    let off = now.norm() - at.norm();
    assert!(off.abs() < 1., "{off} m off its circle after an hour");

    // A huge guest meets what is large enough to matter to it, all of it.
    let guest = Guest {
        position_m: at,
        velocity_m_s: Vec3::x() * 1e4,
        radius_m: 100.,
        mass_kg: 1e9,
    };
    let mut fray = Fray::new(drift, at, 0.);
    assert!(!fray.step(drift, 0.01, &[guest]).unwrap().cut);
}

#[test]
fn a_moving_piece_wakes_its_neighbours() {
    let drift = &fields()[0];
    let near = drift.near(busy(drift), 6000., 0., 0., 3_000_000);
    let (id, mut thrown) = near.pieces[0];
    let mut fray = Fray::new(drift, thrown.position_m, 0.);
    fray.taken.insert(id);
    // Send it at its nearest neighbour.
    let (_, goal) = near.pieces[1..]
        .iter()
        .min_by(|a, b| {
            let far = |p: &Vec3| (p - thrown.position_m).norm();
            far(&a.1.position_m).total_cmp(&far(&b.1.position_m))
        })
        .unwrap();
    let way = (goal.position_m - thrown.position_m).normalize();
    thrown.velocity_m_s += way * 200.;
    let loose = gravity_cosmos::debris::Loose {
        piece: thrown,
        depth: 0,
        free_s: 0.,
    };
    fray.loose.insert(0, loose);
    for n in 1..=600 {
        fray.step(drift, f64::from(n) * 0.05, &[]).unwrap();
    }
    assert!(fray.taken.len() > 1);
    assert!(fray.loose.len() > 1);
}

#[test]
fn small_stones_are_tougher_and_bad_input_is_refused() {
    assert!(strength_j_kg(1., false) > strength_j_kg(50., false));
    assert!(strength_j_kg(5000., false) > strength_j_kg(50., false));
    let drift = &fields()[0];
    let mut fray = Fray::new(drift, busy(drift), 0.);
    assert!(fray.step(drift, f64::NAN, &[]).is_err());
    let near = drift.near(Vec3::new(f64::NAN, 0., 0.), 10., 0., 0., 1000);
    assert!(near.pieces.is_empty());
    let mut look = *drift.look();
    look.spacing_m = 1.;
    assert!(Drift::new(look).is_err());
}

/// The file that the game flies through is the one that the factory gives.
#[test]
fn the_rings_of_the_game_are_those_of_the_factory() {
    let made = Settings::read(include_bytes!("../../../examples/systems/sol.json"))
        .unwrap()
        .make()
        .unwrap();
    let file: serde_json::Value =
        serde_json::from_slice(include_bytes!("../../../worlds/rings.json")).unwrap();
    // If this fails, write the file anew: examples/rings.rs says how.
    let body = made.bodies.iter().find(|b| file["name"] == b.name).unwrap();
    let field = made
        .fields()
        .into_iter()
        .find(|f| f.parent == Some(body.id));
    let at = made.placed(body);
    let look = Look::of(&field.unwrap(), at.mu_m3_s2, made.settings.seed);
    let near = |a: &serde_json::Value, b: f64| (a.as_f64().unwrap() / b - 1.).abs() < 1e-9;
    assert!(near(&file["radius_m"], at.radius_m) && near(&file["mu_m3_s2"], at.mu_m3_s2));
    let stored: Look = serde_json::from_value(file["look"].clone()).unwrap();
    assert!((stored.inner_m / look.inner_m - 1.).abs() < 1e-9);
    assert!((stored.outer_m / look.outer_m - 1.).abs() < 1e-9);
    assert_eq!(stored.seed, look.seed);
    // The flight begins inside of them.
    let start_m = file["start_m"].as_f64().unwrap();
    assert!((look.inner_m..look.outer_m).contains(&start_m));
}
