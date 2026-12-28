//! At level one the plant survey and the terrain are the same 16 m grid.
//! Send the missing attributes with each requested survey band. A later
//! draw can use any of it that is already available, including its normal
//! ring. The flight model and the public plant survey remain independent.
use super::{Surface, TILE, drawn_tile, growth, plant, unit};
use wasm_bindgen::prelude::wasm_bindgen;

const COUNT: usize = (TILE as usize + 3).pow(2);
const PLANTS: usize = 27;
pub(super) const EXTRA: usize = 13;

pub(super) fn signed(v: f64) -> u8 {
    (v * 127.).round().clamp(-127., 127.) as i8 as u8
}

fn shape(s: &Surface) -> [u8; 3] {
    [unit(s.uplift), unit(s.face), unit(s.loose)]
}

/// Planting otherwise loses the precision that tile normals require.
/// Site 1 means natural, 2 means paved. Zero is reserved for a sample
/// outside the survey or one that has not yet arrived.
pub(super) fn record(out: &mut [u8], s: &Surface) {
    out[..8].copy_from_slice(&s.height_m.to_le_bytes());
    out[8] = signed(s.crest);
    out[9] = 1 + u8::from(s.site.is_some());
    out[10..].copy_from_slice(&shape(s));
}

/// Finish a small square while the same valleys and noise cells are warm.
/// Tiles and survey strips share this walk, including partial squares at
/// the ends. Return row-major indices for the actual packet and normal ring.
pub(super) fn blocks(
    width: usize,
    height: usize,
    mut fill: impl FnMut(usize, usize, usize) -> Result<(), String>,
) -> Result<(), String> {
    const BAND: usize = 8;
    for z in (0..height).step_by(BAND) {
        for x in (0..width).step_by(BAND) {
            for j in z..(z + BAND).min(height) {
                for i in x..(x + BAND).min(width) {
                    fill(j * width + i, i, j)?;
                }
            }
        }
    }
    Ok(())
}

#[derive(Default)]
pub(super) struct Knot {
    pub height_m: f64,
    pub crest: u8,
    pub site: u8,
    pub shape: [u8; 3],
    pub growth: [u8; 24],
}

impl Knot {
    pub fn of(s: &Surface) -> Self {
        Self {
            height_m: s.height_m,
            crest: signed(s.crest),
            site: u8::from(s.site.is_some()) * 255,
            shape: shape(s),
            growth: growth(s),
        }
    }
}

pub(super) struct Rows<'a> {
    plants: &'a [u8],
    extra: &'a [u8],
}

impl Rows<'_> {
    pub fn knot(&self, at: usize) -> Option<Knot> {
        let row = &self.extra[at * EXTRA..][..EXTRA];
        let site = match row[9] {
            1 => 0,
            2 => 255,
            _ => return None,
        };
        let height_m = f64::from_le_bytes(row[..8].try_into().unwrap());
        height_m.is_finite().then(|| Knot {
            height_m,
            crest: row[8],
            site,
            shape: row[10..].try_into().unwrap(),
            growth: self.plants[at * PLANTS..][..24].try_into().unwrap(),
        })
    }
}

/// Same payload as ground_seat, followed by 13 bytes per knot.
#[wasm_bindgen]
pub fn planting_rows(
    input: &str,
    half: u32,
    from: u32,
    to: u32,
    east: f64,
    south: f64,
) -> Result<Vec<u8>, String> {
    plant(input, 2, half, from, to, [east, south], true)
}

/// The caller owns the chart, alignment and coverage of these samples.
/// They are used for this draw alone, never inserted into a terrain cache.
#[wasm_bindgen]
pub fn planted_tile(input: &str, x: i32, z: i32, rows: &[u8]) -> Result<Vec<u8>, String> {
    if rows.len() != COUNT * (PLANTS + EXTRA) {
        return Err("invalid planting rows".into());
    }
    let (plants, extra) = rows.split_at(COUNT * PLANTS);
    drawn_tile(input, 1, x, z, Some(Rows { plants, extra }))
}

#[test]
fn drawing_in_blocks_matches_survey_rows_including_the_normal_ring() {
    let input =
        r#"{"theme":"alpine","seed":2026,"port":false,"place":[49076400,-13617900],"globe":true}"#;
    let (x, z) = (-2, 1);
    let middle = |i: i32| f64::from(i * TILE + TILE / 2) * 16.;
    let half = (TILE / 2 + 1) as u32;
    let mut survey = planting_rows(input, half, 0, 2 * half + 1, middle(x), middle(z)).unwrap();
    // A transferred strip can begin or finish inside any square. Each
    // plane has its own origin in the narrower packet.
    let strip = planting_rows(input, half, 5, 14, middle(x), middle(z)).unwrap();
    let width = TILE as usize + 3;
    for (offset, size) in [(0, 4), (4, PLANTS), (4 + PLANTS, EXTRA)] {
        let first = offset * COUNT + size * width * 5;
        let start = offset * width * 9;
        let bytes = size * width * 9;
        assert!(strip[start..start + bytes] == survey[first..first + bytes]);
    }
    let rows = &mut survey[4 * COUNT..];
    let expected = super::tile(input, 1, x, z).unwrap();
    assert!(planted_tile(input, x, z, rows).unwrap() == expected);

    // Interleave missing and available knots across block boundaries, row
    // ends and the last partial block on both axes. Poison the missing rows.
    for k in (0..COUNT).step_by(3) {
        rows[k * PLANTS..(k + 1) * PLANTS].fill(0xff);
        rows[COUNT * PLANTS + k * EXTRA + 9] = 0;
    }
    assert!(planted_tile(input, x, z, rows).unwrap() == expected);
}

#[test]
fn a_survey_band_keeps_the_full_axes_and_three_row_major_planes() {
    use super::{CELL_M, Memo, band, overview, read, separation};

    let w = read(r#"{"theme":"meadow","seed":26,"port":false}"#).unwrap();
    let land = w.land.as_ref().unwrap();
    let rows = 173..182;
    let data = band(&w, land, rows.clone(), [128., -256.]).unwrap();
    let steps = overview();
    let n = steps.len();
    let count = n * rows.len();
    let head = 112 + 40 * w.sea.as_ref().map_or(0, |s| s.waves.len());
    let start = head + 16 * n;
    assert_eq!(data.len(), start + 60 * count);
    for (axis, at) in [128., -256.].into_iter().enumerate() {
        for (i, &step) in steps.iter().enumerate() {
            let k = head + 8 * (axis * n + i);
            assert_eq!(
                data[k..k + 8],
                (at + f64::from(step) * CELL_M).to_le_bytes()
            );
        }
    }
    let mut memo = Memo::default();
    for (row, j) in rows.enumerate() {
        for (i, &step) in steps.iter().enumerate() {
            let k = row * n + i;
            let gap = separation(&steps, i).max(separation(&steps, j));
            let s = land
                .vertex(&mut memo, step + 16, steps[j] - 32, gap)
                .unwrap();
            let floats = |offset: usize, values: &[f64]| {
                for (c, &value) in values.iter().enumerate() {
                    let at = start + 4 * (offset + c);
                    assert_eq!(data[at..at + 4], (value as f32).to_le_bytes());
                }
            };
            floats(4 * k, &[s.height_m, s.moisture, s.rock, s.temperature_k]);
            floats(4 * count + 8 * k, &s.cover.layers());
            let at = start + 48 * count + 12 * k;
            assert_eq!(data[at..at + 12], super::earth(&s.soil));
        }
    }
}
