//! Loose rock in square tiles around the camera, as triangles.
//!
//! A stone is a pure function of its place, so tiles may come in any order.
//! It belongs to the tile that holds its centre and is meshed as one closed
//! block in its own frame, fixed to the ground. A coarser tile leaves out
//! stones that would be a few pixels wide there and draws the rest with fewer
//! triangles. Each stone stands on the ground that ships touch.
use super::{RELIEF_M, SPACING_M, World, read};
use gravity_environment::planet::{
    Patch, Shape,
    bedrock::{P, Rock, child, dot, unit},
    mesh::{Block, EVEN, Grid, Mesh, Sample, UPRIGHT, mesh},
    rubble::{Ground, Lie, Nest, Rubble, Stone},
};

/// Side of the finest tile. The browser's `rubble.ts` must use the same.
const TILE_M: f64 = 8.;
/// Tiles of the coarsest level are 512 m wide.
const TOP: u8 = 6;
/// Narrowest stone of the finest level. Each level doubles it.
const LEAST_M: f64 = 0.1;
const LARGEST_M: f64 = 9.;

pub(super) struct Field {
    rubble: Rubble,
    nest: Nest,
}

/// The land as something to lie on.
struct Land<'a> {
    patch: &'a Patch,
    /// Hot, dry and windy land is under sand, wet land under soil.
    buried: f64,
}
impl Land<'_> {
    /// Height of the drawn 8 m triangles and the way they face.
    fn broad(&self, x: f64, z: f64) -> (f64, P) {
        let h = |x: f64, z: f64| {
            self.patch
                .direction(x, z)
                .and_then(|d| self.patch.contact(d))
                .map_or(0., |c| c.height_m)
        };
        let e = 1.5;
        (
            h(x, z),
            unit([h(x - e, z) - h(x + e, z), 2. * e, h(x, z - e) - h(x, z + e)]),
        )
    }
}
impl Lie for Land<'_> {
    fn height(&self, x: f64, z: f64) -> f64 {
        self.patch
            .relief(SPACING_M, RELIEF_M)
            .and_then(|r| r.stand(x, z))
            .map_or(0., |s| s.height_m)
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let none = Ground {
            height: 0.,
            normal: [0., 1., 0.],
            crest: 0.,
            face: 0.,
            loose: 0.,
        };
        let Ok(s) = self
            .patch
            .relief(SPACING_M, RELIEF_M)
            .and_then(|r| r.stand(x, z))
        else {
            return none;
        };
        let normal = self.broad(x, z).1;
        if s.site.is_some() || s.height_m <= 0. {
            return Ground {
                height: s.height_m,
                normal,
                ..none
            };
        }
        // Frost and roots lift pieces out of bare rock. They stay where the
        // ground is not too steep. Snow, sand and soil cover what is thin.
        let rests = ((normal[1] - 0.72) / 0.12).clamp(0., 1.);
        let thin = (0.05 + 0.3 * s.cover.stone + 0.1 * s.rock) * self.buried;
        let snow = 1. - 0.75 * s.cover.snow;
        Ground {
            height: s.height_m,
            normal,
            crest: s.crest,
            face: s.face.max(s.loose),
            loose: (s.loose * rests.max(0.3)).max(thin * rests) * snow,
        }
    }
}

