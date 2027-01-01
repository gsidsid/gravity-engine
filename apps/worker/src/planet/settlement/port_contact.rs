//! Flight contact through the open bays of the three authored ports.
//! Refine the legacy survey plots only over the swept hull. The same
//! slabs, sloping undersides and piers feed both surface height queries
//! and continuous part casts, in metres relative to the apron.
use super::{
    Block, Theme,
    obstacles::{EAST, SOUTH, Survey},
};

const EMPTY: f64 = f64::NEG_INFINITY;
// Allow for the float32 pose of a visible face at kilometre offsets.
const SEAM: f64 = 0.001;

pub(super) fn roof_below(
    theme: Theme,
    central: &[Block],
    [x, z]: [f64; 2],
    [dx, dz]: [f64; 2],
    top: f64,
) -> f64 {
    let mut q = Survey::profile([x, z, dx, dz], top);
    visit(theme, central, &mut q);
    q.roof
}

pub(super) fn visit(theme: Theme, central: &[Block], q: &mut Survey) {
    // Indices refer to port/layout.ts, copper/plan.ts and port/arcticPlan.ts.
    // Planning and small synthetic sites keep the original solid plots.
    let authored = q.top.is_finite()
        && central.len()
            >= match theme {
                Theme::Ice => 221,
                Theme::Badlands => 205,
                _ => 203,
            };
    for (i, &[x, z, w, d, h]) in central.iter().enumerate() {
        let plot = [x, z, w, d];
        if !q.meets(plot, [EMPTY, h]) {
            continue;
        }
        if !authored {
            q.slab(plot, [EMPTY, h]);
            continue;
        }
        match theme {
            Theme::Ice => frost(q, i, central[i]),
            Theme::Badlands => copper(q, i, central[i]),
            _ => range(q, i, central),
        }
    }
}

/// Elevation of the terrace beneath this structure. The safety plot
/// reserves five metres above the steel deck (port/fabrication.ts).
fn deck(central: &[Block], x: f64, z: f64) -> f64 {
    central[47..60]
        .iter()
        .filter_map(|&[a, b, w, d, h]| ((a - x).abs() < w && (b - z).abs() < d).then_some(h - 5.))
        .fold(0., f64::max)
}

fn strip(a: f64, b: f64) -> (f64, f64) {
    ((a + b) * 0.5, (b - a) * 0.5)
}

/// Cut an axis-aligned road or station passage through a plot. The
/// remaining walls extend all the way to the roof on each side.
fn cut(
    q: &mut Survey,
    [x, z, w, d, h]: Block,
    [west, east, north, south]: [f64; 4],
    [floor, lintel]: [f64; 2],
) {
    let (a, b, u, v) = (
        (x - w).max(west),
        (x + w).min(east),
        (z - d).max(north),
        (z + d).min(south),
    );
    for (l, r) in [(x - w, a), (b, x + w)] {
        if l < r {
            let (p, radius) = strip(l, r);
            q.slab([p, z, radius, d], [EMPTY, h]);
        }
    }
    for (l, r) in [(z - d, u), (v, z + d)] {
        if l < r {
            let (p, radius) = strip(l, r);
            q.slab([x, p, w, radius], [EMPTY, h]);
        }
    }
    if floor.is_finite() {
        q.slab([x, z, w, d], [EMPTY, floor]);
    }
    q.slab([x, z, w, d], [lintel, h]);
}

