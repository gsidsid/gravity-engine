//! Every ship in one contact group. `time` finds the crowd that no longer fits
//! in a tick. `check` compares a 60 Hz run with a 240 Hz run of the same start.
//! Only public setup is used, with no server or database.
use gravity_assembly::Cluster;
use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture};
use gravity_fleet::Access;
use gravity_flight::{Power, Vector};
use nalgebra::Isometry3;
use rapier3d_f64::parry::{
    query::{contact, distance},
    shape::SharedShape,
};
use serde_json::{Value, json};
use std::{collections::BTreeMap, process::Command, time::Instant};

const E: i64 = 9_007_199_254_740_993;
const TICK_MS: f64 = 1000. / 60.;
const TARGET_MS: f64 = 12.;
/// Closer than this counts as touching.
const TOUCH_M: f64 = 0.01;
type Fail = Result<(), String>;

/// Both are a straight row of boxes, four metres long.
#[derive(Clone, Copy)]
enum Hull {
    /// All boxes are the same, so the engine joins them into one.
    Even,
    /// Every second box is 1 cm slimmer on each side, so none can be joined.
    Stepped,
}
impl Hull {
    const ALL: [(&str, Self); 2] = [("even", Self::Even), ("stepped", Self::Stepped)];
}

struct Start {
    /// Relative to the first ship's orbit.
    offset_m: Vector,
    velocity_m_s: Vector,
    /// Steady thrust from a tenth of the nominal flow. Zero coasts.
    push: Vector,
}

/// Repeatable value in -1..1, different for every ship and axis.
fn spread(ship: usize, axis: u64) -> f64 {
    let mut x = (ship as u64 + 1).wrapping_mul(0x9e37_79b9_7f4a_7c15)
        ^ (axis + 1).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    x ^= x >> 31;
    x = x.wrapping_mul(0x94d0_49bb_1331_11eb);
    (x >> 11) as f64 / (1u64 << 52) as f64 - 1.
}

/// Four-metre hulls stacked like logs. Each pilot thrusts toward the middle, so
/// the pile closes in about two seconds and stays pressed together.
fn pile(ships: usize) -> Vec<Start> {
    let across = (ships as f64).sqrt().ceil() as usize;
    let rows = ships.div_ceil(across);
    (0..ships)
        .map(|i| {
            let place = |k: usize, n: usize| (k as f64 - (n as f64 - 1.) * 0.5) * 0.7;
            let flat = Vector::new(0., place(i % across, across), place(i / across, rows));
            Start {
                offset_m: flat + Vector::x() * (0.4 * spread(i, 0)),
                velocity_m_s: flat * -0.25,
                push: -flat,
            }
        })
        .collect()
}

/// Pairs meet broadside, nearly centred so they can't pivot past. The fastest cross
/// more than a hull width in one tick.
fn crossings(ships: usize) -> Vec<Start> {
    (0..ships)
        .map(|i| {
            let pair = i / 2;
            let side = if i % 2 == 0 { -1. } else { 1. };
            let closing = [2., 10., 25., 50.][pair % 4];
            // Meet after half a second, at a different part of the tick each time.
            let gap = 0.5 + closing * (0.5 + 0.004 * (1. + spread(pair, 1)));
            Start {
                offset_m: Vector::new(
                    side * 0.05,
                    side * gap * 0.5,
                    (pair as f64 - ships as f64 * 0.25) * 3.,
                ),
                velocity_m_s: Vector::y() * (-side * closing * 0.5),
                push: Vector::zeros(),
            }
        })
        .collect()
}

fn world(starts: &[Start], members: u32, hull: Hull, hz: u32) -> Result<Domain<Physical>, String> {
    let count = starts.len() as u32;
    let base = fixture(E, count, count, members, Access::SharedService)?;
    let origin = base.reference.orbit;
    let mut fleet = base.fleet;
    for (ship, s) in fleet.ships.values_mut().zip(starts) {
        let v = &mut ship.vehicle;
        v.set_motion(origin.r_m + s.offset_m, origin.v_m_s + s.velocity_m_s)?;
        if let Some(axis) = s.push.try_normalize(1e-6) {
            let power = Power {
                axis,
                throttle_ppm: 100_000,
            };
            if !v.set_manual(Some(power))? {
                return Err("thrust refused".into());
            }
        }
    }
    // Damage would shut engines down and let the crowd drift apart.
    let mut hardware = base.definitions;
    for h in hardware.values_mut() {
        h.impulse_limit_ns = 1e12;
        if matches!(hull, Hull::Stepped) {
            let mut parts: Vec<_> = h.dry.parts().values().cloned().collect();
            for part in parts.iter_mut().skip(1).step_by(2) {
                part.half_extents_m.y -= 0.01;
                part.half_extents_m.z -= 0.01;
            }
            let links = h.dry.links().copied().collect();
            h.dry = Cluster::compile(parts, links, Vector::zeros(), Vector::zeros())?;
        }
    }
    // Build again, so the contact solver starts from these positions.
    Domain::new(
        E,
        hz,
        Physical::new(fleet, base.reference, hardware, base.rigs)?,
    )
}