/// Which rocks lie here follows from what shaped the land. Old, worn or
/// layered land is made of what settled there once. Young ranges bring up
/// rock from the deep. One of three depends on the seed.
fn beds(w: &World) -> [(&'static str, Rock); 3] {
    let rock = |bed_m, crack_m, hard, grain_m, dissolves| Rock {
        bed_m,
        crack_m,
        hard,
        grain_m,
        dissolves,
    };
    let granite = ("granite", rock(7.5, 8., 1., 0.035, 0.1));
    let gneiss = ("gneiss", rock(2.4, 3.6, 0.95, 0.035, 0.05));
    let basalt = ("basalt", rock(3.2, 2.2, 0.9, 0.03, 0.));
    let sandstone = ("sandstone", rock(3.2, 5.5, 0.85, 0.035, 0.15));
    let limestone = ("limestone", rock(1.3, 3.2, 0.85, 0.03, 0.5));
    let shale = ("shale", rock(0.35, 0.6, 0.15, 0.02, 0.));
    let d = w.planet.definition();
    let other = |a, b| if d.seed.is_multiple_of(2) { a } else { b };
    let settled = d
        .landform
        .as_ref()
        .is_some_and(|s: &Shape| s.strata_m > 0. || s.wear > 0.6);
    if !settled {
        [granite, gneiss, other(basalt, granite)]
    } else if d.climate.humidity < 0.4 {
        [sandstone, other(sandstone, limestone), shale]
    } else {
        [limestone, sandstone, other(shale, limestone)]
    }
}
pub fn rocks(input: &str) -> Result<String, String> {
    Ok(beds(&*read(input)?).map(|b| b.0).join(","))
}

/// The triangles of one stone, and half the width of the box around them.
/// Larger stones get more cells, though not in proportion.
fn shape(stone: &Stone, least: f64) -> (Mesh, f64) {
    let wide = 2. * stone.half;
    let across = 3.4 * (wide / least).max(1.).powf(0.6);
    let cell_m = wide / across;
    let half = (stone.reach() / cell_m).ceil() as i32;
    let size = f64::from(half) * cell_m;
    let mut solid = |q: P, fine: f64| {
        let d = stone.shape(q, fine);
        Sample {
            distance: d,
            field: d,
            kind: 0,
            key: stone.key,
            unit: stone.rock as u32,
            place: q,
            axes: UPRIGHT,
        }
    };
    let grid = Grid {
        origin: [-size; 3],
        cell_m,
        cells: [2 * half; 3],
    };
    let block = Block {
        level: 0,
        at: [0; 3],
    };
    (mesh(&mut solid, &grid, block, &EVEN), size)
}

/// Rotation from the stone's frame, as x, y, z, w.
fn turn(a: &[P; 3]) -> [f64; 4] {
    // Each column of the matrix is an axis.
    let m = |r: usize, c: usize| a[c][r];
    let trace = m(0, 0) + m(1, 1) + m(2, 2);
    if trace > 0. {
        let s = 2. * (trace + 1.).sqrt();
        return [
            (m(2, 1) - m(1, 2)) / s,
            (m(0, 2) - m(2, 0)) / s,
            (m(1, 0) - m(0, 1)) / s,
            0.25 * s,
        ];
    }
    let i = if m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2) {
        0
    } else if m(1, 1) > m(2, 2) {
        1
    } else {
        2
    };
    let (j, k) = ((i + 1) % 3, (i + 2) % 3);
    let s = 2. * (1. + m(i, i) - m(j, j) - m(k, k)).sqrt();
    let mut q = [0.; 4];
    q[i] = 0.25 * s;
    q[j] = (m(j, i) + m(i, j)) / s;
    q[k] = (m(k, i) + m(i, k)) / s;
    q[3] = (m(k, j) - m(j, k)) / s;
    q
}

