// rock_skin OUT.ppm W H VIEW ROCK [seed] [samples] [wet] [dust]: the surface of rock, for judging against photos.
// VIEW is stone, hand, grain, slab, wall, cliff or face. For a slope of loose
// stones of four rocks, VIEW is pile, knee, slope or boulder and ROCK is mixed. ROCK is a name in `rocks` below, or `all` for a sheet of them.
// rock_skin check N prints N points as numbers. The browser's skin.ts must print the same ones.
//
// The formulas are in src/planet/skin.rs.
#[allow(dead_code)]
#[path = "../src/planet/bedrock.rs"]
mod bedrock;
#[allow(dead_code)]
#[path = "../src/planet/rubble.rs"]
mod rubble;
#[path = "../src/planet/skin.rs"]
mod skin;
use skin::*;
use std::io::Write;
// ---- Pictures ----

/// A cone of debris below a wall at -z, running out onto a plain: the same
/// ground as in rubble_view.
struct Slope(bedrock::Key);
impl rubble::Lie for Slope {
    fn height(&self, x: f64, z: f64) -> f64 {
        let wave = 2.2 * bedrock::noise(bedrock::child(self.0, 1), [x / 31., 0., z / 60.])
            + 0.5 * bedrock::noise(bedrock::child(self.0, 2), [x / 8., 0., z / 13.]);
        let cone = -0.7 * z;
        let h = (12. - cone.abs()).max(0.);
        cone.max(0.) + h * h * 0.25 / 12. + wave
    }
    fn ground(&self, x: f64, z: f64) -> rubble::Ground {
        let h = |a: f64, b: f64| self.height(x + a, z + b);
        let (e, r, mid) = (0.6, 7., h(0., 0.));
        rubble::Ground {
            height: mid,
            normal: unit([h(-e, 0.) - h(e, 0.), 2. * e, h(0., -e) - h(0., e)]),
            crest: (mid - (h(-r, 0.) + h(r, 0.)) * 0.5).clamp(-1., 1.),
            face: rise(-z, 15., 70.),
            loose: mix(0.3, 1., rise(-z, -14., 14.)),
        }
    }
}
/// Loose stones, the slope they lie on, and what each of their rocks is.
struct Pile {
    lie: Slope,
    field: rubble::Rubble,
    makes: Vec<(Make, Weather)>,
}
thread_local! { static NEST: std::cell::RefCell<rubble::Nest> = Default::default() }
impl Pile {
    fn near(&self, p: P, fine: f64) -> rubble::Hit {
        NEST.with(|n| {
            self.field
                .near(&mut n.borrow_mut(), &self.lie, p, fine.max(0.0008))
        })
    }
    fn stones(&self, x: f64, z: f64) -> Vec<rubble::Stone> {
        NEST.with(|n| self.field.stones(&mut n.borrow_mut(), &self.lie, x, z))
    }
}

