//! Flight contact through the open bays of the three authored ports.
//! Keep the original plots for siting, traffic and conservative long-range
//! clearance. Only refine an overlapping plot when the vehicle has a finite
//! upper extent. Metres relative to the apron, just as in the three layouts.
use super::{Block, Theme};

const EMPTY: f64 = f64::NEG_INFINITY;
// Allow for the float32 pose of the visible face at kilometre offsets.
const SEAM: f64 = 0.001;

/// Horizontal interval of the point or swept box, translated to a part.
/// A bay is clear only if the *entire* interval fits. At a lintel we
/// return its roof, even on ascent, as soon as the crown reaches it.
#[derive(Clone, Copy)]
struct Area {
    x: f64,
    z: f64,
    dx: f64,
    dz: f64,
}

impl Area {
    fn hits(self, x: f64, z: f64, w: f64, d: f64) -> bool {
        (self.x - x).abs() <= w + self.dx && (self.z - z).abs() <= d + self.dz
    }
    fn strip_x(self, from: f64, to: f64) -> bool {
        self.x - self.dx > from + SEAM && self.x + self.dx < to - SEAM
    }
    fn strip_z(self, from: f64, to: f64) -> bool {
        self.z - self.dz > from + SEAM && self.z + self.dz < to - SEAM
    }
}

pub(super) fn roof_below(
    theme: Theme,
    central: &[Block],
    [x, z]: [f64; 2],
    [dx, dz]: [f64; 2],
    top: f64,
) -> f64 {
    let sweep = Area { x, z, dx, dz };
    // The indices below are the groups in port/layout.ts, copper/plan.ts
    // and port/arcticPlan.ts. Smaller synthetic sites keep their prisms.
    let authored = top.is_finite()
        && central.len()
            >= match theme {
                Theme::Ice => 221,
                Theme::Badlands => 205,
                _ => 203,
            };
    let mut roof = EMPTY;
    for (index, &[p, q, w, d, h]) in central.iter().enumerate() {
        if h <= roof || !sweep.hits(p, q, w, d) {
            continue;
        }
        let local = Area {
            x: x - p,
            z: z - q,
            dx,
            dz,
        };
        let solid = match theme {
            _ if !authored => h,
            Theme::Ice => frost(index, sweep, top, h),
            Theme::Badlands => copper(index, local, top, [w, d, h]),
            _ => range(index, central, sweep, local, top),
        };
        roof = roof.max(solid);
    }
    roof
}

/// Elevation of the terrace beneath this structure. The safety plot
/// reserves five metres above the steel deck (port/fabrication.ts).
fn deck(central: &[Block], x: f64, z: f64) -> f64 {
    central[47..60]
        .iter()
        .filter_map(|&[a, b, w, d, h]| ((a - x).abs() < w && (b - z).abs() < d).then_some(h - 5.))
        .fold(0., f64::max)
}

