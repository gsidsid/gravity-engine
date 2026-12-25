//! Launch the landed ship with another pilot in orbit.
use gravity_authority::Domain;
use gravity_landing::example::{EPOCH, burn, mission};
fn main() -> Result<(), String> {
    let mut world = Domain::new(EPOCH, 60, mission(2)?)?;
    for step in 0..850 {
        if step == 360 {
            assert!(world.model.landed(1));
            world = bincode::deserialize(&bincode::serialize(&world).unwrap()).unwrap();
            let ship = &mut world.model.space.fleet.ships.get_mut(&1).unwrap().vehicle;
            ship.arm(
                burn("launch", world.now + 250_000, 800_000, 1_000_000),
                world.now + 1,
            )?;
        }
        let (next, effects) = world.propose(&[])?;
        for e in effects.events {
            println!(
                "{:>10} us ship {} {} {:?}",
                e.at_us - EPOCH,
                e.subject,
                e.kind,
                if e.detail.len() == 8 {
                    Some(f64::from_le_bytes(e.detail[..].try_into().unwrap()))
                } else {
                    None
                }
            );
        }
        world = next;
    }
    let pilot = world.model.observe(1, 1)?;
    assert!(!pilot.lost && !world.model.on_surface_solver(1));
    println!(
        "fuel {} mg, altitude {:.3} m",
        pilot.flight.ship.fuel_mg(),
        pilot.flight.ship.state()?.r_m.norm() - world.model.definition().radius_m
    );
    Ok(())
}