/// Hull positions read from public state, independent of the contact solver.
struct Hulls {
    shape: SharedShape,
    center: Vector,
    reach_m: f64,
}
impl Hulls {
    fn new(p: &Physical) -> Result<Self, String> {
        let dry = &p.definitions.values().next().ok_or("missing hardware")?.dry;
        let shape = dry.compound()?;
        let center = dry.mass_properties()?.local_com.coords;
        let ball = shape.compute_local_bounding_sphere();
        Ok(Self {
            reach_m: ball.radius + (ball.center.coords - center).norm(),
            shape,
            center,
        })
    }
    fn poses(&self, p: &Physical) -> Result<Vec<(Vector, Isometry3<f64>)>, String> {
        let origin = p.fleet.ships[&1].vehicle.state()?.r_m;
        p.fleet
            .ships
            .iter()
            .map(|(id, s)| {
                let at = s.vehicle.state()?.r_m - origin;
                let q = p.rigs[id].orientation;
                Ok((at, Isometry3::from_parts((at - q * self.center).into(), q)))
            })
            .collect()
    }
    /// Gap in metres for each pair closer than `within_m`. Overlap is negative.
    fn gaps(&self, p: &Physical, within_m: f64) -> Result<BTreeMap<[usize; 2], f64>, String> {
        let poses = self.poses(p)?;
        let shape = self.shape.as_ref();
        let mut result = BTreeMap::new();
        for (i, (x, a)) in poses.iter().enumerate() {
            for (j, (y, b)) in poses.iter().enumerate().skip(i + 1) {
                if (x - y).norm() > 2. * self.reach_m + within_m {
                    continue;
                }
                let mut gap = distance(a, shape, b, shape).map_err(|e| e.to_string())?;
                if gap <= 0. {
                    gap = contact(a, shape, b, shape, 0.)
                        .map_err(|e| e.to_string())?
                        .map_or(0., |c| c.dist);
                }
                if gap <= within_m {
                    result.insert([i, j], gap);
                }
            }
        }
        Ok(result)
    }
    /// Size of the largest set of ships joined by touching hulls, and the pairs.
    fn group(&self, p: &Physical) -> Result<(usize, usize), String> {
        let pairs = self.gaps(p, TOUCH_M)?;
        let mut label: Vec<usize> = (0..p.rigs.len()).collect();
        for &[a, b] in pairs.keys() {
            let (from, to) = (label[b], label[a]);
            label
                .iter_mut()
                .filter(|l| **l == from)
                .for_each(|l| *l = to);
        }
        let largest = (0..label.len())
            .map(|k| label.iter().filter(|l| **l == k).count())
            .max();
        Ok((largest.unwrap_or(0), pairs.len()))
    }
}

fn percentile(v: &[f64], q: usize) -> f64 {
    let mut v = v.to_vec();
    v.sort_by(f64::total_cmp);
    v[(v.len() * q).div_ceil(100) - 1]
}
fn shown(name: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(name).args(args).output().ok()?;
    let text = String::from_utf8(out.stdout).ok()?.trim().to_owned();
    (out.status.success() && !text.is_empty()).then_some(text)
}
fn machine() -> String {
    shown("sysctl", &["-n", "machdep.cpu.brand_string"])
        .or_else(|| shown("uname", &["-srm"]))
        .unwrap_or_else(|| "unknown".into())
}
/// Work waiting for a processor, averaged over the last minute.
fn load() -> Option<f64> {
    shown("sysctl", &["-n", "vm.loadavg"])
        .or_else(|| std::fs::read_to_string("/proc/loadavg").ok())?
        .split_whitespace()
        .find_map(|w| w.parse().ok())
}

