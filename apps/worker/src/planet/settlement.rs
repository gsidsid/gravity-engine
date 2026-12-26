//! An authored apron surrounded by seeded industries. Parcel boundaries
//! follow actual mesh edges. The survey, renderer and collision solver share
//! the resulting building prisms. All coordinates are in local metres.
use super::{
    APRON_M, CELL_M, Theme, WorldKey,
    roads::{self, Parcel, Section},
};
use gravity_environment::planet::{Definition, Grade, Memo, Network, Planet};
use gravity_spatial::Vec3;
use serde::Serialize;

// x, z, half width, half depth, roof relative to district datum
type Block = [f64; 5];
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct District {
    x: f64,
    z: f64,
    half_x: f64,
    half_z: f64,
    base: f64,
    kind: &'static str,
    seed: u32,
    blocks: Vec<Block>,
}
#[derive(Serialize)]
pub(super) struct Site {
    version: u8,
    base: f64,
    central: Vec<Block>,
    districts: Vec<District>,
    roads: Vec<Section>,
}

/// What contact reports on a road. Parcels count up from 2.
const ROADS: u32 = 1000;

struct Stream(u32);
impl Stream {
    fn word(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9);
        let mut x = self.0;
        x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
        x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
        x ^ (x >> 16)
    }
    fn range(&mut self, low: f64, high: f64) -> f64 {
        low + (high - low) * f64::from(self.word()) / 4294967296.
    }
}

impl District {
    fn lots(&mut self, sky: f64) {
        let mut rng = Stream(self.seed);
        let target = match self.kind {
            "habitat" => 93.,
            "array" => 170.,
            "yards" => 196.,
            "cargo" => 138.,
            _ => 119.,
        };
        // Split rectangular lots around service streets, retaining big
        // uninterrupted footprints for assembly halls and optical arrays.
        let mut work = vec![(self.x, self.z, self.half_x - 10., self.half_z - 10.)];
        while let Some((x, z, w, d)) = work.pop() {
            let along = if w > d * 1.28 {
                true
            } else if d > w * 1.28 {
                false
            } else {
                rng.word() & 1 == 0
            };
            let span = if along { w } else { d };
            if work.len() + self.blocks.len() < 29 && span > target * rng.range(0.67, 1.2) {
                let a = span * rng.range(0.34, 0.66);
                let b = span - a;
                let street = rng.range(3., 7.);
                if along {
                    work.push((x - b, z, a - street, d));
                    work.push((x + a, z, b - street, d));
                } else {
                    work.push((x, z - b, w, a - street));
                    work.push((x, z + a, w, b - street));
                }
                continue;
            }
            let height = match self.kind {
                "habitat" => (55. + rng.range(0., 1.).powi(2) * 340.) * sky,
                "array" => rng.range(10., 36.),
                "power" => rng.range(68., 219.) * sky,
                "plant" => rng.range(35., 176.) * sky,
                "cargo" => rng.range(18., 82.),
                _ => rng.range(12., 66.),
            };
            let (u, v) = (w * rng.range(0.68, 1.), d * rng.range(0.65, 1.));
            self.blocks.push([
                x + rng.range(u - w, w - u),
                z + rng.range(v - d, d - v),
                u,
                v,
                height.round(),
            ]);
        }
    }
}

fn apron(theme: Theme) -> (f64, f64, f64, f64, &'static str) {
    match theme {
        Theme::Ice => (
            0.,
            0.,
            2190.,
            1860.,
            include_str!("../../../web/src/sandbox/port/layout-ice.json"),
        ),
        Theme::Badlands => (
            0.,
            0.,
            1710.,
            1610.,
            include_str!("../../../web/src/sandbox/copper/layout.json"),
        ),
        _ => (
            180.,
            20.,
            1615.,
            1305.,
            include_str!("../../../web/src/sandbox/port/layout.json"),
        ),
    }
}
pub(super) fn hub(theme: Theme) -> Grade {
    let (x, z, w, d, _) = apron(theme);
    Grade {
        id: 1,
        priority: 0,
        direction: Vec3::new(6_371_000., x, -z).normalize().into(),
        yaw_rad: 0.,
        half_extent_m: [w, d],
        shoulder_m: 1850.,
        elevation_m: APRON_M,
    }
}