fn range(q: &mut Survey, i: usize, blocks: &[Block]) {
    let b = blocks[i];
    let [x, z, w, d, h] = b;
    let plot = [x, z, w, d];
    match i {
        // Regional roads enter the receiving quays and end at the locks.
        50 => cut(
            q,
            b,
            [-468. + SEAM, -446. - SEAM, z - d, -1034.],
            [0.161, 11.4],
        ),
        56 => cut(q, b, [1558., x + w, 50. + SEAM, 72. - SEAM], [0.161, 11.4]),
        57 => cut(
            q,
            b,
            [1553., x + w, 828. + SEAM, 850. - SEAM],
            [0.161, 11.4],
        ),
        60 => {
            // port/gate.ts. Leaning mirror castings with a wider foot,
            // utility trusses, overhead bridge and inspection carriage.
            let base = deck(blocks, x, z);
            for sign in [-1., 1.] {
                for (lip, rise) in [(62., 39.), (54., 216.)] {
                    let gap = 192. - lip;
                    let (p, r) = strip(gap, 254.);
                    q.slab([x, z + sign * p, 115., r], [EMPTY, h]);
                    let (p, r) = strip(gap - 0.456 * rise, gap);
                    q.slope(
                        [x, z + sign * p, r, 115.],
                        [0., -sign],
                        [base + rise, base],
                        [h; 2],
                    );
                }
                q.slab([x, z + sign * 47., 105.2, 4.1], [EMPTY, base + 8.1]);
                q.slab([x + 42.5, z + sign * 94., 26.5, 3.2], [EMPTY, base + 10.55]);
                for side in [-1., 1.] {
                    q.slab(
                        [x + side * 53.5, z + sign * 46., 5.5, 22.],
                        [EMPTY, base + 37.45],
                    );
                    q.slab(
                        [x + side * 46.417, z + sign * 57., 12., 20.1],
                        [EMPTY, base + 18.5],
                    );
                }
            }
            q.slab([x, z - 3., 45.5, 41.5], [base + 194.743, h]);
            q.slab([x, z, 101., 163.], [base + 206., h]);
            q.slab(plot, [EMPTY, base]);
        }
        62 | 63 => launch(q, b, deck(blocks, x, z), i == 63),
        115..=122 => guideway(q, i, blocks),
        // rangeIndustry.ts builds two skybridges over a solid podium.
        124 | 127 | 132 | 136 | 138 | 140 | 145 | 150 => {
            let gap = 4.139 * w / 49.;
            let base = deck(blocks, x, z);
            let scale = (h - base) / 229.;
            let (p, r) = strip(gap, w);
            for sign in [-1., 1.] {
                q.slab([x + sign * p, z, r, d], [EMPTY, h]);
            }
            q.slab(plot, [EMPTY, base + scale * 21.7085]);
            for [floor, roof] in [[54.5, 73.365], [125.5, 144.365]] {
                q.slab(plot, [base + floor * scale, base + roof * scale]);
            }
        }
        // Ground road cuts include the 0.12 m projecting light strip.
        163 => {
            let r = 0.12 * w / 49. + SEAM;
            cut(q, b, [-470.9 + r, -447.7 - r, z - d, z + d], [EMPTY, 7.3]);
        }
        180..=191 => {
            let (gap, underside) = if matches!(i % 4, 1 | 2) {
                (20., 63.36)
            } else {
                (8., 78.3755)
            };
            let r = gap * w / 49. - SEAM;
            if matches!(i, 187 | 188) {
                // Two stations also have an orthogonal ground road.
                let lip = 0.12 * d / 49. + SEAM;
                let (l, u) = if i == 187 {
                    (51.8, 67.5)
                } else {
                    (823.5, 848.3)
                };
                // A conservative road query keeps the original restriction on
                // the entire swept interval, even if it overhangs the station.
                let [_, b_z, _, extent] = q.area;
                if !q.casting() && (b_z - extent <= l + lip || b_z + extent >= u - lip) {
                    cut(
                        q,
                        b,
                        [x - r, x + r, z - d, z + d],
                        [EMPTY, underside * h / 97.],
                    );
                    return;
                }
                let (a, side) = strip(r, w);
                for sign in [-1., 1.] {
                    let p = x + sign * a;
                    cut(
                        q,
                        [p, z, side, d, h],
                        [p - side, p + side, l + lip, u - lip],
                        [EMPTY, 7.3],
                    );
                }
                q.slab(plot, [underside * h / 97., h]);
            } else {
                cut(
                    q,
                    b,
                    [x - r, x + r, z - d, z + d],
                    [EMPTY, underside * h / 97.],
                );
            }
        }
        201 | 202 => q.slab(plot, [h - 26.3605, h]),
        _ => q.slab(plot, [EMPTY, h]),
    }
}

