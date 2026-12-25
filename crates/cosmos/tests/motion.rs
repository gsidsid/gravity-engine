mod common;
use common::{EPOCH, flyby};
use gravity_regions::{Receiver, Signal};
use gravity_runtime::Id;
use gravity_spatial::Vec3;
#[test]
fn flight_preserves_position_velocity_and_acceleration_across_a_real_moving_moon() {
    for key in 0..24 {
        let (system, _, probe, end) = flyby(key, 0.55);
        let trip = system.advance(probe, end, 4096).unwrap();
        assert_eq!(trip.end.at_us, end);
        assert_eq!(trip.exclusion, None);
        assert_eq!(
            trip.changes
                .iter()
                .map(|sw| (sw.before.frame, sw.after.frame))
                .collect::<Vec<_>>(),
            [(10, 11), (11, 10)]
        );
        for sw in trip.changes {
            let before = system.inertial(sw.before).unwrap();
            let after = system.inertial(sw.after).unwrap();
            assert_eq!(
                (sw.before.at_us, before.mass_kg),
                (sw.after.at_us, after.mass_kg)
            );
            assert!((before.r_m - after.r_m).norm() < 1e-6);
            assert!((before.v_m_s - after.v_m_s).norm() < 1e-9);
            let a = system.local_acceleration(sw.before).unwrap()
                + system
                    .frame(sw.before.frame, sw.before.at_us)
                    .unwrap()
                    .acceleration_m_s2;
            let b = system.local_acceleration(sw.after).unwrap()
                + system
                    .frame(sw.after.frame, sw.after.at_us)
                    .unwrap()
                    .acceleration_m_s2;
            assert!((a - b).norm() < 1e-9);
        }
        let split = system
            .advance(probe, EPOCH + (end - EPOCH) / 2, 4096)
            .unwrap()
            .end;
        let restored = bincode::deserialize(&bincode::serialize(&split).unwrap()).unwrap();
        let resumed = system.advance(restored, end, 4096).unwrap().end;
        assert!((trip.end.local.r_m - resumed.local.r_m).norm() < 1e-4);
        assert!((trip.end.local.v_m_s - resumed.local.v_m_s).norm() < 1e-6);
    }
}
#[test]
fn stops_before_exclusion_instead_of_skipping_the_moon() {
    let (system, _, probe, end) = flyby(2, 0.);
    assert!(system.advance(probe, end, 1).is_err());
    let passage = system.advance(probe, end, 8192).unwrap();
    assert_eq!(passage.exclusion, Some(11));
    let gap = passage.end.local.r_m.norm() - system.definition().body(11).unwrap().radius_m;
    assert!((0.0..0.004).contains(&gap), "clearance {gap}");
    assert!(system.advance(probe, EPOCH - 1, 128).is_err());
    assert!(
        system
            .frame(11, system.definition().valid_until_us + 1)
            .is_err()
    );
}
#[test]
fn moving_body_occludes_and_unmasks_a_scoped_emitter() {
    let (s, _, _, _) = flyby(12, 0.);
    let moon = s.frame(11, EPOCH).unwrap().origin.position_m.coords;
    let receiver = Receiver {
        observer: Id(1),
        channel: 1,
        max_m: 1e6,
        position_m: moon + Vec3::z() * 20000.,
        threshold_w_m2: 1e-12,
        validity_us: 1000,
        scope: [(Id(33), Id(9))].into(),
    };
    let source = Signal {
        entity: Id(33),
        channel: 1,
        watts: 1e6,
        position_m: moon - Vec3::z() * 20000.,
    };
    let report = |at| {
        receiver
            .project(
                at,
                Id(1),
                std::slice::from_ref(&source),
                &s.occluders(at).unwrap(),
                4,
            )
            .unwrap()
    };
    assert!(report(EPOCH).hits.is_empty());
    assert_eq!(report(EPOCH + 120_000_000).hits[0].handle, Id(9));
}
