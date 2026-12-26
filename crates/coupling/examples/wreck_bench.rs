//! Large ships destroyed all the time. Ships of many parts meet in pairs, break up,
//! and are replaced at once, with no graphics.
//!
//!   cargo run --release -p gravity-coupling --example wreck_bench \
//!       [SHIPS] [PARTS] [SECONDS] [DESTROYED_PER_SECOND]
use gravity_assembly::{Cluster, Part, Port, Pose, Socket};
use gravity_authority::Domain;
use gravity_coupling::{Damaged, Physical, fixture, rig::Hardware, rig::beam};
use gravity_dynamics::Body;
use gravity_fleet::Access;
use gravity_flight::{Engine, Vector, Vehicle};
use gravity_spatial::Point;
use std::collections::BTreeMap;
use std::time::Instant;

const E: i64 = 9_007_199_254_740_993;
const HZ: u32 = 60;
const SIZE_M: f64 = 0.5;

/// A flat square hull, each part joined to all its neighbours.
fn sheet(parts: u32) -> Result<Hardware, String> {
    let side = f64::from(parts).sqrt().ceil() as u32;
    let half = SIZE_M / 2.;
    let mut list = vec![];
    let mut links = vec![];
    for k in 0..parts {
        let (x, y) = (k % side, k / side);
        let ways = [
            (1, -Vector::x()),
            (2, Vector::x()),
            (3, -Vector::y()),
            (4, Vector::y()),
        ];
        let sockets = ways.map(|(id, outward)| {
            let socket = Socket {
                kind: "flange".into(),
                outward,
                offset_m: Point::from(outward * half),
            };
            (id, socket)
        });
        let id = u64::from(k) + 1;
        let at = |i: u32| (f64::from(i) - f64::from(side - 1) / 2.) * SIZE_M;
        list.push(Part {
            id,
            pose: Pose::translation(at(x), at(y), 0.),
            mass_kg: 960. / f64::from(parts),
            half_extents_m: Vector::new(half, half, 0.1),
            sockets: sockets.into(),
            damage_j: 0.,
            last_contact: None,
        });
        if x > 0 {
            links.push([Port(id - 1, 2), Port(id, 1)]);
        }
        if y > 0 {
            links.push([Port(id - u64::from(side), 4), Port(id, 3)]);
        }
    }
    Ok(Hardware {
        dry: Cluster::compile(list, links, Vector::zeros(), Vector::zeros())?,
        ..beam(parts, 960.)?
    })
}

