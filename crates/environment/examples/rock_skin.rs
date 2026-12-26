// rock_skin OUT.ppm W H VIEW ROCK [seed] [samples] [wet] [dust]: the surface of rock, for judging against photos.
// VIEW is stone, hand, slab or wall. ROCK is a name in `rocks` below, or `all` for a sheet of them.
// rock_skin check N prints N points as numbers. The browser's skin.ts must print the same ones.
//
// Everything on the surface comes from the position inside the rock and from
// causes: minerals, beds, liquid, air, light, age. Built for a shader: 32-bit
// integers, + - * / sqrt floor, no search over more than eight cells. Lattices
// finer than 20 cm have whole numbers of cells per metre, so a shader may take
// whole metres off the position and add them back as integers.
#[allow(dead_code)]
#[path = "../src/planet/bedrock.rs"]
mod bedrock;
#[allow(dead_code)]
#[path = "../src/planet/rubble.rs"]
mod rubble;
use std::io::Write;

type P = [f64; 3];
fn dot(a: P, b: P) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn add(a: P, b: P, t: f64) -> P {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
fn times(a: P, t: f64) -> P {
    [a[0] * t, a[1] * t, a[2] * t]
}
fn unit(a: P) -> P {
    times(a, 1. / dot(a, a).sqrt().max(1e-12))
}
fn cross(a: P, b: P) -> P {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn blend(a: P, b: P, t: f64) -> P {
    [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
}
fn whole(x: f64) -> f64 {
    (x + 0.5).floor()
}
fn clamp(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn rise(x: f64, a: f64, b: f64) -> f64 {
    let t = clamp((x - a) / (b - a));
    t * t * (3. - 2. * t)
}

// ---- Numbers from places ----

fn stir(mut h: u32) -> u32 {
    h = (h ^ (h >> 16)).wrapping_mul(0x85ebca6b);
    h = (h ^ (h >> 13)).wrapping_mul(0xc2b2ae35);
    h ^ (h >> 16)
}
fn sub(k: u32, n: u32) -> u32 {
    stir(k.wrapping_add(n.wrapping_mul(0x9e3779b1)))
}
/// Two steps, so that no shift of the lattice brings the same numbers back.
fn row(k: u32, i: i32, j: i32) -> u32 {
    stir(
        k.wrapping_add((i as u32).wrapping_mul(0x9e3779b1))
            .wrapping_add((j as u32).wrapping_mul(0x85ebca77)),
    )
}
fn site(row: u32, l: i32) -> u32 {
    stir(row.wrapping_add((l as u32).wrapping_mul(0xc2b2ae3d)))
}
/// The nth number of a site, 0 to 1.
fn draw(id: u32, n: u32) -> f64 {
    (sub(id, n) >> 8) as f64 / 16777216.
}

fn slope(h: u32, x: f64, y: f64, z: f64) -> f64 {
    let g = h & 15;
    let u = if g < 8 { x } else { y };
    let v = if g < 4 {
        y
    } else if g == 12 || g == 14 {
        x
    } else {
        z
    };
    (if g & 1 == 1 { -u } else { u }) + (if g & 2 == 2 { -v } else { v })
}
/// Smooth noise, about -1 to 1.
fn noise(k: u32, p: P) -> f64 {
    let f = [p[0].floor(), p[1].floor(), p[2].floor()];
    let (i, j, l) = (f[0] as i32, f[1] as i32, f[2] as i32);
    let (x, y, z) = (p[0] - f[0], p[1] - f[1], p[2] - f[2]);
    let e = |t: f64| t * t * t * (t * (t * 6. - 15.) + 10.);
    let (u, v, w) = (e(x), e(y), e(z));
    let edge = |a: i32, b: i32| {
        let r = row(k, i + a, j + b);
        let (x, y) = (x - a as f64, y - b as f64);
        mix(
            slope(site(r, l), x, y, z),
            slope(site(r, l + 1), x, y, z - 1.),
            w,
        )
    };
    mix(
        mix(edge(0, 0), edge(1, 0), u),
        mix(edge(0, 1), edge(1, 1), u),
        v,
    )
}
/// Three times a turn, in whole numbers.
fn turn(p: P) -> P {
    [
        2. * p[0] - p[1] + 2. * p[2],
        2. * p[0] + 2. * p[1] - p[2],
        -p[0] + 2. * p[1] + 2. * p[2],
    ]
}

/// How much of a detail of this size is left at this pixel.
fn seen(size: f64, fine: f64) -> f64 {
    rise(size / fine, 1.2, 4.)
}

/// Cells per metre, whether turned (three times finer), and height in metres
/// of a break one metre rough: a wave of length w is about w^0.7 high. From
/// 14 to 3 cm it is held back, because facets carry the form there.
const LADDER: [(f64, bool, f64); 10] = [
    (1., false, 1.),
    (1., true, 0.4635),
    (7., false, 0.17),
    (5., true, 0.075),
    (33., false, 0.05),
    (24., true, 0.0501),
    (160., false, 0.02865),
    (117., true, 0.01653),
    (770., false, 0.00954),
    (560., true, 0.00552),
];

/// The nearest of eight jittered middles: a grain, its middle and its rim.
struct Grain {
    id: u32,
    off: P,
    rim: f64,
}
fn grain(k: u32, q: P) -> Grain {
    let b = [
        (q[0] - 0.5).floor(),
        (q[1] - 0.5).floor(),
        (q[2] - 0.5).floor(),
    ];
    let (mut one, mut two, mut id, mut off) = (9f64, 9f64, 0, [0.; 3]);
    for i in 0..2 {
        for j in 0..2 {
            let r = row(k, b[0] as i32 + i, b[1] as i32 + j);
            for l in 0..2 {
                let h = site(r, b[2] as i32 + l);
                // Three tenths of a number each: enough to place a grain.
                let at = [
                    (h & 1023) as f64,
                    ((h >> 10) & 1023) as f64,
                    ((h >> 20) & 1023) as f64,
                ];
                let o = [
                    q[0] - b[0] - i as f64 - 0.1 - at[0] * 0.00078125,
                    q[1] - b[1] - j as f64 - 0.1 - at[1] * 0.00078125,
                    q[2] - b[2] - l as f64 - 0.1 - at[2] * 0.00078125,
                ];
                // Some grow four times as fast as others.
                let d = dot(o, o) * (0.45 + 0.35 * (h >> 30) as f64);
                if d < one {
                    two = one;
                    one = d;
                    id = h;
                    off = o
                } else if d < two {
                    two = d
                }
            }
        }
    }
    Grain {
        id,
        off,
        rim: two.sqrt() - one.sqrt(),
    }
}
/// Balls, one to a cell or none: gas bubbles, flakes that broke off, pits.
/// Returns the ball the point lies deepest in, as a share of its radius.
struct Ball {
    id: u32,
    deep: f64,
    r: f64,
}
fn ball(k: u32, q: P, share: f64, low: f64) -> Ball {
    let b = [
        (q[0] - 0.5).floor(),
        (q[1] - 0.5).floor(),
        (q[2] - 0.5).floor(),
    ];
    let mut best = Ball {
        id: 0,
        deep: 0.,
        r: 1.,
    };
    for i in 0..2 {
        for j in 0..2 {
            let w = row(k, b[0] as i32 + i, b[1] as i32 + j);
            for l in 0..2 {
                let h = site(w, b[2] as i32 + l);
                if draw(h, 0) >= share {
                    continue;
                }
                let u = draw(h, 1);
                let r = mix(low, 0.5, u * u);
                let o = [
                    q[0] - b[0] - i as f64 - (h & 1023) as f64 * 0.0009765625,
                    q[1] - b[1] - j as f64 - ((h >> 10) & 1023) as f64 * 0.0009765625,
                    q[2] - b[2] - l as f64 - ((h >> 20) & 1023) as f64 * 0.0009765625,
                ];
                let deep = 1. - dot(o, o).sqrt() / r;
                if deep > best.deep {
                    best = Ball { id: h, deep, r }
                }
            }
        }
    }
    best
}
/// Layers of uneven thickness along one line: beds and veins.
struct Layer {
    id: u32,
    rim: f64,
}
fn layer(k: u32, x: f64) -> Layer {
    let edge = |i: i32| i as f64 + 0.8 * (draw(k, i as u32) - 0.5);
    let mut i = x.floor() as i32;
    if x < edge(i) {
        i -= 1
    } else if x >= edge(i + 1) {
        i += 1
    }
    Layer {
        id: sub(k, i as u32 ^ 0x5bd1e995),
        rim: (x - edge(i)).min(edge(i + 1) - x),
    }
}

// ---- What the rock is, and what works on it ----

/// Linear colour. `iron`: how much of it turns to rust. `hard`: 0 weathers
/// out, 1 stands proud. `shine`: of a clean face.
#[derive(Clone, Copy)]
struct Mineral {
    share: f64,
    tone: P,
    iron: f64,
    hard: f64,
    shine: f64,
}
#[derive(Clone, Copy)]
struct Make {
    name: &'static str,
    /// From light to dark. Shares add up to 1.
    minerals: [Mineral; 4],
    grain_m: f64,
    /// Length of a grain along the bed over its thickness.
    flat: f64,
    /// Thickness of a layer, how much layers differ, how much they are folded.
    layer_m: f64,
    layers: f64,
    folded: f64,
    /// Gas bubbles: share and size.
    gas: f64,
    gas_m: f64,
    dissolves: f64,
    veins: f64,
    /// 0 breaks smooth as glass, 1 rough.
    breaks: f64,
}
/// The surroundings, as measured.
#[derive(Clone, Copy)]
struct Air {
    pressure_pa: f64,
    /// 0 none, 1 as much free oxygen or other oxidant as on Earth.
    oxygen: f64,
    /// Liquid that reaches bare rock, metres a year.
    liquid_m_y: f64,
    /// Fine dust that settles, 0 to 1, and its colour.
    dust: f64,
    dust_tone: P,
    life: f64,
    /// Time the oldest faces have been bare, thousands of years.
    bare_ky: f64,
    /// Pieces that frost and heat break off, 0 to 1.
    flakes: f64,
}
/// What those surroundings do to this rock. All shares, 0 to 1.
#[derive(Clone, Copy)]
struct Weather {
    rind: f64,
    worn: f64,
    rust: f64,
    coat: f64,
    coat_tone: P,
    seep: f64,
    lime: f64,
    film: f64,
    space: f64,
    air: Air,
}
fn weather(a: Air, m: &Make) -> Weather {
    let part = |t: f64, half: f64| t / (t + half);
    let wet = part(a.liquid_m_y, 0.5);
    let gas = if a.pressure_pa > 10. { 1. } else { 0. };
    let rind = gas * part(a.bare_ky * (0.02 + wet), 1.5);
    // A dark coat grows from dust that a little liquid glues on, and slowly.
    // Much liquid washes it off.
    let glue = 4. * wet * (1. - wet) * (1. - wet);
    let space = (1. - gas) * part(a.bare_ky, 800.);
    Weather {
        rind,
        worn: rind.max(space),
        rust: a.oxygen * part(a.bare_ky * (0.05 + wet), 2.),
        coat: clamp(1.6 * glue) * part(a.dust, 0.15) * part(a.bare_ky, 4.),
        coat_tone: blend(times(a.dust_tone, 0.22), [0.05, 0.026, 0.017], a.oxygen),
        seep: gas * part(a.liquid_m_y, 0.12),
        lime: m.dissolves * wet,
        film: a.life * wet,
        space,
        air: a,
    }
}
/// The place on the surface, from whoever drew the shape.
#[derive(Clone, Copy)]
struct Place {
    p: P,
    /// Height within the pile of beds.
    bed: f64,
    /// The large form's normal.
    n: P,
    /// Share of the sky it sees.
    open: f64,
    /// Metres below the ledge or rim that liquid runs from.
    drop: f64,
    /// 0 a flat face, 1 a sharp edge.
    edge: f64,
    wet: f64,
    dust_m: f64,
    /// Longest wave that the shape does not hold yet, and size of a pixel.
    coarse: f64,
    fine: f64,
}

// ---- Form: the last two centimetres ----

struct Lichen {
    id: u32,
    inside: f64,
    r: f64,
    thick: f64,
    patch: f64,
    plate: u32,
    rim: f64,
    plates: f64,
}
struct Form {
    /// Height over the shape, in metres.
    h: f64,
    band: f64,
    pick: u32,
    seen: f64,
    /// 0 broken off just now, 1 as old as the oldest face.
    old: f64,
    pit: f64,
    vein: f64,
    lichen: Lichen,
    dusty: f64,
    pool: f64,
}
fn form(k: u32, m: &Make, w: &Weather, at: &Place) -> Form {
    let (p, fine) = (at.p, at.fine);
    // Beds bend. Everything that is layered follows the bent bed.
    let bend = noise(sub(k, 1), times(p, 2.));
    let fold = noise(sub(k, 6), times(p, 0.7));
    let bed =
        at.bed + m.folded * (0.34 * fold + 0.1 * bend + 0.012 * noise(sub(k, 2), times(p, 7.)));

    // Flakes that broke off: a hollow with a sharp rim, and a younger face.
    let ragged = noise(sub(k, 3), times(p, 33.));
    let q = add(p, [1., 0.6, -0.8], 0.012 * ragged);
    let share = w.air.flakes * mix(0.35, 1., at.edge);
    let big = ball(sub(k, 4), times(q, 3.), share, 0.16);
    let small = ball(sub(k, 5), times(q, 13.), share, 0.12);
    let scar = |b: &Ball, size: f64| {
        let cut = b.deep * b.r * size;
        // Flakes are thin: the hollow's floor is flat.
        (cut * 0.5).min(0.05 * size * b.r + 0.12 * cut)
    };
    let (sb, ss) = (scar(&big, 0.333), scar(&small, 0.077) * seen(0.05, fine));
    let age = |b: &Ball| {
        if b.deep > 0. {
            let u = draw(b.id, 2);
            mix(1., 0.02 + 0.98 * u * (2. - u), rise(b.deep, 0., 0.05))
        } else {
            1.
        }
    };
    let old = age(&big).min(mix(1., age(&small), seen(0.05, fine)));
    let mut h = -sb.max(ss);

    // The break itself. Wear takes the finest waves first.
    let mut wave = 0.;
    let mut deep = 0.;
    for (n, &(per_m, turned, high)) in LADDER.iter().enumerate() {
        let size = 1. / if turned { per_m * 3. } else { per_m };
        if size > at.coarse || size < fine * 1.2 {
            continue;
        }
        let q = times(if turned { turn(p) } else { p }, per_m);
        let v = noise(sub(k, 10 + n as u32), q) * high * seen(size, fine);
        // Hollows are narrower than swells once a face has weathered.
        wave += v * if v < 0. { 1.35 } else { 0.8 };
        if size < 0.2 {
            deep += v / high
        }
    }
    // Rock parts along small planes. Each piece keeps its own tilt.
    let mut facet = 0.;
    for (n, size) in [(0, 0.125), (1, 0.04), (2, 0.0125)] {
        if size > at.coarse * 2.5 || size < fine * 2. {
            continue;
        }
        let g = grain(
            sub(k, 25 + n),
            add(
                times([p[0], bed * mix(1., 1.6, m.layers), p[2]], 1. / size),
                [0.9, 0.7, -0.8],
                0.35 * ragged,
            ),
        );
        let tilt = [
            draw(g.id, 2) - 0.5,
            draw(g.id, 3) - 0.5,
            draw(g.id, 4) - 0.5,
        ];
        facet += size
            * seen(size, fine)
            * (0.42 * dot(tilt, g.off) + 0.1 * (draw(g.id, 5) - 0.5))
            * rise(g.rim, 0., 0.06 + 0.3 * w.worn * old);
    }
    let facet = facet * m.breaks * mix(1., 0.6, w.worn * old);
    h += facet + 0.055 * m.breaks * wave;

    // Layers: soft ones wear back, and minerals sort between them.
    let (mut band, mut step) = (0., 0.);
    if m.layers > 0. {
        let thin = layer(sub(k, 21), bed / m.layer_m + 0.12 * ragged);
        let fat = layer(sub(k, 22), bed / (m.layer_m * 6.3) + 0.05 * bend);
        let s = seen(m.layer_m, fine);
        let (a, b) = (draw(thin.id, 1) - 0.5, draw(fat.id, 1) - 0.5);
        let bed_m = m.layer_m * 41.;
        let wide = layer(sub(k, 23), bed / bed_m + 0.02 * bend);
        let c = (draw(wide.id, 1) - 0.5) * seen(bed_m, fine);
        // Now and then a thick layer is nearly all light minerals.
        let pale = if draw(fat.id, 2) < 0.13 { 1.1 } else { 0. };
        let broad = mix(1., seen(m.layer_m * 6.3, fine), 0.8);
        band = m.layers * (1.1 * c + 0.8 * a * s * (1. - 0.7 * pale) + (1.2 * b + pale) * broad);
        // Between two layers lies a seam that opens first.
        let gap = (0.22 * m.layer_m).min(0.004) * (0.6 + 1.6 * ragged.abs());
        let seam = (1. - rise(thin.rim * m.layer_m, 0., 1.6 * gap + fine))
            * rise(ragged + 1.4 * draw(thin.id, 4), 0.35, 0.75);
        step = m.layers
            * (0.45
                * m.layer_m.min(0.02)
                * (a * s * rise(thin.rim, 0., 0.2) + 1.4 * b * rise(fat.rim, 0., 0.05))
                - 0.8 * gap * seam * s);
        h += step * mix(0.35, 1., old * w.rind);
    }

    // Grains. They gather in clusters, which stay visible when one grain is not.
    let near = whole(1. / m.grain_m);
    let along = whole(near / m.flat).max(1.);
    band += 0.9 * noise(sub(k, 32), times(p, whole(0.23 * near))) * seen(4.3 * m.grain_m, fine)
        + 0.45 * noise(sub(k, 33), times(p, whole(0.071 * near))) * seen(14. * m.grain_m, fine);
    let sharp = rise(m.grain_m / fine, 1.6, 6.);
    let jag = if sharp > 0. {
        0.3 * noise(sub(k, 34), times(p, 3. * near))
    } else {
        0.
    };
    let g = grain(
        sub(k, 31),
        add(
            [p[0] * along, bed * near, p[2] * along],
            [1., -0.8, 0.7],
            jag,
        ),
    );
    let mut lumps = 0.;
    if sharp > 0. {
        let worn = w.worn * old;
        let what = m.minerals[pick(m, band, draw(g.id, 1))];
        // Fresh crystals split along flat faces, each at its own angle. Old
        // ones stand out by how hard they are.
        let face = [
            draw(g.id, 2) - 0.5,
            draw(g.id, 3) - 0.5,
            draw(g.id, 4) - 0.5,
        ];
        lumps = m.grain_m.min(0.012)
            * sharp
            * (mix(0.75, 0.25, worn) * dot(face, g.off) + mix(0.1, 0.42, worn) * (what.hard - 0.6)
                - 0.1 * worn * (1. - rise(g.rim, 0., 0.14)));
        h += lumps * m.breaks.max(0.4);
    }

    // Gas bubbles, holes that liquid ate, and pits shot by dust from space.
    let mut pit: f64 = 0.;
    if m.gas > 0. {
        for (n, size) in [(0, 1.), (1, 0.37), (2, 0.14)] {
            let s = m.gas_m * size;
            if s < fine {
                continue;
            }
            let per_m = whole(1. / s);
            let b = ball(
                sub(k, 41 + n),
                add(
                    [p[0] * per_m, bed * 1.35 * per_m, p[2] * per_m],
                    [1., 0.7, -0.9],
                    0.11 * noise(sub(k, 48), times(p, 2. * per_m)),
                ),
                clamp(m.gas * (1.1 + 1.6 * bend + 0.5 * n as f64)),
                0.27,
            );
            let floor = clamp(b.deep * 1.7);
            h -= 0.62 * s * b.r * (floor * (2. - floor)).sqrt() * seen(s * 0.5, fine);
            pit = pit.max(rise(b.deep, 0., 0.35) * seen(s * 0.5, fine));
        }
    }
    if w.lime > 0. {
        let b = ball(
            sub(k, 44),
            times(add(p, [1., 1., 1.], 0.006 * ragged), 31.),
            0.75 * w.lime * clamp(0.6 + 1.6 * bend),
            0.15,
        );
        h -= 0.012 * b.r * rise(b.deep, 0., 0.8) * old;
        pit = pit.max(0.7 * rise(b.deep, 0.1, 0.6) * old);
        // Runnels where rain runs down a bare face.
        let run = noise(sub(k, 45), [p[0] * 24., p[1] * 1.6, p[2] * 24.]);
        h -= 0.012
            * w.lime
            * old
            * rise(run.abs(), 0.28, 0.)
            * rise(at.n[1], -0.1, 0.5)
            * seen(0.03, fine);
    }
    if w.space > 0. {
        for (n, per_m) in [(0, 41.), (1, 190.)] {
            if 0.5 / per_m < fine {
                continue;
            }
            let b = ball(sub(k, 46 + n), times(p, per_m), 0.5 * w.space, 0.06);
            let s = seen(0.4 / per_m, fine);
            h -= 0.3 * b.r / per_m * rise(b.deep, 0., 0.7) * s;
            pit = pit.max(0.5 * rise(b.deep, 0.1, 0.5) * s);
        }
    }

    // Veins fill old cracks: straight, in families, of any width.
    let mut vein = 0.;
    if m.veins > 0. {
        for (n, d) in [[0.83, 0.42, 0.37], [-0.31, 0.55, 0.78]].iter().enumerate() {
            let x = dot(p, *d) + 0.012 * bend + 0.0025 * ragged;
            let v = layer(sub(k, 51 + n as u32), x * 3.);
            let wide = draw(v.id, 1);
            if draw(v.id, 2) < m.veins {
                let wide = 0.0006 + 0.011 * wide * wide * wide;
                vein = f64::max(
                    vein,
                    (1. - rise(v.rim * 0.33, 0.6 * wide, wide + fine)) * clamp(2. * wide / fine),
                )
            }
        }
        h += 0.0022 * vein * old * w.rind;
    }
    // Hairline cracks, few and never closed into cells.
    let line = noise(sub(k, 53), add(times(p, 2.), [1., 0.4, 0.8], 0.09 * ragged)).abs();
    let torn = rise(bend, -0.05, 0.3) * seen(0.004, fine);
    h -= 0.005 * torn * (1. - rise(line, 0., 0.012));
    pit = pit.max(torn * (1. - rise(line, 0.002, 0.014)));

    // How far this point lies below its surroundings, 0 to 1.
    pit = pit.max(rise(-deep, 0.1, 1.1) * 0.8);

    let lichen = lichen(k, w, at, old, bend, ragged);
    h += lichen.thick;

    // Dust lies in hollows first. It needs a floor that is not too steep.
    let level = at.dust_m * rise(at.n[1], 0.45, 0.9) + 0.0006 * w.air.dust * rise(at.n[1], 0., 0.7);
    let low =
        facet + 0.055 * m.breaks * wave + lumps + step - 0.35 * (sb.max(ss)) - 0.3 * lichen.thick;
    let fill = level * 2.4 - 0.012;
    let dusty = rise(fill - low, -0.0012, 0.0012) * rise(level, 0., 0.0004);
    if fill > low {
        h += (fill - low).min(level * 2.) * 0.85 * dusty
    }
    // So does liquid, once the rock has drunk enough.
    let brim = -0.01 + 0.0075 * at.wet * rise(at.n[1], 0.75, 0.99);
    let pool = rise(at.wet, 0.5, 0.8) * rise(brim - low, 0., 0.0008);
    if pool > 0. {
        h = mix(h, h + (brim - low).max(0.), pool)
    }
    Form {
        h,
        band,
        pick: g.id,
        seen: sharp,
        old,
        pit,
        vein,
        lichen,
        dusty,
        pool,
    }
}
/// Which mineral a number between 0 and 1 falls on. A band above 0 holds more
/// of the light ones, below 0 more of the dark ones.
fn bound(m: &Make, band: f64, n: usize) -> f64 {
    // Shares bend without any of them passing 0 or 1.
    let mut c: f64 = 0.;
    for one in &m.minerals[..=n] {
        c += one.share
    }
    let b = -band.clamp(-0.95, 0.95);
    let a = 1. + b;
    clamp(2. * c.min(1.) / (a + (a * a - 4. * b * c.min(1.)).max(0.).sqrt()))
}
fn pick(m: &Make, band: f64, u: f64) -> usize {
    for n in 0..3 {
        if u < bound(m, band, n) {
            return n;
        }
    }
    3
}

/// Colonies spread from one spore each, as slowly as millimetres in a year.
/// They meet but never mix, and die from the middle.
fn lichen(k: u32, w: &Weather, at: &Place, old: f64, bend: f64, ragged: f64) -> Lichen {
    let mut best = Lichen {
        id: 0,
        inside: -1.,
        r: 1.,
        thick: 0.,
        patch: 0.,
        plate: 0,
        rim: 0.,
        plates: 0.,
    };
    if w.air.life <= 0. {
        return best;
    }
    let (p, fine) = (at.p, at.fine);
    let wet = w.seep;
    let likes = w.air.life
        * wet
        * rise(at.open, 0.12, 0.55)
        * clamp(0.35 + 2.8 * bend + 1.6 * noise(sub(k, 67), times(p, 7.)) + 0.4 * at.n[1])
        * rise(noise(sub(k, 65), times(p, 1.1)), -0.28, 0.1);
    if likes <= 0.02 {
        return best;
    }
    let lobes = noise(sub(k, 61), times(turn(p), 24.)) * seen(0.0139, fine)
        + 0.55 * noise(sub(k, 62), times(p, 231.)) * seen(0.0043, fine)
        + 0.8 * noise(sub(k, 64), times(p, 27.));
    for (n, per_m) in [(0, 4.), (1, 11.), (2, 33.), (3, 90.)] {
        if 0.6 / per_m < fine {
            continue;
        }
        let q = add(times(p, per_m), [0.7, 0.5, -0.6], 0.16 * ragged);
        let b = ball(
            sub(k, 68 + n),
            q,
            clamp(likes * [0.75, 0.8, 0.9, 1.][n as usize]),
            [0.32, 0.2, 0.14, 0.12][n as usize],
        );
        if b.deep <= 0. {
            continue;
        }
        let r = b.r / per_m;
        // A colony is no older than the face it sits on.
        let young = draw(b.id, 3);
        if young > old {
            continue;
        }
        let inside = b.deep * r + (0.009f64).min(0.3 * r) * lobes;
        if inside > 0. && b.deep * r > best.inside {
            best = Lichen {
                id: b.id,
                inside,
                r,
                ..best
            }
        }
    }
    if best.inside <= 0. {
        return best;
    }
    // Old ones lose their middle.
    let gone = if best.r > 0.03 {
        rise(
            best.inside / best.r + 0.35 * lobes + 0.5 * ragged,
            0.62,
            0.72,
        )
    } else {
        0.
    };
    let leafy = draw(best.id, 4);
    // Crusts crack into plates, leafy ones lift their lobes.
    let leafy = leafy > 0.55 && best.r > 0.012;
    let g = grain(
        sub(k, 66),
        add(
            times(p, if leafy { 150. } else { 520. }),
            [0.8, -0.6, 0.9],
            if leafy { 0.5 * lobes } else { 0. },
        ),
    );
    let s = seen(if leafy { 0.0067 } else { 0.0019 }, fine);
    let plates = if leafy {
        mix(0.6, 0.12 + 0.88 * rise(g.rim, 0., 0.45), s)
    } else {
        1. - 0.4 * s * (1. - rise(g.rim, 0.04, 0.3))
    };
    let high = if leafy { 0.0045 } else { 0.0011 };
    if leafy {
        best.inside += 0.0045 * s * (g.rim - 0.3)
    }
    best.plate = g.id;
    best.rim = g.rim;
    best.plates = s;
    let edge = rise(best.inside, 0., 0.0011f64.max(fine));
    best.thick = high * edge * plates * (1. - gone);
    best.patch = edge * (1. - gone);
    best
}

// ---- Colour ----

struct Paint {
    tone: P,
    /** 0 mirror, 1 chalk. */
    rough: f64,
}
fn paint(k: u32, m: &Make, w: &Weather, at: &Place, f: &Form) -> Paint {
    let p = at.p;
    // Minerals: one by one if they are seen, their mean if not.
    let (mut mean, mut iron, mut last) = ([0.; 3], 0., 0.);
    for n in 0..4 {
        let next = if n == 3 { 1. } else { bound(m, f.band, n) };
        mean = add(mean, m.minerals[n].tone, next - last);
        iron += m.minerals[n].iron * (next - last);
        last = next;
    }
    let one = m.minerals[pick(m, f.band, draw(f.pick, 1))];
    let own = 0.78 + 0.44 * draw(f.pick, 5);
    let mut tone = blend(mean, times(one.tone, own), f.seen);
    let mean_iron = iron;
    iron = mix(iron, one.iron, f.seen);
    let mut rough = mix(
        0.9,
        mix(0.85, 0.22, one.shine * draw(f.pick, 6)),
        f.seen * (1. - f.old * w.rind),
    );
    // Grains never average out fully: clusters of them stay visible.
    let clump = noise(sub(k, 58), times(turn(p), 6.)) * seen(0.055, at.fine)
        + 0.6 * noise(sub(k, 72), times(p, 47.)) * seen(0.021, at.fine);
    tone = times(tone, 1. + 0.3 * clump);
    tone = blend(tone, [0.62, 0.6, 0.55], 0.85 * f.vein);

    // Old faces: light minerals turn chalky, iron turns to rust and spreads.
    let old = f.old;
    let grey = (tone[0] + tone[1] + tone[2]) / 3.;
    let fine = at.fine;
    let broad = 1.1 * noise(sub(k, 79), [p[0] * 0.13, p[1] * 0.07, p[2] * 0.13])
        + 0.6 * noise(sub(k, 80), [p[0] * 0.45, p[1] * 0.22, p[2] * 0.45]) * seen(2.2, fine)
        + 0.4 * noise(sub(k, 73), [p[0] * 1.7, p[1] * 0.8, p[2] * 1.7]) * seen(0.6, fine)
        + 0.3 * noise(sub(k, 74), [p[0] * 6., p[1] * 2.5, p[2] * 6.]) * seen(0.17, fine);
    // The chalky skin is thick in patches and gone between them.
    let skin = w.rind
        * old
        * rise(
            noise(sub(k, 7), times(p, 3.))
                + 0.5 * noise(sub(k, 8), times(p, 11.)) * seen(0.09, fine)
                + 0.3 * clump,
            -0.3,
            0.3,
        );
    let chalk = grey * 0.86 + 0.09 * skin;
    tone = blend(
        tone,
        [chalk * 0.99, chalk * 0.985, chalk * 0.96],
        0.25 * w.rind * old + 0.5 * skin,
    );
    let stain = w.rust
        * old
        * clamp(
            iron * mix(0.55, 0.25, f.seen)
                + mean_iron * (0.25 + 2.6 * broad)
                + 0.5 * f.pit * mean_iron,
        );
    let rust = blend(
        [0.30, 0.115, 0.032],
        [0.42, 0.23, 0.085],
        clamp(0.5 + 1.4 * clump),
    );
    tone = blend(
        tone,
        [
            rust[0] * (0.22 + 1.5 * grey),
            rust[1] * (0.22 + 1.5 * grey),
            rust[2] * (0.22 + 1.5 * grey),
        ],
        0.8 * clamp(stain),
    );
    tone = times(tone, 1. - w.space * old * 0.42 * clamp(1. + broad));

    // What liquid leaves on its way down from a ledge.
    let steep = rise(at.n[1].abs(), 0.88, 0.45);
    let sway = 0.05 * noise(sub(k, 75), times(p, 2.));
    let lane = 0.75 * noise(sub(k, 55), [p[0] * 0.31, p[1] * 0.011, p[2] * 0.31])
        + 0.8
            * noise(
                sub(k, 56),
                [(p[0] + sway) * 1.1, p[1] * 0.035, (p[2] + sway) * 1.1],
            )
            * seen(0.9, fine)
        + 0.8
            * noise(
                sub(k, 76),
                [(p[0] + sway) * 4., p[1] * 0.11, (p[2] + sway) * 4.],
            )
            * seen(0.25, fine)
        + 0.6
            * noise(
                sub(k, 77),
                [(p[0] + sway) * 13., p[1] * 0.35, (p[2] + sway) * 13.],
            )
            * seen(0.077, fine)
        + 0.35 * noise(sub(k, 78), [p[0] * 47., p[1] * 1.3, p[2] * 47.]) * seen(0.021, at.fine);
    // Each lane reaches its own way down and thins out there.
    // Liquid leaves a ledge at a few places only, and fades over a way that
    // depends on how much comes.
    let spring = rise(
        noise(sub(k, 59), [p[0] * 0.12, p[1] * 0.012, p[2] * 0.12])
            + 0.6 * noise(sub(k, 60), [p[0] * 0.37, p[1] * 0.02, p[2] * 0.37]),
        0.02,
        0.5,
    );
    let left = 1. / (1. + at.drop / (3. + 22. * spring));
    let run = w.seep * steep * rise(lane + 1.1 * spring * left - 0.17, 0., 0.5) * left * old;
    // It is thick or not there: thin films wear off as fast as they grow.
    let gate = noise(sub(k, 57), [p[0] * 0.047, p[1] * 0.06, p[2] * 0.047]);
    let film = w.coat
        * (0.62
            + 2.3 * gate
            + 0.45 * broad
            + (0.35 + 1.3 * spring) * lane * steep
            + 0.6 * spring * left * steep
            + 0.25 * clump
            - 0.7 * at.edge)
        * rise(at.open, 0.05, 0.4)
        + 0.5 * w.coat * run;
    let coat = old * rise(film, 0., 1.05);
    tone = blend(
        tone,
        times(w.coat_tone, 0.8 + 0.5 * clamp(0.5 + clump)),
        0.93 * coat,
    );
    rough = mix(rough, 0.5, coat * 0.8);
    // Where life is wet, the lanes hold a dark film. Rock that dissolves
    // leaves a white crust beside them.
    tone = blend(tone, [0.035, 0.036, 0.031], 0.9 * run * w.film);
    tone = blend(
        tone,
        [0.52, 0.5, 0.45],
        0.6 * w.seep * w.lime * steep * rise(lane, -0.1, -0.42) * old,
    );

    // Dirt gathers in hollows, and rubbed crests are pale.
    let dirt = blend(times(w.air.dust_tone, 0.3), [0.05, 0.042, 0.03], w.film);
    tone = blend(
        tone,
        dirt,
        0.55 * f.pit * (0.25 + 0.75 * old) * clamp(w.rind + w.air.dust),
    );

    // Lichen. Its colours are sunscreens: grey, yellow, orange, black.
    let l = &f.lichen;
    if l.patch > 0. {
        let u = draw(l.id, 5);
        let lime = clamp(w.lime * 1.4);
        let sun = at.open;
        let (a, b, c) = (
            0.04 + 0.12 * lime,
            0.05 + 0.12 * lime + 0.2 * (1. - lime) * sun,
            0.42 + 0.06 * sun,
        );
        let pigment = if u < a {
            [0.33, 0.155, 0.045]
        } else if u < b {
            [0.225, 0.235, 0.13]
        } else if u < c {
            [0.055, 0.053, 0.047]
        } else if u < 0.8 {
            [0.17, 0.185, 0.15]
        } else {
            [0.33, 0.345, 0.31]
        };
        let v = 0.75 + 0.5 * draw(l.id, 6);
        let mut skin = times(pigment, v * (1. + 0.3 * clump));
        // The growing rim is pale, or black where the crust has not closed.
        let rim = 1. - rise(l.inside, 0.0008, 0.0035);
        skin = if draw(l.id, 7) < 0.3 {
            blend(skin, [0.05, 0.05, 0.045], 0.7 * rim)
        } else {
            blend(
                skin,
                times(add(skin, [0.35, 0.36, 0.3], 1.), 0.75),
                0.55 * rim,
            )
        };
        // Fruit bodies in the older part.
        let s = l.plates;
        let fruit = s
            * rise(l.inside, 0.004, 0.012)
            * if draw(l.plate, 9) < 0.16 {
                rise(l.rim, 0.05, 0.3)
            } else {
                0.
            };
        skin = blend(skin, times(pigment, 0.35), 0.8 * fruit);
        skin = times(skin, 1. - 0.35 * s * (1. - rise(l.rim, 0.02, 0.25)));
        tone = blend(tone, skin, 0.95 * l.patch);
        rough = mix(rough, 0.95, l.patch);
    }
    let dust = times(w.air.dust_tone, 0.9 + 0.3 * clump);
    tone = blend(tone, dust, 0.94 * f.dusty);
    // A breath of dust on everything that faces up.
    tone = blend(
        tone,
        dust,
        0.35 * w.air.dust * rise(at.n[1], 0.1, 0.9) * (0.6 + 0.4 * f.pit),
    );
    rough = mix(rough, 1., f.dusty);
    // Liquid in the pores lets light in deeper: darker, richer, shinier.
    let t = tone;
    let soak = at.wet * mix(0.35, 1., clamp(w.rind + f.dusty + l.patch));
    for i in 0..3 {
        tone[i] = t[i] * mix(1., 0.36 + 0.42 * t[i], soak)
    }
    rough = mix(rough, 0.3, 0.85 * rise(at.wet, 0.2, 0.9));
    rough = mix(rough, 0.03, f.pool);
    Paint {
        tone: [tone[0].max(0.004), tone[1].max(0.004), tone[2].max(0.004)],
        rough,
    }
}

// ---- Test rocks and airs: data, each a combination, none a special case ----

const fn mineral(share: f64, tone: P, iron: f64, hard: f64, shine: f64) -> Mineral {
    Mineral {
        share,
        tone,
        iron,
        hard,
        shine,
    }
}
const PLAIN: Make = Make {
    name: "",
    minerals: [mineral(1., [0.3; 3], 0., 0.6, 0.); 4],
    grain_m: 0.001,
    flat: 1.,
    layer_m: 0.05,
    layers: 0.,
    folded: 0.,
    gas: 0.,
    gas_m: 0.01,
    dissolves: 0.,
    veins: 0.1,
    breaks: 1.,
};
const EARTH: Air = Air {
    pressure_pa: 101325.,
    oxygen: 1.,
    liquid_m_y: 0.9,
    dust: 0.05,
    dust_tone: [0.36, 0.28, 0.19],
    life: 1.,
    bare_ky: 8.,
    flakes: 0.5,
};
const DESERT: Air = Air {
    liquid_m_y: 0.12,
    dust: 0.4,
    dust_tone: [0.46, 0.30, 0.18],
    life: 0.35,
    bare_ky: 20.,
    flakes: 0.45,
    ..EARTH
};
const MARS: Air = Air {
    pressure_pa: 610.,
    oxygen: 0.5,
    liquid_m_y: 0.,
    dust: 0.9,
    dust_tone: [0.40, 0.19, 0.075],
    life: 0.,
    bare_ky: 2e5,
    flakes: 0.35,
};
const MOON: Air = Air {
    pressure_pa: 0.,
    oxygen: 0.,
    liquid_m_y: 0.,
    dust: 0.,
    dust_tone: [0.11, 0.105, 0.095],
    life: 0.,
    bare_ky: 4e3,
    flakes: 0.2,
};
const TITAN: Air = Air {
    pressure_pa: 146700.,
    oxygen: 0.,
    liquid_m_y: 0.2,
    dust: 0.6,
    dust_tone: [0.27, 0.14, 0.045],
    life: 0.,
    bare_ky: 100.,
    flakes: 0.15,
};
fn rocks() -> Vec<(Make, Air)> {
    let quartz = mineral(0.3, [0.22, 0.21, 0.2], 0., 1., 0.7);
    vec![
        (
            Make {
                name: "granite",
                minerals: [
                    mineral(0.42, [0.44, 0.42, 0.385], 0.03, 0.62, 0.8),
                    mineral(0.14, [0.42, 0.27, 0.2], 0.08, 0.58, 0.8),
                    quartz,
                    mineral(0.14, [0.035, 0.034, 0.033], 0.8, 0.15, 0.9),
                ],
                grain_m: 0.005,
                veins: 0.12,
                ..PLAIN
            },
            EARTH,
        ),
        (
            Make {
                name: "gneiss",
                minerals: [
                    mineral(0.4, [0.55, 0.52, 0.48], 0.03, 0.65, 0.7),
                    quartz,
                    mineral(0.12, [0.2, 0.2, 0.2], 0.4, 0.45, 0.5),
                    mineral(0.18, [0.04, 0.042, 0.045], 0.8, 0.15, 0.9),
                ],
                grain_m: 0.0022,
                flat: 3.5,
                layer_m: 0.009,
                layers: 2.2,
                folded: 0.6,
                veins: 0.18,
                ..PLAIN
            },
            EARTH,
        ),
        (
            Make {
                name: "limestone",
                minerals: [
                    mineral(0.7, [0.41, 0.385, 0.33], 0.02, 0.6, 0.1),
                    mineral(0.2, [0.33, 0.305, 0.26], 0.05, 0.75, 0.2),
                    mineral(0.07, [0.22, 0.2, 0.17], 0.2, 0.3, 0.),
                    mineral(0.03, [0.6, 0.58, 0.54], 0., 0.9, 0.8),
                ],
                grain_m: 0.0014,
                layer_m: 0.06,
                layers: 0.35,
                folded: 0.05,
                dissolves: 0.75,
                veins: 0.3,
                breaks: 0.8,
                ..PLAIN
            },
            EARTH,
        ),
        (
            Make {
                name: "sandstone",
                minerals: [
                    mineral(0.55, [0.58, 0.42, 0.28], 0.08, 0.85, 0.2),
                    mineral(0.25, [0.52, 0.32, 0.2], 0.15, 0.6, 0.2),
                    mineral(0.15, [0.44, 0.23, 0.13], 0.5, 0.35, 0.),
                    mineral(0.05, [0.12, 0.08, 0.06], 0.9, 0.5, 0.2),
                ],
                grain_m: 0.0006,
                layer_m: 0.014,
                layers: 0.6,
                folded: 0.12,
                veins: 0.03,
                ..PLAIN
            },
            DESERT,
        ),
        (
            Make {
                name: "shale",
                minerals: [
                    mineral(0.4, [0.2, 0.2, 0.2], 0.1, 0.5, 0.2),
                    mineral(0.3, [0.15, 0.15, 0.16], 0.15, 0.4, 0.3),
                    mineral(0.2, [0.1, 0.1, 0.11], 0.3, 0.3, 0.3),
                    mineral(0.1, [0.05, 0.05, 0.055], 0.7, 0.3, 0.2),
                ],
                grain_m: 0.0003,
                flat: 5.,
                layer_m: 0.005,
                layers: 1.,
                folded: 0.05,
                breaks: 0.45,
                ..PLAIN
            },
            EARTH,
        ),
        (
            Make {
                name: "basalt",
                minerals: [
                    mineral(0.12, [0.2, 0.2, 0.19], 0.05, 0.6, 0.6),
                    mineral(0.45, [0.075, 0.075, 0.078], 0.35, 0.55, 0.3),
                    mineral(0.38, [0.05, 0.05, 0.053], 0.45, 0.5, 0.3),
                    mineral(0.05, [0.09, 0.1, 0.035], 0.7, 0.2, 0.7),
                ],
                grain_m: 0.0009,
                gas: 0.85,
                gas_m: 0.032,
                veins: 0.05,
                ..PLAIN
            },
            EARTH,
        ),
        (
            Make {
                name: "mars",
                minerals: [
                    mineral(0.12, [0.2, 0.2, 0.19], 0.05, 0.6, 0.6),
                    mineral(0.4, [0.085, 0.082, 0.082], 0.35, 0.55, 0.3),
                    mineral(0.38, [0.055, 0.052, 0.053], 0.45, 0.5, 0.3),
                    mineral(0.1, [0.09, 0.1, 0.035], 0.7, 0.2, 0.7),
                ],
                grain_m: 0.0012,
                gas: 0.25,
                gas_m: 0.012,
                layer_m: 0.03,
                layers: 0.25,
                veins: 0.1,
                ..PLAIN
            },
            MARS,
        ),
        (
            Make {
                name: "moon",
                minerals: [
                    mineral(0.7, [0.4, 0.39, 0.37], 0., 0.6, 0.5),
                    mineral(0.15, [0.28, 0.27, 0.25], 0.1, 0.6, 0.3),
                    mineral(0.1, [0.15, 0.145, 0.13], 0.4, 0.5, 0.3),
                    mineral(0.05, [0.06, 0.06, 0.055], 0.6, 0.5, 0.4),
                ],
                grain_m: 0.003,
                veins: 0.04,
                ..PLAIN
            },
            MOON,
        ),
        (
            Make {
                name: "titan",
                minerals: [
                    mineral(0.5, [0.5, 0.45, 0.37], 0., 0.6, 0.9),
                    mineral(0.28, [0.4, 0.33, 0.24], 0., 0.65, 0.8),
                    mineral(0.17, [0.26, 0.18, 0.1], 0., 0.3, 0.2),
                    mineral(0.05, [0.1, 0.06, 0.03], 0., 0.2, 0.),
                ],
                grain_m: 0.006,
                layer_m: 0.05,
                layers: 0.4,
                folded: 0.2,
                dissolves: 0.3,
                veins: 0.15,
                breaks: 0.7,
                ..PLAIN
            },
            TITAN,
        ),
        (
            Make {
                name: "chondrite",
                minerals: [
                    mineral(0.2, [0.17, 0.16, 0.15], 0.1, 0.8, 0.3),
                    mineral(0.2, [0.1, 0.095, 0.09], 0.2, 0.7, 0.2),
                    mineral(0.57, [0.045, 0.043, 0.042], 0.3, 0.3, 0.),
                    mineral(0.03, [0.4, 0.38, 0.35], 1., 0.9, 1.),
                ],
                grain_m: 0.0015,
                veins: 0.02,
                ..PLAIN
            },
            MOON,
        ),
    ]
}

// ---- Pictures ----

/// A shape to put the skin on: distance, and the ground it stands on.
struct Scene {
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
    fn base(&self, p: P) -> (f64, bool) {
        if let Some(c) = &self.cliff {
            let f = c.solid(p, COARSE * 1.5);
            return (f.distance, f.kind == 1);
        }
        let ground = p[1] - 0.03 * noise(77, times(p, 1.3)) - 0.012 * noise(78, times(p, 5.));
        let mut d = 1e9f64;
        if let Some(stone) = &self.stone {
            d = stone.distance(p, COARSE)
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
    fn normal(&self, p: P, e: f64) -> P {
        let g = |v: P| self.base(add(p, v, e)).0 - self.base(add(p, v, -e)).0;
        unit([g([1., 0., 0.]), g([0., 1., 0.]), g([0., 0., 1.])])
    }
    fn place(&self, p: P, fine: f64) -> Place {
        let n = self.normal(p, 0.02);
        let mut open = 0.;
        for (r, w) in [(0.1, 0.3), (0.3, 0.35), (0.9, 0.35)] {
            open +=
                clamp(self.base(add(add(p, n, r * 0.6), [0., 1., 0.], r * 0.6)).0 / (r * 0.85)) * w
        }
        // Way up to the ledge or rim that liquid comes from.
        let mut drop = 25.;
        // It is a place above that is inside rock, or one that nothing hangs over.
        let ends = |y: f64| {
            let d = self.base(add(add(p, n, 0.05), [0., 1., 0.], y)).0;
            d < 0. || d > 0.05 + 0.6 * y
        };
        let (mut low, mut y) = (0.05, 0.12);
        while y < 25. && !ends(y) {
            low = y;
            y *= 1.55
        }
        if y < 25. {
            for _ in 0..5 {
                let m = 0.5 * (low + y);
                if ends(m) { y = m } else { low = m }
            }
            drop = y
        }
        let edge = rise(dot(n, self.normal(p, 0.09)), 0.99, 0.85);
        let up = self.stone.as_ref().map_or(p[1], |s| p[1] - s.centre[1]);
        Place {
            p,
            bed: up + 0.12 * p[0] + 0.05 * p[2],
            n,
            open,
            drop,
            edge,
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
        px: f64,
        steps: usize,
    ) -> Option<(f64, bool)> {
        for _ in 0..steps {
            let (q, g) = self.base(add(o, d, t));
            if q < (px * t * 0.5).max(1e-4) {
                return Some((t, g));
            }
            t += q * 0.85;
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
            if self.cliff.is_some() { 3000. } else { 60. },
            px,
            400,
        ) else {
            return sky(d);
        };
        let p = add(eye, d, t);
        let fine = (px * t).max(0.00004);
        let mut at = self.place(p, fine);
        if ground {
            at.n = self.normal(p, 0.03)
        }
        // Ground: loose bits of the same rock in its own dust.
        let first = at;
        let lift = |q: P| -> f64 {
            if !ground {
                let mut a = first;
                a.p = q;
                a.bed += q[1] - p[1] + 0.12 * (q[0] - p[0]) + 0.05 * (q[2] - p[2]);
                return form(self.key, &self.make, &self.weather, &a).h;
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
        at.p = q;
        at.bed = first.bed + q[1] - p[1] + 0.12 * (q[0] - p[0]) + 0.05 * (q[2] - p[2]);
        let h = lift(q);
        let (gx, gy) = (
            (lift(add(q, side, e)) - lift(add(q, side, -e))) / (2. * e),
            (lift(add(q, other, e)) - lift(add(q, other, -e))) / (2. * e),
        );
        let base = if ground {
            at.n
        } else {
            self.normal(p, (fine * 1.5).max(0.004))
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
            for m in self.make.minerals {
                mean = add(mean, m.tone, m.share)
            }
            let tone = times(
                blend(air.dust_tone, mean, 0.35),
                c * (0.85 + 0.35 * noise(96, times(q, 21.))),
            );
            Paint {
                tone: blend(tone, times(tone, 0.45), self.wet),
                rough: mix(1., 0.4, self.wet),
            }
        } else {
            let f = form(self.key, &self.make, &self.weather, &at);
            paint(self.key, &self.make, &self.weather, &at, &f)
        };
        // Sun: past the large form, then past the relief beside it.
        let mut lit = if dot(n, sun) > 0.
            && self
                .march(add(p, base, 0.012), sun, 0.004, 12., 0.001, 70)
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
                s.march(from, fw, 0., 9., 0.001, 200).map_or(1., |x| x.0),
            );
            let n = unit(add(s.normal(to, 0.08), [0.35, 0.1, 0.3], 1.));
            (
                add(to, n, if view == "hand" { 0.45 } else { 0.12 }),
                to,
                0.7,
            )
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
        let key = bedrock::child(4100 + seed as u64, i as i64);
        let s = Scene {
            cliff,
            stone: (!wall).then(|| {
                let rock = bedrock::Rock {
                    bed_m: 1.4,
                    crack_m: 2.,
                    hard: 0.9,
                    grain_m: 0.02,
                    dissolves: 0.,
                };
                let rest = rubble::Rest {
                    foot: [0.; 3],
                    flat: [0., 1., 0.],
                    sunk: 0.1,
                    travel: 0.1,
                };
                rubble::Stone::new(key, 0, &rock, 0.62, rest)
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
            .position(|r| r.0.name == a[5])
            .expect("a rock of the list");
        show(&list[i], i as u32, w, h)
    };
    let mut f = std::fs::File::create(&a[1]).unwrap();
    write!(f, "P6\n{} {}\n255\n", w, h).unwrap();
    f.write_all(&out.concat()).unwrap();
}
