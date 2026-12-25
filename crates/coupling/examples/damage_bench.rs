//! Cost of damage by degrees with many large ships. The same flight runs with and
//! without damage, first in quiet flight, then while all ships collide in pairs.
//!
//!   cargo run --release -p gravity-coupling --example damage_bench [SHIPS] [PARTS]
use gravity_authority::Domain;
use gravity_coupling::{Physical, Space, damage::Wear, fixture};
use gravity_fleet::Access;
use gravity_flight::Vector;
use std::time::Instant;

const E: i64 = 9_007_199_254_740_993;
const HZ: u32 = 60;

fn start(ships: u32, parts: u32) -> Result<Domain<Physical>, String> {
    let base = fixture(E, ships, ships, parts, Access::Isolated)?;
    let origin = base.reference.orbit;
    let mut fleet = base.fleet;
    for (i, ship) in fleet.ships.values_mut().enumerate() {
        let side = if i % 2 == 0 { -0.5 } else { 0.5 };
        // They meet after two seconds, too gently for a plain ship to be lost.
        let closing = 2.5 + 0.02 * (i / 2) as f64 / f64::from(ships);
        let at = Vector::new(0., side * (0.5 + 2. * closing), (i / 2) as f64 * 20.);
        let v = origin.v_m_s - Vector::y() * (side * closing);
        ship.vehicle.set_motion(origin.r_m + at, v)?;
    }
    let world = Physical::new(fleet, base.reference, base.definitions, base.rigs)?;
    Domain::new(E, HZ, world)
}
fn percentile(mut v: Vec<f64>, q: usize) -> f64 {
    v.sort_by(f64::total_cmp);
    v[(v.len() * q).div_ceil(100) - 1]
}
fn run<W: Wear>(name: &str, mut world: Domain<Space<W>>) -> Result<(), String> {
    let mut ticks = [vec![], vec![], vec![]];
    let mut before = 0;
    for tick in 0..6 * HZ {
        let clock = Instant::now();
        let (next, _) = world.propose(&[])?;
        let ms = clock.elapsed().as_secs_f64() * 1e3;
        let hits = next.model.contacts;
        let phase = match () {
            _ if hits > before => 1,
            _ if hits == 0 => 0,
            _ => 2,
        };
        // The first ticks warm up.
        if tick >= 10 {
            ticks[phase].push(ms);
        }
        before = hits;
        world = next;
    }
    let bytes = bincode::serialize(&world).map_err(|e| e.to_string())?.len();
    let harmed = world.model.wear().damage().map_or(0, |d| {
        let ids = world.model.rigs.keys();
        ids.filter(|&&id| d.ship(id).is_some()).count()
    });
    for (phase, ms) in ["before", "impact", "after"].iter().zip(ticks) {
        if !ms.is_empty() {
            let (n, half, high) = (ms.len(), percentile(ms.clone(), 50), percentile(ms, 95));
            println!("{name:8} {phase:7} {n:4} ticks  median {half:7.3} ms  p95 {high:7.3} ms");
        }
    }
    println!("{name:8} saved world {bytes} bytes, {harmed} ships harmed");
    Ok(())
}
fn main() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let mut number = |or: u32| match args.next() {
        Some(a) => a.parse().map_err(|_| format!("{a} is not a number")),
        None => Ok(or),
    };
    let (ships, parts) = (number(100)?, number(256)?);
    println!("{ships} ships of {parts} parts");
    let world = start(ships, parts)?;
    let worn = Domain::new(E, HZ, world.model.clone().with_damage())?;
    // Twice in turn, so that a busy machine shows as a difference between equals.
    for _ in 0..2 {
        run("plain", world.clone())?;
        run("damage", worn.clone())?;
    }
    Ok(())
}