struct Range {
    /// Seconds a pair flies before it meets.
    life: f64,
    spin: f64,
}
impl Range {
    /// Put a ship into its lane, `flown` seconds after the start of its approach.
    fn enter(&self, world: &Damaged, id: u64, flown: f64) -> Result<Vehicle, String> {
        let lane = (id - 1) / 2;
        let side = if id % 2 == 1 { -0.5 } else { 0.5 };
        // Hard enough that both are lost, some in halves and some in many pieces.
        let closing = 6. + (lane % 7) as f64 * 1.5;
        let origin = world.reference.at(world.now())?;
        let along = origin.v_m_s.normalize();
        let gap = closing * (self.life - flown) + 0.2;
        // Lanes lie side by side, and the partners are shifted to hit off centre.
        let shift = (lane % 5) as f64 * 1.2;
        let at = Vector::z() * (gap * side) + along * (lane as f64 * 40. + side * shift);
        let body = Body {
            r_m: origin.r_m + at,
            v_m_s: origin.v_m_s - Vector::z() * (closing * side),
            mass_kg: 1_000.,
        };
        let engine = world.fleet.ships.values().next().ok_or("empty")?;
        let engine = Engine {
            exhaust_m_s: 3_000.,
            ..engine.vehicle.engine.clone()
        };
        let mu = world.reference.mu;
        Vehicle::new("primary", mu, world.now(), body, engine, 40_000_000)
    }
    /// One tick, and a new ship for each that was lost.
    fn tick(&self, world: &Domain<Damaged>) -> Result<(Domain<Damaged>, u32), String> {
        let (mut next, _) = world.propose(&[])?;
        let lost = next.model.rigs.iter().filter(|(_, r)| r.failed);
        let lost = lost.map(|(&id, _)| id).collect::<Vec<_>>();
        for &id in &lost {
            let vehicle = self.enter(&next.model, id, 0.)?;
            let mut ship = next.model.scrap(id)?;
            ship.vehicle = vehicle;
            let mut rig = next.model.definitions[&1].install(1, false)?;
            rig.spin = Vector::z() * self.spin;
            next.model.install(id, ship, rig)?;
        }
        Ok((next, lost.len() as u32))
    }
}
fn percentile(sorted: &[f64], q: f64) -> f64 {
    sorted[((sorted.len() as f64 * q).ceil() as usize).clamp(1, sorted.len()) - 1]
}
fn main() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let mut number = |or: f64| match args.next() {
        Some(a) => a.parse().map_err(|_| format!("{a} is not a number")),
        None => Ok(or),
    };
    let (ships, parts) = (number(100.)? as u32 / 2 * 2, number(256.)? as u32);
    let (seconds, rate) = (number(60.)?, number(10.)?);
    let life = f64::from(ships) / rate;
    println!("{ships} ships of {parts} parts, {rate} destroyed each second for {seconds} s");

    let base = fixture(E, ships, 0, parts, Access::Isolated)?;
    let hull = sheet(parts)?;
    let range = Range { life, spin: 0.15 };
    let mut rigs = BTreeMap::new();
    for id in 1..=u64::from(ships) {
        rigs.insert(id, hull.install(1, false)?);
    }
    let mut model =
        Physical::new(base.fleet, base.reference, [(1, hull)].into(), rigs)?.with_damage();
    for id in 1..=u64::from(ships) {
        let flown = life * ((id - 1) / 2) as f64 / f64::from(ships / 2);
        let vehicle = range.enter(&model, id, flown)?;
        model.fleet.ships.get_mut(&id).unwrap().vehicle = vehicle;
    }
    let mut world = Domain::new(E, HZ, model)?;
    let mut ms = vec![];
    let mut sizes = vec![];
    let (mut destroyed, mut debris, mut peak) = (0, 0, 0);
    let bytes = |w: &Domain<Damaged>| bincode::serialize(w).map_err(|e| e.to_string());
    let ticks = (seconds * f64::from(HZ)) as u64;
    let mut restored: Option<Domain<Damaged>> = None;
    for tick in 0..ticks {
        if tick == ticks - (ticks / 10).min(600) {
            let saved = bytes(&world)?;
            restored = Some(bincode::deserialize(&saved).map_err(|e| e.to_string())?);
        }
        let clock = Instant::now();
        let (next, lost) = range.tick(&world)?;
        ms.push(clock.elapsed().as_secs_f64() * 1e3);
        destroyed += lost;
        let wreckage = next.model.damage().wreckage();
        debris += wreckage.debris(world.now).count();
        peak = peak.max(wreckage.wrecks().len());
        world = next;
        if let Some(copy) = &mut restored {
            *copy = range.tick(copy)?.0;
        }
        if (tick + 1) % (ticks / 6).max(1) == 0 {
            sizes.push(bytes(&world)?.len());
        }
    }
    let same = restored.is_some_and(|copy| bytes(&copy) == bytes(&world));
    let mut sorted = ms.clone();
    sorted.sort_by(f64::total_cmp);
    let [half, high, slow] = [0.5, 0.95, 0.99].map(|q| percentile(&sorted, q));
    let top = sorted[sorted.len() - 1];
    println!("tick ms: median {half:.2}, p95 {high:.2}, p99 {slow:.2}, longest {top:.2}");
    println!("{destroyed} ships destroyed, {debris} debris messages, up to {peak} wrecks");
    println!("saved bytes over the run: {sizes:?}");
    let shed = world.model.damage().wreckage().shed();
    let in_wrecks: f64 = {
        let wrecks = world.model.damage().wreckage().wrecks();
        wrecks.values().map(|w| w.body.mass_kg).sum()
    };
    let flying: f64 = world
        .model
        .fleet
        .ships
        .values()
        .map(|s| s.vehicle.dry_kg)
        .sum();
    let built = f64::from(ships + destroyed) * 960.;
    println!(
        "dry mass: built {built:.3} kg, accounted {:.3} kg",
        shed.dry_kg + in_wrecks + flying
    );
    println!("restored before the last ticks, it ends with the same bytes: {same}");
    Ok(())
}
