//! Draws a planet without ground, with its rings, lit from the left.
//!   cargo run --release -p gravity-cosmos --example giants -- examples/systems/sol.json Jupiter OUT.ppm [SIDE]
//! The first argument may be `seed:N` for a generated system. Without a name it
//! lists the planets that can be drawn.
use gravity_cosmos::factory::{Body, Settings, Wish};
use gravity_environment::giant::Giant;

type V = [f64; 3];
fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn unit(a: V) -> V {
    let k = 1. / dot(a, a).sqrt();
    a.map(|v| v * k)
}

/// How much light rings stop at a distance in radii. Gaps lie where moons pull
/// in step.
fn cover(body: &Body, r: f64) -> f64 {
    let Some(ring) = body.rings.filter(|g| (g.inner..g.outer).contains(&r)) else {
        return 0.;
    };
    let t = (r - ring.inner) / (ring.outer - ring.inner);
    let wave = |k: f64, by: f64| 0.5 + 0.5 * (k * t + by).sin() * (1.7 * k * t + 2. * by).cos();
    let fine = 0.45 + 0.35 * wave(23., f64::from(body.id)) + 0.3 * wave(97., 1.3);
    let gap = if (t - 0.7).abs() < 0.018 { 0.05 } else { 1. };
    let inside = (t / 0.25).min(1.) * ((1. - t) / 0.02).min(1.);
    (ring.cover * fine * gap * inside).min(1.)
}

fn draw(body: &Body, giant: &Giant, side: usize) -> Vec<u8> {
    // Seen from a little above the equator, the north tilted to the right.
    let (high, roll) = (0.3_f64, 0.12_f64);
    let to = [high.cos(), 0., high.sin()];
    let right = [0., 1., 0.];
    let over = [-high.sin(), 0., high.cos()];
    let sun = unit([0.8, -0.55, 0.25]);
    let turn = std::f64::consts::TAU / body.spin_s;
    // The spin pushes the middle out.
    let flat = 1. - 0.6 * (turn * turn * body.radius_m / body.gravity_m_s2).min(0.4);
    let reach = body
        .rings
        .filter(|r| r.cover > 0.01)
        .map_or(1.04, |r| r.outer * 1.03);
    let mut out = vec![];
    for y in 0..side {
        for x in 0..side {
            let mut sum = [0.; 3];
            for part in 0..4 {
                let at = |v: usize, k: usize| {
                    ((v as f64 + 0.25 + 0.5 * k as f64) / side as f64 * 2. - 1.) * reach
                };
                let (a, b) = (at(x, part % 2), -at(y, part / 2));
                let (a, b) = (
                    a * roll.cos() - b * roll.sin(),
                    a * roll.sin() + b * roll.cos(),
                );
                let from: V = std::array::from_fn(|c| right[c] * a + over[c] * b + to[c] * 10.);
                let ray = to.map(|v| -v);
                // A ball in space squeezed along the axis.
                let s = |v: V| [v[0], v[1], v[2] / flat];
                let (o, d) = (s(from), s(ray));
                let (aa, bb, cc) = (dot(d, d), dot(o, d), dot(o, o) - 1.);
                let under = bb * bb - aa * cc;
                let hit = (under > 0.).then(|| (-bb - under.sqrt()) / aa);
                let mut light = [0.; 3];
                if let Some(t) = hit {
                    let p: V = std::array::from_fn(|c| from[c] + ray[c] * t);
                    let q = s(p);
                    let n = unit([q[0], q[1], q[2] / flat]);
                    // Longitude turned so that the picture shows a good side, or
                    // the day side of a locked one.
                    let up = unit(q);
                    let day = dot(n, sun);
                    let k = p[2] / sun[2];
                    let on = [p[0] - sun[0] * k, p[1] - sun[1] * k];
                    let shade = if k < 0. {
                        cover(body, (on[0] * on[0] + on[1] * on[1]).sqrt())
                    } else {
                        0.
                    };
                    let edge = dot(n, to).max(0.);
                    let lit = day.max(0.).powf(0.8) * edge.powf(0.18) * (1. - 0.9 * shade);
                    let (sin, cos) = 0.86_f64.sin_cos();
                    let locked = [up[0] * cos - up[1] * sin, up[0] * sin + up[1] * cos, up[2]];
                    let up = match giant.great {
                        _ if giant.carried > 0. => locked,
                        Some(g) => {
                            let (sin, cos) = (g.longitude + 0.2).sin_cos();
                            [up[0] * cos - up[1] * sin, up[0] * sin + up[1] * cos, up[2]]
                        }
                        None => up,
                    };
                    let (colour, glow) = (giant.colour(up), giant.glow(up));
                    light = std::array::from_fn(|c| 1.25 * colour[c] * lit + glow[c]);
                }
                // The plane of the rings.
                let t = -from[2] / ray[2];
                let p = [from[0] + ray[0] * t, from[1] + ray[1] * t];
                let r = (p[0] * p[0] + p[1] * p[1]).sqrt();
                let stop = cover(body, r);
                if stop > 0. && hit.is_none_or(|h| t < h) {
                    let along = p[0] * sun[0] + p[1] * sun[1];
                    let beside = r * r - along * along;
                    let dark = along < 0. && beside < 1.;
                    let ice = body.rings.map_or(0., |r| r.ice);
                    let tint = [0.8, 0.72, 0.6].map(|v| v * (0.12 + 0.88 * ice));
                    let lit = if dark { 0.02 } else { 0.95 };
                    for c in 0..3 {
                        light[c] = light[c] * (1. - stop) + tint[c] * lit * stop;
                    }
                }
                for c in 0..3 {
                    sum[c] += light[c] / 4.;
                }
            }
            for v in sum {
                let v: f64 = v.min(1.);
                let v = if v < 0.003_130_8 {
                    12.92 * v
                } else {
                    1.055 * v.powf(1. / 2.4) - 0.055
                };
                out.push((v * 255. + 0.5) as u8);
            }
        }
    }
    out
}

fn main() -> Result<(), String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let from = args.first().ok_or("which system?")?;
    let settings = match from.strip_prefix("seed:") {
        Some(seed) => Settings::generate(
            &format!("S{seed}"),
            seed.parse().map_err(|_| "not a seed")?,
            Wish::default(),
        )?,
        None => Settings::read(&std::fs::read(from).map_err(|e| e.to_string())?)?,
    };
    let made = settings.make()?;
    let Some(name) = args.get(1) else {
        for b in made.bodies.iter().filter(|b| !b.kind.has_ground()) {
            let g = made.giant(b)?;
            println!(
                "{}|{:?} {:.0} K, {:.0} Earths, {:.0} h|bands {:.0} veil {:.2} contrast {:.2} stir {:.2}",
                b.name,
                b.kind,
                g.day_k,
                b.mass_kg / 5.972e24,
                b.spin_s / 3600.,
                g.bands,
                g.veil,
                g.contrast,
                g.stir
            );
        }
        return Ok(());
    };
    let body = made.bodies.iter().find(|b| b.name == *name);
    let body = body.ok_or_else(|| format!("no {name}"))?;
    let side = args.get(3).and_then(|s| s.parse().ok()).unwrap_or(480);
    let mut file = format!("P6 {side} {side} 255\n").into_bytes();
    file.extend(draw(body, &made.giant(body)?, side));
    std::fs::write(args.get(2).ok_or("where to?")?, file).map_err(|e| e.to_string())
}
