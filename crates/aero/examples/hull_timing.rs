//! Time to compile a hull, fill its table and read it. Run with `--release`.
#[path = "../tests/ships/mod.rs"]
mod ships;
use gravity_aero::hull::{Block, Hull};
use gravity_assembly::Form;
use gravity_spatial::Vec3;
use ships::{Ship, air, all, slab};
use std::time::Instant;

fn main() {
    let ball = |i: u32| Block {
        form: Some(Form::Sphere { radius_m: 0.6 }),
        ..slab(
            i + 1,
            [(i % 8) as f64, (i / 8 % 4) as f64, (i / 32) as f64],
            [0.6; 3],
            false,
        )
    };
    let balls = Ship {
        name: "128 balls",
        blocks: (0..128).map(ball).collect(),
        area_m2: 1.,
        length_m: 1.,
    };
    for ship in all().into_iter().chain([balls]) {
        let start = Instant::now();
        let hull = Hull::compile(ship.blocks.clone()).unwrap();
        let compiled = start.elapsed();
        let air = air(0.5);
        let read = |d: Vec3| {
            hull.read(
                [&air; 3],
                d * 700.,
                Vec3::x() * 0.1,
                Vec3::zeros(),
                Default::default(),
            )
            .unwrap()
            .load
            .force_n
            .x
        };
        let start = Instant::now();
        let mut sum = read(Vec3::new(0.8, 0.36, 0.48));
        let first = start.elapsed();
        let bytes = hull.fill();
        let list: Vec<Vec3> = (0..1000)
            .map(|i| {
                let (s, c) = (i as f64 * 2.399963).sin_cos();
                Vec3::new(c, s, i as f64 / 500. - 1.).normalize()
            })
            .collect();
        let start = Instant::now();
        for d in list.iter().cycle().take(20_000) {
            sum += read(*d);
        }
        println!(
            "{}: {} patches, compile {compiled:.1?}, first read {first:.1?}, table {} kB, later reads {:.2} us {}",
            ship.name,
            hull.patches().len(),
            bytes / 1000,
            start.elapsed().as_secs_f64() * 1e6 / 20_000.,
            if sum.is_finite() { "" } else { "(not finite)" }
        );
    }
}
