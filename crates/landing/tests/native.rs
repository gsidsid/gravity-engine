//! Compare against the independently stepped atmosphere/surface program.
//! The only intentional input change to the recording is an empty column.
//! The native patch is tangent and planar. The planet tiles follow curvature.
use gravity_aero::{Effect, Scenario};
use gravity_authority::Domain;
use gravity_landing::example::{EPOCH, RADIUS, SPIN, mission};
use gravity_spatial::Vec3;

#[test]
fn same_airless_recording_matches_the_native_surface_program() {
    for hz in [60, 120, 240] {
        let mut reference: Scenario =
            serde_json::from_str(include_str!("../../../examples/surface/landing.json")).unwrap();
        reference.model.planet.air.layers.clear();
        reference.model.cadence_hz = hz;
        let expected = reference.run().unwrap();
        let contact = expected
            .events
            .iter()
            .find(|e| matches!(e.effect, Effect::Touch(_)))
            .unwrap();
        let Effect::Touch(hit) = contact.effect else {
            unreachable!()
        };
        let mut world = Domain::new(EPOCH, hz, mission(1).unwrap()).unwrap();
        let mut observed = None;
        let mut penetration = 0.0_f64;
        while world.now < expected.final_state.at_us {
            let (next, effects) = world.propose(&[]).unwrap();
            for event in effects.events {
                if event.kind == "TOUCHDOWN" && observed.is_none() {
                    observed = Some((
                        event.at_us,
                        f64::from_le_bytes(event.detail.try_into().unwrap()),
                    ));
                }
            }
            world = next;
            let ship = &world.model.space.fleet.ships[&1].vehicle;
            let radial = ship.state().unwrap().r_m.norm();
            penetration = penetration.max(RADIUS + 3.5 - radial);
        }
        let (touch, peak) = observed.expect("did not touch down");
        let ship = &world.model.space.fleet.ships[&1].vehicle;
        let state = ship.state().unwrap();
        let v = (state.v_m_s - (Vec3::z() * SPIN).cross(&state.r_m)).norm();
        println!(
            "cadence {hz} native touch {} us at {:.6} m/s, peak {:.3} N s | shared touch {} us, push {peak:.3} N s, rest speed {v:.8} m/s, depth {:.6} mm",
            contact.at_us - EPOCH,
            hit.closing_m_s,
            expected.maximum.impulse_ns,
            touch - EPOCH,
            penetration * 1000.
        );
        assert_eq!(ship.fuel_mg(), expected.final_state.fuel_mg);
        assert!(ship.connected() && expected.final_state.connected);
        assert!((state.r_m.norm() - expected.final_state.position_m.norm()).abs() < 0.001);
        assert!(v < 0.001 && penetration < 0.001);
        assert!((touch - contact.at_us).abs() <= 1_000_000 / hz as i64 + 2_000);
        assert!((peak - expected.maximum.impulse_ns).abs() < 0.1 * expected.maximum.impulse_ns);
    }
}