/// port/lifters.ts. Uniform scale, pile cap, umbilicals, working lights
/// and servicing equipment. The second mount faces the other way.
fn launch(q: &mut Survey, [x, z, w, d, h]: Block, deck: f64, turned: bool) {
    let s = if turned { 1.081 } else { 0.93 };
    let axis = if turned { -s } else { s };
    let at = |[u, v, a, b]: [f64; 4]| [x + axis * u, z + axis * v, s * a, s * b];
    let y = |v| deck + s * (14.367 + v);
    for side in [-1., 1.] {
        for sign in [-1., 1.] {
            q.slab(at([side * 143., sign * 187., 12., 12.]), [EMPTY, h]);
        }
        q.slab(at([side * 143., 0., 1., 187.]), [y(283.), h]);
    }
    for block in [
        [0., 0., 62., 70.],
        [52., 0., 57., 34.5],
        [110., -3., 10., 10.],
    ] {
        q.slab(at(block), [EMPTY, h]);
    }
    q.slab(at([70., 0., 69., 8.]), [y(285.), h]);
    for (u, v) in [(-126., -122.), (-126., 106.), (128., 112.)] {
        q.slab(at([u, v, 4.14, 6.37]), [EMPTY, y(46.61)]);
    }
    q.slab(at([-108., -9., 21., 99.]), [EMPTY, y(36.)]);
    q.slab(at([-77., 0., 32., 52.]), [EMPTY, y(24.)]);
    q.slab(at([0., 0., 140., 156.]), [EMPTY, y(20.)]);
    q.slab([x, z, w, d], [EMPTY, y(17.5)]);
}

/// port/foundations.ts and dispatch/bores.ts build a 100 m prototype
/// along local +Z. Across a lower line a high span has no foot or tray.
fn guideway(q: &mut Survey, i: usize, blocks: &[Block]) {
    let [x, z, w, d, h] = blocks[i];
    let [a, b, dx, dz] = q.area;
    let east = w > d;
    let (axis, along, half) = if east {
        (EAST, a - x, dx)
    } else {
        (SOUTH, b - z, dz)
    };
    let count = (2. * w.max(d) / 100.).ceil();
    let length = (2. * w.max(d) - 1.411) / count;
    let scale = (h - 7.) / 55.5;
    for k in 0..count as usize {
        let at = (k as f64 + 0.5 - count * 0.5) * length;
        if (along - at).abs() > length * 0.5 + half + 0.35 {
            continue;
        }
        let bridge = blocks[115..123].iter().any(|&[u, v, p, r, high]| {
            let (delta, offset) = if east {
                (u - x - at, z - v)
            } else {
                (v - z - at, x - u)
            };
            (p > r) != east
                && 54.836 * (high - 7.) / 55.5 < h - 8.
                && delta.abs() < length * 0.5 + 9.
                && offset.abs() < p.max(r) + 9.
        });
        let span = |mid: f64, half, side| {
            let offset = at + mid * length / 100.;
            [
                x + axis[0] * offset,
                z - axis[1] * offset,
                half * length / 100.,
                side,
            ]
        };
        let underside = if bridge { 50.3215 } else { 44.0915 };
        q.rotated(
            span(0., 50. + 35. / length, 10.75),
            [underside * scale, h],
            axis,
        );
        if bridge {
            continue;
        }
        q.rotated(span(-2.814, 6.31, 5.91), [EMPTY, 7.827 * scale], axis);
        q.rotated(span(-2.814, 2.3, 9.3), [EMPTY, h], axis);
        q.rotated(span(-2.814, 4.56, 3.32), [33.801 * scale, h], axis);
        let (u, r) = strip(-5., -2.814);
        q.rotated(span(u, r, 9.6), [24. * scale, h], axis);
        let (u, r) = strip(-2.814, 20.);
        q.slope(
            span(u, r, 9.6),
            axis,
            [24. * scale, (24. + (20. + 2.814) * 19.122 / 20.64) * scale],
            [h; 2],
        );
    }
}

/// port/arcticDriver.ts. The two insertion arches have elliptic chords
/// above the 82 m deck. Keep the catwalk, pipework and service struts.
fn frost(q: &mut Survey, i: usize, [x, z, w, d, h]: Block) {
    let (station, rise, radius, width) = match i {
        53 => (-383., 425., 368., 114.),
        54 => (789., 245., 243., 74.),
        _ => {
            q.slab([x, z, w, d], [EMPTY, h]);
            return;
        }
    };
    let (s, c) = 0.391_f64.sin_cos();
    let scale = radius / 368.;
    let depth = 0.39 * width + 24. * scale;
    let centre = [-1150. + s * station, -145. + c * station];
    let r = radius - 34. * scale;
    q.arch(
        [centre[0], centre[1], r, depth],
        [c, s],
        90.,
        rise - 34. * scale,
        h,
        false,
    );
    let (a, u) = strip(r, w * c + d * s);
    for sign in [-1., 1.] {
        q.rotated(
            [centre[0] + sign * c * a, centre[1] - sign * s * a, u, depth],
            [EMPTY, h],
            [c, s],
        );
    }
}

