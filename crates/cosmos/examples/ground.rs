//! Draws the ground of one body from above, lit from the left: the whole
//! body, 150 km, 20 km and 3 km wide.
//!   cargo run --release -p gravity-cosmos --example ground -- examples/systems/sol.json Moon OUT.ppm [LAT,LON [KM]]
//! With a width in kilometres it draws that one window instead of four.
use gravity_cosmos::factory::Settings;
use gravity_environment::planet::{Memo, Planet, Soil};
use gravity_spatial::Vec3;

const SIDE: usize = 480;

/// Grey rock and dust, or rust. Bright ground is dusty, dark ground is bare.
fn colour(soil: &Soil) -> [f64; 3] {
    let tone = (1. - 0.3 * soil.sand) * (0.3 + 1.4 * soil.pale);
    let (grey, rust) = ([0.74, 0.72, 0.7], [0.85, 0.47, 0.27]);
    let sulfur = [0.95, 0.8, 0.38];
    std::array::from_fn(|c| {
        let rock = grey[c] + (rust[c] - grey[c]) * soil.iron;
        tone * (rock + (sulfur[c] - rock) * soil.sulfur * (1. - soil.iron).max(0.))
    })
}

/// Light and colour of the ground for one window, `None` beside the body.
fn window(planet: &Planet, up: Vec3, wide_m: f64) -> Vec<Option<(f64, [f64; 3])>> {
    let radius = planet.definition().radius_m;
    let east = Vec3::z().cross(&up).normalize();
    let north = up.cross(&east);
    let step = wide_m / SIDE as f64;
    let sun = (up * 0.45 - east + north * 0.35).normalize();
    let rows = |from: usize, by: usize| {
        let mut memo = Memo::default();
        let mut out = vec![];
        for y in (from..SIDE).step_by(by) {
            for x in 0..SIDE {
                let a = (x as f64 + 0.5) * step - 0.5 * wide_m;
                let b = 0.5 * wide_m - (y as f64 + 0.5) * step;
                let left = radius * radius - a * a - b * b;
                if left <= 0. {
                    out.push((y, x, None));
                    continue;
                }
                let n = (up * left.sqrt() + east * a + north * b).normalize();
                let (e, u) = (east - n * n.dot(&east), north - n * n.dot(&north));
                let (e, u) = (e.normalize(), n.cross(&e.normalize()) * u.norm().signum());
                let mut at = |d: Vec3| {
                    let p = (n + d * (step / radius)).normalize();
                    planet.view(p, step, &mut memo).unwrap()
                };
                let (o, p, q) = (at(Vec3::zeros()), at(e), at(u));
                let (sx, sy) = (
                    (p.height_m - o.height_m) / step,
                    (q.height_m - o.height_m) / step,
                );
                let normal = (n - e * sx - u * sy).normalize();
                out.push((
                    y,
                    x,
                    Some((
                        0.96 * normal.dot(&sun).max(0.) + 0.04 * normal.dot(&up).max(0.),
                        colour(&o.soil),
                    )),
                ));
            }
        }
        out
    };
    let work = std::thread::available_parallelism().map_or(1, |n| n.get());
    let mut all: Vec<_> = std::thread::scope(|s| {
        let rows = &rows;
        let jobs: Vec<_> = (0..work).map(|w| s.spawn(move || rows(w, work))).collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap()).collect()
    });
    all.sort_by_key(|p| (p.0, p.1));
    all.into_iter().map(|p| p.2).collect()
}

fn main() {
    let args: Vec<_> = std::env::args().collect();
    let made = Settings::read(&std::fs::read(&args[1]).unwrap())
        .and_then(|s| s.make())
        .unwrap();
    let body = made.bodies.iter().find(|b| b.name == args[2]).unwrap();
    let definition = made.ground(body).unwrap();
    println!("{definition:#?}");
    let place = args.get(4).map_or(vec![12., 30.], |a| {
        a.split(',').map(|v| v.parse::<f64>().unwrap()).collect()
    });
    let ((z, r), (s, c)) = (
        place[0].to_radians().sin_cos(),
        place[1].to_radians().sin_cos(),
    );
    let up = Vec3::new(r * c, r * s, z);
    let planet = definition.build().unwrap();
    let wide = 2.05 * planet.definition().radius_m;
    let start = std::time::Instant::now();
    let widths = args
        .get(5)
        .map_or(vec![wide, 150e3f64.min(0.6 * wide), 20e3, 3e3], |km| {
            vec![1e3 * km.parse::<f64>().unwrap()]
        });
    let views: Vec<_> = widths.iter().map(|&w| window(&planet, up, w)).collect();
    let each = start.elapsed().as_secs_f64() / (3 * views.len() * SIDE * SIDE) as f64;
    println!("{:.1} µs for each height, all cores", 1e6 * each);
    let mut out = format!("P6 {} {SIDE} 255\n", views.len() * SIDE).into_bytes();
    for y in 0..SIDE {
        for view in &views {
            for pixel in &view[y * SIDE..(y + 1) * SIDE] {
                let (light, tone) = pixel.unwrap_or_default();
                out.extend(tone.map(|t| (255. * (1.2 * light * t).min(1.).sqrt()) as u8));
            }
        }
    }
    std::fs::write(&args[3], out).unwrap();
}
