// view OUT.ppm W H VIEW [seed]: picture of the solid rock, for judging against photos.
#[path = "../src/planet/bedrock.rs"]
#[allow(dead_code)]
mod bedrock;
#[path = "../src/planet/rubble.rs"]
#[allow(dead_code)]
mod rubble;
use bedrock::*;
use std::io::Write;
fn add(a: P, b: P, t: f64) -> P {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
fn march(c: &Cliff, o: P, d: P, t0: f64, far: f64, px: f64, steps: usize) -> Option<(f64, Found)> {
    let mut t = t0;
    let mut last = None;
    for _ in 0..steps {
        let f = c.solid(add(o, d, t), (px * t).max(0.002));
        last = Some((t, f));
        if f.field < (px * t * 0.6).max(0.0007) {
            return Some((t, f));
        }
        t += f.distance.max(px * t * 0.4) * 0.8;
        if t > far {
            return None;
        }
    }
    // Still creeping along a surface: not free, or light leaks into cracks.
    last
}
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h): (usize, usize) = (a[2].parse().unwrap(), a[3].parse().unwrap());
    let seed: u64 = a.get(5).map_or(7, |s| s.parse().unwrap());
    // Layered: massive sandstone, thin limestone, weak shale.
    let rocks = [
        Rock {
            bed_m: 7.5,
            crack_m: 8.,
            hard: 1.,
            grain_m: 0.035,
            dissolves: 0.15,
        },
        Rock {
            bed_m: 1.3,
            crack_m: 1.9,
            hard: 0.85,
            grain_m: 0.03,
            dissolves: 0.6,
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
            dissolves: 0.3,
        },
    ];
    let tone = [
        [0.50, 0.33, 0.21],
        [0.47, 0.42, 0.34],
        [0.27, 0.22, 0.19],
        [0.56, 0.41, 0.28],
    ];
    let pile = [rocks[0], rocks[3], rocks[0], rocks[1], rocks[2], rocks[3]];
    let c = Cliff::new(
        child(0x67656e, seed as i64),
        Column {
            seed: child(0x67656e, 1000 + seed as i64),
            rocks: &pile,
        },
        900.,
        320.,
        0.68,
        95.,
    );
    let kind_of = |n: usize| {
        let bed = c.units[n].rock.bed_m;
        rocks.iter().position(|r| r.bed_m == bed).unwrap_or(0)
    };
    let (eye, look, fov): (P, P, f64) = match a[4].as_str() {
        "far" => ([-470., 60., 560.], [40., 135., -20.], 0.72),
        "mid" => ([-20., 128., 235.], [15., 150., 0.], 0.6),
        "foot" => {
            let z = 215.;
            (
                [5., c.debris(5., z) + 1.8, z],
                [-25., c.debris(5., z) + 22., 100.],
                0.95,
            )
        }
        "stones" => {
            let z = 190.;
            (
                [40., c.debris(40., z) + 1.7, z],
                [36., c.debris(37., z - 9.) + 0.2, z - 9.],
                0.85,
            )
        }
        _ => ([0., 160., 60.], [10., 160., 0.], 0.5),
    };
    let fw = unit(add(look, eye, -1.));
    let rt = unit(cross(fw, [0., 1., 0.]));
    let up = cross(rt, fw);
    // Close to the wall: walk in along the view until it is a few metres off.
    let eye = if a[4] == "near" {
        let t = march(&c, eye, fw, 0., 400., 0.002, 900).map_or(40., |x| x.0);
        add(eye, fw, t - 5.)
    } else {
        eye
    };
    let sun = unit([0.78, 0.5, 0.42]);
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
            let sky = |d: P| {
                let t = 1. - d[1].max(0.);
                let q = t * t * t;
                [
                    lerp(0.20, 0.62, q),
                    lerp(0.36, 0.72, q),
                    lerp(0.72, 0.84, q),
                ]
            };
            let mut col = sky(d);
            if let Some((t, f)) = march(&c, eye, d, 0.02, 6000., px, 1200) {
                let p = add(eye, d, t);
                let e = (px * t).max(0.0015);
                let g =
                    |v: P, e: f64| c.solid(add(p, v, e), e).field - c.solid(add(p, v, -e), e).field;
                let n = unit([g([1., 0., 0.], e), g([0., 1., 0.], e), g([0., 0., 1.], e)]);
                let broad = (e * 12.).max(0.12);
                let nb = unit([
                    g([1., 0., 0.], broad),
                    g([0., 1., 0.], broad),
                    g([0., 0., 1.], broad),
                ]);
                // Colour comes from the rock itself: its layer, its block, its grain.
                let u = f.unit;
                // Layers grade into each other over a few beds.
                let shift = 5. * noise(child(c.key, 90), [p[0] / 25., p[1] / 3., p[2] / 25.])
                    + 2.5 * noise(child(c.key, 91), [p[0] / 5., p[1] / 0.7, p[2] / 5.]);
                let base = if f.kind == 0 {
                    let mut m = [0.; 3];
                    for (o, w) in [(-3., 0.25), (0., 0.5), (3., 0.25)] {
                        let q = tone[kind_of(c.unit_at(p[1] + shift + o))];
                        for i in 0..3 {
                            m[i] += w * q[i]
                        }
                    }
                    m
                } else {
                    tone[kind_of(u.min(c.units.len() - 1))]
                };
                let bed = draw(child(f.key, 1), 0);
                let layer =
                    1.3 * noise(
                        child(c.key, 80),
                        [p[0] / 260., (p[1] + shift * 0.2) / 1.7, p[2] / 260.],
                    ) + 0.7 * noise(child(c.key, 81), [p[0] / 90., p[1] / 5.5, p[2] / 90.]);
                let grain = rough(child(c.key, 82), p, 0.35, e, 0.72);
                let mut v = 1.
                    + 0.22 * (bed - 0.5)
                    + 0.24 * layer * (f.kind == 0) as u8 as f64
                    + 0.2 * grain;
                let mut r = [base[0] * v, base[1] * v, base[2] * v];
                // Dark varnish runs down below ledges, fresh scars are pale.
                if f.kind == 0 {
                    let run = rough(
                        child(c.key, 83),
                        [p[0] / 1., p[1] / 26., p[2] / 1.],
                        7.,
                        e.max(0.05),
                        0.6,
                    );
                    let old = noise(child(c.key, 84), [p[0] / 37., p[1] / 29., p[2] / 37.]);
                    let q = rise(run + 0.8 * old, 0.05, 0.75) * 0.62;
                    for i in 0..3 {
                        r[i] = lerp(r[i], [0.115, 0.095, 0.085][i], q)
                    }
                    let fresh = rise(old + 0.5 * (bed - 0.5), -0.3, -0.62) * 0.4;
                    for i in 0..3 {
                        r[i] = lerp(r[i], [0.64, 0.47, 0.33][i], fresh)
                    }
                } else if f.kind == 1 {
                    let mut v = v * (1. + 0.5 * rough(child(c.key, 95), p, 9., e, 0.8)).max(0.4);
                    v *= c.rubble.hidden(&c, p[0], p[2], e).1;
                    r = [0.33 * v, 0.255 * v, 0.185 * v]
                } else {
                    let s = rubble::skin(f.key, &c.units[f.unit].rock, p, e);
                    let dust =
                        rise(p[1] - c.debris(p[0], p[2]), 0.5, 0.) * rise(nb[1], 0.2, 0.9) * 0.45;
                    for i in 0..3 {
                        let fresh = lerp(base[i] * s.tone, [0.60, 0.50, 0.40][i], s.fresh * 0.35);
                        let rust = lerp(fresh, [0.30, 0.165, 0.09][i] * s.tone, s.rust * 0.45);
                        r[i] = lerp(rust, [0.33, 0.255, 0.185][i], dust);
                    }
                }
                // Crusts of lichen: sharp rims, only on old faces that see the sky.
                let l = noise(child(c.key, 85), [p[0] / 0.11, p[1] / 0.11, p[2] / 0.11])
                    + 0.6 * noise(child(c.key, 86), [p[0] / 0.03, p[1] / 0.03, p[2] / 0.03]);
                let place =
                    noise(child(c.key, 87), [p[0] / 1.7, p[1] / 1.7, p[2] / 1.7]) + nb[1] * 0.5;
                if f.kind != 1 {
                    let q = rise(l + place, 0.95, 1.05) * 0.55;
                    for i in 0..3 {
                        r[i] = lerp(r[i], [0.40, 0.41, 0.34][i], q)
                    }
                }
                v = 0.;
                let mut open = 0.;
                for (i, r) in [0.12, 0.5, 2., 8.].iter().enumerate() {
                    let r = r * (1f64).max(e * 6.);
                    open += (c.solid(add(p, nb, r), e.max(r * 0.05)).field
                        / (r * if f.kind == 0 { 1. } else { 0.55 }))
                    .clamp(0., 1.)
                        * [0.2, 0.25, 0.3, 0.25][i];
                }
                let nl = dot(n, sun);
                if nl > 0.
                    && march(
                        &c,
                        add(p, nb, e * 3. + 0.004),
                        sun,
                        e * 2.,
                        400.,
                        px * 0.25,
                        90,
                    )
                    .is_none()
                {
                    v = nl
                }
                let amb = open * (0.62 + 0.38 * n[1]) * 0.95;
                let warm = open * (0.5 - 0.5 * n[1]) * 0.34 + 0.06;
                let haze = 1. - 1. / (1. + t / 5200.);
                for (i, x) in col.iter_mut().enumerate() {
                    *x = lerp(
                        r[i] * (v * [3.1, 2.8, 2.35][i]
                            + amb * [0.42, 0.56, 0.8][i]
                            + warm * [1., 0.8, 0.6][i]),
                        [0.55, 0.64, 0.76][i],
                        haze,
                    )
                }
            }
            for x in col {
                let x = x * 0.42;
                let m = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
                out.push((m.clamp(0., 1.).powf(1. / 2.2) * 255.) as u8)
            }
        }
        out
    };
    // JOBS=1 keeps to one core. By default every core draws rows.
    let jobs = std::env::var("JOBS")
        .ok()
        .and_then(|j| j.parse().ok())
        .unwrap_or_else(|| std::thread::available_parallelism().map_or(1, |n| n.get()));
    let next = std::sync::atomic::AtomicUsize::new(0);
    let done = std::sync::Mutex::new(vec![vec![]; h]);
    std::thread::scope(|s| {
        for _ in 0..jobs {
            s.spawn(|| {
                loop {
                    let y = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if y >= h {
                        break;
                    }
                    let line = row(y);
                    done.lock().unwrap()[y] = line;
                }
            });
        }
    });
    let out = done.into_inner().unwrap().concat();
    let mut f = std::fs::File::create(&a[1]).unwrap();
    write!(f, "P6\n{} {}\n255\n", w, h).unwrap();
    f.write_all(&out).unwrap();
}
