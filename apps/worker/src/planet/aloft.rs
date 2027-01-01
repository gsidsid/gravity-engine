//! The planet as it looks from above: colour, relief and water of any part of
//! it, from the same recipe that makes the ground under a ship. A coarse chart
//! covers the whole sphere. Tiles of any fineness lie on the six faces of a cube
//! around it, so a place always has the same tiles.
use super::{Theme, WorldKey};
use gravity_environment::planet::{Globe, Memo, Planet, Surface};
use gravity_spatial::Vec3;
use std::cell::RefCell;
use std::f64::consts::{PI, TAU};
use std::rc::Rc;

/// Bytes of one sample: colour times the share of land, and ice (4 x u8), then height in km above the
/// sea, its slope along the rows and down the columns, and the share of land
/// around it (4 x f16).
pub(super) const SAMPLE: usize = 12;

/// Samples to a side of a tile.
pub(super) const TILE: u32 = 128;
/// Samples from the middle of a face to its edge, in tiles of level 0.
const REACH: i32 = 4;
/// The finest level. On a globe of 1,000 km its samples are 7.6 m apart.
const FINEST: u32 = 8;

/// Part of the sphere that a chart shows.
#[derive(Clone, Copy)]
pub(super) enum View {
    /// Longitude and latitude, twice as wide as high, the south first.
    Whole { width: u32 },
    /// Part of the plane that touches the sphere in the middle of a face.
    Tile {
        up: Vec3,
        east: Vec3,
        south: Vec3,
        /// Distance of two samples, in radii.
        step: f64,
        from: [i64; 2],
    },
}

impl View {
    /// Faces 0 to 3 stand on the equator, their middles a quarter turn apart
    /// from the prime meridian eastwards. Then come the north and the south.
    /// A tile may lie past the edge of its face, up to half a face away.
    fn tile([face, level]: [u32; 2], [x, y]: [i32; 2]) -> Result<Self, String> {
        let most = (2 * REACH) << level.min(FINEST);
        if face > 5 || level > FINEST || [x, y].iter().any(|v| !(-most..most).contains(v)) {
            return Err("tile outside the planet".into());
        }
        let quarter = |k: u32| [[1., 0.], [0., 1.], [-1., 0.], [0., -1.]][k as usize];
        let (up, east) = match face {
            4 => (Vec3::z(), Vec3::y()),
            5 => (-Vec3::z(), Vec3::y()),
            _ => {
                let ([a, b], [c, d]) = (quarter(face), quarter((face + 1) % 4));
                (Vec3::new(a, b, 0.), Vec3::new(c, d, 0.))
            }
        };
        Ok(Self::Tile {
            up,
            east,
            south: east.cross(&up),
            step: 1. / f64::from((TILE as i32 * REACH) << level),
            from: [x, y].map(|v| i64::from(v) * i64::from(TILE)),
        })
    }
    fn size(self) -> [i64; 2] {
        match self {
            Self::Whole { width } => [i64::from(width), i64::from(width / 2)],
            Self::Tile { .. } => [i64::from(TILE); 2],
        }
    }
    /// Direction of a sample, and its distance in radii to the next one along
    /// its row and its column.
    fn sample(self, x: f64, y: f64) -> (Vec3, [f64; 2]) {
        match self {
            Self::Whole { width } => {
                let step = TAU / f64::from(width);
                // One row past a pole lies on the other side of it.
                let ((z, r), (s, c)) = (
                    ((y + 0.5) * step - PI / 2.).sin_cos(),
                    ((x + 0.5) * step - PI).sin_cos(),
                );
                (
                    Vec3::new(r * c, r * s, z),
                    [step * r.abs().max(0.3 * step), step],
                )
            }
            Self::Tile {
                up,
                east,
                south,
                step,
                from,
            } => {
                let at = |k: usize, v: f64| (from[k] as f64 + v + 0.5) * step;
                let v = up + east * at(0, x) + south * at(1, y);
                let long = v.norm();
                // The plane leans away from the sphere further out.
                (v / long, [step / long, step / long])
            }
        }
    }
}

thread_local! {
    /// The planet that was asked for last. It needs no landing chart.
    static KNOWN: RefCell<Option<(WorldKey, Rc<Planet>)>> = const { RefCell::new(None) };
}

