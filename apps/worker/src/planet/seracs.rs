//! Towers of an icefall. Where a glacier drops over a steep bed it breaks into
//! fins that stand on edge across the flow, with smaller blocks between them.
//! Each is a pure function of its place, with the shape and the contact of a
//! loose stone.
use gravity_environment::planet::{
    bedrock::{Key, Rock, child, cross, draw, noise, unit},
    rubble::{Lie, Rest, Stone},
};

/// Place of ice after the rocks of the land and lava.
pub(super) const ICE: usize = 4;
/// Greatest width of a tower. The browser's `boulders.ts` must use the same.
pub(super) const WIDEST_M: f64 = 22.;
/// Squares that are looked at together. Most land has no glacier.
const GROUP: i64 = 8;

struct Size {
    /// One place in every square this wide.
    pitch_m: f64,
    half_m: [f64; 2],
    /// Thickness along the flow.
    thick_m: f64,
    /// Share of the places that are taken.
    share: f64,
}
const SIZES: [Size; 2] = [
    Size {
        pitch_m: 8.5,
        half_m: [5., 0.5 * WIDEST_M],
        thick_m: 8.5,
        share: 0.9,
    },
    Size {
        pitch_m: 5.5,
        half_m: [2.2, 4.8],
        thick_m: 5.,
        share: 0.85,
    },
];

fn rise(v: f64, low: f64, high: f64) -> f64 {
    let t = ((v - low) / (high - low)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Towers at least `least` metres wide with their middle in a rectangle, low
/// sides included. `ice` is the share of glacier ice at a place.
pub(super) fn standing(
    key: Key,
    lie: &impl Lie,
    ice: impl Fn(f64, f64) -> f64,
    low: [f64; 2],
    high: [f64; 2],
    least: f64,
) -> Vec<Stone> {
    let mut out = vec![];
    let key = child(key, 0x1ce);
    for (n, size) in SIZES.iter().enumerate() {
        if 2. * size.half_m[1] < least {
            continue;
        }
        let of = child(key, n as i64);
        let wide = size.pitch_m * GROUP as f64;
        let cells = [0, 1].map(|a| [low[a], high[a]].map(|v| (v / size.pitch_m).floor() as i64));
        let groups = cells.map(|c| c.map(|v| v.div_euclid(GROUP)));
        for (gj, gi) in (groups[1][0]..=groups[1][1])
            .flat_map(|j| (groups[0][0]..=groups[0][1]).map(move |i| (j, i)))
        {
            let any = [(0., 0.), (1., 0.), (0., 1.), (1., 1.), (0.5, 0.5)]
                .iter()
                .any(|(a, b)| ice((gi as f64 + a) * wide, (gj as f64 + b) * wide) > 0.);
            if !any {
                continue;
            }
            let span = |c: [i64; 2], g: i64| c[0].max(g * GROUP)..=c[1].min((g + 1) * GROUP - 1);
            for j in span(cells[1], gj) {
                for i in span(cells[0], gi) {
                    let k = child(child(of, i), j);
                    let d = |n| draw(k, n);
                    let x = (i as f64 + 0.1 + 0.8 * d(0)) * size.pitch_m;
                    let z = (j as f64 + 0.1 + 0.8 * d(1)) * size.pitch_m;
                    let inside = x >= low[0] && x < high[0] && z >= low[1] && z < high[1];
                    let half = size.half_m[0] + (size.half_m[1] - size.half_m[0]) * d(2) * d(2);
                    if inside
                        && 2. * half >= least
                        && d(3) < size.share
                        && let Some(tower) = tower(key, k, lie, &ice, (x, z), half, size.thick_m)
                    {
                        out.push(tower);
                    }
                }
            }
        }
    }
    out
}

fn tower(
    key: Key,
    k: Key,
    lie: &impl Lie,
    ice: &impl Fn(f64, f64) -> f64,
    (x, z): (f64, f64),
    half: f64,
    thick_m: f64,
) -> Option<Stone> {
    let d = |n| draw(k, n);
    let wave = |n: i64, size: f64| noise(child(key, -n), [x / size, 0., z / size]);
    // Some stretches hold together. The land is dear to ask, so what can't
    // stand here leaves first.
    let belt = rise(wave(1, 120.) + 0.35 * wave(2, 31.), -0.3, 0.25);
    if belt < 0.05 {
        return None;
    }
    let share = ice(x, z);
    if share < 0.3 {
        return None;
    }
    // The steeper the bed, the more of the ice stands apart. From a cliff it
    // falls.
    let ground = lie.ground(x, z);
    let n = ground.normal;
    let grade = (n[0] * n[0] + n[2] * n[2]).sqrt() / n[1].max(0.1);
    let pull = belt * share * rise(grade, 0.24, 0.5) * (1. - rise(grade, 1., 1.5));
    if pull < 0.12 {
        return None;
    }
    // It stands upright, thin along the flow and broad across it.
    let up = unit([
        0.35 * (d(4) - 0.5) + 0.25 * n[0],
        1.,
        0.35 * (d(5) - 0.5) + 0.25 * n[2],
    ]);
    let across = unit(cross(
        up,
        [
            n[0] / grade + 0.8 * (d(6) - 0.5),
            0.,
            n[2] / grade + 0.8 * (d(8) - 0.5),
        ],
    ));
    let rock = Rock {
        bed_m: thick_m,
        crack_m: 9.,
        hard: 0.4,
        grain_m: 0.012,
        dissolves: 0.35,
    };
    let rest = Rest {
        foot: [0.; 3],
        flat: [0., 1., 0.],
        sunk: 0.,
        travel: 1.,
    };
    // Rows of high ones and hollows full of broken ice. None stands higher than
    // its own foot reaches down.
    let ridge = rise(wave(3, 27.), -0.45, 0.45);
    let top = pull * half * (0.35 + 0.5 * d(7) + 0.45 * ridge);
    Some(Stone::new(k, ICE, &rock, half, rest).placed(
        [up, cross(across, up), across],
        [x, ground.height + top - 0.8 * half, z],
    ))
}
