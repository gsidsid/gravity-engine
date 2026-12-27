//! Loose rock in square tiles around the camera, as triangles.
//!
//! A stone is a pure function of its place, so tiles may come in any order.
//! It belongs to the tile that holds its centre and is meshed as one closed
//! block in its own frame, fixed to the ground. A coarser tile leaves out
//! stones that would be a few pixels wide there and draws the rest with fewer
//! triangles. Each stone stands on the ground that ships touch.
use super::{
    RELIEF_M, SPACING_M, World, read,
    seracs::{self, ICE},
};
use gravity_contact::strike::{Isometry, Obstacle, SharedShape};
use gravity_environment::planet::{
    Patch, Reader, SEA_M, Shape, Soil,
    bedrock::{Key, P, Rock, child, dot, unit},
    mesh::{Block, EVEN, Grid, Mesh, Sample, UPRIGHT, Vertex, mesh},
    rubble::{Ground, Lie, Nest, Rest, Rubble, Stone},
    skin::{self, Air, Make, Place, Weather, add, bare, blend, clamp, piece, rise},
};
use gravity_spatial::Point;

/// Side of the finest tile. The browser's `rubble.ts` must use the same.
const TILE_M: f64 = 8.;
/// Tiles of the coarsest level are 512 m wide.
const TOP: u8 = 6;
/// Narrowest stone of the finest level. Each level doubles it.
const LEAST_M: f64 = 0.12;
const LARGEST_M: f64 = 9.;

pub(super) struct Field {
    rubble: Rubble,
    /// Names the ice towers of this site.
    lot: Key,
    nest: Nest,
    /// Constants of the surface, for each of the three rocks and for lava.
    paints: [(u32, Make, Weather); 4],
    /// Mean colour of small stones of each rock, as the screen shows it.
    tones: [[f64; 3]; 4],
}

/// Place of basalt after the rocks of the land. Stones on lava are pieces of it.
const LAVA: usize = 3;
fn made_of(rock: usize, soil: &Soil, key: u32) -> usize {
    if rock == ICE {
        ICE
    } else if soil.lava > 0.1 + 0.3 * skin::draw(key, 41) {
        LAVA
    } else {
        rock
    }
}

/// The land as something to lie on.
struct Land<'a> {
    at: Reader<'a>,
    /// Hot, dry and windy land is under sand, wet land under soil.
    buried: f64,
    /// Below this a glacier ends in the sea.
    sea_m: f64,
}
impl<'a> Land<'a> {
    /// `side`: how many corners of the ground to keep along a square.
    fn new(w: &World, patch: &'a Patch, side: usize) -> Result<Self, String> {
        Ok(Self {
            at: patch.relief(SPACING_M, RELIEF_M)?.reader(side),
            buried: (w.planet.definition().climate.humidity / 0.3).clamp(0.25, 1.),
            sea_m: w.planet.definition().globe.map_or(0., |_| SEA_M + 15.),
        })
    }
    /// Share of glacier ice, 0 to 1.
    fn ice(&self, x: f64, z: f64) -> f64 {
        self.at.stand(x, z).map_or(0., |s| {
            // From a cliff at the sea, blocks fall into the water.
            if s.site.is_some() || s.height_m <= self.sea_m {
                return 0.;
            }
            s.soil.ice
        })
    }
    /// Loose stones and ice towers with their middle in a rectangle.
    fn lying(&self, f: &mut Field, low: [f64; 2], high: [f64; 2], least: f64) -> Vec<Stone> {
        let mut all = f.rubble.lying(&mut f.nest, self, low, high, least);
        let ice = |x, z| self.ice(x, z);
        all.extend(seracs::standing(f.lot, self, ice, low, high, least));
        all
    }
    /// Height of the drawn 8 m triangles and the way they face.
    fn broad(&self, x: f64, z: f64) -> (f64, P) {
        (self.at.broad(x, z).unwrap_or(0.), self.facing(x, z))
    }
    fn facing(&self, x: f64, z: f64) -> P {
        let h = |x: f64, z: f64| self.at.broad(x, z).unwrap_or(0.);
        let e = 1.5;
        unit([h(x - e, z) - h(x + e, z), 2. * e, h(x, z - e) - h(x, z + e)])
    }
}
impl Lie for Land<'_> {
    fn height(&self, x: f64, z: f64) -> f64 {
        self.at.height(x, z).unwrap_or(0.)
    }
    fn ground(&self, x: f64, z: f64) -> Ground {
        let none = Ground {
            height: 0.,
            normal: [0., 1., 0.],
            crest: 0.,
            face: 0.,
            loose: 0.,
        };
        let Ok(s) = self.at.stand(x, z) else {
            return none;
        };
        let normal = self.facing(x, z);
        if s.site.is_some() || s.height_m <= 0. {
            return Ground {
                height: s.height_m,
                normal,
                ..none
            };
        }
        // Frost and roots lift pieces out of bare rock. A lone piece slides off
        // at 35 degrees. Snow, sand and soil cover what is thin.
        let lone = ((normal[1] - 0.82) / 0.1).clamp(0., 1.) * (1. - s.cover.snow);
        let rests = ((normal[1] - 0.72) / 0.12).clamp(0., 1.);
        // Broken rock heaps up a little steeper, to about 45 degrees. What falls
        // on a steeper face goes on to its foot.
        let heaps = 0.3 * ((normal[1] - 0.69) / 0.05).clamp(0., 1.);
        // Where it is warm and wet and the land is gentle, soil has grown deep over
        // what ice and water once left, and few stones still show.
        let soil = ((s.moisture - 0.3) / 0.25).clamp(0., 1.)
            * ((s.temperature_k - 275.) / 8.).clamp(0., 1.)
            * ((normal[1] - 0.92) / 0.05).clamp(0., 1.);
        let thin = (0.05 * (1. - 0.88 * soil) + 0.3 * s.cover.stone + 0.1 * s.rock) * self.buried;
        let snow = 1. - 0.75 * s.cover.snow;
        // Lava that moved on under its own crust tore it to blocks. Smooth lava
        // is one piece, and cinders bury what is large.
        let torn =
            0.5 * s.soil.lava * ((s.soil.rough - 0.35) / 0.3).clamp(0., 1.) * (1. - s.soil.ash);
        // Sand that the wind moves buries every stone, and none gets to the
        // middle of a clay pan.
        // Mud under still water and on a tidal flat has swallowed them.
        let mire = ((s.pool_m + 0.5) / 0.3).clamp(0., 1.);
        let open =
            (1. - s.soil.sand / 0.35).clamp(0., 1.) * (1. - 0.95 * s.soil.pan) * (1. - 0.97 * mire);
        Ground {
            height: s.height_m,
            normal,
            crest: s.crest,
            face: s.face.max(s.loose),
            loose: (s.loose * rests.max(heaps) * snow)
                .max((thin * (1. - 0.8 * s.soil.lava)).max(torn) * lone)
                * open,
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
    // Sand that rare floods laid down in thin sheets.
    let flags = ("sandstone", rock(0.9, 2.4, 0.7, 0.035, 0.15));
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
        [sandstone, flags, other(shale, limestone)]
    } else {
        [limestone, sandstone, other(shale, limestone)]
    }
}

