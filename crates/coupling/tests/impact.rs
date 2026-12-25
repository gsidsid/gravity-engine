//! Ships are wrecked when the momentum they exchange reaches the hull's limit,
//! however fast they meet, and gentle contact leaves them whole.
use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture};
use gravity_fleet::Access;
use gravity_flight::{Power, Vector};

const E: i64 = 9_007_199_254_740_993;

/// Two fixture ships that meet broadside after a few ticks. Returns the IMPACT events
/// and the number of contacts in one second.
fn meet(closing_m_s: f64, offset_m: f64, thrust: bool) -> (usize, u64) {
    let base = fixture(E, 2, 2, 4, Access::SharedService).unwrap();
    let origin = base.reference.orbit;
    let mut fleet = base.fleet;
    for (ship, side) in fleet.ships.values_mut().zip([-0.5, 0.5]) {
        let gap = 0.5 + closing_m_s * 0.045;
        let at = Vector::new(side * offset_m, side * gap, 0.);
        let v = &mut ship.vehicle;
        v.set_motion(
            origin.r_m + at,
            origin.v_m_s - Vector::y() * (side * closing_m_s),
        )
        .unwrap();
        if thrust {
            let power = Power {
                axis: -Vector::y() * (side * 2.),
                throttle_ppm: 100_000,
            };
            assert!(v.set_manual(Some(power)).unwrap());
        }
    }
    let model = Physical::new(fleet, base.reference, base.definitions, base.rigs).unwrap();
    let mut d = Domain::new(E, 60, model).unwrap();
    let mut wrecked = 0;
    for _ in 0..60 {
        let (next, effects) = d.propose(&[]).unwrap();
        wrecked += effects.events.iter().filter(|e| e.kind == "IMPACT").count();
        d = next;
    }
    (wrecked, d.model.contacts)
}

#[test]
fn a_faster_collision_never_does_less_harm() {
    for closing in [20., 50., 100., 200., 500., 3_000., 30_000.] {
        for offset in [0., 0.3, 1.7] {
            let (wrecked, contacts) = meet(closing, offset, false);
            assert_eq!(wrecked, 2, "{closing} m/s, {offset} m off centre");
            assert!(contacts > 0);
        }
    }
}
#[test]
fn gentle_contact_does_no_harm() {
    for (closing, thrust) in [(0.2, false), (1., false), (0.2, true), (1., true)] {
        let (wrecked, contacts) = meet(closing, 0., thrust);
        assert_eq!(wrecked, 0, "{closing} m/s, thrust {thrust}");
        assert!(contacts > 0);
    }
}
