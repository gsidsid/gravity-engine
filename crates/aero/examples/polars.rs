//! Lift and drag of the reference craft as CSV, to compare with published data.
#[path = "../tests/ships/mod.rs"]
mod ships;
use gravity_aero::hull::Hull;
use gravity_spatial::Vec3;

fn main() {
    println!("ship,mach,degrees,lift,drag,moment");
    for ship in ships::all() {
        let hull = Hull::compile(ship.blocks.clone()).unwrap();
        for mach in [
            0.3, 0.4, 0.7, 0.9, 1.1, 1.2, 1.35, 1.65, 2., 2.4, 3., 4., 6., 10., 20.,
        ] {
            for step in 0..=72 {
                let degrees = step as f64 * 2.5;
                let [l, d, m] = ships::polar(&ship, &hull, degrees, mach, Vec3::zeros());
                println!("{},{mach},{degrees},{l:.5},{d:.5},{m:.5}", ship.name);
            }
        }
    }
}