fn copper(q: &mut Survey, i: usize, b: Block) {
    let [x, z, w, d, h] = b;
    let plot = [x, z, w, d];
    let at = |u: f64, v: f64, a, r| [x + u, z + v, a, r];
    match i {
        26 => {
            // copper/gantry.ts and copper/rig.ts. The cradle locks
            // cross below the keel, leaving both portal flights open.
            q.slab(plot, [EMPTY, 31.12]);
            q.slab(at(0., 0., 66., 102.), [156., h]);
            q.slab(at(0., 0., 40., 96.), [78., 112.]);
            for sign in [-1., 1.] {
                q.slab(at(sign * 62., 0., 10.5, 106.), [EMPTY, 35.66]);
                q.slab(at(sign * 58., 0., 9., 108.), [EMPTY, 56.]);
                for side in [-1., 1.] {
                    q.slab(at(sign * 73.5, side * 84., 33.5, 37.), [EMPTY, h]);
                    q.slab(at(sign * 67.3, side * 39., 5.31, 7.01), [EMPTY, 42.92]);
                }
            }
            for v in [-42., 36.] {
                q.slab(at(0., v, 44., 8.), [74., 112.]);
                for sign in [-1., 1.] {
                    q.slab(at(sign * 56.5, v, 16.5, 8.), [EMPTY, h]);
                    q.slab(at(sign * 27.5, v, 19.5, 8.), [107., h]);
                }
            }
        }
        27 => {
            q.slab(plot, [EMPTY, 42.13]);
            q.cylinder([x - 19., z + 18., 56.], h);
            q.slab(at(16.5, 0., 67., 3.), [357., h]);
            for (u, v) in [(81_f64, 0_f64), (-98., -69.), (-85., 99.)] {
                q.slab(at(u, v, 28., 28.5), [EMPTY, h]);
                q.slab(
                    at(
                        (u - 19.) * 0.5,
                        (v + 18.) * 0.5,
                        (u + 19.).abs() * 0.5 + 2.,
                        (v - 18.).abs() * 0.5 + 2.,
                    ),
                    [117., h],
                );
            }
        }
        28 => {
            // The paired rims of a cut ring must leave its bore open.
            q.slab(plot, [EMPTY, 45.71]);
            for sign in [-1., 1.] {
                for u in [117., 95.] {
                    q.slab(at(sign * u, 0., 3., d), [EMPTY, 59.]);
                }
                q.slab(at(sign * 71., 34., 4., 52.), [EMPTY, 123.]);
                q.slab(at(sign * 71., 34., 4., 52.), [123., 199.]);
            }
            q.arch(at(0., 34., 67., 52.), EAST, 123., 67., 199., true);
            for (s, v, high) in [(-1., 45., 259.), (1., -96., 193.)] {
                q.slab(at(s * 108., v, 37., 36.), [EMPTY, h]);
                q.slab(at(s * 22., v, 8.5, 9.5), [123., h]);
                q.slab(at(s * 45., v, 94., 3.), [high - 17., h]);
            }
            for j in 0..5 {
                q.slab(
                    at(-61. + 26. * j as f64, -93., 8., 49.),
                    [EMPTY, 96. + 16. * (j % 3) as f64],
                );
            }
        }
        75..=88 => {
            // Flumes: floor across the entire gap. Only the outer two
            // ribs have diagonal braces and transverse feet.
            let (sx, sz, sy) = (w / 21., d / 32.5, h / 50.);
            q.slab(plot, [34.5 * sy, h]);
            let (p, r) = strip(14.15 * sx, w);
            let end = 1.85 + (30.8 - 3.) * 29. / 28.;
            for side in [-1., 1.] {
                q.slab(at(p * side, 0., r, d), [30.8 * sy, h]);
                q.slab(at(p * side, 0., r, 1.85 * sz), [EMPTY, h]);
                let (u, v) = strip(1.85 * sz, end * sz);
                for sign in [-1., 1.] {
                    q.slope(
                        at(p * side, sign * u, v, r),
                        [0., -sign],
                        [3. * sy, 30.8 * sy],
                        [h; 2],
                    );
                }
            }
        }
        _ => q.slab(plot, [EMPTY, h]),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chart(theme: Theme) -> Vec<Block> {
        serde_json::from_str(super::super::apron(theme).4).unwrap()
    }

    #[test]
    fn matches_the_renderers_indexed_triangles_on_the_same_flight_corridors() {
        // The browser-side CPU test in tests/port-contact.test.mjs clips
        // posed triangles to each box, independently of this solver.
        type Corridor = (String, [f64; 2], [f64; 2], [f64; 2], bool);
        let ports: Vec<(Theme, Vec<Corridor>)> = serde_json::from_str(include_str!(
            "../../../../web/tests/fixtures/port-contact.json"
        ))
        .unwrap();
        for (theme, cases) in ports {
            let blocks = chart(theme);
            let mut site = super::super::Site::empty(theme);
            site.central.clone_from(&blocks);
            site.extent = [3000.; 2];
            for (name, center, half, [bottom, top], hit) in cases {
                let roof = roof_below(theme, &blocks, center, half, top);
                assert_eq!(roof >= bottom, hit, "{theme:?} {name}, roof {roof}");
                assert_eq!(
                    super::super::flight::occupied(&site, center, half, [bottom, top]),
                    hit,
                    "{theme:?} Rapier {name}"
                );
                // Siting still sees the entire original plot. The broad
                // sweep must include every narrower point contact.
                let [x, z] = center;
                let [dx, dz] = half;
                let original = blocks
                    .iter()
                    .filter_map(|&[p, q, w, d, h]| {
                        ((p - x).abs() <= w + dx && (q - z).abs() <= d + dz).then_some(h)
                    })
                    .fold(EMPTY, f64::max);
                assert_eq!(
                    roof_below(theme, &blocks, center, half, f64::INFINITY),
                    original
                );
                assert!(roof <= original);
                for u in [x - dx, x, x + dx] {
                    for v in [z - dz, z, z + dz] {
                        assert!(
                            roof_below(theme, &blocks, [u, v], [0., 0.], top) <= roof,
                            "{name} at {u},{v}"
                        );
                    }
                }
            }
        }
    }

    #[test]
    fn range_gate_preserves_both_sloping_piers_and_the_trolley() {
        let b = chart(Theme::Alpine);
        assert_eq!(b[60], [-823., -320., 140., 263., 376.]);
        let probe = |u: f64, v: f64, w: f64, d: f64, top: f64| {
            roof_below(Theme::Alpine, &b, [-823. + u, -320. + v], [w, d], top)
        };
        // A complete east-west crossing can see the terrace below it.
        assert_eq!(probe(0., 0., 155., 5., 94.), 47.);
        for s in [-1., 1.] {
            assert_eq!(probe(0., s * 190., 0., 0., 94.), 376.);
            assert_eq!(probe(0., s * 100., 0., 0., 94.), 47.);
            assert_eq!(probe(0., s * 100., 0., 0., 195.), 376.);
        }
        assert_eq!(probe(0., 0., 0., 0., 236.742), 47.);
        assert_eq!(probe(0., 0., 0., 0., 236.743), 376.);
        assert_eq!(probe(65., 0., 0., 0., 240.), 47.);
        assert_eq!(probe(65., 0., 0., 0., 248.), 376.);
        assert_eq!(probe(0., 0., 0., 0., f64::INFINITY), 376.);
    }

    #[test]
    fn open_track_bays_do_not_erase_the_foot_or_overlapping_lines() {
        let b = chart(Theme::Alpine);
        let probe = |x, z, dx, dz, top| roof_below(Theme::Alpine, &b, [x, z], [dx, dz], top);
        let floor = 44.0915 * ((76. - 7.) / 55.5);
        assert_eq!(probe(-297., -266., 21., 4., floor - 0.001), EMPTY);
        assert_eq!(probe(-297., -266., 0., 0., floor), 76.);
        // Consecutive clear samples on either side of a narrow support.
        assert_eq!(probe(-297., -239., 0., 0., 20.), EMPTY);
        assert_eq!(probe(-297., -199., 0., 0., 20.), EMPTY);
        assert_eq!(probe(-297., -219., 0., 20., 20.), 76.);
        assert_eq!(probe(-297., -219., 0., 0., 20.), 76.);
        // The low rail remains where the high one's pier was omitted.
        assert_eq!(probe(1624., 60., 0., 0., 6.), EMPTY);
        assert_eq!(probe(1603., 8., 0., 0., 65.), EMPTY);
        assert_eq!(probe(1603., 8., 0., 0., 71.), 85.);
        assert_eq!(probe(1603., 8., 22., 0., 65.), 109.);
        assert_eq!(probe(1603., 8., 0., 0., 90.), 109.);
    }

    #[test]
    fn three_road_gates_reach_the_recessed_quay_and_stop_at_the_locks() {
        let b = chart(Theme::Alpine);
        for (p, r, i) in [
            ([1620., 61.], [39., 0.], 187),
            ([1618., 839.], [42., 0.], 188),
            ([-457., -1099.], [0., 42.], 163),
        ] {
            assert!(
                roof_below(Theme::Alpine, &b, p, r, 7.299) < 1.,
                "road at {p:?}"
            );
            assert_eq!(roof_below(Theme::Alpine, &b, p, r, 7.3), b[i][4]);
        }
        assert_eq!(
            roof_below(Theme::Alpine, &b, [1581., 61.], [0., 11.], 6.),
            109.
        );
        assert_eq!(
            roof_below(Theme::Alpine, &b, [1550., 61.], [0., 0.], 6.),
            37.
        );
    }

    #[test]
    fn both_launch_fields_keep_their_stacks_and_lightning_rods() {
        let b = chart(Theme::Alpine);
        for (i, s) in [(62, 0.93), (63, 1.081)] {
            let [x, z, _, _, h] = b[i];
            let probe =
                |a, f| roof_below(Theme::Alpine, &b, [x + a * s, z + f * s], [0., 0.], 120.);
            assert!(probe(0., 121.) < 100.);
            assert_eq!(probe(0., 0.), h);
            assert_eq!(probe(143., 187.), h);
            assert_eq!(probe(if i == 62 { 83. } else { -83. }, 0.), h);
        }
    }

    #[test]
    fn frost_bows_leave_the_actual_insertion_bed_below_the_aperture() {
        let b = chart(Theme::Ice);
        let (s, c) = 0.391_f64.sin_cos();
        for (station, radius, h) in [(-383., 368., 600.), (789., 243., 420.)] {
            let p = |u| [-1150. + u * c + station * s, -145. - u * s + station * c];
            let probe = |u, y| roof_below(Theme::Ice, &b, p(u), [0., 0.], y);
            assert_eq!(probe(0., 230.), 171.);
            assert_eq!(probe(0., h - 85.), h);
            assert_eq!(probe(radius - 16., 190.), h);
            assert_eq!(roof_below(Theme::Ice, &b, p(0.), [40., 85.], 235.), 171.);
        }
    }

    #[test]
    fn copper_cradle_cables_and_salvage_ring_remain_occupied() {
        let b = chart(Theme::Badlands);
        let probe = |i: usize, u, v, dx, dz, top| {
            roof_below(
                Theme::Badlands,
                &b,
                [b[i][0] + u, b[i][1] + v],
                [dx, dz],
                top,
            )
        };
        assert_eq!(probe(26, 0., 0., 8., 150., 63.), 31.12);
        assert_eq!(probe(26, 0., 0., 114., 6., 63.), 56.);
        assert_eq!(probe(26, 0., -42., 0., 0., 73.999), 31.12);
        assert!(probe(26, 0., -42., 0., 0., 74.) > 74.);
        assert_eq!(probe(26, 85., 66., 0., 0., 60.), 235.);
        assert!(probe(26, 25., 36., 0., 0., 171.) > 171.);
        assert!(probe(27, 0., 148., 152., 0., 120.) < 50.);
        assert!(probe(27, -19., 18., 0., 0., 120.) > 120.);
        assert_eq!(probe(28, 0., 0., 0., 0., 120.), 56.);
        assert!(probe(28, 0., 0., 6., 195., 144.) < 130.);
        assert!(probe(28, 0., 0., 0., 0., 190.) > 190.);
        assert!(probe(28, 70., 40., 0., 0., 120.) > 120.);
        assert!(probe(28, 22., -96., 0., 0., 144.) > 144.);
        assert!(probe(79, 0., 0., 0., 0., 14.) < 1.);
        assert!(probe(79, 21., 0., 0., 0., 14.) > 14.);
    }
}