/// Numbers for each stone, as f32.
const ROW: usize = 20;
/// Little endian: vertices, indices, stones (u32), lowest and highest point
/// (f32), then the origin of the tile east, up and south (f64).
///
/// Each stone: centre from the origin and half the width of its box; rotation;
/// key (low and high 16 bits), rock and width; ground normal east and south,
/// ground height from the origin, and how far the ground that ships touch lies
/// above the broad triangles; snow, moisture, first index and index count.
/// Each vertex: position in the stone's box (3 x i16), stone (u16), normal in
/// the stone's frame (3 x i8), zero. Then the indices (u32).
pub fn stones(input: &str, level: u8, x: i32, z: i32) -> Result<Vec<u8>, String> {
    let size = TILE_M * f64::from(1_u32 << level.min(TOP));
    let low = [f64::from(x) * size, f64::from(z) * size];
    if level > TOP || low.iter().any(|v| !(-20_000. ..19_900.).contains(v)) {
        return Err("invalid stone tile".into());
    }
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let d = w.planet.definition();
    let land = Land {
        patch,
        buried: (d.climate.humidity / 0.3).clamp(0.25, 1.),
    };
    let mut nest = w.nest.borrow_mut();
    let Field { rubble, nest } = nest.get_or_insert_with(|| Field {
        rubble: Rubble::new(
            child(u64::from(d.seed), 0x7374),
            &beds(&w).map(|b| b.1),
            LARGEST_M,
        ),
        nest: Nest::default(),
    });
    let least = LEAST_M * f64::from(1_u32 << level);
    let found = rubble.lying(nest, &land, low, low.map(|v| v + size), least);
    if found.len() > usize::from(u16::MAX) {
        return Err("too many stones".into());
    }
    let base = [low[0], land.broad(low[0], low[1]).0, low[1]];
    let mut rows: Vec<f32> = Vec::with_capacity(found.len() * ROW);
    let (mut vertices, mut indices) = (Vec::<u8>::new(), Vec::<u32>::new());
    let (mut count, mut span) = (0_u32, [f64::INFINITY, f64::NEG_INFINITY]);
    for stone in &found {
        let c = stone.centre;
        let ground = land.ground(c[0], c[2]);
        let (broad, _) = land.broad(c[0], c[2]);
        let (m, half) = shape(stone, least);
        let axes = stone.axes();
        // Height of a point of the stone above the slope it lies on.
        let up: P = axes.map(|a| dot(a, ground.normal));
        let foot = (c[1] - ground.height) * ground.normal[1];
        let deep = -0.1 - 0.06 * stone.half;
        let seen =
            |i: u32| dot(m.vertices[i as usize].position.map(|v| v - half), up) + foot > deep;
        let first = indices.len();
        let mut new = vec![u32::MAX; m.vertices.len()];
        for t in m.indices.chunks(3).filter(|t| t.iter().any(|&i| seen(i))) {
            for &i in t {
                if new[i as usize] == u32::MAX {
                    new[i as usize] = count;
                    count += 1;
                    let v = &m.vertices[i as usize];
                    let short = |v: f64| ((v / half - 1.) * 32767.).round() as i16;
                    let byte = |v: f64| (v * 127.).round() as i8 as u8;
                    vertices.extend(v.position.map(short).iter().flat_map(|v| v.to_le_bytes()));
                    vertices.extend(((rows.len() / ROW) as u16).to_le_bytes());
                    vertices.extend(v.normal.map(byte));
                    vertices.push(0);
                }
                indices.push(new[i as usize]);
            }
        }
        span = [
            span[0].min(c[1] - stone.reach() - 1.),
            span[1].max(c[1] + stone.reach()),
        ];
        let s = patch
            .relief(SPACING_M, RELIEF_M)?
            .stand(c[0], c[2])
            .map_or([0.; 2], |s| [s.cover.snow, s.moisture]);
        let key = stone.key as u32;
        rows.extend(
            [c[0] - base[0], c[1] - base[1], c[2] - base[2], half]
                .into_iter()
                .chain(turn(&axes))
                .chain([
                    f64::from(key & 0xffff),
                    f64::from(key >> 16),
                    stone.rock as f64,
                    2. * stone.half,
                    ground.normal[0],
                    ground.normal[2],
                    ground.height - base[1],
                    ground.height - broad,
                    s[0],
                    s[1],
                    first as f64,
                    (indices.len() - first) as f64,
                ])
                .map(|v| v as f32),
        );
    }
    let mut out = Vec::with_capacity(48 + rows.len() * 4 + vertices.len() + indices.len() * 4);
    for n in [count, indices.len() as u32, found.len() as u32] {
        out.extend(n.to_le_bytes());
    }
    out.extend(span.iter().flat_map(|v| (*v as f32).to_le_bytes()));
    out.extend(0_u32.to_le_bytes());
    out.extend(base.iter().flat_map(|v| v.to_le_bytes()));
    out.extend(rows.iter().flat_map(|v| v.to_le_bytes()));
    out.extend(vertices);
    out.extend(indices.iter().flat_map(|v| v.to_le_bytes()));
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    const WORLD: &str = r#"{"theme":"alpine","seed":7,"port":false}"#;

    #[test]
    #[ignore = "prints cost, run with --release --nocapture"]
    fn cost() {
        for theme in ["alpine", "badlands", "meadow", "dune", "ice"] {
            let world = format!(r#"{{"theme":"{theme}","seed":7,"port":false}}"#);
            println!("{theme} {}", rocks(&world).unwrap());
            for level in 0..=TOP {
                let (mut n, mut ms) = ([0_u32; 3], vec![]);
                for k in 0..16 {
                    let t = std::time::Instant::now();
                    let out = stones(&world, level, k % 4 - 2, k / 4 - 2).unwrap();
                    ms.push(t.elapsed().as_secs_f64() * 1e3);
                    for (i, n) in n.iter_mut().enumerate() {
                        *n += u32::from_le_bytes(out[4 * i..4 * i + 4].try_into().unwrap())
                    }
                }
                ms.sort_by(f64::total_cmp);
                println!(
                    "level {level}: stones {} triangles {} vertices {} in 16 tiles, median {:.1} ms, most {:.1} ms",
                    n[2],
                    n[1] / 3,
                    n[0],
                    ms[8],
                    ms[15]
                );
            }
        }
    }
    #[test]
    fn a_tile_is_the_same_in_any_order() {
        let of = |x, z| stones(WORLD, 3, x, z).unwrap();
        let one = of(4, 3);
        super::super::LAST.with(|l| l.replace(None));
        of(-5, 6);
        of(3, 3);
        assert!(one == of(4, 3));
        assert!(stones(WORLD, 7, 0, 0).is_err() && stones(WORLD, 0, 1 << 20, 0).is_err());
    }
}
