// crag_view OUT.ppm W H VIEW [seed]: broken rock, soil and loose stones on a generated mountain.
// VIEW is mount, wall, ledge or near. Layers, cracks and stones are the same functions for all.
#[path = "bedrock.rs"]
#[allow(dead_code)]
mod bedrock;
#[path = "landform/mod.rs"]
#[allow(dead_code)]
mod landform;
#[path = "rubble.rs"]
#[allow(dead_code)]
mod rubble;
use bedrock::*;
use landform::{Land, Memo, Shape};
use std::io::Write;
fn add(a: P, b: P, t: f64) -> P {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
const RADIUS: f64 = 6_371_000.;

/// Heights on a square lattice with slopes, joined by cubics. This is what a
/// tile of the game holds.
struct Sheet {
    middle: [f64; 2],
    step: f64,
    count: i64,
    /// Height, slope east, slope south, crest and loose.
    all: Vec<[f64; 5]>,
}
struct Frame {
    origin: P,
    axes: [P; 3],
}
impl Frame {
    fn place(&self, x: f64, z: f64) -> P {
        // Straight down to the sphere, so that x and z stay level metres.
        let p = add(add(self.origin, self.axes[0], x), self.axes[2], z);
        let l = dot(p, p).sqrt();
        [p[0] / l * RADIUS, p[1] / l * RADIUS, p[2] / l * RADIUS]
    }
}
impl Sheet {
    fn new(land: &Land, frame: &Frame, middle: [f64; 2], step: f64, half: i64) -> Self {
        let mut memo = Memo::default();
        let count = 2 * half + 1;
        let mut all = Vec::with_capacity((count * count) as usize);
        for j in -half..=half {
            for i in -half..=half {
                let (x, z) = (middle[0] + i as f64 * step, middle[1] + j as f64 * step);
                let g = land.ground(&mut memo, frame.place(x, z), step);
                let [a, _, c] = frame.axes;
                all.push([
                    g.height.v,
                    dot(g.height.g, a),
                    dot(g.height.g, c),
                    g.crest,
                    g.loose,
                ]);
            }
        }
        Sheet {
            middle,
            step,
            count,
            all,
        }
    }
    /// How far inside this sheet a place is, in cells.
    fn inside(&self, x: f64, z: f64) -> f64 {
        let half = 0.5 * (self.count - 1) as f64;
        half - ((x - self.middle[0]).abs()).max((z - self.middle[1]).abs()) / self.step
    }
    fn at(&self, x: f64, z: f64) -> [f64; 5] {
        let half = 0.5 * (self.count - 1) as f64;
        let (u, v) = (
            (x - self.middle[0]) / self.step + half,
            (z - self.middle[1]) / self.step + half,
        );
        let i = down(u).clamp(0, self.count - 2);
        let j = down(v).clamp(0, self.count - 2);
        let (s, t) = (u - i as f64, v - j as f64);
        let c = |a: i64, b: i64| &self.all[((j + b) * self.count + i + a) as usize];
        let (p, q, r, w) = (c(0, 0), c(1, 0), c(0, 1), c(1, 1));
        let h = |t: f64| {
            let (a, b) = (t * t, t * t * t);
            (
                [2. * b - 3. * a + 1., b - 2. * a + t, 3. * a - 2. * b, b - a],
                [6. * a - 6. * t, 3. * a - 4. * t + 1., 6. * t - 6. * a, 3. * a - 2. * t],
            )
        };
        let ((hs, ds), (ht, dt)) = (h(s), h(t));
        let m = self.step;
        // Values and slopes at the corners, and no twist.
        let line = |k: &[f64; 4], e: &[f64; 4]| {
            e[0] * (k[0] * p[0] + k[1] * m * p[1] + k[2] * q[0] + k[3] * m * q[1])
                + e[2] * (k[0] * r[0] + k[1] * m * r[1] + k[2] * w[0] + k[3] * m * w[1])
                + e[1] * m * (k[0] * p[2] + k[2] * q[2])
                + e[3] * m * (k[0] * r[2] + k[2] * w[2])
        };
        let flat = |n: usize| {
            lerp(lerp(p[n], q[n], s), lerp(r[n], w[n], s), t)
        };
        [
            line(&hs, &ht),
            line(&ds, &ht) / m,
            line(&hs, &dt) / m,
            flat(3),
            flat(4),
        ]
    }
}

struct Scene<'a> {
    sheets: Vec<Sheet>,
    frame: Frame,
    column: Column<'a>,
    key: Key,
    rubble: rubble::Rubble,
}
thread_local! { static NEST: std::cell::RefCell<rubble::Nest> = Default::default() }
impl Scene<'_> {
    fn at(&self, x: f64, z: f64) -> [f64; 5] {
        let last = self.sheets.len() - 1;
        for (n, s) in self.sheets.iter().enumerate() {
            let deep = s.inside(x, z);
            if deep > 12. || n == last {
                return s.at(x, z);
            }
            if deep > 0. {
                let (a, b) = (s.at(x, z), self.sheets[n + 1].at(x, z));
                let t = smooth(deep / 12.);
                return std::array::from_fn(|i| lerp(b[i], a[i], t));
            }
        }
        unreachable!()
    }
    fn with<T>(&self, f: impl FnOnce(&Crag) -> T) -> T {
        f(&Crag {
            key: self.key,
            column: self.column,
            ground: &|x, z| {
                let g = self.at(x, z);
                [g[0], g[1], g[2]]
            },
            origin: self.frame.origin,
            axes: self.frame.axes,
        })
    }
    fn solid(&self, p: P, fine: f64) -> Found {
        let f = self.with(|c| c.solid(p, fine));
        // Loose stones lie where the soil does. Far away they are colour only.
        if fine > 0.25 || f.deep.abs() > 9. {
            return f;
        }
        let h = NEST.with(|n| self.rubble.near(&mut n.borrow_mut(), self, p, fine));
        f.or(Found {
            distance: h.distance,
            field: h.distance,
            kind: if h.kind == rubble::Kind::Soil { 1 } else { 2 },
            key: h.key,
            unit: h.rock,
            ..f
        })
    }
}
impl rubble::Lie for Scene<'_> {
    fn height(&self, x: f64, z: f64) -> f64 {
        self.with(|c| c.soil(x, z))
    }
    fn ground(&self, x: f64, z: f64) -> rubble::Ground {
        let g = self.at(x, z);
        rubble::Ground {
            height: rubble::Lie::height(self, x, z),
            normal: unit([-g[1], 1., -g[2]]),
            crest: g[3],
            face: g[4],
            loose: (0.12 + g[4]).min(1.),
        }
    }
}
fn march(c: &Scene, from: P, d: P, start: f64, far: f64, px: f64, most: usize) -> Option<(f64, Found)> {
    let mut t = start;
    for _ in 0..most {
        let e = (px * t).max(0.002);
        let f = c.solid(add(from, d, t), e);
        if f.field < e * 0.5 {
            return Some((t, f));
        }
        t += f.distance.max(e * 0.4);
        if t > far {
            return None;
        }
    }
    let f = c.solid(add(from, d, t), px * t);
    (f.field < px * t * 8.).then_some((t, f))
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (w, h): (usize, usize) = (a[2].parse().unwrap(), a[3].parse().unwrap());
    let seed: u32 = a.get(5).map_or(7, |s| s.parse().unwrap());
    let shape = Shape {
        wear: 0.15,
        erosion: 0.85,
        gully_m: 2400.,
        strata_m: 0.,
        impacts: None,
        scarps: None,
        drained: false,
        shores: None,
    };
    let land = Land {
        seed,
        range_m: 7100.,
        relief_m: 3100.,
        shape,
        radius_m: RADIUS,
    };
    let n = unit([0.31, 0.62, 0.72]);
    let east = unit(cross([0., 0., 1.], n));
    let mut frame = Frame {
        origin: [n[0] * RADIUS, n[1] * RADIUS, n[2] * RADIUS],
        axes: [east, n, cross(east, n)],
    };
    // Look for the steepest high face within ten kilometres.
    let wide = Sheet::new(&land, &frame, [0., 0.], 90., 110);
    let mut best = (0., [0.; 2]);
    for j in 8..wide.count - 8 {
        for i in 8..wide.count - 8 {
            let at = |i: i64, j: i64| wide.all[(j * wide.count + i) as usize];
            let g = at(i, j);
            let steep = (g[1] * g[1] + g[2] * g[2]).sqrt();
            if steep < 0.4 {
                continue;
            }
            // Open air in front of it.
            let (di, dj) = (-g[1] / steep, -g[2] / steep);
            let front = at(i + (di * 7.) as i64, j + (dj * 7.) as i64)[0];
            let score = steep.min(2.2) * 400. + (g[0] - front);
            if score > best.0 {
                best = (score, [(i - 110) as f64 * 90., (j - 110) as f64 * 90.])
            }
        }
    }
    let place = frame.place(best.1[0], best.1[1]);
    let n = unit(place);
    let east = unit(cross([0., 0., 1.], n));
    frame = Frame {
        origin: place,
        axes: [east, n, cross(east, n)],
    };
    let sheets = vec![
        Sheet::new(&land, &frame, [0., 0.], 3., 150),
        Sheet::new(&land, &frame, [0., 0.], 12., 150),
        Sheet::new(&land, &frame, [0., 0.], 60., 200),
    ];
    let rock = |bed_m, crack_m, hard, grain_m, dissolves| Rock {
        bed_m,
        crack_m,
        hard,
        grain_m,
        dissolves,
    };
    let rocks = [
        rock(3.4, 4.2, 1., 0.035, 0.1),
        rock(1.3, 1.9, 0.9, 0.03, 0.5),
        rock(5.5, 6., 1., 0.04, 0.15),
        rock(0.35, 0.6, 0.3, 0.02, 0.),
        rock(2.2, 2.8, 0.95, 0.035, 0.3),
    ];
    let tones = [
        [0.30, 0.29, 0.275],
        [0.36, 0.34, 0.30],
        [0.27, 0.265, 0.26],
        [0.20, 0.19, 0.185],
        [0.33, 0.30, 0.265],
    ];
    let key = child(0x63726167, seed as i64);
    let c = Scene {
        sheets,
        frame,
        column: Column {
            seed: child(key, 1),
            rocks: &rocks,
        },
        key,
        rubble: rubble::Rubble::new(child(key, 2), &rocks, 9.),
    };
    let g = c.at(0., 0.);
    let steep = (g[1] * g[1] + g[2] * g[2]).sqrt();
    let (dx, dz) = (-g[1] / steep, -g[2] / steep);
    eprintln!("face slope {steep:.2}, height {:.0} m", g[0]);
    // Stand down the slope and look up at the face.
    let (away, side, lift, fov) = match a[4].as_str() {
        "mount" => (1500., 500., 160., 0.85),
        "wall" => (260., 90., 14., 0.9),
        "ledge" => (60., 30., 2.2, 1.),
        _ => (9., 5., 1.7, 1.),
    };
    let (ex, ez) = (dx * away - dz * side, dz * away + dx * side);
    let eye = [ex, c.at(ex, ez)[0] + lift, ez];
    let look = [0., g[0] + if away > 1000. { 60. } else { 0.25 * away }, 0.];
    let fw = unit(add(look, eye, -1.));
    // Close views come in level from open air and stop in front of the rock.
    let (eye, fw) = match a[4].as_str() {
        "mount" | "wall" => (eye, fw),
        v => {
            let into = unit([-dx - 0.5 * dz, -0.2, -dz + 0.5 * dx]);
            let from = add([0., g[0] + 6., 0.], into, -150.);
            let t = march(&c, from, into, 0., 500., 0.002, 900).map_or(150., |x| x.0);
            (add(from, into, t - if v == "ledge" { 34. } else { 5. }), into)
        }
    };
    let rt = unit(cross(fw, [0., 1., 0.]));
    let up = cross(rt, fw);
    // The sun stands to the side of the face.
    let sun = unit([dx * 0.45 - dz * 0.75, 0.62, dz * 0.45 + dx * 0.75]);
    let s = (fov * 0.5f64).tan();
    let px = 2. * s / h as f64;
    let row = |y: usize| {
        let mut out = Vec::with_capacity(w * 3);
        for x in 0..w {
            let sx = ((x as f64 + 0.5) / w as f64 * 2. - 1.) * s * w as f64 / h as f64;
            let d = unit(add(
                add(fw, rt, sx),
                up,
                (1. - (y as f64 + 0.5) / h as f64 * 2.) * s,
            ));
            let q = (1. - d[1].max(0.)).powi(3);
            let mut col = [
                lerp(0.20, 0.62, q),
                lerp(0.36, 0.72, q),
                lerp(0.72, 0.84, q),
            ];
            if let Some((t, f)) = march(&c, eye, d, 0.05, 11000., px, 900) {
                let p = add(eye, d, t);
                let e = (px * t).max(0.002);
                let slope = |e: f64| {
                    unit(std::array::from_fn(|i| {
                        let mut v = [0.; 3];
                        v[i] = 1.;
                        c.solid(add(p, v, e), e).field - c.solid(add(p, v, -e), e).field
                    }))
                };
                let (n, nb) = (slope(e), slope((e * 10.).max(0.12)));
                let g = c.at(p[0], p[2]);
                let grain = rough(child(key, 82), p, 0.6, e, 0.72);
                let patch = rough(child(key, 83), p, 60., e.max(0.3), 0.6);
                let mut r: P = if f.kind == 1 {
                    // Grass and earth on gentle ground, broken rock elsewhere.
                    let hid = if e < 2. {
                        rubble::Rubble::hidden(&c.rubble, &c, p[0], p[2], e)
                    } else {
                        (0.4, 1.)
                    };
                    let green = rise(nb[1] + 0.12 * patch, 0.72, 0.86) * (1. - 0.9 * hid.0);
                    std::array::from_fn(|i| {
                        lerp([0.19, 0.17, 0.145][i] * hid.1, [0.105, 0.12, 0.05][i], green)
                            * (1. + 0.25 * grain + 0.2 * patch)
                    })
                } else {
                    let base = if f.kind == 0 {
                        // One layer grades into the next over a metre.
                        let place = c.frame.place(p[0], p[2]);
                        let s = p[1]
                            + c.column.level(place, 0.)
                            + 1.5 * noise(child(key, 90), [p[0] / 9., p[1] / 2., p[2] / 9.]);
                        let u = c.column.unit(s).rock;
                        rocks.iter().position(|r| r.bed_m == u.bed_m).unwrap()
                    } else {
                        f.unit
                    };
                    let bed = draw(child(f.key, 1), 0) - 0.5;
                    let stain = rise(
                        rough(child(key, 84), [p[0] / 1.2, p[1] / 14., p[2] / 1.2], 8., e, 0.6)
                            + 0.7 * patch,
                        0.05,
                        0.8,
                    );
                    std::array::from_fn(|i| {
                        let v = tones[base][i] * (1. + 0.16 * bed + 0.22 * grain + 0.12 * patch);
                        lerp(v, [0.10, 0.098, 0.092][i], 0.55 * stain)
                    })
                };
                if f.kind != 1 {
                    let l = noise(child(key, 85), [p[0] / 0.11, p[1] / 0.11, p[2] / 0.11])
                        + 0.6 * noise(child(key, 86), [p[0] / 0.03, p[1] / 0.03, p[2] / 0.03])
                        + noise(child(key, 87), [p[0] / 1.7, p[1] / 1.7, p[2] / 1.7])
                        + nb[1] * 0.5;
                    let q = rise(l, 0.95, 1.05) * 0.5;
                    r = std::array::from_fn(|i| lerp(r[i], [0.36, 0.38, 0.27][i], q))
                }
                let mut open = 0.;
                for (i, r) in [0.12, 0.5, 2., 6.].iter().enumerate() {
                    let r = r * (e * 6.).max(1.);
                    let d = c.solid(add(p, nb, r), e.max(r * 0.05)).field;
                    open += (d / (r * 0.45)).clamp(0., 1.) * [0.2, 0.25, 0.3, 0.25][i];
                }
                let nl = dot(n, sun).max(0.);
                let lit = nl > 0.
                    && march(&c, add(p, nb, e * 3. + 0.004), sun, e * 2., 1500., px * 0.4, 110)
                        .is_none();
                let v = if lit { nl } else { 0. };
                let amb = open * (0.62 + 0.38 * n[1]) * 0.95;
                let warm = open * (0.5 - 0.5 * n[1]) * 0.3 + 0.05;
                let haze = 1. - 1. / (1. + t / 14000.);
                let _ = g;
                for (i, x) in col.iter_mut().enumerate() {
                    *x = lerp(
                        r[i] * (v * [3.1, 2.8, 2.35][i]
                            + amb * [0.42, 0.56, 0.8][i]
                            + warm * [1., 0.9, 0.75][i]),
                        [0.55, 0.64, 0.76][i],
                        haze,
                    )
                }
            }
            for x in col {
                let x = x * 0.34;
                let m = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
                out.push((m.clamp(0., 1.).powf(1. / 2.2) * 255.) as u8)
            }
        }
        out
    };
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
    write!(f, "P6\n{w} {h}\n255\n").unwrap();
    f.write_all(&out).unwrap();
}
