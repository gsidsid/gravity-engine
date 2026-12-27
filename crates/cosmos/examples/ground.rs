//! Draws the ground of one body from above, lit from the left: the whole
//! body, 150 km, 20 km and 3 km wide.
//!   cargo run --release -p gravity-cosmos --example ground -- examples/systems/sol.json Moon OUT.ppm [LAT,LON [KM]]
//! With a width in kilometres it draws that one window instead of four. `BARE`
//! in the environment takes the clouds and the haze away.
use gravity_cosmos::factory::Settings;
use gravity_environment::planet::{Biome, Memo, Planet};
use gravity_spatial::Vec3;

const SIDE: usize = 480;

/// How dark it is where the sun stands at this sine.
fn night(sun: f64) -> f64 {
    ((0.08 - sun) / 0.2).clamp(0., 1.)
}

/// Light and colour of the ground for one window, `None` beside the body.
fn window(planet: &Planet, up: Vec3, wide_m: f64) -> Vec<Option<[f64; 3]>> {
    let radius = planet.definition().radius_m;
    let east = Vec3::z().cross(&up).normalize();
    let north = up.cross(&east);
    let step = wide_m / SIDE as f64;
    let veil = (planet.definition().veil.clone()).filter(|_| std::env::var("BARE").is_err());
    let veil = veil.as_ref();
    let facing = planet.definition().facing.is_some();
    let sun = if facing {
        Vec3::x()
    } else {
        (up * 0.45 - east + north * 0.35).normalize()
    };
    let rows = |from: usize, by: usize| {
        let mut memo = Memo::default();
        let mut out = vec![];
        for y in (from..SIDE).step_by(by) {
            for x in 0..SIDE {
                let a = (x as f64 + 0.5) * step - 0.5 * wide_m;
                let b = 0.5 * wide_m - (y as f64 + 0.5) * step;
                let left = radius * radius - a * a - b * b;
                if left <= 0. {
                    // Light that only grazes the air.
                    let glow = veil.map(|veil| {
                        let n = (east * a + north * b).normalize();
                        let far = (a * a + b * b).sqrt() - radius;
                        let thin = (-far / (0.012 * radius)).exp();
                        let sun = n.dot(&sun).max(0.);
                        let hazy = veil.hazy(n);
                        let lit = veil.over([0.; 3], [0.02, sun], |_| 0., [0., hazy]);
                        let line = veil.haze.and_then(|h| h.aloft).map_or([0.; 3], |a| {
                            // Heights shrink with the world, but for the eye not as far.
                            let off = far / radius - 0.02 - 0.12 * a.height_m / radius;
                            let k = a.shine * 0.8 * (-(off / 0.0035).powi(2)).exp() * sun.sqrt();
                            a.hue.map(|v| v * k)
                        });
                        let own = veil.aurora(n).map(|v| 2.5 * v * thin * night(sun));
                        std::array::from_fn(|c| thin * sun * lit[c] + line[c] + own[c])
                    });
                    out.push((y, x, glow));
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
                let mut light = 0.96 * normal.dot(&sun).max(0.) + 0.04 * normal.dot(&up).max(0.);
                let mut tone = o.soil.light();
                if o.biome == Biome::Ocean {
                    // The waves of a wind spread the picture of the sun: Cox
                    // and Munk, 1954. The wind is not the same everywhere.
                    let half = (sun + up).normalize().dot(&n).max(0.1);
                    let wave = |k: f64, a: f64| {
                        (k * n.x + a).sin() * (k * n.y - a).cos() * (k * n.z).sin()
                    };
                    let gusts = 1. + 0.9 * wave(6., 1.) + 0.6 * wave(17., 2.) + 0.4 * wave(41., 3.);
                    let wind =
                        planet.definition().climate.gust_m_s.clamp(1., 15.) * gusts.max(0.15);
                    let steep = 0.003 + 0.0051 * wind;
                    let away = (1. / (half * half) - 1.) / steep;
                    tone = tone.map(|c| c + (0.0045 / steep).min(0.6) * (-away).exp());
                }
                let mut own = [0.; 3];
                if o.soil.heat > 0. && planet.definition().landform.is_some() {
                    // Red where it is cool, yellow where it is fresh.
                    let k = o.soil.heat;
                    own = [1.5 * k * k, 0.55 * k.powi(4), 0.1 * k.powi(8)];
                }
                if let Some(veil) = veil {
                    // Slopes show less through thick air, which lights them from
                    // all sides.
                    let day = 0.96 * n.dot(&sun).max(0.) + 0.04 * n.dot(&up).max(0.);
                    let k = if day > 0.02 {
                        (light / day).min(2.)
                    } else {
                        1.
                    };
                    let ground = tone.map(|c| c * k);
                    let ways = [n.dot(&up), n.dot(&sun)];
                    let seed = planet.definition().seed;
                    let murk = [veil.dusty(seed, n), veil.hazy(n)];
                    let clouds: Vec<f64> = (0..veil.decks.len())
                        .map(|i| veil.cloudy(seed, n, i))
                        .collect();
                    tone = veil.over(ground, ways, |i| clouds[i], murk);
                    // What shines below shows as far as light gets up.
                    let up = |v: f64| veil.over([v; 3], [ways[0], 0.5], |i| clouds[i], murk);
                    let (none, all) = (up(0.), up(1.));
                    let (ring, shine) = (veil.aurora(n), veil.shine(n));
                    own = std::array::from_fn(|c| {
                        own[c] * (all[c] - none[c]).clamp(0., 1.)
                            + ring[c] * night(n.dot(&sun))
                            + shine[c] * (0.5 + 0.5 * ways[0])
                    });
                    light = day;
                }
                // Starlight, so that the night side is not quite black.
                let light = light + 0.025 * n.dot(&up).max(0.);
                out.push((
                    y,
                    x,
                    Some(std::array::from_fn(|c| light * tone[c] + own[c])),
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
    // Exposed for the body, as a camera is.
    let pale = (planet.definition().landform)
        .and_then(|l| l.impacts?.history)
        .map_or(0.5, |h| h.pale);
    let mut exposure = 1. / (0.15 + pale);
    if planet.definition().veil.is_some() {
        let mut all: Vec<f64> = (views.iter().flatten().flatten())
            .map(|v| v[1].max(v[0]))
            .collect();
        all.sort_by(f64::total_cmp);
        exposure = 0.85 / all[all.len() * 97 / 100].max(0.02);
    }
    let mut out = format!("P6 {} {SIDE} 255\n", views.len() * SIDE).into_bytes();
    for y in 0..SIDE {
        for view in &views {
            for pixel in &view[y * SIDE..(y + 1) * SIDE] {
                let shown = pixel.unwrap_or_default().map(|v| exposure * v);
                // Too bright for the picture is paler, not of another colour.
                let most = shown.iter().fold(1f64, |a, b| a.max(*b));
                let k = most.powf(-0.8);
                out.extend(shown.map(|t| (255. * (k * t).min(1.).sqrt()) as u8));
            }
        }
    }
    std::fs::write(&args[3], out).unwrap();
}