/// What the climate does to bare rock. Taken over the whole site, so that a
/// stone looks the same whichever tile asks first.
fn air(w: &World, patch: &Patch) -> Result<Air, String> {
    let ground = patch.relief(SPACING_M, RELIEF_M)?;
    let (mut wet, mut kelvin) = (0., 0.);
    for k in 0..25 {
        let at = |i: i32| f64::from(i - 2) * 1500.;
        let s = ground.stand(at(k % 5), at(k / 5))?;
        wet += s.moisture / 25.;
        kelvin += s.temperature_k / 25.;
    }
    let mild = clamp(1. - (kelvin - 288.).abs() / 35.);
    let low = w.planet.definition().air.layers.first();
    let desert = clamp(1.4 - 2.8 * wet);
    Ok(Air {
        pressure_pa: low.map_or(0., |l| l.density_kg_m3 * l.sound_m_s * l.sound_m_s / 1.4),
        oxygen: 1.,
        liquid_m_y: 2. * wet * wet * ((kelvin - 255.) / 20.).clamp(0.1, 1.),
        dust: (0.75 - 1.6 * wet).max(0.05),
        // Warm, dry ground rusts.
        dust_tone: blend(skin::EARTH.dust_tone, [0.5, 0.29, 0.17], desert),
        life: mild * (2. * wet).min(1.),
        bare_ky: 12.,
        flakes: if kelvin < 280. { 0.5 } else { 0.3 },
    })
}
/// The rocks of a place and what weathers them, as JSON for the browser.
pub fn rocks(input: &str) -> Result<String, String> {
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let a = air(&w, patch)?;
    Ok(serde_json::json!({
        "names": beds(&w).iter().map(|b| b.0).chain(["basalt", "ice"]).collect::<Vec<_>>(),
        "air": {
            "pressure_pa": a.pressure_pa, "oxygen": a.oxygen, "liquid_m_y": a.liquid_m_y,
            "dust": a.dust, "dust_tone": a.dust_tone, "life": a.life,
            "bare_ky": a.bare_ky, "flakes": a.flakes,
        },
    })
    .to_string())
}

fn field(w: &World, patch: &Patch) -> Result<Field, String> {
    let (beds, all, sky) = (beds(w), skin::rocks(), air(w, patch)?);
    let seed = w.planet.definition().seed;
    // The browser draws the same skin up close, with the same names for noise.
    let paint = |i: usize| {
        let name = beds.get(i).map_or("basalt", |b| b.0);
        let make = all
            .iter()
            .find(|m| m.0.name == name)
            .map_or(skin::PLAIN, |m| m.0);
        (skin::sub(seed, i as u32), make, skin::weather(sky, &make))
    };
    let paints = [0, 1, 2, LAVA].map(paint);
    let key = child(u64::from(seed), 0x7374);
    // Stones are laid out in metres from the site, so each site needs its own lot.
    let lot = w.key.place.map_or(key, |place| {
        place.iter().fold(key, |lot, &v| child(lot, i64::from(v)))
    });
    let tones = [0, 1, 2, LAVA].map(|i: usize| {
        let mut sum = [0.; 3];
        for t in 0..48 {
            let k = child(key, 900 + t);
            let rest = Rest {
                foot: [0.; 3],
                flat: [0., 1., 0.],
                sunk: 0.2,
                travel: 0.2,
            };
            let stone = Stone::new(k, i, &beds[i.min(2)].1, 0.03, rest);
            let d = |n| skin::draw(k as u32, n) - 0.5;
            let n = unit([d(1), 0.7, d(2)]);
            let c = colour(
                &paints[i],
                &stone,
                (n.map(|v| 0.02 * v), n),
                n[1],
                (0.04, 0.),
                0.01,
            );
            for (s, v) in sum.iter_mut().zip(c) {
                *s += f64::from(v) / 48.;
            }
        }
        sum
    });
    Ok(Field {
        rubble: Rubble::new(lot, &beds.map(|b| b.1), LARGEST_M),
        lot,
        nest: Nest::default(),
        paints,
        tones,
    })
}

