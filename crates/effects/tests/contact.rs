use gravity_assembly::{Cluster, Part, Port, Pose, Socket};
use gravity_dynamics::{
    Body, Thrust,
    encounters::{Path, Track},
};
use gravity_effects::*;
use gravity_environment::Thermal;
use gravity_spatial::{Point, Rotation, Vec3};
use std::collections::BTreeMap;

const EPOCH: i64 = 9_007_199_254_740_993;
fn hull() -> Hull {
    let block = |id, side: f64| Part {
        id,
        pose: Pose::translation(side, 0., 0.),
        half_extents_m: Vec3::repeat(1.),
        mass_kg: 50.,
        sockets: [(
            1,
            Socket {
                kind: "side".into(),
                offset_m: Point::new(-side, 0., 0.),
                outward: Vec3::x() * -side,
            },
        )]
        .into(),
        damage_j: 0.,
        last_contact: None,
    };
    let cluster = Cluster::compile(
        vec![block(1, -1.), block(2, 1.)],
        vec![[Port(1, 1), Port(2, 1)]],
        Vec3::zeros(),
        Vec3::zeros(),
    )
    .unwrap();
    Hull::compile(&cluster, 1.).unwrap()
}
fn segments(x: f64, speed: f64) -> (Segment, PoseArc) {
    let origin = Vec3::new(2e6, -3e6, 1e6);
    let v = Vec3::new(550., 12., 51.);
    let arc = |id, r_m, v_m_s, mass_kg| Segment {
        at_us: EPOCH,
        frame: 1,
        drive: None,
        lower_radius_m: 1.,
        track: Track {
            id,
            revision: 1,
            path: Path::Line,
            start: Body {
                r_m,
                v_m_s,
                mass_kg,
            },
            extent_m: 0.1,
            error_m: 0.,
        },
    };
    (
        arc(
            2,
            origin + Vec3::new(x, -100.123, 0.4),
            v + Vec3::y() * speed,
            2.,
        ),
        PoseArc {
            center: arc(1, origin, v, 100.),
            attitude: Rotation::identity(),
            spin_rad_s: Vec3::zeros(),
        },
    )
}
fn cell() -> Cell {
    Cell {
        thermal: Thermal {
            skin_k: 300.,
            core_k: 300.,
            skin_j_k: 1000.,
            core_j_k: 2000.,
            conductance_w_k: 1.,
            radiating_m2: 1.,
        },
        skin_limit_k: 1000.,
        impulse_limit_ns: 2000.,
    }
}
#[test]
fn between_clear_endpoints_exact_timing_impulse_rotation_heat_and_conservation() {
    let h = hull();
    let (a, b) = segments(1., 2000.);
    let mut work = 8192;
    let hit = first_contact(a, b, &h, 100_000, &mut work)
        .unwrap()
        .unwrap();
    let (at, fraction) = hit.instant();
    let t = (at - EPOCH) as f64 + fraction;
    let exact = (100.123 - 1.1) / 2000. * 1e6;
    assert!((t - exact).abs() < 0.02, "actual {t} us vs {exact}");
    assert_eq!(hit.member(), 2);
    assert!((hit.normal() + Vec3::y()).norm() < 1e-7);
    let versions = [a.track.into(), b.center.track.into()];
    let solved = hit.resolve(versions, 750_000).unwrap();
    println!(
        "2 km/s, contact at {t:.8} µs, {} sweep units, momentum residual {} N s, heat {} J",
        8192 - work,
        solved.momentum_error_ns,
        solved.local.heat_j
    );
    assert!(solved.momentum_error_ns < 1e-7);
    println!(
        "Angular residual {} N m s ({} relative)",
        solved.angular_error_nms, solved.angular_relative
    );
    assert!(solved.angular_relative < 1e-5);
    assert!((solved.impact_speed_m_s - 2000.).abs() < 1e-8);
    assert!((solved.pre_kinetic_j - 4_000_000.).abs() < 0.001);
    assert!(solved.target_spin_rad_s.norm() > 0.1);
    assert!(solved.local.impulse_ns.y > 2000.);
    assert!(
        (solved.pre_kinetic_j - solved.post_kinetic_j - solved.local.heat_j - solved.other_heat_j)
            .abs()
            < 1e-6
    );
    let mut surface = Exposure::new(1, [(1, cell()), (2, cell())].into()).unwrap();
    let events = surface.post(1, &[solved.local]).unwrap();
    assert_eq!(surface.cell(1).unwrap().thermal.skin_k, 300.);
    assert_eq!(
        surface.cell(2).unwrap().thermal.skin_k,
        300. + solved.local.heat_j / 1000.
    );
    assert_eq!(events[0].failure, Some(Failure::Both));
    let frozen = bincode::serialize(&surface).unwrap();
    assert!(surface.post(1, &[solved.local]).is_err());
    assert!(surface.post(2, &[solved.local]).is_err());
    assert!(surface.post(2, &[solved.local, solved.local]).is_err());
    assert_eq!(frozen, bincode::serialize(&surface).unwrap());
}
#[test]
fn miss_budget_stale_witness_and_time_mapping_denied() {
    let h = hull();
    let (a, b) = segments(2.5, 2000.);
    assert!(first_contact(a, b, &h, 100_000, &mut 10).unwrap().is_none());
    let (a, b) = segments(-1., 2000.);
    assert!(first_contact(a, b, &h, 100_000, &mut 1).is_err());
    let hit = first_contact(a, b, &h, 100_000, &mut 8192)
        .unwrap()
        .unwrap();
    let versions = [
        Revision {
            body: 2,
            version: 2,
        },
        b.center.track.into(),
    ];
    assert!(!hit.current(versions));
    assert!(hit.resolve(versions, 500_000).is_err());
    let mut boosted = a;
    boosted.track.path = Path::Conic { mu: 1e11, rate: 4. };
    assert!(first_contact(boosted, b, &h, 100_000, &mut 8192).is_err());
    assert!(first_contact(Segment { frame: 2, ..a }, b, &h, 100_000, &mut 8192).is_err());
}
#[test]
fn powered_interval_and_rotating_hull_use_verified_geometry() {
    let h = hull();
    let (mut a, mut b) = segments(-1., 1000.);
    a.track.start.r_m.y += 90.;
    a.drive = Some(Thrust {
        force_n: Vec3::z() * 120.,
        exhaust_m_s: 1000.,
    });
    b.spin_rad_s = Vec3::z() * 3.;
    let hit = first_contact(a, b, &h, 16_000, &mut 8192).unwrap().unwrap();
    assert_eq!(hit.member(), 1);
    let (us, f) = hit.instant();
    let dt = ((us - EPOCH) as f64 + f) / 1e6;
    let pose = Rotation::from_scaled_axis(b.spin_rad_s * dt);
    let expected = pose * (-Vec3::y());
    assert!((expected - hit.normal()).norm() < 1e-7);
    let center = b.center.track.at(dt).unwrap().r_m;
    let local = pose.inverse() * (hit.point().coords - center);
    assert!((local.y + 1.).abs() < 1e-5);
    assert!(first_contact(a, b, &h, 16_668, &mut 8192).is_err());
}
#[test]
fn simultaneous_loads_aggregate_once_and_restore() {
    let h = hull();
    let (a, b) = segments(-1., 500.);
    let hit = first_contact(a, b, &h, 250_000, &mut 8192)
        .unwrap()
        .unwrap();
    let first = hit
        .resolve([a.track.into(), b.center.track.into()], 500_000)
        .unwrap()
        .local;
    let mut other = first;
    other.source[0].body = 4;
    let mut c = cell();
    c.skin_limit_k = 300. + first.heat_j * 1.5 / c.thermal.skin_j_k;
    c.impulse_limit_ns = 1e9;
    let mut one = Exposure::new(1, BTreeMap::from([(1, c)])).unwrap();
    let mut two: Exposure = bincode::deserialize(&bincode::serialize(&one).unwrap()).unwrap();
    let results = one.post(1, &[first, other]).unwrap();
    assert_eq!(results, two.post(1, &[other, first]).unwrap());
    assert_eq!(results[0].failure, Some(Failure::Thermal));
}

#[test]
fn one_sphere_cannot_claim_two_members_at_a_boundary() {
    let h = hull();
    let (a, b) = segments(0., 2000.);
    assert!(first_contact(a, b, &h, 100_000, &mut 8192).is_err());
}