fn time_one(
    ships: usize,
    members: u32,
    (name, hull): (&str, Hull),
    ticks: usize,
) -> Result<Value, String> {
    let mut d = world(&pile(ships), members, hull, 60)?;
    let hulls = Hulls::new(&d.model)?;
    for _ in 0..180 {
        d = d.propose(&[])?.0;
    }
    let (before, _) = hulls.group(&d.model)?;
    let (mut step, mut encode, mut both) = (vec![], vec![], vec![]);
    let mut bytes = 0;
    for _ in 0..ticks {
        let t = Instant::now();
        d = d.propose(&[])?.0;
        let a = t.elapsed().as_secs_f64() * 1e3;
        // The server encodes the whole world in every tick.
        bytes = bincode::serialize(&d).map_err(|e| e.to_string())?.len();
        let b = t.elapsed().as_secs_f64() * 1e3;
        step.push(a);
        encode.push(b - a);
        both.push(b);
    }
    let (after, pairs) = hulls.group(&d.model)?;
    let row =
        |v: &[f64]| json!({"p50":percentile(v,50),"p99":percentile(v,99),"max":percentile(v,100)});
    Ok(
        json!({"ships":ships,"members":members,"hull":name,"ticks":ticks,"largest_group":[before,after],"touching_pairs":pairs,
        "one_group":before==ships && after==ships,"total_ms":row(&both),"step_ms":row(&step),"encode_ms":row(&encode),"state_bytes":bytes}),
    )
}

fn time(members: &[u32], ticks: usize) -> Fail {
    let cores = std::thread::available_parallelism().map_or(1, usize::from);
    let begun = load();
    let mut summary = vec![];
    let kinds = members.iter().flat_map(|&m| {
        // One box has nothing to join.
        let n = if m == 1 { 1 } else { 2 };
        Hull::ALL[..n].iter().map(move |&hull| (m, hull))
    });
    for (m, hull) in kinds {
        let (mut target, mut tick) = (json!(null), json!(null));
        let (mut last_target, mut last_tick) = (0, 0);
        for ships in [4, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 96, 128] {
            let row = time_one(ships, m, hull, ticks)?;
            println!("{row}");
            let p99 = row["total_ms"]["p99"].as_f64().ok_or("missing time")?;
            if p99 <= TARGET_MS && target.is_null() {
                last_target = ships;
            } else if target.is_null() {
                target = json!(ships);
            }
            if p99 <= TICK_MS && tick.is_null() {
                last_tick = ships;
            } else if tick.is_null() {
                tick = json!(ships);
            }
            // Beyond here the world cannot keep up at all.
            if row["total_ms"]["p50"].as_f64() > Some(TICK_MS) {
                break;
            }
        }
        summary.push(
            json!({"members":m,"hull":hull.0,"within_12_ms":last_target,"first_over_12_ms":target,
            "within_tick":last_tick,"first_over_tick":tick}),
        );
    }
    let ended = load();
    let quiet = [begun, ended]
        .iter()
        .all(|l| l.is_some_and(|l| l < cores as f64 * 0.5));
    println!(
        "{}",
        json!({"summary":summary,"machine":machine(),"cores":cores,"load":[begun,ended],"quiet":quiet,"optimized":!cfg!(debug_assertions)})
    );
    Ok(())
}

struct Watched {
    /// Per ship, the first time the engine reported a contact.
    hit: Vec<Option<i64>>,
    touched: BTreeMap<[usize; 2], i64>,
    deepest_m: BTreeMap<[usize; 2], f64>,
    /// Pairs whose centres changed places along Y, the direction of travel.
    crossed: Vec<[usize; 2]>,
}
impl Watched {
    fn deepest_mm(&self) -> f64 {
        self.deepest_m.values().fold(0_f64, |a, b| a.max(*b)) * 1e3
    }
}
/// Compare at whole 60 Hz ticks, whatever the step.
fn watch(starts: &[Start], hull: Hull, hz: u32, ticks: u32) -> Result<Watched, String> {
    let mut d = world(starts, 8, hull, hz)?;
    let hulls = Hulls::new(&d.model)?;
    let mut w = Watched {
        hit: vec![None; starts.len()],
        touched: BTreeMap::new(),
        deepest_m: BTreeMap::new(),
        crossed: vec![],
    };
    for _ in 0..ticks {
        for _ in 0..hz / 60 {
            d = d.propose(&[])?.0;
            for (first, rig) in w.hit.iter_mut().zip(d.model.rigs.values()) {
                *first = first.or(rig.last_hit_us);
            }
        }
        for (pair, gap) in hulls.gaps(&d.model, TOUCH_M)? {
            w.touched.entry(pair).or_insert(d.now);
            let depth = w.deepest_m.entry(pair).or_insert(0.);
            *depth = depth.max(-gap);
        }
    }
    let poses = hulls.poses(&d.model)?;
    for &[a, b] in w.touched.keys() {
        let before = starts[b].offset_m.y - starts[a].offset_m.y;
        if before.abs() > 0.5 && before * (poses[b].0.y - poses[a].0.y) <= 0. {
            w.crossed.push([a + 1, b + 1]);
        }
    }
    Ok(w)
}