/// The triangles of one stone, half the width of their grid, and its cell.
/// Larger stones get more cells, though not in proportion.
fn shape(stone: &Stone, least: f64) -> (Mesh, f64, f64) {
    let wide = 2. * stone.half;
    // A slab of ice gets few more of them than the widest rock, so that a ship
    // can meet it without a pause.
    let across = 2.2 * (wide.min(1.3 * LARGEST_M) / least).max(1.).powf(0.6);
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
    (mesh(&mut solid, &grid, block, &EVEN), size, cell_m)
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

/// The colour of one corner as the screen shows it, and how rough it is.
/// `up` is its height over the ground and `under` its depth below the top.
fn colour(
    (k, make, weather): &(u32, Make, Weather),
    stone: &Stone,
    (q, n): (P, P),
    facing_up: f64,
    (up, under): (f64, f64),
    fine: f64,
) -> [u8; 4] {
    let key = stone.key as u32;
    let wide = 2. * stone.half;
    let (from, bed) = piece(key);
    let at = Place {
        p: add(from, q, 1.),
        bed: bed + q[1],
        n,
        open: rise(up / wide, -0.02, 0.5) * (0.6 + 0.4 * facing_up),
        drop: under.max(0.),
        edge: 0.,
        // What lay in the ground has not been bare.
        age: bare(key, n) * rise(up / wide, -0.03, 0.12),
        wet: 0.,
        dust_m: 0.,
        coarse: 0.2 * wide,
        fine,
    };
    let form = skin::form(*k, make, weather, &at);
    let paint = skin::paint(*k, make, weather, &at, &form);
    // The land is painted in display values, rock in linear ones.
    let shown = paint.tone.map(|v| {
        let root = v.max(0.).sqrt();
        0.86 * root * root.sqrt()
    });
    let byte = |v: f64| (clamp(v) * 255.).round() as u8;
    [
        byte(shown[0]),
        byte(shown[1]),
        byte(shown[2]),
        byte(paint.rough),
    ]
}

/// Main direction of a triangle: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z.
fn chart(corners: [P; 3]) -> usize {
    let [a, b, c] = corners;
    let n = skin::cross(add(b, a, -1.), add(c, a, -1.));
    let size = n.map(f64::abs);
    let axis = if size[0] >= size[1] && size[0] >= size[2] {
        0
    } else if size[1] >= size[2] {
        1
    } else {
        2
    };
    2 * axis + usize::from(n[axis] < 0.)
}

/// Triangles for the browser, 16 bytes a vertex. One piece is one stone or one
/// block of a cliff, from any solid that the mesher took.
#[derive(Default)]
pub(super) struct Pieces {
    count: u32,
    vertices: Vec<u8>,
    indices: Vec<u32>,
}
impl Pieces {
    /// `place` gives a corner in the piece's frame, from the middle of its box.
    /// Triangles that `keep` refuses are left out, and `paint` colours the
    /// rest. Returns the half sides of the box.
    fn add(
        &mut self,
        m: &Mesh,
        row: u16,
        place: impl Fn(&Vertex) -> P,
        keep: impl Fn([P; 3]) -> bool,
        paint: impl Fn(&Vertex, P) -> [u8; 4],
    ) -> P {
        let corners = |t: &[u32; 3]| t.map(|i| place(&m.vertices[i as usize]));
        let seen: Vec<_> = m
            .indices
            .as_chunks::<3>()
            .0
            .iter()
            .filter(|t| keep(corners(t)))
            .collect();
        let mut sides = [1e-3_f64; 3];
        for q in seen.iter().flat_map(|t| corners(t)) {
            for (side, v) in sides.iter_mut().zip(q) {
                *side = side.max(v.abs());
            }
        }
        let mut new = vec![[u32::MAX; 6]; m.vertices.len()];
        let mut colours = vec![None; m.vertices.len()];
        for t in seen {
            let chart = chart(corners(t));
            for &i in t {
                let slot = &mut new[i as usize][chart];
                if *slot == u32::MAX {
                    *slot = self.count;
                    self.count += 1;
                    let v = &m.vertices[i as usize];
                    let q = place(v);
                    for (v, side) in q.iter().zip(sides) {
                        let short = (v / side * 32767.).round() as i16;
                        self.vertices.extend(short.to_le_bytes());
                    }
                    self.vertices.extend(row.to_le_bytes());
                    self.vertices
                        .extend(v.normal.map(|v| (v * 127.).round() as i8 as u8));
                    self.vertices.push(chart as u8);
                    self.vertices
                        .extend(*colours[i as usize].get_or_insert_with(|| paint(v, q)));
                }
                self.indices.push(*slot);
            }
        }
        sides
    }
}

/// Texels along the side of a map of gravel, and metres from one to the next.
/// The browser's `gravel.ts` must use the same.
const MAP: i32 = 192;
const MAP_M: f64 = 3.;
/// The same for the wide map, out to where the ground is far off.
const WIDE_M: f64 = 24.;
/// Stones too small to be triangles, for the picture of the ground around a
/// place: the colour of the rock here (3 x u8, as the screen shows it) and the
/// share of the ground that they cover (u8). `x` and `z` count texels.
pub fn gravel(input: &str, x: i32, z: i32, wide: bool) -> Result<Vec<u8>, String> {
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let step = if wide { WIDE_M } else { MAP_M };
    if f64::from(x).abs().max(f64::from(z).abs()) * step > 19_200. {
        return Err("invalid place for gravel".into());
    }
    let land = Land::new(&w, patch, 64)?;
    let mut nest = w.nest.borrow_mut();
    if nest.is_none() {
        *nest = Some(field(&w, patch)?);
    }
    let Some(Field { rubble, tones, .. }) = nest.as_ref() else {
        return Err("no loose rock".into());
    };
    let mut soil = Soil::default();
    let mut out = Vec::with_capacity((4 * MAP * MAP) as usize);
    for j in 0..MAP {
        for i in 0..MAP {
            let at = |c: i32, k: i32| (f64::from(c + k - MAP / 2) + 0.5) * step;
            let (px, pz) = (at(x, i), at(z, j));
            let (share, _) = rubble.hidden(&land, px, pz, LEAST_M / 3.);
            // Lava has no edge finer than this, and the ground is dear to ask.
            if i % 8 == 0 {
                soil = land.at.stand(px + 4. * step, pz)?.soil;
            }
            let rock = made_of(rubble.rock(px, pz), &soil, (j * MAP + i) as u32);
            out.extend(tones[rock].map(|v| v.round() as u8));
            out.push((clamp(share) * 255.).round() as u8);
        }
    }
    Ok(out)
}

/// Numbers for each stone, as f32.
const ROW: usize = 24;
/// Little endian: vertices, indices, stones (u32), lowest and highest point
/// (f32), indices of the stones wide enough to cast a shade (u32), then the
/// origin of the tile east, up and south (f64).
///
/// Each stone, widest first: centre from the origin and the longest half side
/// of its box; rotation; key (low and high 16 bits), rock and width; ground
/// normal east and south, ground height from the origin, and how far the
/// ground that ships touch lies above the broad triangles; snow, moisture,
/// first index and index count; half sides of the box, and zero.
///
/// Each vertex: position in the stone's box (3 x i16), stone (u16), normal in
/// the stone's frame (3 x i8), chart (u8), colour and roughness (4 x u8). All
/// corners of a triangle share the chart, so a flat picture of each of the six
/// sides holds the whole surface. Then the indices (u32).
pub fn stones(input: &str, level: u8, x: i32, z: i32) -> Result<Vec<u8>, String> {
    let size = TILE_M * f64::from(1_u32 << level.min(TOP));
    let low = [f64::from(x) * size, f64::from(z) * size];
    if level > TOP || low.iter().any(|v| !(-20_000. ..19_900.).contains(v)) {
        return Err("invalid stone tile".into());
    }
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let land = Land::new(&w, patch, 64)?;
    let mut nest = w.nest.borrow_mut();
    if nest.is_none() {
        *nest = Some(field(&w, patch)?);
    }
    let Some(field) = nest.as_mut() else {
        return Err("no loose rock".into());
    };
    let least = LEAST_M * f64::from(1_u32 << level);
    let mut found = land.lying(field, low, low.map(|v| v + size), least);
    let paints = &field.paints;
    if found.len() > usize::from(u16::MAX) {
        return Err("too many stones".into());
    }
    found.sort_by(|a, b| b.half.total_cmp(&a.half).then(a.key.cmp(&b.key)));
    let base = [low[0], land.broad(low[0], low[1]).0, low[1]];
    let mut rows: Vec<f32> = Vec::with_capacity(found.len() * ROW);
    let mut out = Pieces::default();
    let mut span = [f64::INFINITY, f64::NEG_INFINITY];
    let mut casting = 0;
    for stone in &found {
        let c = stone.centre;
        let ground = land.ground(c[0], c[2]);
        let (broad, _) = land.broad(c[0], c[2]);
        let (m, size, cell_m) = shape(stone, least);
        let axes = stone.axes();
        // Height of a point of the stone above the slope it lies on.
        let up: P = axes.map(|a| dot(a, ground.normal));
        let foot = (c[1] - ground.height) * ground.normal[1];
        // Under a wide stone the ground bends away from the slope at its middle.
        let bend = if stone.half > 0.3 {
            [[1., 0.], [-1., 0.], [0., 1.], [0., -1.]]
                .map(|w| w.map(|v: f64| v * stone.half))
                .iter()
                .fold(0_f64, |most, w| {
                    let flat = ground.height
                        - (w[0] * ground.normal[0] + w[1] * ground.normal[2]) / ground.normal[1];
                    most.max(flat - land.height(c[0] + w[0], c[2] + w[1]))
                })
        } else {
            0.
        };
        let deep = -0.1 - 0.06 * stone.half - 1.4 * bend;
        let place = |v: &Vertex| v.position.map(|v| v - size);
        let over = |q: P| dot(q, up) + foot;
        let top = m
            .vertices
            .iter()
            .fold(0_f64, |top, v| top.max(over(place(v))));
        let (first, row) = (out.indices.len(), (rows.len() / ROW) as u16);
        let s = land.at.stand(c[0], c[2]);
        let made = s.as_ref().map_or(stone.rock, |s| {
            made_of(stone.rock, &s.soil, stone.key as u32)
        });
        let sides = out.add(
            &m,
            row,
            place,
            |t| t.iter().any(|&q| over(q) > deep),
            |v, q| {
                let h = over(q);
                // The browser paints ice by itself.
                let Some(rock) = paints.get(made) else {
                    return [205, 222, 234, 150];
                };
                colour(
                    rock,
                    stone,
                    (q, v.normal),
                    dot(v.normal, up),
                    (h, top - h),
                    cell_m,
                )
            },
        );
        // Closer than the finest tile nothing is too small for a shade.
        if level == 0 || 2. * stone.half >= 1.6 * least {
            casting = out.indices.len() as u32;
        }
        span = [
            span[0].min(c[1] - stone.reach() - 1.),
            span[1].max(c[1] + stone.reach()),
        ];
        let s = s.map_or([0.; 2], |s| [s.cover.snow, s.moisture]);
        let key = stone.key as u32;
        rows.extend(
            [
                c[0] - base[0],
                c[1] - base[1],
                c[2] - base[2],
                sides[0].max(sides[1]).max(sides[2]),
            ]
            .into_iter()
            .chain(turn(&axes))
            .chain([
                f64::from(key & 0xffff),
                f64::from(key >> 16),
                made as f64,
                2. * stone.half,
                ground.normal[0],
                ground.normal[2],
                ground.height - base[1],
                ground.height - broad,
                s[0],
                s[1],
                first as f64,
                (out.indices.len() - first) as f64,
                sides[0],
                sides[1],
                sides[2],
                0.,
            ])
            .map(|v| v as f32),
        );
    }
    let Pieces {
        count,
        vertices,
        indices,
    } = out;
    let mut out = Vec::with_capacity(48 + rows.len() * 4 + vertices.len() + indices.len() * 4);
    for n in [count, indices.len() as u32, found.len() as u32] {
        out.extend(n.to_le_bytes());
    }
    out.extend(span.iter().flat_map(|v| (*v as f32).to_le_bytes()));
    out.extend(casting.to_le_bytes());
    out.extend(base.iter().flat_map(|v| v.to_le_bytes()));
    out.extend(rows.iter().flat_map(|v| v.to_le_bytes()));
    out.extend(vertices);
    out.extend(indices.iter().flat_map(|v| v.to_le_bytes()));
    Ok(out)
}

/// Size classes of stones that are drawn from afar, the widest first. The
/// narrowest holds stones of 12 to 22 cm.
pub const CLASSES: u8 = 7;
/// Cells along the side of a square of far stones.
const CELLS: i64 = 64;
/// Corners of a far stone, in half sides of its box. The browser joins them to
/// 20 triangles. The underside is left out: it lies in the ground.
const CORNERS: [P; 13] = [
    [0., 1., 0.],
    [-1., 0.8, -1.],
    [1., 0.8, -1.],
    [1., 0.8, 1.],
    [-1., 0.8, 1.],
    [0., 0., -1.],
    [1., 0., 0.],
    [0., 0., 1.],
    [-1., 0., 0.],
    [-1., -0.8, -1.],
    [1., -0.8, -1.],
    [1., -0.8, 1.],
    [-1., -0.8, 1.],
];
/// Bytes per far stone.
const FAR: usize = 64;
/// The stones of one size class in a square, for the distance: the same stones
/// as in `stones`, each as 13 corners of its plain block and one colour.
///
/// Little endian: count (u32), lowest and highest point (f32), side of the
/// square (f32), then the origin east, up and south (f64). Each stone: centre
/// from the origin, width, height of the ground, and how far the ground that
/// ships touch lies above the broad triangles (f32); two f32 that are free for
/// the renderer; rotation (4 x i8); ground normal east and south (2 x i8), snow
/// and moisture (2 x u8); colour and roughness (4 x u8); half sides of the box
/// in widths (3 x u8) and rock (u8); how far each corner reaches (13 x u8), key
/// (2 x u8) and zero.
pub fn far_stones(input: &str, class: u8, x: i32, z: i32) -> Result<Vec<u8>, String> {
    let w = read(input)?;
    let patch = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let land = Land::new(&w, patch, 64)?;
    let mut nest = w.nest.borrow_mut();
    if nest.is_none() {
        *nest = Some(field(&w, patch)?);
    }
    let Some(field) = nest.as_mut() else {
        return Err("no loose rock".into());
    };
    let side = field.rubble.pitch(class.into()) * CELLS as f64;
    let low = [x, z].map(|v| f64::from(v) * side);
    if class >= CLASSES || low.iter().any(|v| !(-19_900. ..19_900. - side).contains(v)) {
        return Err("invalid square of far stones".into());
    }
    let cells = [x, z].map(|v| i64::from(v) * CELLS);
    let (rubble, nest) = (&field.rubble, &mut field.nest);
    let mut found = rubble.of_class(nest, &land, class.into(), cells, CELLS);
    found.retain(|s| 2. * s.half >= LEAST_M);
    let base = [low[0], land.broad(low[0], low[1]).0, low[1]];
    let mut span = [f64::INFINITY, f64::NEG_INFINITY];
    let mut out = Vec::with_capacity(40 + FAR * found.len());
    out.extend([0; 40]);
    let unit8 = |v: f64| (clamp(v) * 255.).round() as u8;
    let turn8 = |v: f64| (v.clamp(-1., 1.) * 127.).round() as i8 as u8;
    for stone in &found {
        let (c, wide) = (stone.centre, 2. * stone.half);
        let ground = land.ground(c[0], c[2]);
        let s = land.at.stand(c[0], c[2])?;
        let made = made_of(stone.rock, &s.soil, stone.key as u32);
        let axes = stone.axes();
        let up: P = axes.map(|a| dot(a, ground.normal));
        let foot = (c[1] - ground.height) * ground.normal[1];
        let reach = |way: P| stone.ray(way);
        let sides = [0, 1, 2].map(|a| {
            let along = |sign: f64| {
                let mut way = [0.; 3];
                way[a] = sign;
                reach(way).0
            };
            along(1.).max(along(-1.))
        });
        let corners = CORNERS.map(|c| {
            let way = [0, 1, 2].map(|a| c[a] * sides[a]);
            let (far, n) = reach(way);
            (way, far.min(1.), n)
        });
        let top = corners.iter().fold(0_f64, |top, (way, far, _)| {
            top.max(dot(way.map(|v| v * far), up) + foot)
        });
        // One colour for all of it: half from the top, half from the sides.
        let mut tone = [0.; 4];
        for (k, share) in [(0, 0.5), (5, 0.125), (6, 0.125), (7, 0.125), (8, 0.125)] {
            let (way, far, n) = corners[k];
            let q = way.map(|v| v * far);
            let h = dot(q, up) + foot;
            let seen = (h.max(0.05 * wide), (top - h).max(0.));
            let rock = field.paints.get(made).ok_or("ice is no loose rock")?;
            let part = colour(rock, stone, (q, n), dot(n, up), seen, 0.25 * wide);
            for (sum, v) in tone.iter_mut().zip(part) {
                *sum += share * f64::from(v) / 255.;
            }
        }
        span = [
            span[0].min(c[1] - stone.reach() - 1.),
            span[1].max(c[1] + stone.reach()),
        ];
        let rest = [
            c[0] - base[0],
            c[1] - base[1],
            c[2] - base[2],
            wide,
            ground.height - base[1],
            ground.height - land.broad(c[0], c[2]).0,
            0.,
            0.,
        ];
        out.extend(rest.iter().flat_map(|v| (*v as f32).to_le_bytes()));
        out.extend(turn(&axes).map(turn8));
        out.extend([ground.normal[0], ground.normal[2]].map(turn8));
        out.extend([s.cover.snow, s.moisture].map(unit8));
        out.extend(tone.map(unit8));
        out.extend(sides.map(|v| unit8(v / wide)));
        out.push(made as u8);
        out.extend(corners.map(|(_, far, _)| unit8(far)));
        out.extend([stone.key as u8, (stone.key >> 8) as u8, 0]);
    }
    let head = [span[0] as f32, span[1] as f32, side as f32];
    out[..4].copy_from_slice(&(found.len() as u32).to_le_bytes());
    for (k, v) in head.iter().enumerate() {
        out[4 + 4 * k..8 + 4 * k].copy_from_slice(&v.to_le_bytes());
    }
    for (k, v) in base.iter().enumerate() {
        out[16 + 8 * k..24 + 8 * k].copy_from_slice(&v.to_le_bytes());
    }
    Ok(out)
}

/// A loose rock with the shape that the finest tile draws.
pub(super) struct Lump(Stone);
impl Lump {
    pub fn key(&self) -> u64 {
        self.0.key
    }
    pub fn centre(&self) -> P {
        self.0.centre
    }
    pub fn width(&self) -> f64 {
        2. * self.0.half
    }
    /// Its triangles in the landing chart: east, up and south.
    pub fn obstacle(&self) -> Result<Obstacle, String> {
        let (m, size, _) = shape(&self.0, LEAST_M);
        let axes = self.0.axes();
        let point = |v: &Vertex| {
            let q = v.position.map(|v| v - size);
            Point::from([0, 1, 2].map(|k| (0..3).map(|a| q[a] * axes[a][k]).sum::<f64>()))
        };
        let shape = SharedShape::trimesh(
            m.vertices.iter().map(point).collect(),
            m.indices.as_chunks::<3>().0.to_vec(),
        )
        .map_err(|e| e.to_string())?;
        let [x, y, z] = self.0.centre;
        Ok(Obstacle::new(Isometry::translation(x, y, z), shape))
    }
}

/// The loose rocks at least `least` metres wide with their middle in a square.
pub(super) fn lumps(w: &World, low: [f64; 2], side: f64, least: f64) -> Result<Vec<Lump>, String> {
    let found = around(w, low, low.map(|v| v + side), least)?;
    Ok(found.into_iter().map(Lump).collect())
}

/// East, south and radius of the loose rocks at least `least` metres wide
/// within `reach` of a place. None at sea.
pub(super) fn boulders(
    w: &World,
    at: [f64; 2],
    reach: f64,
    least: f64,
) -> Result<Vec<[f64; 3]>, String> {
    let near = |c: &[f64; 3]| (c[0] - at[0]).hypot(c[1] - at[1]) < reach + c[2];
    let round = |s: &Stone| [s.centre[0], s.centre[2], s.half];
    // The middle of a rock may lie outside, with its side within reach.
    let far = reach + LARGEST_M.max(seracs::WIDEST_M) / 2.;
    let found = around(w, at.map(|v| v - far), at.map(|v| v + far), least)?;
    Ok(found.iter().map(round).filter(near).collect())
}

fn around(w: &World, low: [f64; 2], high: [f64; 2], least: f64) -> Result<Vec<Stone>, String> {
    let Some(patch) = w.land.as_ref() else {
        return Ok(vec![]);
    };
    let land = Land::new(w, patch, 16)?;
    let mut nest = w.nest.borrow_mut();
    if nest.is_none() {
        *nest = Some(field(w, patch)?);
    }
    let Some(field) = nest.as_mut() else {
        return Ok(vec![]);
    };
    Ok(land.lying(field, low, high, least))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;
    const WORLD: &str = r#"{"theme":"alpine","seed":7,"port":false}"#;

    #[test]
    fn loose_rock_stays_cheap() {
        let (mut count, mut triangles) = (0, 0);
        for k in 0..64 {
            let out = stones(WORLD, 3, k % 8 - 4, k / 8 - 4).unwrap();
            let n = |i: usize| u32::from_le_bytes(out[i..i + 4].try_into().unwrap());
            triangles += n(4) / 3;
            count += n(8);
        }
        assert!(count > 30, "{count}");
        assert!(triangles < 60 * count, "{triangles} for {count}");
    }
    #[test]
    fn far_stones_are_the_near_ones() {
        let f = |b: &[u8]| f64::from(f32::from_le_bytes(b.try_into().unwrap()));
        let deep = |b: &[u8]| f64::from_le_bytes(b.try_into().unwrap());
        // Young lava, where many stones lie. Every one that is wide enough, by
        // its place.
        const LAVA: &str = r#"{"theme":"meadow","seed":2026,"port":false,"place":[-47272000,133656900],"globe":true}"#;
        const LEAST: f64 = 0.5;
        let (mut near, mut same) = (vec![], 0);
        for k in 0..4 {
            let out = stones(LAVA, 2, k % 2 - 1, k / 2 - 1).unwrap();
            let n = u32::from_le_bytes(out[8..12].try_into().unwrap()) as usize;
            let at = |a: usize| deep(&out[24 + 8 * a..32 + 8 * a]);
            for row in out[48..48 + n * ROW * 4].chunks(ROW * 4) {
                let v = |k: usize| f(&row[4 * k..4 * k + 4]);
                near.push([at(0) + v(0), at(1) + v(1), at(2) + v(2), v(11)]);
            }
        }
        // Stones on the edge may round to either side of it.
        let counts = |q: &[f64; 4]| {
            q[3] >= LEAST && (q[3] - LEAST).abs() > 1e-4 && q[0].abs().max(q[2].abs()) < 31.9
        };
        for class in 0..CLASSES {
            for k in 0..4 {
                let out = far_stones(LAVA, class, k % 2 - 1, k / 2 - 1).unwrap();
                let at = |a: usize| deep(&out[16 + 8 * a..24 + 8 * a]);
                for row in out[40..].chunks(FAR) {
                    let v = |k: usize| f(&row[4 * k..4 * k + 4]);
                    let p = [at(0) + v(0), at(1) + v(1), at(2) + v(2), v(3)];
                    if counts(&p) {
                        let close = |q: &[f64; 4]| (0..4).all(|k| (p[k] - q[k]).abs() < 1e-3);
                        assert!(near.iter().any(close), "{p:?}");
                        same += 1;
                    }
                }
            }
        }
        assert!(same > 8, "{same}");
        assert_eq!(same, near.iter().filter(|q| counts(q)).count());
        assert!(far_stones(WORLD, CLASSES, 0, 0).is_err());
        assert!(far_stones(WORLD, 0, 1 << 20, 0).is_err());
    }
    #[test]
    fn a_tile_is_the_same_in_any_order() {
        let of = |x, z| stones(WORLD, 3, x, z).unwrap();
        let one = of(4, 3);
        super::super::LAST.take();
        of(-5, 6);
        of(3, 3);
        assert!(one == of(4, 3));
        assert!(stones(WORLD, 7, 0, 0).is_err() && stones(WORLD, 0, 1 << 20, 0).is_err());
    }

    /// Height of the finest drawn triangles of the ground.
    fn drawn(tiles: &mut HashMap<(i32, i32), Vec<u8>>, world: &str, x: f64, z: f64) -> f64 {
        const CELLS: i32 = 64;
        let (u, v) = (x / 8., z / 8.);
        let (i, j) = (u.floor() as i32, v.floor() as i32);
        let at = (i.div_euclid(CELLS), j.div_euclid(CELLS));
        let tile = tiles
            .entry(at)
            .or_insert_with(|| super::super::tile(world, 0, at.0, at.1).unwrap());
        let h = |a: i32, b: i32| {
            let k = (j.rem_euclid(CELLS) + b) * (CELLS + 1) + i.rem_euclid(CELLS) + a;
            let k = 12 + 4 * k as usize;
            f64::from(f32::from_le_bytes(tile[k..k + 4].try_into().unwrap()))
        };
        let (f, g) = (u - f64::from(i), v - f64::from(j));
        if f + g <= 1. {
            h(0, 0) * (1. - f - g) + h(1, 0) * f + h(0, 1) * g
        } else {
            h(1, 1) * (f + g - 1.) + h(1, 0) * (1. - g) + h(0, 1) * (1. - f)
        }
    }
    #[test]
    fn each_site_has_its_own_stones() {
        let at = |place: &str| -> std::collections::BTreeSet<[u8; 8]> {
            let world = format!(r#"{{"theme":"alpine","seed":7,"port":false{place}}}"#);
            let tiles = (-4..4).flat_map(|x| (-4..4).map(move |z| (x, z)));
            tiles
                .flat_map(|(x, z)| {
                    let out = stones(&world, 3, x, z).unwrap();
                    let count = u32::from_le_bytes(out[8..12].try_into().unwrap()) as usize;
                    let spot = move |stone: usize| {
                        let row = 48 + 4 * stone * ROW;
                        [0, 1, 2, 3, 8, 9, 10, 11].map(|i| out[row + i])
                    };
                    (0..count).map(spot).collect::<Vec<_>>()
                })
                .collect()
        };
        let [home, here, there] = [
            "",
            r#","place":[43202800,-42065200]"#,
            r#","place":[-2077400,102150700]"#,
        ]
        .map(at);
        for (a, b) in [(&home, &here), (&here, &there)] {
            assert!(a.len() > 20 && b.len() > 20, "{} {}", a.len(), b.len());
            assert_eq!(a.intersection(b).count(), 0);
        }
    }
    #[test]
    fn every_stone_stands_on_the_drawn_ground() {
        for (theme, seed) in [
            ("alpine", 7),
            ("alpine", 21),
            ("badlands", 39),
            ("ice", 50),
            ("dune", 77),
            ("meadow", 26),
            ("marsh", 26),
        ] {
            let world = format!(r#"{{"theme":"{theme}","seed":{seed},"port":false}}"#);
            let mut tiles = HashMap::new();
            let mut count = 0;
            // Places all over the basin, also where the ship seldom goes.
            for k in 0..60_i32 {
                let level = [0, 1, 3][k as usize % 3];
                let size = 8 << level;
                let place = |step: i32| ((k * step) % 14_000 - 7000).div_euclid(size);
                let out = stones(&world, level, place(7919), place(6007)).unwrap();
                let n = |i: usize| u32::from_le_bytes(out[i..i + 4].try_into().unwrap()) as usize;
                let base =
                    [24, 32, 40].map(|i| f64::from_le_bytes(out[i..i + 8].try_into().unwrap()));
                for stone in 0..n(8) {
                    let row =
                        |i: usize| f64::from(f32::from_bits(n(48 + 4 * (stone * ROW + i)) as u32));
                    let (x, z) = (base[0] + row(0), base[2] + row(2));
                    let foot = base[1] + row(14) - row(15);
                    let ground = drawn(&mut tiles, &world, x, z);
                    assert!(
                        (foot - ground).abs() < 0.3,
                        "{theme} {seed}: a stone at {x:.1}, {z:.1} stands at {foot:.2} m on ground at {ground:.2} m"
                    );
                    count += 1;
                }
            }
            assert!(count > 20, "{theme} {seed}: only {count} stones");
        }
    }

    /// A glacier that drops off its plateau.
    const GLACIER: &str =
        r#"{"theme":"ice","seed":2026,"port":false,"globe":true,"place":[69815000,-157142800]}"#;
    fn towers(low: [f64; 2], side: f64, least: f64) -> Vec<Stone> {
        let w = read(GLACIER).unwrap();
        let mut found = around(&w, low, low.map(|v| v + side), least).unwrap();
        found.retain(|s| s.rock == ICE);
        found.sort_by_key(|s| s.key);
        found
    }
    #[test]
    fn an_icefall_stands_in_towers_that_are_rooted() {
        let all = towers([-2650., 150.], 300., 4.);
        assert!(all.len() > 150, "{}", all.len());
        let w = read(GLACIER).unwrap();
        let land = Land::new(&w, w.land.as_ref().unwrap(), 64).unwrap();
        let mut high = 0_f64;
        for s in &all {
            let ground = land.height(s.centre[0], s.centre[2]);
            high = high.max(s.centre[1] + 0.8 * s.half - ground);
            assert!(s.centre[1] - 0.7 * s.half < ground, "a tower floats");
            assert!(2. * s.half <= seracs::WIDEST_M);
        }
        assert!(high > 6., "{high}");
        // Level ice stays whole.
        for s in towers([-3000., 600.], 400., 1.) {
            let h = |x: f64, z: f64| land.height(s.centre[0] + x, s.centre[2] + z);
            let fall = (h(-24., 0.) - h(24., 0.)).hypot(h(0., -24.) - h(0., 24.)) / 48.;
            assert!(fall > 0.2, "{fall}");
        }
    }
    #[test]
    fn every_tile_finds_the_same_towers() {
        let whole = towers([-2560., 256.], 128., 3.);
        let mut parts: Vec<_> = (0..64)
            .flat_map(|k| {
                let at = [k % 8, k / 8].map(|v| f64::from(v) * 16.);
                towers([at[0] - 2560., at[1] + 256.], 16., 3.)
            })
            .collect();
        parts.sort_by_key(|s| s.key);
        let keys = |v: &[Stone]| v.iter().map(|s| s.key).collect::<Vec<_>>();
        assert!(whole.len() > 40, "{}", whole.len());
        assert_eq!(keys(&whole), keys(&parts));
    }
    #[test]
    fn a_ship_meets_the_tower_that_is_drawn() {
        let tower = towers([-2560., 256.], 128., 16.).remove(0);
        let start = std::time::Instant::now();
        let hull = Lump(tower).obstacle();
        println!("a wide tower is solid after {:?}", start.elapsed());
        assert!(hull.is_ok());
    }
}
