// rubble_view OUT.ppm W H VIEW [SEED]: loose rock by itself, for judging against photos.
// VIEW: kinds (single stones), hand (75 cm away), knee, slope, far
#[path = "../src/planet/bedrock.rs"]
#[allow(dead_code)]
mod bedrock;
#[path = "../src/planet/rubble.rs"]
#[allow(dead_code)]
mod rubble;
use bedrock::*;
use rubble::*;
use std::cell::{Cell, RefCell};
use std::io::Write;

/// A cone of debris below a wall at -z, running out onto a plain.
struct Slope {
    key: Key,
    bare: bool,
}
impl Lie for Slope {
    fn height(&self, x: f64, z: f64) -> f64 {
        if self.bare {
            return 0.;
        }
        let k = self.key;
        let wave = 2.2 * noise(child(k, 1), [x / 31., 0., z / 60.])
            + 0.5 * noise(child(k, 2), [x / 8., 0., z / 13.]);
        let run = -z;
        let cone = 0.7 * run;
        // The cone eases into the plain.
        let h = (12. - cone.abs()).max(0.);
        cone.max(0.) + h * h * 0.25 / 12. + wave
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let h = |a: f64, b: f64| self.height(x + a, z + b);
        let (e, r) = (0.6, 7.);
        let mid = h(0., 0.);
        let round = (h(-r, 0.) + h(r, 0.)) * 0.5 - mid;
        Ground {
            height: mid,
            normal: unit([h(-e, 0.) - h(e, 0.), 2. * e, h(0., -e) - h(0., e)]),
            crest: (-round).clamp(-1., 1.),
            face: rise(-z, 15., 70.),
            loose: if self.bare {
                0.
            } else {
                lerp(0.3, 1., rise(-z, -14., 14.))
            },
        }
    }
}
/// Grit of mixed rock: each grain has its own colour.
fn fold_mix(key: Key, p: P, e: f64) -> f64 {
    let mut sum = 0.;
    for (i, &s) in [0.034, 0.015, 0.007].iter().enumerate() {
        let c = (0..3).fold(child(key, 90 + i as i64), |k, a| {
            child(
                k,
                ((p[a] + 0.4 * p[(a + 1) % 3] - 0.3 * p[(a + 2) % 3]) / s).floor() as i64,
            )
        });
        sum += 0.35 * (draw(c, 9) - 0.5) * (1. - 2. * e / s).clamp(0., 1.);
    }
    sum
}
fn add(a: P, b: P, t: f64) -> P {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
thread_local! { static NEST: RefCell<Nest> = Default::default(); static ASKED: Cell<u64> = const { Cell::new(0) } }

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h): (usize, usize) = (a[2].parse().unwrap(), a[3].parse().unwrap());
    let key = child(0x72756262, a.get(5).map_or(7, |s| s.parse().unwrap()));
    let rocks = [
        Rock {
            bed_m: 7.5,
            crack_m: 8.,
            hard: 1.,
            grain_m: 0.035,
            dissolves: 0.1,
        },
        Rock {
            bed_m: 1.3,
            crack_m: 1.9,
            hard: 0.85,
            grain_m: 0.03,
            dissolves: 0.5,
        },
        Rock {
            bed_m: 0.35,
            crack_m: 0.6,
            hard: 0.15,
            grain_m: 0.02,
            dissolves: 0.,
        },
        Rock {
            bed_m: 3.2,
            crack_m: 3.6,
            hard: 0.95,
            grain_m: 0.04,
            dissolves: 0.2,
        },
    ];
    let tone = [
        [0.42, 0.33, 0.25],
        [0.355, 0.335, 0.30],
        [0.23, 0.215, 0.20],
        [0.46, 0.37, 0.28],
    ];
    let view = a[4].as_str();
    let kinds = view == "kinds";
    let lie = Slope { key, bare: kinds };
    let field = Rubble::new(child(key, 9), &rocks, 14.);
    let alone: Vec<Stone> = if kinds {
        (0..15)
            .map(|i| {
                let (x, z) = ((i % 5) as f64 * 1.15 - 2.3, (i / 5) as f64 * 1.15 - 1.15);
                Stone::new(
                    child(key, 50 + i),
                    i as usize % 4,
                    &rocks[i as usize % 4],
                    0.48,
                    Rest {
                        foot: [x, 0., z],
                        flat: [0., 1., 0.],
                        sunk: 0.06,
                        travel: 0.1,
                    },
                )
            })
            .collect()
    } else {
        vec![]
    };
    let on = |x: f64, z: f64, up: f64| [x, lie.height(x, z) + up, z];
    let (eye, look, fov): (P, P, f64) = match view {
        "kinds" => ([0., 3.6, 4.2], [0., 0.05, 0.15], 0.62),
        "hand" => (on(3., -20., 0.75), on(3.05, -20.9, 0.05), 0.75),
        "knee" => (on(0., -14., 1.7), on(0.4, -19., 0.3), 0.8),
        "far" => (on(0., 95., 9.), on(0., -40., 0.), 0.75),
        _ => (on(0., 16., 1.8), on(0., -12., 2.), 0.9),
    };
    let solid = |p: P, fine: f64| -> Hit {
        ASKED.with(|c| c.set(c.get() + 1));
        let mut best = NEST.with(|n| field.near(&mut n.borrow_mut(), &lie, p, fine));
        for s in &alone {
            let d = s.distance(p, fine);
            if d < best.distance {
                best = Hit {
                    distance: d,
                    field: d,
                    kind: Kind::Stone,
                    key: s.key,
                    rock: s.rock,
                    inside: p,
                    half: s.half,
                    axes: s.axes(),
                }
            }
        }
        best
    };
    let march = |o: P, d: P, t0: f64, far: f64, px: f64, steps: usize| -> Option<(f64, Hit)> {
        let (mut t, mut near) = (t0, None);
        for _ in 0..steps {
            let f = solid(add(o, d, t), (px * t).max(0.0008));
            if f.distance < (px * t * 0.5).max(0.0004) {
                return Some((t, f));
            }
            near = if f.distance < px * t * 6. {
                Some((t, f))
            } else {
                None
            };
            t += f.distance;
            if t > far {
                return None;
            }
        }
        near
    };
    let fw = unit(add(look, eye, -1.));
    let rt = unit(cross(fw, [0., 1., 0.]));
    let up = cross(rt, fw);
    let sun = unit([-0.62, 0.62, 0.42]);
    let s = (fov * 0.5).tan();
    let px = 2. * s / h as f64;
    let row = |y: usize| {
        let mut out = Vec::with_capacity(w * 3);
        for x in 0..w {
            let d = unit(add(
                add(
                    fw,
                    rt,
                    ((x as f64 + 0.5) / w as f64 * 2. - 1.) * s * w as f64 / h as f64,
                ),
                up,
                (1. - (y as f64 + 0.5) / h as f64 * 2.) * s,
            ));
            let q = (1. - d[1].max(0.)) * (1. - d[1].max(0.));
            let mut col = [
                lerp(0.20, 0.62, q),
                lerp(0.36, 0.72, q),
                lerp(0.72, 0.84, q),
            ];
            if let Some((t, f)) = march(eye, d, 0.02, 600., px, 1200) {
                let p = add(eye, d, t);
                let e = (px * t).max(0.0008);
                let slope = |e: f64, fine: f64| {
                    let mut n = [0.; 3];
                    for v in [[1., -1., -1.], [-1., -1., 1.], [-1., 1., -1.], [1., 1., 1.]] {
                        let g = solid(add(p, v, e), fine).distance;
                        for i in 0..3 {
                            n[i] += v[i] * g
                        }
                    }
                    unit(n)
                };
                let n = slope(e * 0.6, e);
                let broad = slope((e * 6.).max(0.02), e * 4.);
                let height = p[1] - lie.height(p[0], p[2]);
                let earth = {
                    let g = rough(child(key, 82), p, 0.6, e, 0.7);
                    let m = noise(child(key, 83), [p[0] / 5., 0., p[2] / 5.]);
                    let c = fold_mix(key, p, e);
                    [
                        0.255 * (1. + 0.3 * g + 0.1 * m + c),
                        0.21 * (1. + 0.3 * g + 0.08 * m + c),
                        0.165 * (1. + 0.28 * g + c),
                    ]
                };
                let r: P = if f.kind == Kind::Soil {
                    let (c, v) = field.hidden(&lie, p[0], p[2], e);
                    std::array::from_fn(|i| lerp(earth[i], [0.33, 0.28, 0.225][i], c) * v)
                } else {
                    let base = tone[f.rock];
                    let s = skin(f.key, &rocks[f.rock], f.inside, e);
                    let dust = rise(height, 0.4, 0.) * rise(broad[1], 0.1, 0.95) * 0.4;
                    std::array::from_fn(|i| {
                        let mut c = lerp(base[i] * s.tone, [0.55, 0.47, 0.38][i], s.fresh * 0.4);
                        c = lerp(c, [0.27, 0.155, 0.09][i] * s.tone, s.rust * 0.4);
                        lerp(c, earth[i], dust)
                    })
                };
                let mut open = 0.;
                for (i, r) in [0.015, 0.07, 0.3, 1.2].iter().enumerate() {
                    let r = r * (1f64).max(e * 40.);
                    open += (solid(add(p, broad, r), e.max(r * 0.04)).distance / (0.75 * r))
                        .clamp(0., 1.)
                        * [0.2, 0.25, 0.3, 0.25][i];
                }
                let nl = dot(n, sun).max(0.);
                let lit = if nl > 0.
                    && march(add(p, broad, e * 1.5), sun, e, 60., px * 0.5, 80).is_none()
                {
                    nl
                } else {
                    0.
                };
                let amb = open * (0.6 + 0.4 * n[1]);
                let warm = open * (0.5 - 0.5 * n[1]) * 0.3 + 0.02;
                let haze = 1. - 1. / (1. + t / 5200.);
                for i in 0..3 {
                    col[i] = lerp(
                        r[i] * (lit * [3.3, 2.95, 2.45][i]
                            + amb * [0.42, 0.55, 0.78][i]
                            + warm * [1., 0.8, 0.6][i]),
                        [0.55, 0.64, 0.76][i],
                        haze,
                    )
                }
            }
            for c in col {
                let x = c * 0.55;
                let m = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
                out.push((m.clamp(0., 1.).powf(1. / 2.2) * 255.) as u8)
            }
        }
        out
    };
    let start = std::time::Instant::now();
    let jobs = std::env::var("JOBS")
        .ok()
        .and_then(|j| j.parse().ok())
        .unwrap_or_else(|| std::thread::available_parallelism().map_or(1, |n| n.get()));
    let next = std::sync::atomic::AtomicUsize::new(0);
    let done = std::sync::Mutex::new((vec![vec![]; h], 0u64));
    std::thread::scope(|s| {
        for _ in 0..jobs {
            s.spawn(|| {
                loop {
                    let y = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if y >= h {
                        let n = ASKED.with(|c| c.get());
                        done.lock().unwrap().1 += n;
                        break;
                    }
                    let line = row(y);
                    done.lock().unwrap().0[y] = line;
                }
            });
        }
    });
    let (rows, asked) = done.into_inner().unwrap();
    let cpu = start.elapsed().as_secs_f64() * jobs as f64;
    println!(
        "{view}: {:.1} queries a pixel, {:.0} ns each, {:.1} s of CPU",
        asked as f64 / (w * h) as f64,
        cpu * 1e9 / asked as f64,
        cpu
    );
    let mut f = std::fs::File::create(&a[1]).unwrap();
    write!(f, "P6\n{} {}\n255\n", w, h).unwrap();
    f.write_all(&rows.concat()).unwrap();
}