/// A shape to put the skin on: distance, and the ground it stands on.
struct Scene {
    pile: Option<Pile>,
    cliff: Option<bedrock::Cliff>,
    stone: Option<rubble::Stone>,
    wall: bool,
    key: u32,
    make: Make,
    weather: Weather,
    wet: f64,
    dust: f64,
}
const COARSE: f64 = 0.05;
impl Scene {
    /// The large form only, and whether it is ground.
    fn base(&self, p: P, fine: f64) -> (f64, bool) {
        if let Some(s) = &self.pile {
            let f = s.near(p, fine);
            return (f.distance, f.kind == rubble::Kind::Soil);
        }
        if let Some(c) = &self.cliff {
            let f = c.solid(p, COARSE * 1.5);
            return (f.distance, f.kind == 1);
        }
        let ground = p[1] - 0.03 * noise(77, times(p, 1.3)) - 0.012 * noise(78, times(p, 5.));
        let mut d = 1e9f64;
        if let Some(s) = &self.stone {
            d = s.distance(p, COARSE)
        }
        if self.wall {
            // Three beds of blocks: ledges, a roof and open cracks.
            let q = [
                p[0] + 0.12 * noise(81, times(p, 0.9)),
                p[1] + 0.03 * noise(82, times(p, 1.1)),
                p[2],
            ];
            let tall = 1.15;
            for r in -1..=1 {
                let row = (q[1] / tall).floor() + r as f64;
                if !(0. ..=5.).contains(&row) {
                    continue;
                }
                let long = 1.9;
                let shift = draw(83, row as u32) * long;
                for c in -1..=1 {
                    let col = ((q[0] + shift) / long).floor() + c as f64;
                    let id = sub(sub(84, row as u32), (col + 50.) as u32);
                    let out = [0.0, -0.34, 0.12, -0.12, 0.2, 0.][row as usize]
                        + 0.16 * (draw(id, 1) - 0.5)
                        - if draw(id, 2) < 0.2 { 0.25 } else { 0. };
                    let half = [long * 0.5 - 0.006, tall * 0.5 - 0.004, 1.5];
                    let o = [
                        q[0] + shift - (col + 0.5) * long,
                        q[1] - (row + 0.5) * tall,
                        q[2] + 1.5 - out
                            + 0.09 * (draw(id, 3) - 0.5) * (q[0] + shift - (col + 0.5) * long),
                    ];
                    let e = [
                        o[0].abs() - half[0],
                        o[1].abs() - half[1],
                        o[2].abs() - half[2],
                    ];
                    let round = 0.03 + 0.05 * draw(id, 4) + 0.035 * noise(85, times(p, 6.));
                    let m = [
                        (e[0] + round).max(0.),
                        (e[1] + round).max(0.),
                        (e[2] + round).max(0.),
                    ];
                    let b = dot(m, m).sqrt() + e[0].max(e[1]).max(e[2]).min(-round) + 0. * round;
                    d = d.min(b);
                }
            }
            let shape = 0.075 * noise(86, times(p, 1.7))
                + 0.04 * noise(87, times(p, 3.9))
                + 0.02 * noise(88, times(p, 9.1));
            let flake =
                noise(89, [p[0] * 2.3, p[1] * 1.6, p[2] * 2.3]) + 0.3 * noise(90, times(p, 8.));
            d = (d - shape + 0.028 * rise(flake, 0.08, 0.12) + 0.02 * rise(flake, 0.3, 0.33))
                * 0.75;
        }
        if ground < d {
            (ground, true)
        } else {
            (d, false)
        }
    }
    /// Slope over a distance `e`. Stones must be drawn as finely as they were
    /// when the ray met them, or the point no longer lies on one.
    fn normal(&self, p: P, e: f64, fine: f64) -> P {
        let g = |v: P| self.base(add(p, v, e), fine).0 - self.base(add(p, v, -e), fine).0;
        unit([g([1., 0., 0.]), g([0., 1., 0.]), g([0., 0., 1.])])
    }
    fn place(&self, p: P, fine: f64) -> Place {
        let n = self.normal(p, (fine * 3.).max(0.02), fine);
        let mut open = 0.;
        for (r, w) in [(0.1, 0.3), (0.3, 0.35), (0.9, 0.35)] {
            open += clamp(
                self.base(
                    add(add(p, n, r * 0.6), [0., 1., 0.], r * 0.6),
                    fine.max(r * 0.04),
                )
                .0 / (r * 0.85),
            ) * w
        }
        // Way up to the ledge or rim that liquid comes from.
        let mut drop = 25.;
        // It is a place above that is inside rock, or one that nothing hangs over.
        let ends = |y: f64| {
            let d = self.base(add(add(p, n, 0.05), [0., 1., 0.], y), 0.01).0;
            d < 0. || d > 0.05 + 0.6 * y
        };
        let (mut low, mut y) = (0.05, 0.12);
        while self.pile.is_none() && y < 25. && !ends(y) {
            low = y;
            y *= 1.55
        }
        if self.pile.is_none() && y < 25. {
            for _ in 0..5 {
                let m = 0.5 * (low + y);
                if ends(m) { y = m } else { low = m }
            }
            drop = y
        }
        let edge = rise(
            dot(n, self.normal(p, (fine * 9.).max(0.09), fine)),
            0.99,
            0.85,
        );
        let up = self.stone.as_ref().map_or(p[1], |s| p[1] - s.centre[1]);
        Place {
            p,
            bed: up + 0.12 * p[0] + 0.05 * p[2],
            n,
            open,
            drop,
            edge,
            age: 1.,
            wet: self.wet,
            dust_m: self.dust,
            coarse: COARSE * 1.5,
            fine,
        }
    }
    fn march(
        &self,
        o: P,
        d: P,
        mut t: f64,
        far: f64,
        (px, least): (f64, f64),
        steps: usize,
    ) -> Option<(f64, bool)> {
        // Stones hide behind each other, so rays take many short steps.
        let (steps, stride) = if self.pile.is_some() {
            (steps * 3, 1.)
        } else {
            (steps, 0.85)
        };
        for _ in 0..steps {
            let (q, g) = self.base(add(o, d, t), (px * t).max(least));
            if q < (px * t).max(least) * 0.5 {
                return Some((t, g));
            }
            t += q * stride;
            if t > far {
                return None;
            }
        }
        None
    }
    fn color(&self, eye: P, d: P, px: f64, sun: P) -> P {
        let air = self.weather.air;
        let gas = if air.pressure_pa > 10. { 1. } else { 0. };
        let (zenith, horizon) = if gas == 0. {
            ([0.; 3], [0.; 3])
        } else if air.oxygen >= 1. {
            ([0.2, 0.36, 0.72], [0.62, 0.72, 0.84])
        } else {
            (times(air.dust_tone, 1.1), times(air.dust_tone, 2.4))
        };
        let beam = if gas > 0. && air.pressure_pa > 1.2e5 {
            [1.1, 0.75, 0.42]
        } else {
            [3.1, 2.8, 2.35]
        };
        let sky = |d: P| {
            let q = 1. - d[1].max(0.);
            blend(zenith, horizon, q * q * q)
        };
        let Some((t, ground)) = self.march(
            eye,
            d,
            0.02,
            if self.cliff.is_some() || self.pile.is_some() {
                3000.
            } else {
                60.
            },
            (px, 2e-4),
            400,
        ) else {
            return sky(d);
        };
        let p = add(eye, d, t);
        let fine = (px * t).max(0.00004);
        let mut at = self.place(p, fine);
        if ground {
            at.n = self.normal(
                p,
                if self.pile.is_some() {
                    (fine * 0.6).max(0.001)
                } else {
                    0.03
                },
                fine,
            )
        }
        // A stone carries its surface with it: its own place inside the rock,
        // its own frame and its own age.
        let mut key = self.key;
        let (mut make, mut weather) = (&self.make, &self.weather);
        let mut frame = [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.]];
        let mut tilt = [0.12, 1., 0.05];
        let mut cover = (0., 1.);
        let mut side = None;
        if let Some(s) = &self.pile {
            let hit = s.near(p, fine);
            let up = p[1] - rubble::Lie::height(&s.lie, p[0], p[2]);
            if ground {
                cover = s.field.hidden(&s.lie, p[0], p[2], fine);
            } else {
                let mut half = 0.02;
                for one in s.stones(p[0], p[2]) {
                    if one.key == hit.key {
                        half = one.half
                    }
                }
                for (i, column) in frame.iter_mut().enumerate() {
                    let e = 1e-6;
                    let mut q = p;
                    q[i] += e;
                    let f = s.near(q, fine);
                    if f.key == hit.key {
                        *column = times(add(f.inside, hit.inside, -1.), 1. / e)
                    }
                }
                let own = sub(hit.key as u32, (hit.key >> 32) as u32);
                let (from, bed) = piece(own);
                key = sub(self.key, hit.rock as u32);
                (make, weather) = (&s.makes[hit.rock].0, &s.makes[hit.rock].1);
                tilt = [0., 1., 0.];
                at.p = add(hit.inside, from, 1.);
                at.bed = hit.inside[1] + bed;
                side = Some(own);
                at.coarse = (0.16 * half).clamp(0.01, 1.1);
                at.dust_m = self.dust + 0.002 * rise(up, 0.4, 0.);
            }
        }
        let inside = |v: P| add(add(times(frame[0], v[0]), frame[1], v[1]), frame[2], v[2]);
        if let Some(own) = side {
            at.age = bare(own, inside(at.n))
        }
        // Ground: loose bits of the same rock in its own dust.
        let first = at;
        let lift = |q: P| -> f64 {
            if !ground {
                let mut a = first;
                let v = inside(add(q, p, -1.));
                a.p = add(a.p, v, 1.);
                a.bed += dot(v, tilt);
                return form(key, make, weather, &a).h;
            }
            if self.pile.is_some() {
                return 0.;
            }
            let mut h = 0.;
            for (k, f) in [(1, 9.), (2, 31.), (3, 97.), (4, 310.)] {
                let b = ball(sub(90, k), times(q, f), 0.45, 0.1);
                h = f64::max(
                    h,
                    0.8 / f * b.r * (b.deep * (2. - b.deep)).max(0.).sqrt() * seen(0.5 / f, fine),
                )
            }
            h + 0.004 * noise(95, times(q, 57.)) * seen(0.02, fine)
        };
        let side = unit(cross(
            at.n,
            if at.n[1].abs() > 0.9 {
                [1., 0., 0.]
            } else {
                [0., 1., 0.]
            },
        ));
        let other = cross(at.n, side);
        // Slide along the view to where the fine form really is.
        let slant = -dot(d, at.n).min(-0.12);
        let mut q = p;
        let mut h = lift(p);
        for _ in 0..if fine < 0.003 { 5 } else { 1 } {
            q = add(p, d, -(h / slant).clamp(-0.05, 0.05));
            h = mix(h, lift(q), 0.7)
        }
        let e = fine * 0.75;
        let v = inside(add(q, p, -1.));
        at.p = add(first.p, v, 1.);
        at.bed = first.bed + dot(v, tilt);
        let h = lift(q);
        let (gx, gy) = (
            (lift(add(q, side, e)) - lift(add(q, side, -e))) / (2. * e),
            (lift(add(q, other, e)) - lift(add(q, other, -e))) / (2. * e),
        );
        let base = if ground {
            at.n
        } else {
            self.normal(
                p,
                (fine * if self.pile.is_some() { 0.6 } else { 1.5 }).max(0.004),
                fine,
            )
        };
        let n = unit(add(add(base, side, -gx), other, -gy));
        let look = if ground {
            let mut c = 1.;
            for (k, f) in [(1, 9.), (2, 31.), (3, 97.), (4, 310.)] {
                let b = ball(sub(90, k), times(q, f), 0.45, 0.1);
                if b.deep > 0. {
                    c = 0.55 + 0.7 * draw(b.id, 5)
                }
            }
            let mut mean = [0.; 3];
            let one = [(self.make, self.weather)];
            let all = self.pile.as_ref().map_or(&one[..], |s| &s.makes);
            for (r, _) in all {
                for m in r.minerals {
                    mean = add(mean, m.tone, m.share / all.len() as f64)
                }
            }
            let tone = times(
                blend(air.dust_tone, mean, 0.35),
                c * (0.85 + 0.35 * noise(96, times(q, 21.))),
            );
            // Stones too small to draw still colour and shade the ground.
            let tone = times(blend(tone, times(mean, 0.9), cover.0), cover.1);
            Paint {
                tone: blend(tone, times(tone, 0.45), self.wet),
                rough: mix(1., 0.4, self.wet),
            }
        } else {
            let f = form(key, make, weather, &at);
            paint(key, make, weather, &at, &f)
        };
        // Sun: past the large form, then past the relief beside it.
        let mut lit = if dot(n, sun) > 0.
            && self
                .march(
                    add(
                        p,
                        base,
                        if self.pile.is_some() {
                            fine * 1.5 + 0.002
                        } else {
                            0.012
                        },
                    ),
                    sun,
                    0.004,
                    12.,
                    (0.001, if self.pile.is_some() { fine } else { 2e-4 }),
                    70,
                )
                .is_none()
        {
            1.
        } else {
            0.
        };
        if lit > 0. {
            let up = dot(sun, base).max(0.05);
            let along = add(sun, base, -dot(sun, base));
            for i in 1..=6 {
                let s = fine * 1.4 * (i * i) as f64;
                if s > 0.09 {
                    break;
                }
                let over = lift(add(q, along, s)) - h - s * up;
                lit *= 1. - rise(over, 0., 0.35 * s + fine * 0.2)
            }
        }
        // Sky that the relief hides, from four sides at two distances.
        let mut hid = 0.;
        for s in [fine * 3., fine * 14.] {
            for (x, y) in [(1., 0.), (-1., 0.), (0., 1.), (0., -1.)] {
                hid += clamp((lift(add(add(q, side, x * s), other, y * s)) - h) / s) * 0.125
            }
        }
        let open = at.open * (1. - 0.75 * hid);
        let f0 = 0.04;
        let nv = dot(n, d).min(-0.02).abs();
        let half = unit(add(sun, d, -1.));
        let nh = dot(n, half).max(0.);
        let a2 = (look.rough * look.rough).max(0.004).powi(2);
        let den = nh * nh * (a2 - 1.) + 1.;
        let fres = f0 + (1. - f0) * (1. - nv).powi(5) * (1. - look.rough * 0.85);
        let gloss = f0 * a2 / (4. * den * den * (nv + 0.1));
        let nl = dot(n, sun).max(0.) * lit;
        let mirror = sky(unit(add(d, n, -2. * dot(d, n))));
        let bounce = times(
            air.dust_tone,
            0.9 * (0.5 - 0.5 * n[1]) * at.open.max(0.25) * (0.2 + beam[0] * 0.33),
        );
        let mut out = [0.; 3];
        for i in 0..3 {
            let amb = open * (0.62 + 0.38 * n[1]) * mix(zenith[i], horizon[i], 0.45) * 1.25
                + bounce[i]
                + 0.006;
            out[i] = look.tone[i] * (beam[i] * nl + amb)
                + beam[i] * gloss * nl
                + mirror[i] * fres * open * (1. - look.rough * 0.8);
        }
        out
    }
}
fn film(x: f64) -> u8 {
    let x = x.max(0.) * 0.42;
    let m = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
    (clamp(m).powf(1. / 2.2) * 255.) as u8
}
fn picture(s: &Scene, view: &str, w: usize, h: usize, samples: usize) -> Vec<[u8; 3]> {
    let (eye, look, fov): (P, P, f64) = match view {
        "hand" | "grain" => {
            // In front of the face that the eye would hit, a little aslant.
            let from = [-0.5, 0.75, 1.6];
            let fw = unit(add([0., 0.45, 0.], from, -1.));
            let to = add(
                from,
                fw,
                s.march(from, fw, 0., 9., (0.001, 2e-4), 200)
                    .map_or(1., |x| x.0),
            );
            let n = unit(add(s.normal(to, 0.08, 0.001), [0.35, 0.1, 0.3], 1.));
            (
                add(to, n, if view == "hand" { 0.45 } else { 0.12 }),
                to,
                0.7,
            )
        }
        "pile" | "knee" | "slope" => {
            let lie = &s.pile.as_ref().expect("a pile").lie;
            let on = |x: f64, z: f64, up: f64| [x, rubble::Lie::height(lie, x, z) + up, z];
            match view {
                "pile" => (on(3., -20., 0.75), on(3.05, -20.9, 0.05), 0.75),
                "knee" => (on(0., -14., 1.7), on(0.4, -19., 0.3), 0.8),
                _ => (on(0., 16., 1.8), on(0., -12., 2.), 0.9),
            }
        }
        "boulder" => {
            // Beside the biggest stone of the slope, on the sunny side.
            let pile = s.pile.as_ref().expect("a pile");
            let mut big: Option<rubble::Stone> = None;
            for i in 0..9 {
                let (x, z) = ((i % 3) as f64 * 15. - 15., (i / 3) as f64 * -15. - 5.);
                for one in pile.stones(x, z) {
                    if big.as_ref().is_none_or(|b| one.half > b.half) {
                        big = Some(one)
                    }
                }
            }
            let b = big.expect("a stone");
            let eye = add(b.centre, unit([-0.5, 0.25, 1.]), b.half * 2.6);
            (eye, b.centre, 0.75)
        }
        "cliff" => ([-20., 128., 235.], [15., 150., 0.], 0.6),
        "face" => ([-6., 146., 90.], [6., 158., 0.], 0.6),
        "wall" => ([1.2, 1.9, 5.2], [0.2, 2.35, 0.], 0.85),
        "slab" => ([0.9, 1.75, 1.75], [0.3, 1.75, 0.], 0.7),
        _ => ([0.5, 1.15, 2.6], [0., 0.42, 0.], 0.5),
    };
    let fw = unit(add(look, eye, -1.));
    let rt = unit(cross(fw, [0., 1., 0.]));
    let up = cross(rt, fw);
    let sun = unit([-0.72, 0.62, 0.55]);
    let tan = (fov * 0.5).tan();
    let px = 2. * tan / h as f64;
    let next = std::sync::atomic::AtomicUsize::new(0);
    let done = std::sync::Mutex::new(vec![vec![]; h]);
    std::thread::scope(|t| {
        for _ in 0..std::thread::available_parallelism().map_or(1, |n| n.get()) {
            t.spawn(|| {
                loop {
                    let y = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if y >= h {
                        break;
                    }
                    let line = (0..w)
                        .map(|x| {
                            let mut sum = [0.; 3];
                            for i in 0..samples {
                                for j in 0..samples {
                                    let (a, b) = (
                                        (x as f64 + (i as f64 + 0.5) / samples as f64) / w as f64
                                            * 2.
                                            - 1.,
                                        1. - (y as f64 + (j as f64 + 0.5) / samples as f64)
                                            / h as f64
                                            * 2.,
                                    );
                                    let d = unit(add(
                                        add(fw, rt, a * tan * w as f64 / h as f64),
                                        up,
                                        b * tan,
                                    ));
                                    let c = s.color(eye, d, px / samples as f64, sun);
                                    for k in 0..3 {
                                        sum[k] += c[k].min(6.) / (samples * samples) as f64
                                    }
                                }
                            }
                            [film(sum[0]), film(sum[1]), film(sum[2])]
                        })
                        .collect::<Vec<_>>();
                    done.lock().unwrap()[y] = line;
                }
            });
        }
    });
    done.into_inner().unwrap().concat()
}
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let number = |i: usize, or: f64| a.get(i).map_or(or, |s| s.parse().expect("a number"));
    let list = rocks();
    if a.get(1).is_some_and(|s| s == "check") {
        for i in 0..number(2, 40.) as u32 {
            let (m, air) = &list[i as usize % list.len()];
            let u = |n: u32| draw(i + 900, n);
            let n = unit([u(4) - 0.5, u(5) - 0.3, u(6) - 0.5]);
            let at = Place {
                p: [u(1) * 40. - 20., u(2) * 40. - 20., u(3) * 40. - 20.],
                bed: u(7) * 30.,
                n,
                open: u(8),
                drop: u(9) * 6.,
                edge: u(10),
                age: u(15),
                wet: u(11),
                dust_m: u(12) * 0.01,
                coarse: 0.08 + u(13),
                fine: 0.0001 + 0.02 * u(14) * u(14) * u(14),
            };
            let w = weather(*air, m);
            let f = form(i, m, &w, &at);
            let c = paint(i, m, &w, &at, &f);
            println!(
                "{} {} {} {} {} {}",
                m.name, f.h, c.tone[0], c.tone[1], c.tone[2], c.rough
            );
        }
        let (p, _) = piece(7);
        println!("piece {} {} {}", p[0], p[1], p[2]);
        println!("bare {}", bare(7, unit([0.2, -0.7, 0.4])));
        return;
    }
    let (w, h) = (number(2, 640.) as usize, number(3, 360.) as usize);
    let seed = number(6, 7.) as u32;
    let samples = number(7, 1.) as usize;
    let show = |(m, air): &(Make, Air), i: u32, w: usize, h: usize| {
        let wall = a[4] == "wall" || a[4] == "slab";
        let cliff = if a[4] == "cliff" || a[4] == "face" {
            // The same pile of beds as in rock_view.
            let beds = |bed_m, crack_m, hard, grain_m, dissolves| bedrock::Rock {
                bed_m,
                crack_m,
                hard,
                grain_m,
                dissolves,
            };
            let r = [
                beds(7.5, 8., 1., 0.035, 0.15),
                beds(1.3, 1.9, 0.85, 0.03, 0.6),
                beds(0.35, 0.6, 0.15, 0.02, 0.),
                beds(3.2, 3.6, 0.95, 0.04, 0.3),
            ];
            Some(bedrock::Cliff::new(
                bedrock::child(0x67656e, seed as i64),
                bedrock::Column {
                    seed: bedrock::child(0x67656e, 1000 + seed as i64),
                    rocks: &[r[0], r[3], r[0], r[1], r[2], r[3]],
                },
                900.,
                320.,
                0.68,
                70.,
            ))
        } else {
            None
        };
        let pile = matches!(a[4].as_str(), "pile" | "knee" | "slope" | "boulder").then(|| {
            // The four rocks of rubble_view, and what they are made of.
            let shed = |bed_m, crack_m, hard, grain_m, dissolves| bedrock::Rock {
                bed_m,
                crack_m,
                hard,
                grain_m,
                dissolves,
            };
            let rock = [
                shed(7.5, 8., 1., 0.035, 0.1),
                shed(1.3, 1.9, 0.85, 0.03, 0.5),
                shed(0.35, 0.6, 0.15, 0.02, 0.),
                shed(3.2, 3.6, 0.95, 0.04, 0.2),
            ];
            let air = Air {
                liquid_m_y: 0.25,
                bare_ky: 12.,
                ..DESERT
            };
            let of = |name: &str| list.iter().find(|r| r.0.name == name).expect("a rock").0;
            let sand = of("sandstone");
            let mut pale = sand;
            pale.grain_m = 0.0012;
            for (m, tone) in pale.minerals.iter_mut().zip([
                [0.52, 0.44, 0.34],
                [0.45, 0.35, 0.25],
                [0.34, 0.25, 0.18],
                [0.12, 0.09, 0.07],
            ]) {
                m.tone = tone
            }
            let slope = bedrock::child(0x72756262, seed as i64);
            Pile {
                lie: Slope(slope),
                field: rubble::Rubble::new(bedrock::child(slope, 9), &rock, 14.),
                makes: [sand, of("limestone"), of("shale"), pale]
                    .map(|m| (m, weather(air, &m)))
                    .to_vec(),
            }
        });
        let key = bedrock::child(4100 + seed as u64, i as i64);
        let air = if pile.is_some() { &DESERT } else { air };
        let s = Scene {
            pile,
            cliff,
            stone: (!wall).then(|| {
                let solid = bedrock::Rock {
                    bed_m: 7.5,
                    crack_m: 8.,
                    hard: 1.,
                    grain_m: 0.035,
                    dissolves: 0.1,
                };
                let rest = rubble::Rest {
                    foot: [0.; 3],
                    flat: [0., 1., 0.],
                    sunk: 0.06,
                    travel: 0.3,
                };
                rubble::Stone::new(key, 0, &solid, 0.62, rest)
            }),
            wall,
            key: sub(seed, i),
            make: *m,
            weather: weather(*air, m),
            wet: number(8, 0.),
            dust: number(9, 0.),
        };
        picture(&s, &a[4], w, h, samples)
    };
    let out = if a[5] == "all" {
        // Five across, two down, in the order of the list.
        let (tw, th) = (w / 5, h / 2);
        let tiles: Vec<_> = list
            .iter()
            .enumerate()
            .map(|(i, r)| show(r, i as u32, tw, th))
            .collect();
        let mut out = vec![[0; 3]; w * h];
        for (i, t) in tiles.iter().enumerate() {
            for y in 0..th {
                for x in 0..tw {
                    out[(i / 5 * th + y) * w + i % 5 * tw + x] = t[y * tw + x]
                }
            }
        }
        out
    } else {
        let i = list
            .iter()
            .position(|r| r.0.name == a[5] || a[5] == "mixed")
            .expect("a rock of the list");
        show(&list[i], i as u32, w, h)
    };
    let mut f = std::fs::File::create(&a[1]).unwrap();
    write!(f, "P6\n{} {}\n255\n", w, h).unwrap();
    f.write_all(&out.concat()).unwrap();
}
