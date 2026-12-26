//! Ships that collide hard break into a few solid pieces, and the world goes on.
use gravity_authority::Domain;
use gravity_coupling::breakup::{FIRST_WRECK, LEAVE_M_S, PIECES};
use gravity_coupling::{Damaged, Physical, fixture};
use gravity_fleet::Access;
use gravity_flight::Vector;

const E: i64 = 9_007_199_254_740_993;
type World = Domain<Damaged>;

/// Two spinning ships in a row along x, about to meet near one end of each.
fn meeting(closing_m_s: f64) -> World {
    let base = fixture(E, 2, 0, 32, Access::Isolated).unwrap();
    let origin = base.reference.orbit;
    let (mut fleet, mut rigs) = (base.fleet, base.rigs);
    for (ship, side) in fleet.ships.values_mut().zip([-0.5, 0.5]) {
        let at = Vector::new(side * 1.5, side * (0.5 + closing_m_s * 0.4), 0.);
        let v = origin.v_m_s - Vector::y() * (side * closing_m_s);
        ship.vehicle.set_motion(origin.r_m + at, v).unwrap();
    }
    for rig in rigs.values_mut() {
        rig.spin = Vector::new(0.4, 0.1, -0.3);
    }
    let model = Physical::new(fleet, base.reference, base.definitions, rigs).unwrap();
    Domain::new(E, 60, model.with_damage()).unwrap()
}
fn bytes(world: &World) -> Vec<u8> {
    bincode::serialize(world).unwrap()
}

#[test]
fn a_breakup_replays_from_every_save_to_the_same_bytes() {
    let mut world = meeting(4.);
    let mut events = vec![];
    let mut most = 0;
    let mut solid = 0;
    for tick in 0..150 {
        // One step from a save must be the step the running world takes.
        let copy: World = bincode::deserialize(&bytes(&world)).unwrap();
        let (next, effects) = world.propose(&[]).unwrap();
        let again = copy.propose(&[]).unwrap();
        assert_eq!(effects, again.1, "tick {tick}");
        assert!(bytes(&next) == bytes(&again.0), "tick {tick}");
        let wreckage = next.model.damage().wreckage();
        assert!(
            wreckage
                .debris(world.now)
                .eq(again.0.model.damage().wreckage().debris(world.now))
        );
        for (&id, w) in wreckage.wrecks() {
            assert!(id >= FIRST_WRECK);
            let ship = &next.model.fleet.ships[&w.ship.unwrap()].vehicle;
            if w.born_us == next.now {
                let away = w.body.v_m_s - ship.state().unwrap().v_m_s;
                assert!(away.norm() <= LEAVE_M_S);
            }
        }
        most = most.max(wreckage.wrecks().len());
        solid = solid.max(wreckage.wrecks().values().filter(|w| w.solid).count());
        events.extend(effects.events.into_iter().map(|e| e.kind));
        world = next;
    }
    println!("{events:?}, {most} wrecks, {solid} solid");
    assert!(events.iter().any(|e| e == "PARTS_LOST"));
    assert!(most > 0 && most <= 2 * (PIECES - 1) && solid > 0);
    // Nothing went missing.
    let model = &world.model;
    let wreckage = model.damage().wreckage();
    let ships: f64 = model.fleet.ships.values().map(|s| s.vehicle.dry_kg).sum();
    let wrecks: f64 = wreckage.wrecks().values().map(|w| w.body.mass_kg).sum();
    let dry = ships + wrecks + wreckage.shed().dry_kg;
    assert!((dry - 2. * 960.).abs() < 1e-6, "{dry}");
    let fuel = model.fleet.accounted_mg().unwrap() + wreckage.shed().fuel_mg;
    assert_eq!(fuel, 80_000_000);
}

#[test]
fn a_gentle_meeting_breaks_nothing() {
    let mut world = meeting(1.);
    for _ in 0..60 {
        world = world.propose(&[]).unwrap().0;
    }
    assert!(world.model.contacts > 0);
    let wreckage = world.model.damage().wreckage();
    assert!(wreckage.wrecks().is_empty() && wreckage.shed().parts == 0);
}