fn range(i: usize, blocks: &[Block], world: Area, a: Area, top: f64) -> f64 {
    let [x, z, w, d, h] = blocks[i];
    match i {
        // The three regional roads pass through buildings into the
        // receiving quays. Stop short of the locked doors inside each
        // terrace, and leave the concrete shoulders and side piers.
        50 if top < 11.4 && world.z + world.dz < -1034. && world.strip_x(-468., -446.) => 0.161,
        56 if top < 11.4 && world.x - world.dx > 1558. && world.strip_z(50., 72.) => 0.161,
        57 if top < 11.4 && world.x - world.dx > 1553. && world.strip_z(828., 850.) => 0.161,
        60 => {
            // port/gate.ts. Two mirrored castings lean into the opening.
            // Allow for the wider foot and inspection lip up to 39 m, then
            // utility trusses. Use their innermost edge up to the crown.
            let base = deck(blocks, x, z);
            let y = top - base;
            let gap =
                (192. - 0.456 * y.clamp(0., 39.) - 62.).min(192. - 0.456 * y.clamp(0., 216.) - 54.);
            if (a.x.abs() - a.dx <= 115. && a.z.abs() + a.dz >= gap && a.z.abs() - a.dz <= 254.)
                || (y >= 194.743 && a.hits(0., -3., 45.5, 41.5))
                || (y >= 206. && a.hits(0., 0., 101., 163.))
            {
                h
            } else {
                // Bay feed carriage (handling.ts) and the cold test racks
                // (rangeOps.ts). The moving hoist, like other crane loads,
                // is scenery. Never reserve its entire animated sweep.
                let quadrant = Area {
                    x: a.x.abs(),
                    z: a.z.abs(),
                    ..a
                };
                base + if quadrant.hits(53.5, 46., 5.5, 22.) {
                    37.45
                } else if quadrant.hits(46.417, 57., 12., 20.1) {
                    18.5
                } else if a.hits(42.5, 94., 26.5, 3.2) || a.hits(42.5, -94., 26.5, 3.2) {
                    10.55
                } else if quadrant.hits(0., 47., 105.2, 4.1) {
                    8.1
                } else {
                    0.
                }
            }
        }
        62 | 63 => launch(a, deck(blocks, x, z), i == 63, top, h),
        115..=122 => guideway(i, blocks, a, top),
        // port/rangeIndustry.ts: two occupied skybridges over a solid
        // podium. Each projecting floor leaves 25-41.721/2 to the axis.
        124 | 127 | 132 | 136 | 138 | 140 | 145 | 150 if a.x.abs() + a.dx < 4.139 * w / 49. => {
            let base = deck(blocks, x, z);
            let scale = (h - base) / 229.;
            base + scale
                * if top >= base + 125.5 * scale {
                    144.365
                } else if top >= base + 54.5 * scale {
                    73.365
                } else {
                    21.7085
                }
        }
        // Ground road cuts include a 0.12 m projecting light strip in
        // the model frame. The assembly hall is turned a quarter turn.
        163 if top < 7.3 && world.strip_x(-470.9 + 0.12 * w / 49., -447.7 - 0.12 * w / 49.) => {
            EMPTY
        }
        187 if top < 7.3 && world.strip_z(51.8 + 0.12 * d / 49., 67.5 - 0.12 * d / 49.) => EMPTY,
        188 if top < 7.3 && world.strip_z(823.5 + 0.12 * d / 49., 848.3 - 0.12 * d / 49.) => EMPTY,
        180..=191 => {
            // The two station prototypes have different column spacing.
            // Other overlapping tracks and their supports remain solid.
            let (gap, underside) = if matches!(i % 4, 1 | 2) {
                (20., 63.36)
            } else {
                (8., 78.3755)
            };
            if a.x.abs() + a.dx < gap * w / 49. - SEAM && top < underside * h / 97. {
                EMPTY
            } else {
                h
            }
        }
        // The raised RANGE signs sit on roof-level frames. One straddles
        // the second station road, including the space beyond its facade.
        201 | 202 if top < h - 26.3605 => EMPTY,
        _ => h,
    }
}

/// port/lifters.ts. Use the actual turn, uniform placement scale and
/// raised pile cap. Keep the hold-down, umbilicals and crane between
/// the stack and the service tower, plus the four rods and shield wires.
fn launch(a: Area, deck: f64, turned: bool, top: f64, roof: f64) -> f64 {
    let s = if turned { 1.081 } else { 0.93 };
    let axis = if turned { -s } else { s };
    let a = Area {
        x: a.x / axis,
        z: a.z / axis,
        dx: a.dx / s,
        dz: a.dz / s,
    };
    let y = (top - deck) / s - 14.367;
    let mast = (a.x.abs() - 143.).abs() <= 12. + a.dx && (a.z.abs() - 187.).abs() <= 12. + a.dz;
    let wire = (a.x.abs() - 143.).abs() <= 1. + a.dx && a.z.abs() - a.dz <= 187. && y >= 283.;
    if mast
        || wire
        || a.hits(0., 0., 62., 70.)
        || a.hits(52., 0., 57., 34.5)
        || a.hits(110., -3., 10., 10.)
        || (y >= 285. && a.hits(70., 0., 69., 8.))
    {
        return roof;
    }
    // port/servicing.ts places three worklights and a bank of pressure
    // vessels beside, and well above, the low ground-service buildings.
    let service = if [(-126., -122.), (-126., 106.), (128., 112.)]
        .iter()
        .any(|&(x, z)| a.hits(x, z, 4.14, 6.37))
    {
        46.61
    } else if a.hits(-108., -9., 21., 99.) {
        36.
    } else if a.hits(-77., 0., 32., 52.) {
        24.
    } else if a.hits(0., 0., 140., 156.) {
        20.
    } else {
        17.5
    };
    deck + s * (14.367 + service)
}