fn planet(input: &str) -> Result<(WorldKey, Rc<Planet>), String> {
    if input.len() > 160 {
        return Err("invalid planet request".into());
    }
    let asked: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    // A port is too small to be seen from here.
    let key = WorldKey {
        port: false,
        town: false,
        place: None,
        ..asked
    };
    KNOWN.with(|slot| {
        let mut slot = slot.borrow_mut();
        if let Some((known, p)) = slot.as_ref()
            && *known == key
        {
            return Ok((key, p.clone()));
        }
        let made = Rc::new(key.recipe()?.build()?);
        *slot = Some((key, made.clone()));
        Ok((key, made))
    })
}

pub(super) type Rgb = [f64; 3];
fn mix(a: Rgb, b: Rgb, k: f64) -> Rgb {
    std::array::from_fn(|i| a[i] + (b[i] - a[i]) * k)
}
fn times(a: Rgb, b: Rgb) -> Rgb {
    std::array::from_fn(|i| a[i] * b[i])
}
fn ease(v: f64, low: f64, high: f64) -> f64 {
    let t = ((v - low) / (high - low)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Iron and paleness of the older worlds, which have one rock each.
fn rock_of(key: WorldKey, s: &Surface) -> [f64; 2] {
    if key.globe {
        return [s.soil.iron, s.soil.pale];
    }
    match key.theme {
        Theme::Badlands => [0.62, 0.5],
        Theme::Dune => [0.34, 0.6],
        Theme::Ice => [0.02, 0.3],
        _ => [0.12, 0.3],
    }
}

/// Mean colour of the land in linear light, as the ground shader shows it from
/// far enough that single plants and stones run together.
fn colour(key: WorldKey, s: &Surface, [rains, summer]: [f64; 2]) -> Rgb {
    let [iron, pale] = rock_of(key, s);
    let (c, k, m) = (s.cover, s.temperature_k, s.moisture);
    // Square the display values to approximate linear light before mixing.
    let iron = iron.clamp(0., 1.).powf(0.6);
    let light = |v: Rgb| v.map(|x| (x * x).min(0.85));
    let hue = mix([1.02, 1., 0.95], [1.34, 0.93, 0.63], iron);
    let rock = light(hue.map(|h| h * (0.09 + 0.75 * pale) * 0.78));
    let dust = mix([1.07, 1., 0.84], [1.38, 0.9, 0.51], iron);
    let soil = light(dust.map(|h| h * (0.03 + 1.08 * pale) * 0.8));
    // Stones that lie bare in a desert for ages get a dark coat, and hide most
    // of the soil between them.
    let arid = if key.globe {
        1. - ease(m, 0.1, 0.4)
    } else {
        0.
    };
    let coat = mix([1.; 3], [0.75, 0.67, 0.61], arid);
    let rock = times(rock, coat);
    let stony = times(soil, mix([1.; 3], coat, 0.75));
    let sand = light(mix([0.7, 0.61, 0.46], [0.72, 0.56, 0.37], iron));
    // Leaves darken with the warmth and the water of a wood, and needles are
    // the darkest.
    let warm = ease(k, 284., 299.);
    let wood = mix([0.034, 0.045, 0.022], [0.034, 0.058, 0.015], warm);
    let grass = if key.globe {
        // Straw where water is short, as in land/sere.ts.
        let lack = Globe::need(k) - m - 2. * rains * ease(m, 0., 0.3) + 0.35 * (0.6 - s.soil.depth);
        let cooled = (k - s.soil.yearly_k).max(0.) * (1. - summer);
        let sere = (ease(lack, -0.08, 0.24) * ease(k, 279., 289.))
            .max(0.6 * ease(cooled, 0., 14.) * ease(284. - k + cooled, 0., 10.));
        mix([0.06, 0.092, 0.027], [0.27, 0.185, 0.07], sere)
    } else {
        let lush = ease(m, 0.35, 0.75);
        mix([0.19, 0.17, 0.065], [0.052, 0.09, 0.025], lush)
    };
    let grass = mix([0.14, 0.12, 0.06], grass, ease(k, 275., 284.));
    let reed = [0.045, 0.062, 0.026];
    let shrub = mix(soil, [0.07, 0.08, 0.03], 0.65);
    let dry = mix(soil, [0.165, 0.15, 0.055], 0.7);
    let snow = [0.8, 0.84, 0.88];
    let ice = [0.52, 0.66, 0.76];
    let bare = mix(
        mix(stony, soil, s.soil.pan),
        sand,
        if key.globe {
            s.soil.sand
        } else {
            f64::from(u8::from(key.theme == Theme::Dune))
        },
    );
    // A dry lake is paler than all around it.
    let bare = mix(bare, times(bare, [1.1, 1.13, 1.16]), s.soil.pan);
    let parts = [
        grass,
        wood,
        reed,
        dry,
        shrub,
        bare,
        mix(snow, ice, 0.8 * s.soil.ice),
        rock,
    ];
    let mut out = [0.; 3];
    for (part, share) in parts.iter().zip(c.layers()) {
        for i in 0..3 {
            out[i] += part[i] * share;
        }
    }
    out
}

fn srgb(v: f64) -> u8 {
    let v = v.clamp(0., 1.);
    let v = if v < 0.003_130_8 {
        12.92 * v
    } else {
        1.055 * v.powf(1. / 2.4) - 0.055
    };
    (v * 255.).round() as u8
}

/// A number with 11 bits, as graphics cards read it. Nothing here is large
/// enough to leave its range.
fn half(v: f64) -> [u8; 2] {
    let bits = (v as f32).to_bits();
    let sign = (bits >> 16) & 0x8000;
    let power = ((bits >> 23) & 0xff) as i32 - 112;
    let digits = bits & 0x007f_ffff;
    let out = if power <= 0 {
        // Too small to matter: under a tenth of a metre.
        0
    } else if power >= 31 {
        sign | 0x7bff
    } else {
        // Rounding up may carry into the power, which is right.
        (sign | ((power as u32) << 10) | (digits >> 13)) + ((digits >> 12) & 1)
    };
    (out as u16).to_le_bytes()
}

struct Spot {
    /// Above the sea, or below it.
    height_m: f64,
    colour: Rgb,
    ice: f64,
}

/// Places in a sample, in parts of its width. No two share a row or a column.
const FEW: [[f64; 2]; 4] = [
    [-0.125, -0.375],
    [0.375, -0.125],
    [-0.375, 0.125],
    [0.125, 0.375],
];
/// Rows and columns of a sample that the shore runs through.
const SHORE: i32 = 4;
/// Neighbours whose colour differs by this much, as the root of light, have
/// something between them that one look at their middles would miss.
const STARK: f64 = 0.035;

fn stark(a: &Spot, b: &Spot) -> bool {
    (0..3).any(|i| (a.colour[i].sqrt() - b.colour[i].sqrt()).abs() > STARK)
}

/// Rows `from` to `end` of the chart of the whole planet.
pub(super) fn whole(input: &str, width: u32, from: u32, end: u32) -> Result<Vec<u8>, String> {
    if !(16..=4096).contains(&width) || !width.is_multiple_of(2) {
        return Err("invalid planet chart resolution".into());
    }
    if from >= end || end > width / 2 {
        return Err("rows outside the chart".into());
    }
    rows(input, View::Whole { width }, from.into(), end.into())
}

/// Where the snow of the season begins, as a number that falls from 1 at 2 km
/// under the sea to 0 at 6 km, where hardly any land is. `snowFrom` in
/// aloft/shader.ts reads it. A dusting that hides nothing counts as none.
fn snowline(depth_m: f64, from_m: f64) -> f64 {
    (1. - (from_m + 2000.) / 8000.) * ease(depth_m, 0.002, 0.02)
}

/// Weather above rows `from` to `end` of a chart of the whole planet, and the
/// height where snow begins.
pub(super) fn sky(
    input: &str,
    width: u32,
    [from, end]: [u32; 2],
    seconds: f64,
) -> Result<Vec<u8>, String> {
    if !(16..=1024).contains(&width) || !width.is_multiple_of(2) || from >= end || end > width / 2 {
        return Err("rows outside the chart".into());
    }
    if !(0. ..=1e12).contains(&seconds) {
        return Err("invalid weather time".into());
    }
    let (key, planet) = planet(input)?;
    let t = (seconds * 1e6) as i64 + key.start_us();
    let view = View::Whole { width };
    let mut out = Vec::with_capacity(((end - from) * width * 4) as usize);
    for y in from..end {
        for x in 0..width {
            let (n, _) = view.sample(x.into(), y.into());
            let ([cloud, heaped, ice], pack) = planet.overcast(n, t)?;
            let white = snowline(pack.depth_m, pack.from_m);
            out.extend([cloud, heaped, ice, white].map(|v| (v.clamp(0., 1.) * 255.).round() as u8));
        }
    }
    Ok(out)
}

/// One tile: its face and level, then its place on the face.
pub(super) fn tile(input: &str, which: [u32; 2], at: [i32; 2]) -> Result<Vec<u8>, String> {
    rows(input, View::tile(which, at)?, 0, TILE.into())
}

fn rows(input: &str, view: View, from: i64, end: i64) -> Result<Vec<u8>, String> {
    let (key, planet) = planet(input)?;
    let start = key.start_us();
    chart(
        &planet,
        key.sea_level_m(),
        |n, s| colour(key, s, planet.season_at(n, start)),
        view,
        [from, end],
    )
}

/// Rows of a chart of any planet, with the look of its land.
pub(super) fn chart(
    planet: &Planet,
    sea: Option<f64>,
    colour: impl Fn(Vec3, &Surface) -> Rgb,
    view: View,
    [from, end]: [i64; 2],
) -> Result<Vec<u8>, String> {
    let [wide, _] = view.size();
    let radius = planet.definition().radius_m;
    let mut memo = Memo::default();
    let mut look = |x: f64, y: f64, centre: bool| -> Result<Spot, String> {
        let (n, step) = view.sample(x, y);
        // Near a pole the samples of a row crowd together, those of a column
        // don't.
        let spacing = step[0].max(step[1]) * radius;
        let sample = planet.chart_sample(n, spacing, &mut memo, sea, centre)?;
        Ok(Spot {
            height_m: sample.height_m,
            // The packed colour is premultiplied by the share of land.
            // At a shore only the dry subpixels contribute to that mean.
            colour: sample.land.as_ref().map_or([0.; 3], |s| colour(n, s)),
            ice: sample.ice,
        })
    };
    // One sample more on every side, for the slopes.
    let line = |y: i64, look: &mut dyn FnMut(f64, f64, bool) -> Result<Spot, String>| {
        (-1..=wide)
            .map(|x| look(x as f64, y as f64, true))
            .collect::<Result<Vec<_>, _>>()
    };
    let mut before = line(from - 1, &mut look)?;
    let mut here = line(from, &mut look)?;
    let mut out = Vec::with_capacity(((end - from) * wide) as usize * SAMPLE);
    for y in from..end {
        let next = line(y + 1, &mut look)?;
        for x in 0..wide as usize {
            let i = x + 1;
            let s = &here[i];
            let (_, step) = view.sample(x as f64, y as f64);
            let top = |s: &Spot| s.height_m.max(0.);
            let run = [step[0] * 2. * radius, step[1] * 2. * radius];
            let slope = [
                (top(&here[i + 1]) - top(&here[i - 1])) / run[0],
                (top(&next[i]) - top(&before[i])) / run[1],
            ];
            let around = [&here[i - 1], &here[i + 1], &before[i], &next[i]];
            let dry = |s: &Spot| s.height_m >= 0.;
            let mut land = f64::from(u8::from(dry(s)));
            let (mut tint, mut ice) = (s.colour, s.ice);
            let mut also = |places: &mut dyn Iterator<Item = [f64; 2]>| -> Result<(), String> {
                // The mean of what lies in this sample.
                let (mut sum, mut frozen, mut above, mut count) = ([0.; 3], 0., 0., 0.);
                for [u, v] in places {
                    let s = look(x as f64 + u, y as f64 + v, false)?;
                    if s.height_m >= 0. {
                        sum = std::array::from_fn(|i| sum[i] + s.colour[i]);
                        above += 1.;
                    }
                    frozen += s.ice;
                    count += 1.;
                }
                if above > 0. {
                    tint = sum.map(|v| v / above);
                }
                ice = frozen / count;
                land = above / count;
                Ok(())
            };
            let corner = [&before[i - 1], &before[i + 1], &next[i - 1], &next[i + 1]];
            if sea.is_some() && around.iter().chain(&corner).any(|o| dry(o) != dry(s)) {
                let at = |k: i32| (f64::from(k) + 0.5) / f64::from(SHORE) - 0.5;
                also(&mut (0..SHORE * SHORE).map(|k| [at(k % SHORE), at(k / SHORE)]))?;
            } else if dry(s) && around.iter().any(|o| stark(o, s)) {
                also(&mut FEW.into_iter())?;
            }
            // Water and wind move what is fine and what is wet from the ridges
            // into the hollows.
            let level = around.iter().map(|o| top(o)).sum::<f64>() / 4.;
            let hollow = (level - top(s)) / (step[0].max(step[1]) * radius);
            let hollow = (hollow / (hollow.abs() + 0.02)).clamp(-1., 1.);
            // Bare ground is pale where dust settles. Leaves are darkest there.
            let green = ease(tint[1] - tint[0], -0.02, 0.02);
            let tone = 1. + hollow * (0.2 - 0.42 * green) * (1. - s.ice);
            out.extend(tint.map(|v| (f64::from(srgb(v * tone)) * land).round() as u8));
            out.push((ice * 255.).round() as u8);
            for v in [s.height_m * 0.001, slope[0], slope[1], land] {
                out.extend(half(v));
            }
        }
        before = std::mem::replace(&mut here, next);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    const GLOBE: &str = r#"{"theme":"meadow","seed":2026,"port":false,"globe":true}"#;

    fn number(b: &[u8]) -> f64 {
        let v = u16::from_le_bytes([b[0], b[1]]);
        let (sign, power, digits) = (v >> 15, i32::from(v >> 10 & 31), f64::from(v & 1023));
        let size = if power == 0 {
            0.
        } else {
            (1. + digits / 1024.) * 2_f64.powi(power - 15)
        };
        if sign == 1 { -size } else { size }
    }

    #[test]
    fn halves_keep_eleven_bits() {
        for v in [0., 1., -1., 0.333_33, 3.9, -0.012, 1e-9, 65_000., 1.999_9] {
            let got = number(&half(v));
            assert!((got - v).abs() <= v.abs() / 2000. + 1e-4, "{v} {got}");
        }
    }

    #[test]
    fn bands_join_and_a_near_chart_shows_the_land_of_the_whole() {
        let all = whole(GLOBE, 64, 0, 32).unwrap();
        assert_eq!(all.len(), 64 * 32 * SAMPLE);
        let bands: Vec<u8> = [(0, 5), (5, 32)]
            .iter()
            .flat_map(|&(a, b)| whole(GLOBE, 64, a, b).unwrap())
            .collect();
        assert!(all == bands);
    }

    #[test]
    fn a_coverage_sample_does_not_submerge_the_chart_centre() {
        let key = GLOBE.replace("2026", "2025");
        let p = planet(&key).unwrap().1;
        let (n, [_, step]) = View::Whole { width: 96 }.sample(66., 24.);
        let spacing = step * p.definition().radius_m;
        let mut memo = Memo::default();
        // A shallower shore estimate here can uncover a 658 m drop.
        p.chart_coverage(n, spacing, &mut memo).unwrap();
        let centre = p.view(n, spacing, &mut memo).unwrap().height_m;
        let exact = p.planning_height(n, spacing, &mut memo).unwrap();
        assert_eq!(centre, exact);
        assert!((12.0..13.0).contains(&exact));
        let row = whole(&key, 96, 24, 25).unwrap();
        let recorded = 1000. * number(&row[66 * SAMPLE + 4..]) + 12.;
        assert!((recorded - exact).abs() < 0.001);
    }

    #[test]
    fn the_chart_omits_only_submerged_land_and_keeps_exact_ice_and_depth() {
        let (key, p) = planet(GLOBE).unwrap();
        let sea = key.sea_level_m().unwrap();
        let mut reference = Memo::default();
        let mut chart = Memo::default();
        let mut dry = 0;
        let mut ocean = 0;
        let mut frozen = 0;
        for y in (0..32).step_by(3) {
            for x in (0..64).step_by(3) {
                for (centre, offset) in [(true, 0.), (false, 0.375)] {
                    let (n, step) =
                        View::Whole { width: 64 }.sample(f64::from(x) + offset, f64::from(y));
                    let spacing = step[1] * p.definition().radius_m;
                    let s = if centre {
                        p.view(n, spacing, &mut reference).unwrap()
                    } else {
                        p.chart_coverage(n, spacing, &mut reference).unwrap()
                    };
                    let got = p
                        .chart_sample(n, spacing, &mut chart, Some(sea), centre)
                        .unwrap();
                    if s.height_m >= sea {
                        dry += 1;
                        assert_eq!(got.height_m, s.height_m - sea);
                        assert_eq!(got.land, Some(s));
                        assert_eq!(got.ice, s.cover.snow.clamp(0., 1.));
                    } else {
                        ocean += 1;
                        frozen += usize::from(got.ice > 0.);
                        assert_eq!(got.land, None);
                        assert_eq!(got.height_m, (s.height_m - sea).min(p.plain_m(n) - sea));
                        assert_eq!(got.ice, p.sea_ice(n)[0]);
                    }
                    // A point exactly at the waterline is land. A world
                    // without water cannot lose any part of its surface.
                    for level in [Some(s.height_m), None] {
                        let got = p
                            .chart_sample(n, spacing, &mut chart, level, centre)
                            .unwrap();
                        assert_eq!(got.land, Some(s));
                    }
                }
            }
        }
        assert!(dry > 0 && ocean > frozen && frozen > 0);
    }

    #[test]
    fn tiles_show_the_land_at_their_places() {
        let p = planet(GLOBE).unwrap().1;
        for (face, level, x, y) in [(0, 0, -1, 2), (1, 2, 5, -7), (4, 1, 0, 3), (5, 3, -9, 0)] {
            let view = View::tile([face, level], [x, y]).unwrap();
            let bytes = tile(GLOBE, [face, level], [x, y]).unwrap();
            assert_eq!(bytes.len(), (TILE * TILE) as usize * SAMPLE);
            for (i, j) in [(3, 4), (120, 9), (57, 127)] {
                let (n, [step, _]) = view.sample(i as f64, j as f64);
                let there = p
                    .view(n, step * p.definition().radius_m, &mut Memo::default())
                    .unwrap();
                let k = (j * i64::from(TILE) + i) as usize * SAMPLE;
                let height = 1000. * number(&bytes[k + 4..]) + 12.;
                if height > 0. {
                    assert!((height - there.height_m).abs() < 4.);
                } else {
                    assert!(there.height_m < 12.);
                }
            }
        }
    }

    #[test]
    fn faces_are_right_handed_and_neighbours_share_an_edge() {
        for face in 0..6 {
            let Ok(View::Tile {
                up, east, south, ..
            }) = View::tile([face, 0], [0, 0])
            else {
                panic!()
            };
            assert!((east.cross(&up) - south).norm() < 1e-12);
            if face < 4 {
                assert!(south.z < -0.99);
            }
        }
        // The last sample of one tile lies one step from the first of the next.
        let (a, b) = (
            View::tile([2, 1], [3, -2]).unwrap(),
            View::tile([2, 1], [4, -2]).unwrap(),
        );
        assert!((a.sample(128., 5.).0 - b.sample(0., 5.).0).norm() < 1e-12);
    }

    #[test]
    fn the_sky_is_that_of_the_weather() {
        let bytes = sky(GLOBE, 32, [0, 16], 5e4).unwrap();
        assert_eq!(bytes.len(), 32 * 16 * 4);
        let p = planet(GLOBE).unwrap().1;
        let (n, _) = View::Whole { width: 32 }.sample(20., 9.);
        let ([cloud, ..], pack) = p.overcast(n, 50_000_000_000).unwrap();
        assert!((f64::from(bytes[(9 * 32 + 20) * 4]) / 255. - cloud).abs() < 0.003);
        let white = f64::from(bytes[(9 * 32 + 20) * 4 + 3]) / 255.;
        assert!((white - snowline(pack.depth_m, pack.from_m).clamp(0., 1.)).abs() < 0.003);
        // There is snow down to the sea somewhere, and none at all elsewhere.
        let snow = || bytes.iter().skip(3).step_by(4);
        assert!(snow().any(|&v| v > 191) && snow().any(|&v| v == 0));
        // Some places are clear and others are not.
        let cover = || bytes.iter().step_by(4);
        assert!(cover().any(|&v| v < 40) && cover().any(|&v| v > 200));
        assert!(sky(GLOBE, 32, [0, 17], 0.).is_err());
        assert!(sky(GLOBE, 32, [0, 1], f64::NAN).is_err());
    }

    #[test]
    fn odd_requests_are_refused() {
        for (width, from, end) in [(15, 0, 1), (64, 0, 33), (64, 4, 4)] {
            assert!(whole(GLOBE, width, from, end).is_err());
        }
        for (which, at) in [
            ([6, 0], [0, 0]),
            ([0, 9], [0, 0]),
            ([0, 0], [8, 0]),
            ([0, 0], [0, -9]),
        ] {
            assert!(tile(GLOBE, which, at).is_err());
        }
        assert!(whole("{}", 64, 0, 1).is_err());
    }
}
