//! Towers of an icefall. Where a glacier drops over a steep step in its bed it
//! breaks right through. The towers are the glacier itself: cells that cracks
//! have parted, in rows across the flow, joined at the foot and leaning
//! downhill. Some large cells stay whole as slabs, some shatter into ridges and
//! some sink and fill with snow. Each piece is a pure function of its place, with
//! the mesh and the contact of a loose stone.
use gravity_environment::planet::{
    bedrock::{Key, Rock, child, cross, draw, noise, unit},
    rubble::{Lie, Stone},
};

/// Place of ice after the rocks of the land and lava.
pub(super) const ICE: usize = 4;
/// Greatest width of a piece. The browser's `boulders.ts` must use the same.
pub(super) const WIDEST_M: f64 = 36.;
/// Level ice below this slope stays whole.
const LEVEL: f64 = 0.2;
const ROCK: Rock = Rock {
    bed_m: 9.,
    crack_m: 9.,
    hard: 0.4,
    grain_m: 0.03,
    dissolves: 0.1,
};

fn rise(v: f64, low: f64, high: f64) -> f64 {
    let t = ((v - low) / (high - low)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// One cell for every square `pitch_m` wide, `long` times as long across the
/// flow as along it.
struct Net {
    key: Key,
    pitch_m: f64,
    long: f64,
    /// Greatest reach of a cell from its middle.
    reach_m: f64,
}
impl Net {
    fn of(key: Key) -> [Net; 2] {
        [
            Net {
                key: child(key, 1),
                pitch_m: 25.,
                long: 1.7,
                reach_m: 21.,
            },
            Net {
                key: child(key, 2),
                pitch_m: 8.,
                long: 1.8,
                reach_m: 12.,
            },
        ]
    }
    fn cell(&self, i: i64, j: i64) -> Key {
        child(child(self.key, i), j)
    }
    fn middle(&self, i: i64, j: i64) -> [f64; 2] {
        let k = self.cell(i, j);
        [
            (i as f64 + 0.05 + 0.9 * draw(k, 0)) * self.pitch_m,
            (j as f64 + 0.05 + 0.9 * draw(k, 1)) * self.pitch_m,
        ]
    }
    /// A step in the squeezed plane, where every cell is about round.
    fn squeezed(&self, v: [f64; 2], way: [f64; 2]) -> [f64; 2] {
        let l = self.long.sqrt();
        [
            (v[0] * way[0] + v[1] * way[1]) * l,
            (v[1] * way[0] - v[0] * way[1]) / l,
        ]
    }
    /// The cell that holds a point.
    fn owner(&self, [x, z]: [f64; 2], way: [f64; 2]) -> (Key, [f64; 2]) {
        let at = [x, z].map(|v| (v / self.pitch_m).floor() as i64);
        let mut best = (f64::MAX, (0, [x, z]));
        for (a, b) in (-2..=2).flat_map(|b| (-2..=2).map(move |a| (a, b))) {
            let m = self.middle(at[0] + a, at[1] + b);
            let q = self.squeezed([m[0] - x, m[1] - z], way);
            let d = q[0] * q[0] + q[1] * q[1];
            if d < best.0 {
                best = (d, (self.cell(at[0] + a, at[1] + b), m));
            }
        }
        best.1
    }
}

/// What became of a large cell.
#[derive(PartialEq)]
enum Fate {
    Whole,
    Shattered,
    Sunk,
}
/// Whole benches lie side by side, and so do the ridges between them.
fn fate(all: Key, k: Key, [x, z]: [f64; 2]) -> Fate {
    let zone = noise(child(all, -2), [x / 75., 0., z / 75.]) + 0.5 * (draw(k, 5) - 0.5);
    if zone > -0.06 {
        Fate::Whole
    } else if zone > -0.42 {
        Fate::Shattered
    } else {
        Fate::Sunk
    }
}
/// How high a large cell stands where the ice has parted most. Neighbours were
/// one surface once. Some have dropped by a step since.
fn stands(all: Key, k: Key, [x, z]: [f64; 2]) -> f64 {
    let swell = noise(child(all, -3), [x / 60., 0., z / 60.]);
    let (step, d) = (draw(k, 6), draw(k, 7) - 0.5);
    7. + 5. * swell
        + 1.4 * d
        + if step > 0.74 {
            14. * (step - 0.74) + 1.
        } else {
            0.
        }
}

/// Pieces at least `least` metres wide with their middle in a rectangle, low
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
    let nets = Net::of(child(key, 0x1ce));
    for (n, net) in nets.iter().enumerate() {
        if 2. * net.reach_m / 1.25 < least {
            continue;
        }
        // Squares of about 70 m are looked at together. Most land has no glacier.
        let group = [3, 9][n];
        let wide = net.pitch_m * group as f64;
        let cells = [0, 1].map(|a| [low[a], high[a]].map(|v| (v / net.pitch_m).floor() as i64));
        let groups = cells.map(|c| c.map(|v| v.div_euclid(group)));
        for (gj, gi) in (groups[1][0]..=groups[1][1])
            .flat_map(|j| (groups[0][0]..=groups[0][1]).map(move |i| (j, i)))
        {
            let corners = [(0., 0.), (1., 0.), (0., 1.), (1., 1.), (0.5, 0.5)]
                .map(|(a, b)| [(gi as f64 + a) * wide, (gj as f64 + b) * wide]);
            if !corners.iter().any(|c| ice(c[0], c[1]) > 0.) {
                continue;
            }
            let heights = corners.map(|c| lie.height(c[0], c[1]));
            let drop = heights.iter().fold(f64::MIN, |a, b| a.max(*b))
                - heights.iter().fold(f64::MAX, |a, b| a.min(*b));
            if drop < 0.5 * LEVEL * wide {
                continue;
            }
            let span = |c: [i64; 2], g: i64| c[0].max(g * group)..=c[1].min((g + 1) * group - 1);
            for j in span(cells[1], gj) {
                for i in span(cells[0], gi) {
                    let [x, z] = net.middle(i, j);
                    if x < low[0] || x >= high[0] || z < low[1] || z >= high[1] {
                        continue;
                    }
                    if n == 0 && fate(net.key, net.cell(i, j), [x, z]) != Fate::Whole {
                        continue;
                    }
                    // A step in the ice, not the rock wall beside level ice.
                    let share = [
                        (0., 0.),
                        (24., 0.),
                        (-24., 0.),
                        (0., 24.),
                        (0., -24.),
                        (22., 22.),
                        (22., -22.),
                        (-22., 22.),
                        (-22., -22.),
                    ]
                    .iter()
                    .map(|(a, b)| ice(x + a, z + b))
                    .fold(1., f64::min);
                    let share = rise(share, 0.6, 0.95);
                    if share > 0.
                        && let Some(piece) = piece(&nets, n, lie, share, (i, j))
                        && 2. * piece.half >= least
                    {
                        out.push(piece);
                    }
                }
            }
        }
    }
    out
}

fn piece(
    nets: &[Net; 2],
    n: usize,
    lie: &impl Lie,
    share: f64,
    (i, j): (i64, i64),
) -> Option<Stone> {
    let net = &nets[n];
    let [x, z] = net.middle(i, j);
    let k = net.cell(i, j);
    let d = |n| draw(k, 10 + n);
    // The slope of the whole step, not of one facet of the ground.
    let far = 24.;
    let h = |a: f64, b: f64| lie.height(x + a, z + b);
    let fall = [
        (h(-far, 0.) - h(far, 0.)) / (2. * far),
        (h(0., -far) - h(0., far)) / (2. * far),
    ];
    let grade = fall[0].hypot(fall[1]);
    // How far the ice has parted. From a cliff the towers fall.
    let pull = share * rise(grade, LEVEL, 0.42) * (1. - rise(grade, 1.5, 2.1));
    if pull < 0.06 {
        return None;
    }
    let way = [fall[0] / grade, fall[1] / grade];
    let high = if n == 0 {
        stands(net.key, k, [x, z])
    } else {
        // Ridges of one large cell keep about the height that it had.
        let (owner, at) = nets[0].owner([x, z], way);
        let left = match fate(nets[0].key, owner, at) {
            Fate::Whole => return None,
            Fate::Shattered => 1.,
            Fate::Sunk => 0.12,
        };
        let sunk = if d(2) < 0.22 { 0.2 + 0.5 * d(3) } else { 1. };
        left * sunk * (0.95 * stands(nets[0].key, owner, at) + 4. * (d(4) - 0.4))
    };
    let wave = noise(child(nets[0].key, -1), [x / 110., 0., z / 110.]);
    let top = pull * high * (1. + 0.4 * wave);
    if top < 0.6 {
        return None;
    }
    let lean = [0.07, 0.2][n];
    let up = unit([
        0.4 * fall[0] + lean * (d(0) - 0.5),
        1.,
        0.4 * fall[1] + lean * (d(1) - 0.5),
    ]);
    let east = unit(cross(up, [0., 0., 1.]));
    let axes = [east, up, cross(east, up)];

    // The sides that it shares with its neighbours, the nearest first.
    let mut sides: Vec<[f64; 3]> = vec![];
    for (a, b) in (-3..=3).flat_map(|b| (-3..=3).map(move |a| (a, b))) {
        if (a, b) == (0, 0) {
            continue;
        }
        let at = net.middle(i + a, j + b);
        let q = net.squeezed([at[0] - x, at[1] - z], way);
        let l = net.long.sqrt();
        // The bisector in the squeezed plane, back in metres.
        let s = [q[0] * l, q[1] / l];
        let out = [s[0] * way[0] - s[1] * way[1], s[0] * way[1] + s[1] * way[0]];
        let l = out[0].hypot(out[1]);
        let off = 0.5 * (q[0] * q[0] + q[1] * q[1]) / l;
        // Both sides of a crack draw the same width. The feet touch, but here and
        // there a crevasse across the flow stays open to the ground.
        let both = child(child(net.key, 2 * i + a), 2 * j + b);
        let across = ((out[0] * way[0] + out[1] * way[1]) / l).abs();
        let gap = [3.5, 2.][n] * rise(draw(both, 40), 0.75, 1.) * rise(across, 0.6, 0.95) - 0.6;
        sides.push([out[0] / l, out[1] / l, off - 0.5 * gap]);
    }
    sides.sort_by(|a, b| a[2].total_cmp(&b[2]));
    let mut cell = vec![[-60., -60.], [60., -60.], [60., 60.], [-60., 60.]];
    let mut walls: Vec<[f64; 3]> = vec![];
    for s in sides {
        let over = |p: &[f64; 2]| p[0] * s[0] + p[1] * s[1] - s[2];
        if cell.iter().all(|p| over(p) <= 0.) {
            continue;
        }
        let mut next = vec![];
        for (n, p) in cell.iter().enumerate() {
            let q = &cell[(n + 1) % cell.len()];
            let (a, b) = (over(p), over(q));
            if a <= 0. {
                next.push(*p);
            }
            if (a < 0.) != (b < 0.) && a != b {
                let t = a / (a - b);
                next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
            }
        }
        cell = next;
        walls.push(s);
        if cell.len() < 3 || walls.len() == 10 {
            break;
        }
    }
    let radius = cell.iter().map(|p| p[0].hypot(p[1])).fold(0., f64::max);
    if cell.len() < 3 || radius < 1.2 {
        return None;
    }
    let radius = radius.min(net.reach_m);

    let deep = 1. + radius * grade;
    let tall = top + deep;
    let mut planes: Vec<[f64; 4]> = walls
        .iter()
        .enumerate()
        .map(|(m, s)| {
            // Furrows are open at the top and closed at the foot. The sun has
            // eaten the sides that face up and down the flow. Fresh ones stand.
            let m = m as i64;
            let along = (s[0] * way[0] + s[1] * way[1]).abs();
            let t =
                0.01 + [0.05, 0.1][n] * d(20 + m) + along * [0.1, 0.3][n] * d(30 + m) * d(30 + m);
            let c = 1. / (1. + t * t).sqrt();
            [
                s[0] * c,
                t * c,
                s[1] * c,
                (s[2] - t * (0.5 * tall - deep)) * c,
            ]
        })
        .collect();
    // A slab keeps the old surface as its top, tipped a little. Of a ridge two
    // slopes are left that meet in a crest across the flow.
    let slopes: &[f64] = if n == 0 || d(8) < 0.45 {
        &[1.]
    } else {
        &[1., -1.]
    };
    let middle = radius * 0.5 * (d(5) - 0.5);
    for (m, sign) in slopes.iter().enumerate() {
        let m = m as i64;
        let t = if slopes.len() == 1 {
            // It falls with the glacier, though less than the bed: in steps.
            (0.1 + 0.5 * d(40)) * grade
        } else {
            0.2 + 0.9 * d(40 + m)
        };
        let along = [0.1, 0.7][n] * (d(42 + m) - 0.5);
        let out = unit([
            sign * way[0] * t - way[1] * along,
            1.,
            sign * way[1] * t + way[0] * along,
        ]);
        let at = middle * (out[0] * way[0] + out[2] * way[1]);
        planes.push([out[0], out[1], out[2], 0.5 * tall * out[1] + at]);
    }
    planes.push([0., -1., 0., 0.5 * tall]);
    let reach = (0.55 * tall).hypot(radius).min(0.625 * WIDEST_M);
    let mid = 0.5 * tall - deep;
    let centre = [x + up[0] * mid, h(0., 0.) + up[1] * mid, z + up[2] * mid];
    // Snow lies deep on a wide top, slides off a ridge and drifts over what is low.
    let low = 1. - rise(top, 1.5, 5.);
    let snow = ([0.08, 0.1][n] * (0.6 + 0.8 * d(7)) + 0.5 * low) * radius;
    Some(Stone::cut(
        (k, ICE),
        &ROCK,
        (centre, reach),
        axes,
        &planes,
        snow,
    ))
}