impl Site {
    /// `laid` are the roads of this very site, if another thread planned them.
    pub fn design(
        key: WorldKey,
        recipe: &mut Definition,
        axis: &[f64],
        laid: Option<Vec<Section>>,
    ) -> Result<Self, String> {
        let mut site = Self {
            version: 2,
            base: APRON_M,
            central: vec![],
            districts: vec![],
            roads: vec![],
        };
        if !key.port {
            return Ok(site);
        }
        let (cx, cz, cw, cd, json) = apron(key.theme);
        site.central = serde_json::from_str(json).map_err(|e| e.to_string())?;
        let source = recipe.clone().build()?;
        // Lots lie close together. What one probe works out saves time for the
        // next and never changes a height.
        let mut memo = Memo::default();
        let (salt, count, sky, kinds) = match key.theme {
            Theme::Ice => (
                0xdb1e_09e3,
                37,
                0.84,
                [
                    "array", "power", "plant", "cargo", "habitat", "array", "yards", "power",
                ],
            ),
            Theme::Badlands => (
                0x20fa_7715,
                57,
                1.12,
                [
                    "plant", "plant", "power", "yards", "cargo", "habitat", "array", "power",
                ],
            ),
            _ => (
                0xf09c_0e43,
                49,
                1.,
                [
                    "habitat", "cargo", "habitat", "yards", "power", "plant", "array", "cargo",
                ],
            ),
        };
        let mut stream = Stream(key.seed ^ salt);
        // Concentrate the urban fabric on the radial transport corridors
        // of each port. Keep the longitudinal approach and the starting
        // survey cameras free, including under alternative planet seeds.
        for i in 0..1150 {
            let arm = (i % 9) as f64;
            let r = stream.range(2140., 8250.);
            let phi = match key.theme {
                Theme::Ice => arm * 1.4 + 0.31 - r * 0.00011,
                Theme::Badlands => arm * 0.76 + 0.13 + r * 0.000034,
                _ => arm * 0.704 + 0.18 + (r * 0.00038).sin() * 0.18,
            } + stream.range(-0.09, 0.09);
            let (s, c) = phi.sin_cos();
            let (x, half_x) = parcel(axis, c * r, stream.range(122., 433.));
            let (z, half_z) = parcel(axis, s * r, stream.range(120., 395.));
            // Adjacent parcels cannot share a support vertex or feather a
            // retaining wall into a neighbor's flat.
            if x.abs() < half_x + 330.
                || ((x - cx).abs() < cw + half_x + 302. && (z - cz).abs() < cd + half_z + 302.)
                || (key.theme == Theme::Ice
                    && (x + 2800.).abs() < half_x + 330.
                    && (z + 2750.).abs() < half_z + 330.)
                || site.districts.iter().any(|d| {
                    (d.x - x).abs() < d.half_x + half_x + 275.
                        && (d.z - z).abs() < d.half_z + half_z + 275.
                })
            {
                continue;
            }
            let Some(mut base) = datum(&source, &mut memo, x, z, half_x, half_z)? else {
                continue;
            };
            // The level ground lies 3 m below the slab. Keep it out of the
            // water, and dry when waves run up the bank.
            if let Some(sea) = key.sea_level_m() {
                base = base.max(sea + 8.);
            }
            let mut d = District {
                x,
                z,
                half_x,
                half_z,
                base,
                kind: kinds[(stream.word() % 8) as usize],
                seed: stream.word(),
                blocks: vec![],
            };
            d.lots(sky);
            recipe.grades.push(Grade {
                id: 2 + site.districts.len() as u32,
                priority: 1,
                direction: Vec3::new(recipe.radius_m, x, -z).normalize().into(),
                yaw_rad: 0.,
                half_extent_m: [half_x + 10., half_z + 10.],
                shoulder_m: 253.,
                elevation_m: base - 3.,
            });
            site.districts.push(d);
            if site.districts.len() == count {
                break;
            }
        }
        site.roads = match laid {
            Some(roads) => roads,
            None => site.connect(key, recipe, [cx, cz, cw, cd])?,
        };
        recipe.roads = Some(Network {
            id: ROADS,
            direction: [1., 0., 0.],
            roads: site.roads.iter().map(Section::built).collect(),
        });
        Ok(site)
    }