/// port/foundations.ts and dispatch/bores.ts build a 100 m prototype
/// along local +Z, with +Z turning to +X on east-west lines. At a lower
/// line crossing they substitute a high span with no foot or cable tray.
fn guideway(index: usize, blocks: &[Block], a: Area, top: f64) -> f64 {
    let [x, z, w, d, h] = blocks[index];
    let east = w > d;
    let (along, across, da, dc) = if east {
        (a.x, a.z, a.dx, a.dz)
    } else {
        (a.z, a.x, a.dz, a.dx)
    };
    let side = across.abs() - dc;
    if side > 10.75 {
        return EMPTY;
    }
    let count = (2. * w.max(d) / 100.).ceil();
    let length = (2. * w.max(d) - 1.411) / count;
    let scale = (h - 7.) / 55.5;
    let mut roof = EMPTY;
    for k in 0..count as usize {
        let at = (k as f64 + 0.5 - count * 0.5) * length;
        // End caps and tunnel linings extend past the prototype.
        if (along - at).abs() > length * 0.5 + da + 0.35 {
            continue;
        }
        let bridge = blocks[115..123].iter().any(|&[u, v, p, q, high]| {
            let (delta, offset) = if east {
                (u - x - at, z - v)
            } else {
                (v - z - at, x - u)
            };
            (p > q) != east
                && 54.836 * (high - 7.) / 55.5 < h - 8.
                && delta.abs() < length * 0.5 + 9.
                && offset.abs() < p.max(q) + 9.
        });
        let underside = if bridge { 50.3215 } else { 44.0915 };
        if top >= underside * scale {
            return h;
        }
        if bridge {
            continue;
        }
        let u = (along - at) * 100. / length;
        let du = da * 100. / length;
        let post = (u + 2.814).abs() - du;
        if side <= 5.91 && post <= 6.31 {
            roof = roof.max(7.827 * scale);
        }
        if side <= 9.3 && post <= 2.3
            || side <= 3.32 && post <= 4.56 && top >= 33.801 * scale
            || side <= 9.6
                && u + du >= -5.
                && u - du <= 20.
                && top >= (24. + (u - du + 2.814) * 19.122 / 20.64).max(24.) * scale
        {
            return h;
        }
    }
    roof
}

/// port/arcticDriver.ts. In the accelerator frame the bows are elliptic
/// chords above the 82 m deck. Reserve 34 scaled metres inside the chord
/// for the suspended catwalk, pipework and service struts. The driver bed
/// itself is separate, including the full swept height of its moving stage.
fn frost(index: usize, a: Area, top: f64, roof: f64) -> f64 {
    let (station, rise, radius, width) = match index {
        53 => (-383., 425., 368., 114.),
        54 => (789., 245., 243., 74.),
        _ => return roof,
    };
    let (s, c) = 0.391_f64.sin_cos();
    let u = (a.x + 1150.) * c - (a.z + 145.) * s;
    let v = (a.x + 1150.) * s + (a.z + 145.) * c;
    let scale = radius / 368.;
    if (v - station).abs() > 0.39 * width + 24. * scale + a.dx * s + a.dz * c {
        return EMPTY;
    }
    let horizontal = (u.abs() + a.dx * c + a.dz * s) / (radius - 34. * scale);
    let vertical = (top - 90.).max(0.) / (rise - 34. * scale);
    if horizontal * horizontal + vertical * vertical < 1. {
        EMPTY
    } else {
        roof
    }
}