fn check() -> Fail {
    let mut failed = vec![];
    let starts = [
        ("pile", pile(16), 240, 100_000),
        ("crossings", crossings(16), 60, 2 * 16_667),
    ];
    let cases = starts
        .iter()
        .flat_map(|start| Hull::ALL.map(|hull| (start, hull)));
    for (&(name, ref starts, ticks, late_us), (kind, hull)) in cases {
        let coarse = watch(starts, hull, 60, ticks)?;
        let fine = watch(starts, hull, 240, ticks)?;
        let missed: Vec<usize> = (0..starts.len())
            .filter(|&i| fine.hit[i].is_some() && coarse.hit[i].is_none())
            .map(|i| i + 1)
            .collect();
        let latest = coarse
            .hit
            .iter()
            .zip(&fine.hit)
            .filter_map(|(a, b)| Some((a.as_ref()? - b.as_ref()?).abs()))
            .max()
            .unwrap_or(0);
        let hits = fine.hit.iter().flatten().count();
        // Slow hulls must stay apart. Fast ones may sink in, but not pass through.
        let solid = name == "crossings" || coarse.deepest_mm() < 20.;
        let ok = missed.is_empty()
            && coarse.crossed.is_empty()
            && hits == starts.len()
            && latest <= late_us
            && solid;
        if !ok {
            failed.push(format!("{name} {kind}"));
        }
        println!(
            "{}",
            json!({"check":name,"hull":kind,"ok":ok,"ships":starts.len(),"ships_hit_240_hz":hits,"missed_at_60_hz":missed,
                "largest_first_hit_difference_us":latest,"allowed_us":late_us,"passed_through":coarse.crossed,"deepest_overlap_mm":[coarse.deepest_mm(),fine.deepest_mm()],
                "touching_pairs":[coarse.touched.len(),fine.touched.len()]})
        );
    }
    if failed.is_empty() {
        Ok(())
    } else {
        Err(format!("contact check failed: {}", failed.join(", ")))
    }
}

fn main() -> Fail {
    let a: Vec<u32> = std::env::args().skip(1).map(|x| x.parse().unwrap()).collect();
    let (ships, members, ticks) = (a[0] as usize, a[1], a[2] as usize);
    let mut d = world(&pile(ships), members, Hull::Stepped, 60)?;
    let hulls = Hulls::new(&d.model)?;
    for n in 0..ticks {
        let before = d.model.clone();
        let t = Instant::now();
        d = d.propose(&[])?.0;
        let ms = t.elapsed().as_secs_f64() * 1e3;
        if ms > 40. || n % 120 == 0 {
            let (g, pairs) = hulls.group(&before)?;
            let gaps = hulls.gaps(&before, 0.5)?;
            let low = gaps.values().cloned().fold(9., f64::min);
            let vs: Vec<_> = before.fleet.ships.values().map(|s| s.vehicle.state().unwrap().v_m_s).collect();
            let mean = vs.iter().sum::<Vector>() / vs.len() as f64;
            let fast = vs.iter().map(|v| (v - mean).norm()).fold(0., f64::max);
            let spin = before.rigs.values().map(|r| r.spin.norm()).fold(0., f64::max);
            println!("tick {n} {ms:.1} ms group {g} pairs {pairs} near {} lowest gap {low:.4} m fastest {fast:.2} m/s spin {spin:.2}", gaps.len());
        }
    }
    Ok(())
}