    /// Plan the roads on the land with all parcels level.
    fn connect(
        &self,
        key: WorldKey,
        recipe: &Definition,
        [cx, cz, cw, cd]: [f64; 4],
    ) -> Result<Vec<Section>, String> {
        let graded = recipe.clone().build()?;
        let mut memo = Memo::default();
        let parcels: Vec<_> = self
            .districts
            .iter()
            .map(|d| Parcel {
                x: d.x,
                z: d.z,
                half: [d.half_x + 10., d.half_z + 10.],
            })
            .collect();
        let hub = Some(Parcel {
            x: cx,
            z: cz,
            half: [cw, cd],
        });
        Ok(roads::plan(
            key.theme,
            &parcels,
            hub,
            key.sea_level_m(),
            |x, z, detail_m| {
                let n = Vec3::new(recipe.radius_m, x, -z).normalize();
                graded
                    .view(n, detail_m.max(super::CELL_M), &mut memo)
                    .map_or(f64::NAN, |s| s.height_m)
            },
        ))
    }
    pub fn roads(&self) -> &[Section] {
        &self.roads
    }

    pub fn peak(&self) -> f64 {
        if self.central.is_empty() {
            return 0.;
        }
        let high = |blocks: &[Block]| blocks.iter().map(|b| b[4]).fold(0., f64::max);
        self.districts
            .iter()
            .map(|d| d.base + high(&d.blocks))
            .fold(self.base + high(&self.central), f64::max)
    }
    /// Highest obstruction overlapping a rectangular sweep. Footprints use
    /// the vehicle-centre safety margins already present in the chart.
    pub fn roof(&self, x: f64, z: f64, dx: f64, dz: f64) -> f64 {
        let overlaps =
            |p: f64, q: f64, w: f64, d: f64| (x - p).abs() <= w + dx && (z - q).abs() <= d + dz;
        let maximum = |blocks: &[Block], base: f64, mut top: f64| {
            for &[p, q, w, d, h] in blocks {
                if base + h > top && overlaps(p, q, w, d) {
                    top = base + h;
                }
            }
            top
        };
        let mut top = f64::NEG_INFINITY;
        if overlaps(0., 0., 2210., 1880.) {
            top = maximum(&self.central, self.base, top)
        }
        for d in &self.districts {
            if overlaps(d.x, d.z, d.half_x, d.half_z) {
                top = maximum(&d.blocks, d.base, top.max(d.base + 1.));
            }
        }
        top
    }
}

fn parcel(axis: &[f64], center: f64, half: f64) -> (f64, f64) {
    let nearest = |x| {
        let i = axis.partition_point(|&v| v < x);
        if axis[i] - x < x - axis[i - 1] {
            i
        } else {
            i - 1
        }
    };
    let i = nearest(center - half);
    let j = nearest(center + half).max(i + 1);
    let (a, b) = (axis[i], axis[j]);
    ((a + b) / 2., (b - a) / 2. - 6.)
}
fn datum(
    planet: &Planet,
    memo: &mut Memo,
    x: f64,
    z: f64,
    w: f64,
    d: f64,
) -> Result<Option<f64>, String> {
    let r = planet.definition().radius_m;
    let mut lo = f64::INFINITY;
    let mut hi = 0_f64;
    let mut mean = 0.;
    for (u, v) in [
        (x, z),
        (x - w, z - d),
        (x + w, z - d),
        (x + w, z + d),
        (x - w, z + d),
    ] {
        let h = planet
            .view(Vec3::new(r, u, -v).normalize(), CELL_M, memo)?
            .height_m;
        lo = lo.min(h);
        hi = hi.max(h);
        mean += h * 0.2;
    }
    if hi - lo > 387. {
        return Ok(None);
    }
    Ok(Some((mean.round() + 8.).min(planet.definition().relief_m)))
}
