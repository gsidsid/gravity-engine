//! Cost of damage by degrees with many large ships. The same flight runs with and
//! without damage. All ships collide in pairs after two seconds, so the ticks before
//! show ships without a mark, and the ticks after show ships that all carry damage.
//!
//!   cargo run --release -p gravity-coupling --example damage_bench [SHIPS] [PARTS]
//!
//! Both worlds take turns at every tick, so a busy machine slows both alike.
use gravity_authority::Domain;
use gravity_coupling::{Damaged, Physical, fixture};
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
/// Milliseconds for one step and for encoding the new state.
fn tick<M: gravity_authority::Model>(world: &mut Domain<M>) -> Result<[f64; 2], String> {
    let clock = Instant::now();
    *world = world.propose(&[])?.0;
    let step = clock.elapsed().as_secs_f64() * 1e3;
    let clock = Instant::now();
    let bytes = bincode::serialize(world).map_err(|e| e.to_string())?;
    std::hint::black_box(bytes);
    Ok([step, clock.elapsed().as_secs_f64() * 1e3])
}
fn median(mut v: Vec<f64>) -> f64 {
    v.sort_by(f64::total_cmp);
    v[v.len() / 2]
}
fn main() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let mut number = |or: u32| match args.next() {
        Some(a) => a.parse().map_err(|_| format!("{a} is not a number")),
        None => Ok(or),
    };
    let (ships, parts) = (number(100)?, number(256)?);
    let mut plain = start(ships, parts)?;
    let mut worn: Domain<Damaged> = Domain::new(E, HZ, plain.model.clone().with_damage())?;
    let mut phases = [vec![], vec![]];
    for i in 0..10 * HZ {
        // Whoever goes second finds a warmer cache, so change the order.
        let (a, b) = if i % 2 == 0 {
            let a = tick(&mut plain)?;
            (a, tick(&mut worn)?)
        } else {
            let b = tick(&mut worn)?;
            (tick(&mut plain)?, b)
        };
        let hit = worn.model.contacts > 0;
        if i >= 10 {
            phases[usize::from(hit)].push([a, b]);
        }
    }
    let harmed = worn.model.rigs.keys();
    let harmed = harmed.filter(|&&id| worn.model.damage().ship(id).is_some());
    println!("{ships} ships of {parts} parts, {} damaged", harmed.count());
    for (name, list) in ["before the hits", "after the hits"].iter().zip(phases) {
        println!("{name}, {} ticks, median ms", list.len());
        for (k, what) in ["step", "encode"].iter().enumerate() {
            let of = |f: fn(&[[f64; 2]; 2], usize) -> f64| {
                median(list.iter().map(|t| f(t, k)).collect())
            };
            println!(
                "  {what:6}  plain {:7.3}  damage {:7.3}  difference {:+7.3}",
                of(|t, k| t[0][k]),
                of(|t, k| t[1][k]),
                of(|t, k| t[1][k] - t[0][k]),
            );
        }
    }
    let size = |bytes: Result<Vec<u8>, bincode::Error>| bytes.map_or(0, |b| b.len());
    let (a, b) = (bincode::serialize(&plain), bincode::serialize(&worn));
    println!(
        "saved world: plain {} bytes, damage {} bytes",
        size(a),
        size(b)
    );
    Ok(())
}