fn copper(index: usize, a: Area, top: f64, [w, d, h]: [f64; 3]) -> f64 {
    match index {
        26 => {
            // copper/gantry.ts and copper/rig.ts: a raised slip beneath
            // a suspended freighter. The cradle crossbars lie below its
            // keel. Leave the side walkways, diagonal locks and portals.
            let x = a.x.abs();
            let z = a.z.abs();
            let lock = (a.z + 42.).abs().min((a.z - 36.).abs()) <= 8. + a.dz;
            if x + a.dx >= 40. && x - a.dx <= 107. && (z - 84.).abs() <= 37. + a.dz
                || top >= 156. && a.hits(0., 0., 66., 102.)
                || lock && x + a.dx >= 40. && x - a.dx <= 73.
                || lock && top >= 107. && x + a.dx >= 8. && x - a.dx <= 47.
            {
                return h;
            }
            let mut roof = 31.12_f64;
            // The gantry's long guide beams carry their 21 m dimension
            // across the slip. Their centre lies outside the handrail.
            if (x - 62.).abs() <= 10.5 + a.dx && z - a.dz <= 106. {
                roof = 35.66;
            }
            if (x - 67.3).abs() <= 5.31 + a.dx && (z - 39.).abs() <= 7.01 + a.dz {
                roof = 42.92;
            }
            if (x - 58.).abs() <= 9. + a.dx && z - a.dz <= 108. {
                roof = 56.;
            }
            if top >= 78. && a.hits(0., 0., 40., 96.) || lock && top >= 74. && x - a.dx <= 44. {
                roof = roof.max(112.);
            }
            roof
        }
        27 => {
            // Erection stand, the booster and its three retractable towers.
            let u = ((a.x + 19.).abs() - a.dx).max(0.);
            let v = ((a.z - 18.).abs() - a.dz).max(0.);
            if u * u + v * v <= 56. * 56. || top >= 357. && a.hits(16.5, 0., 67., 3.) {
                return h;
            }
            for (x, z) in [(81., 0.), (-98., -69.), (-85., 99.)] {
                if a.hits(x, z, 28., 28.5)
                    || top >= 117.
                        && a.hits(
                            (x - 19.) * 0.5,
                            (z + 18.) * 0.5,
                            (x + 19.).abs() * 0.5 + 2.,
                            (z - 18.).abs() * 0.5 + 2.,
                        )
                {
                    return h;
                }
            }
            42.13
        }
        28 => salvage(a, top, h),
        // The short flumes and covered conveyors span gaps between
        // adjacent plants. Keep the transverse feet and diagonal braces.
        75..=88 => {
            let across = (a.x.abs() + a.dx) * 21. / w;
            let z = (a.z.abs() - a.dz) * 32.5 / d;
            let y = top * 50. / h;
            if y < 34.5 && across < 14.15 || y < 30.8 && z > 1.85 && y < 3. + 28. * (z - 1.85) / 29.
            {
                EMPTY
            } else {
                h
            }
        }
        _ => h,
    }
}

/// copper/rig.ts:breaker. Three cut rings, a material rack and two
/// opposed cranes. The lower rim must remain below an aircraft in the
/// bore, while the upper rim first becomes solid at its underside.
fn salvage(a: Area, top: f64, height: f64) -> f64 {
    let mut roof = 45.71_f64;
    let x = a.x.abs();
    if (x - 117.).abs() <= 3. + a.dx || (x - 95.).abs() <= 3. + a.dx {
        roof = 59.;
    }
    for (s, z, h) in [(-1., 45., 259.), (1., -96., 193.)] {
        if a.hits(s * 108., z, 37., 36.)
            || top >= 123. && a.hits(s * 22., z, 8.5, 9.5)
            || top >= h - 17. && a.hits(s * 45., z, 94., 3.)
        {
            return height;
        }
    }
    for i in 0..5 {
        if a.hits(-61. + 26. * i as f64, -93., 8., 49.) {
            roof = roof.max(96. + 16. * (i % 3) as f64);
        }
    }
    if a.hits(0., 34., 75., 52.) {
        let radius = 67.;
        let u = (x + a.dx).min(radius);
        let clearance = (radius * radius - u * u).sqrt();
        roof = roof.max(if top >= 123. + clearance {
            199.
        } else {
            123. - clearance
        });
    }
    roof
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
            for (name, center, half, [bottom, top], hit) in cases {
                let roof = roof_below(theme, &blocks, center, half, top);
                assert_eq!(roof >= bottom, hit, "{theme:?} {name}, roof {roof}");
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
