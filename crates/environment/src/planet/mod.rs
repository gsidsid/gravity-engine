//! Versioned, body-fixed surface and weather fields.
//!
//! A definition is small enough to persist with a world. Resolve its authoring
//! operations once, then sample any terrain tile in any order. Weather is a
//! function of the same epoch used by the flight model. No renderer, clock,
//! mutable random stream, global tile cache or graphics detail setting enters
//! an authoritative query.
pub mod bedrock;
mod bench;
pub mod dust;
mod ecology;
pub mod fire;
pub mod globe;
mod kinds;
mod known;
pub(crate) mod landform;
mod layers;
mod marsh;
pub mod mesh;
mod patch;
pub mod place;
pub mod polar;
mod road;
pub mod rubble;
pub mod season;
pub mod skin;
mod sky;
mod storm;
pub mod veil;
pub mod water;
mod weather;

use crate::{column::Column, medium::Medium};
pub use bench::Bench;
pub use ecology::Cover;
use fire::Fire;
pub use globe::{Globe, Region, SEA_M, Soil, Zone, terra};
use known::Known;
pub use landform::{
    Basins, Brine, Cold, Crust, Dunes, Faults, Glaciers, History, Hues, Ice, Impacts, Lands, Lanes,
    Lie, Magma, Memo, Nature, Renewed, Rivers, Sand, Scarps, Shape, Shores, Stain, Volcanoes,
    brightness,
};
use landform::{HIGH_M, Land};
pub use layers::{Layers, Middle};

/// How high a hot spot lifts the floor of the sea, as a share of the relief.
const RISE: f64 = -0.02;
/// Height of clay pans above the mean of a plain, in metres.
const PAN_M: f64 = 0.;

/// Distance between samples of the accepted ground. Nothing on it is finer.
const FINE_M: f64 = 8.;
use gravity_spatial::Vec3;
pub use kinds::{Blows, Cause, Kind, Need, StormKind};
use noise::{NoiseFn, Perlin};
pub use patch::{Contact, Detail, Face, Patch, Relief, Tile, TileKey};
pub use place::{Place, Places};
use road::Roadway;
pub use road::{Network, Road};
pub use season::Season;
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
pub use storm::{Chance, Ground, Pack, Placed, Storm, Strike, Systems, downburst};
pub use veil::{Aloft, Aurora, Deck, Dust, Flow, Haze, Veil};
pub use weather::{Climate, Cloud, Inclemency, Weather};

pub const VERSION: u16 = 1;

/// Coordinates are unit directions in the body frame, east positive about +Z.
/// The rectangle is in a tangent chart, centred at `direction`. Its local X
/// points east at zero heading and turns toward local south with positive yaw.
/// Low-priority grades are applied first. Higher (priority,id) wins overlaps.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Grade {
    pub id: u32,
    pub priority: i16,
    pub direction: [f64; 3],
    pub yaw_rad: f64,
    pub half_extent_m: [f64; 2],
    pub shoulder_m: f64,
    pub elevation_m: f64,
}

/// Persist the revision and matching inputs. Seeds are local to this terrain
/// definition and independent of weather and rendering choices.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub version: u16,
    pub seed: u32,
    pub radius_m: f64,
    pub spin_rad_s: f64,
    /// Upper bound on physical relief. Water is a surface at zero elevation.
    pub relief_m: f64,
    /// Approximate wavelength of a mountain chain near sea level.
    pub range_m: f64,
    /// Continental shelf threshold from 0 (dry) through 1 (mostly water).
    pub sea_fraction: f64,
    pub climate: Climate,
    pub air: Column,
    pub grades: Vec<Grade>,
    /// Eroded land. A definition without it keeps the first generator, bit
    /// for bit, so a stored world never moves.
    #[serde(default)]
    pub landform: Option<Shape>,
    /// Built after the grades. A definition without roads never notices them.
    #[serde(default)]
    pub roads: Option<Network>,
    /// Storms by biome. Without this the air has only the climate's own wind,
    /// clouds and showers.
    #[serde(default)]
    pub weather: Option<Systems>,
    /// The gas, and what rains and freezes. Without this it is Earth's air
    /// and water. The ground does not depend on it.
    // Never skip a field when writing: a flight cut is binary and has no names.
    #[serde(default)]
    pub medium: Option<Medium>,
    /// Every climate and kind of land on one planet. Without this the whole
    /// planet has the climate and the age that the fields above give.
    #[serde(default)]
    pub globe: Option<Globe>,
    /// What people decided for single places, see `place`.
    #[serde(default)]
    pub places: Vec<Place>,
    /// Tilt and orbit. Without them the seasons are those of the Earth.
    #[serde(default)]
    pub seasons: Option<Season>,
    /// Clouds of several substances, haze and the colour of the gas. Without it
    /// they are those of the Earth.
    #[serde(default)]
    pub veil: Option<Veil>,
    /// For a planet that always turns the same side to its star.
    #[serde(default)]
    pub facing: Option<Facing>,
}

/// Warmth of a planet whose star stands still in the sky, over the place where
/// the first axis comes out: no longitude and no latitude.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Facing {
    /// Below the star, and on the side that never sees it.
    pub noon_k: f64,
    pub night_k: f64,
}

impl Facing {
    /// `sun` is the sine of the star's height in the sky.
    pub fn at(&self, sun: f64) -> f64 {
        // Winds carry warmth a little way past the edge of the night.
        self.night_k + (self.noon_k - self.night_k) * fade((sun + 0.5) / 1.5)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Biome {
    Ocean,
    SeaIce,
    Coast,
    Dune,
    Steppe,
    Woodland,
    Rainforest,
    Tundra,
    Alpine,
    Glacier,
    Basalt,
    Paved,
}

/// Continuous attributes are for blending materials. A biome is a stable
/// classification, independent of today's weather or transient snow cover.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Surface {
    pub height_m: f64,
    pub temperature_k: f64,
    pub moisture: f64,
    pub rock: f64,
    /// 1 on a spur or a crater rim, -1 in the bed of a gully or on a crater
    /// floor. Zero for the first generator and on graded sites.
    pub crest: f64,
    /// Share of a mountain range's full height, 0 to 1, before anything cut it.
    pub uplift: f64,
    /// How much this is the face of a scarp, 0 to 1.
    pub face: f64,
    /// Share of the ground under fallen rock at rest, 0 to 1. The smooth
    /// grain of the contact surface makes room for solid stones by this much.
    pub loose: f64,
    /// Height above the nearest river, in metres, up to 60 where none is
    /// near. Below zero the ground is under its water.
    #[serde(default = "far_above", skip_serializing_if = "is_far_above")]
    pub above_m: f64,
    /// Depth of still water in metres, -0.5 where none is near. Between that
    /// and zero the ground lies so little above the water that it is mud.
    #[serde(default = "no_pool", skip_serializing_if = "is_no_pool")]
    pub pool_m: f64,
    pub biome: Biome,
    pub cover: Cover,
    #[serde(default)]
    pub soil: Soil,
    pub site: Option<u32>,
}

/// What a colour and relief chart needs at one point. A submerged point
/// contributes sea ice and depth but no colour from the ground.
pub struct ChartSample {
    /// Metres relative to the waterline, or the datum on a dry world.
    pub height_m: f64,
    pub land: Option<Surface>,
    pub ice: f64,
}

fn far_above() -> f64 {
    HIGH_M
}
fn is_far_above(m: &f64) -> bool {
    *m == HIGH_M
}

fn no_pool() -> f64 {
    marsh::DRY_M
}
fn is_no_pool(m: &f64) -> bool {
    *m == marsh::DRY_M
}

#[derive(Clone, Copy)]
struct Chart {
    up: Vec3,
    east: Vec3,
    south: Vec3,
    radius: f64,
}

impl Chart {
    fn new(axis: Vec3, radius: f64) -> Result<Self, String> {
        if !(0.999999..=1.000001).contains(&axis.norm_squared()) {
            return Err("expected a finite unit direction".into());
        }
        let up = axis.normalize();
        // The pole has no unique longitude. The X meridian defines the basis.
        let east = Vec3::z()
            .cross(&up)
            .try_normalize(1e-12)
            .unwrap_or_else(Vec3::y);
        Ok(Self {
            up,
            east,
            south: east.cross(&up),
            radius,
        })
    }
    fn direction(self, x: f64, z: f64) -> Vec3 {
        (self.up * self.radius + self.east * x + self.south * z).normalize()
    }
    fn offset(self, p: Vec3) -> Option<[f64; 2]> {
        let d = p.dot(&self.up);
        (d > 0.).then(|| {
            [
                p.dot(&self.east) * self.radius / d,
                p.dot(&self.south) * self.radius / d,
            ]
        })
    }
}

/// The gnomonic projection and trim angle of a finished grade. Most
/// samples in the outer city miss every grade by many kilometres.
#[derive(Clone, Copy)]
struct GradeChart {
    chart: Chart,
    yaw: (f64, f64),
    reach: f64,
}

impl GradeChart {
    fn new(g: &Grade, radius: f64) -> Result<Self, String> {
        let [u, v] = g.half_extent_m;
        let chart = Chart::new(g.direction.into(), radius)?;
        // At a pole the fallback east axis can project slightly onto up.
        let span = (u.hypot(v) + g.shoulder_m) / radius + chart.east.dot(&chart.up).abs();
        Ok(Self {
            chart,
            yaw: g.yaw_rad.sin_cos(),
            // sec²(angle) = 1 + (projected distance / radius)².
            // Expand slightly to include the boundary after rounding.
            reach: 1. + span * span + 64. * f64::EPSILON,
        })
    }

    fn distance(&self, g: &Grade, n: Vec3, norm2: f64) -> Option<f64> {
        let dot = n.dot(&self.chart.up);
        if dot <= 0. || dot * dot * self.reach < norm2 {
            return None;
        }
        let [x, z] = self.chart.offset(n)?;
        let (s, c) = self.yaw;
        let a = ((c * x + s * z).abs() - g.half_extent_m[0]).max(0.);
        let b = ((c * z - s * x).abs() - g.half_extent_m[1]).max(0.);
        let distance = (a * a + b * b).sqrt();
        (distance < g.shoulder_m).then_some(distance)
    }
}

#[derive(Clone, Copy)]
struct Terrain {
    relief: f64,
    bank: f64,
    outcrop: f64,
    height: f64,
    crest: f64,
    uplift: f64,
    /// Shares of the ground under ice and under the rubble it dropped.
    ice: f64,
    till: f64,
    /// Share under blown sand.
    sand: f64,
    face: f64,
    loose: f64,
    above: f64,
    crust: Crust,
    pan: f64,
    pool: f64,
    /// Water left by the tide, 0 to 1.
    ebb: f64,
    /// Of a world of craters, see `Ground`.
    tint: Option<landform::Tint>,
}

/// Everything needed to finish a surface after its height is known.
struct Survey {
    terrain: Terrain,
    site: Option<u32>,
    base: f64,
    w: Vec3,
    shelf: f64,
    fine: f64,
    broken: f64,
    fire: Fire,
    plain_k: f64,
    rain: f64,
}

impl Terrain {
    /// Keep this much of what lies on the land and of its small forms.
    fn settle(&mut self, keep: f64) {
        for v in [
            &mut self.crest,
            &mut self.ice,
            &mut self.till,
            &mut self.sand,
            &mut self.face,
            &mut self.loose,
            &mut self.pan,
        ] {
            *v *= keep;
        }
        self.crust = self.crust.fade(keep);
        self.above = HIGH_M + (self.above - HIGH_M) * keep;
        self.pool = marsh::DRY_M + (self.pool - marsh::DRY_M) * keep;
    }
}

// A coarse tile and each of its children share exact directions. Keep those
// apart from the nearby lattice, with the same bound for both sets together.
#[derive(Clone, Copy, Eq, PartialEq, Hash)]
enum ShorePoint {
    Corner([i64; 3], u64),
    Exact([u64; 3], u64),
}

#[derive(Clone)]
pub struct Planet {
    spec: Definition,
    land: Perlin,
    moisture: Perlin,
    weather: Perlin,
    charts: Vec<GradeChart>,
    kept: Kept,
    /// Dusty ground by region, for the weather.
    loose: Known<[i64; 3], [f64; 2]>,
    lies: Known<ShorePoint, Lie>,
    /// Biomes, or the odds that a climate gives, where storms were born.
    births: Known<[u64; 3], Biome>,
    odds: Known<[u64; 3], Option<storm::Odds>>,
    broad: Known<[i64; 3], f64>,
    /// What the wind brings, by region.
    brought: Known<[i64; 3], [f64; 27]>,
    /// The same at the points of its grid, which many regions share.
    carried: Known<[i64; 3], f64>,
    roads: Option<Roadway>,
    benches: Option<std::sync::Arc<bench::Works>>,
    places: Places,
}

/// Memos of this planet between single queries, such as those for weather.
/// They save working out the land around a place again and never change a
/// result, so any thread may use any of them.
#[derive(Default)]
// Each loan moves a pointer under the lock. Memo itself is 1,760 bytes on wasm32.
#[expect(clippy::vec_box)]
struct Kept(Mutex<Vec<Box<Memo>>>);

/// A copy starts without any.
impl Clone for Kept {
    fn clone(&self) -> Self {
        Self::default()
    }
}

impl Kept {
    /// Memos to keep, one for each thread that asks at the same time.
    const MOST: usize = 4;

    fn lend<T>(&self, work: impl FnOnce(&mut Memo) -> T) -> T {
        // Nobody works under the lock, so threads don't wait for each other.
        let kept = self.0.lock().ok().and_then(|mut all| all.pop());
        let mut memo = kept.unwrap_or_default();
        let out = work(&mut memo);
        if memo.is_light()
            && let Ok(mut all) = self.0.lock()
            && all.len() < Self::MOST
        {
            all.push(memo);
        }
        out
    }
}

fn fade(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}
fn noise(field: &Perlin, p: Vec3) -> f64 {
    field.get([p.x, p.y, p.z]).clamp(-1., 1.)
}
fn rotate(v: Vec3, theta: f64) -> Vec3 {
    let (s, c) = theta.sin_cos();
    Vec3::new(c * v.x - s * v.y, s * v.x + c * v.y, v.z)
}

impl Definition {
    pub fn medium(&self) -> Medium {
        self.medium.unwrap_or_default()
    }

    /// Resolve once when accepting a recipe. Duplicate authored identities,
    /// unsupported revisions and unbounded work are rejected before use.
    pub fn build(mut self) -> Result<Planet, String> {
        if self.version != VERSION
            || !(1000. ..=1e9).contains(&self.radius_m)
            || !(0. ..=self.radius_m * 0.12).contains(&self.relief_m)
            || !(100. ..=self.radius_m).contains(&self.range_m)
            || !(0. ..=1.).contains(&self.sea_fraction)
            || !(-0.1..=0.1).contains(&self.spin_rad_s)
            || self.grades.len() > 128
        {
            return Err("unsupported planet revision, dimensions or grade count".into());
        }
        if let Some(shape) = &self.landform {
            shape.validate(self.radius_m)?;
        }
        self.air.validate()?;
        self.climate.validate()?;
        if let Some(w) = &self.weather {
            w.validate(self.radius_m)?;
        }
        self.medium().validate()?;
        if self
            .globe
            .is_some_and(|g| !g.validate() || self.landform.is_none())
        {
            return Err("invalid globe".into());
        }
        if self.seasons.is_some_and(|s| !s.validate()) {
            return Err("invalid seasons".into());
        }
        if let Some(f) = &self.facing {
            let warm = |k: f64| (1. ..=10_000.).contains(&k);
            if !warm(f.noon_k) || !warm(f.night_k) || f.night_k > f.noon_k {
                return Err("invalid warmth of day and night".into());
            }
        }
        if let Some(veil) = &self.veil {
            veil.validate()?;
        }
        let mut ids = std::collections::BTreeSet::new();
        self.grades.sort_by_key(|g| (g.priority, g.id));
        let mut charts = Vec::with_capacity(self.grades.len());
        for g in &self.grades {
            if g.id == 0
                || !ids.insert(g.id)
                || !g.yaw_rad.is_finite()
                || !g
                    .half_extent_m
                    .iter()
                    .all(|s| (0.1..=self.radius_m * 0.25).contains(s))
                || !(0.1..=self.radius_m * 0.25).contains(&g.shoulder_m)
                || !(0. ..=self.relief_m).contains(&g.elevation_m)
            {
                return Err("invalid or duplicate terrain grade".into());
            }
            charts.push(GradeChart::new(g, self.radius_m)?);
        }
        let roads = self
            .roads
            .as_ref()
            .map(|r| {
                if !ids.insert(r.id) {
                    return Err("duplicate terrain grade".into());
                }
                Roadway::new(r, self.radius_m, self.relief_m)
            })
            .transpose()?;
        let places = Places::new(&self.places, self.radius_m, self.relief_m)?;
        if let Some(w) = &self.weather {
            let known = |name: &String| w.kinds.iter().any(|k| k.name.name() == name);
            for f in self.places.iter().filter_map(|p| p.weather.as_ref()) {
                if let Some(name) = f.storms.keys().find(|n| !known(n)) {
                    return Err(format!("no storm of the kind {name:?} on this planet"));
                }
            }
        }
        Ok(Planet {
            land: Perlin::new(self.seed),
            moisture: Perlin::new(self.seed ^ 0x3f01_4852),
            weather: Perlin::new(self.climate.seed),
            spec: self,
            charts,
            places,
            kept: Kept::default(),
            benches: None,
            loose: Known::default(),
            lies: Known::default(),
            births: Known::default(),
            odds: Known::default(),
            broad: Known::default(),
            brought: Known::default(),
            carried: Known::default(),
            roads,
        })
    }
}

/// How a coast is used by the query. Only coverage samples can trade a
/// fraction of a texel for a wider footprint at the tide line.
#[derive(Clone, Copy, PartialEq)]
enum ShoreRead {
    Surface,
    Coverage,
    Full,
}

impl Planet {
    pub fn definition(&self) -> &Definition {
        &self.spec
    }

    /// What people decided for single places.
    pub fn places(&self) -> &Places {
        &self.places
    }

    /// Query a continuous design field. Contact uses the accepted patch
    /// triangles to keep the rigid body, shared edge samples and image aligned.
    pub fn surface(&self, direction: Vec3) -> Result<Surface, String> {
        let up = Chart::new(direction, self.spec.radius_m)?.up;
        Ok(self.kept.lend(|memo| self.sample(up, FINE_M, memo)))
    }

    /// The same field for a view with samples `spacing_m` apart. Features too
    /// small for it are left out. Hand the same memo to neighbouring queries
    /// to save time; it never changes a result.
    pub fn view(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
    ) -> Result<Surface, String> {
        let up = self.view_direction(direction, spacing_m, memo)?;
        Ok(self.sample(up, spacing_m, memo))
    }

    /// A subpixel contributes colour, ice and a fraction of land to one
    /// chart texel. The centre is still surveyed by view for depth and slope.
    pub fn chart_coverage(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
    ) -> Result<Surface, String> {
        let up = self.view_direction(direction, spacing_m, memo)?;
        Ok(self
            .classify_section(up, spacing_m, memo, ShoreRead::Coverage)
            .0)
    }

    /// Keep the centre's full shore profile for slopes. Only the off-centre
    /// samples use the coverage query. Both need the final, graded elevation
    /// before it is safe to skip soil, biome and vegetation.
    pub fn chart_sample(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
        sea_m: Option<f64>,
        centre: bool,
    ) -> Result<ChartSample, String> {
        let up = self.view_direction(direction, spacing_m, memo)?;
        let reading = if centre {
            ShoreRead::Surface
        } else {
            ShoreRead::Coverage
        };
        let s = self.survey(up, spacing_m, memo, self.grades_at(up), reading);
        let height_m = s.terrain.height - sea_m.unwrap_or(0.);
        if let Some(level) = sea_m
            && height_m < 0.
        {
            // The recipe clamps the bed at its datum. The plain continues
            // below it. Reuse its survey only for the same exact direction:
            // the chart samples the plain and ice before normalization.
            let (plain, ice) = if up == direction {
                (
                    self.plain_at(s.base, s.shelf, || s.fire.swell),
                    self.ice_at(direction, s.plain_k),
                )
            } else {
                (self.plain_m(direction), self.sea_ice(direction))
            };
            return Ok(ChartSample {
                height_m: height_m.min(plain - level),
                land: None,
                ice: ice[0],
            });
        }
        let land = self.classify_survey(up, s).0;
        Ok(ChartSample {
            height_m,
            land: Some(land),
            ice: land.cover.snow.clamp(0., 1.),
        })
    }

    /// The exact elevation returned by `view`, without constructing the
    /// vegetation, soil, biome or atmospheric properties of that surface.
    pub fn view_height(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
    ) -> Result<f64, String> {
        let up = self.view_direction(direction, spacing_m, memo)?;
        Ok(self.sample_height(up, spacing_m, memo))
    }

    /// Choose permanent street grades and earthworks on the original shore.
    /// A wide survey still filters the terrain at its own spacing, but the
    /// width of a cliff is measured even beyond the flight mesh's reach.
    pub fn planning_height(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
    ) -> Result<f64, String> {
        let up = self.view_direction(direction, spacing_m, memo)?;
        Ok(self.elevation(up, spacing_m, memo, ShoreRead::Full))
    }

    fn view_direction(
        &self,
        direction: Vec3,
        spacing_m: f64,
        memo: &mut Memo,
    ) -> Result<Vec3, String> {
        if spacing_m.is_nan() || spacing_m < 0. {
            return Err("invalid terrain sample spacing".into());
        }
        let up = Chart::new(direction, self.spec.radius_m)?.up;
        memo.seen_every(spacing_m);
        Ok(up)
    }

    /// The first generator: ridged octaves, kept for stored definitions.
    fn ridged(&self, w: Vec3, base: f64, shelf_gain: f64, field: Vec3, broken: f64) -> Terrain {
        let (d, wet, land) = (&self.spec, &self.moisture, &self.land);
        let massif = 0.5 + 0.5 * noise(land, w * 0.283);
        let mut sum = 0.;
        let mut amplitude = 0.534;
        let mut weight = 1.;
        let mut q = w;
        let mut rock = 0.;
        for octave in 0..6 {
            let v = noise(land, q);
            let ridge = (1. - v.abs()).powi(2);
            sum += amplitude * ridge * weight;
            weight = (1.5 * ridge).clamp(0.22, 1.);
            if octave == 3 {
                rock = v.abs();
            }
            amplitude *= 0.475;
            q = q * 2.117 + Vec3::new(3.31, -1.925, 7.13);
        }
        // Dissect the uplands, taper valleys into the continental shelves.
        let uplift = (sum - 0.315).max(0.) * 1.25 * (0.41 + massif * massif);
        let relief = (base + uplift + rock * 0.013).clamp(0., 1.);
        // Erode a network of interleaved gullies through the uplands. Low
        // valleys locally retain water. Break up the rock faces in metres,
        // independently of the size of this planet or its mountain ranges.
        let groove =
            noise(wet, w * 1.82 + Vec3::new(5.2, 3.6, 6.1)) + 0.095 * noise(land, w * 10.8);
        let bank = (1. - fade(groove.abs() / 0.134)) * (1. - fade(relief / 0.48));
        let outcrop = (rock * 0.88 + 0.83 * uplift).clamp(0., 1.);
        let rubble = noise(wet, field / 21.33 + Vec3::new(1.89, 4.3, 2.3));
        let detail = (broken * 4.9 + rubble * 1.63) * (0.28 + 1.8 * outcrop);
        let erosion = bank * d.relief_m.min(3500.) * 0.009;
        let height = shelf_gain * (d.relief_m * relief + detail - erosion).clamp(0., d.relief_m);
        Terrain {
            relief,
            bank,
            outcrop,
            height,
            crest: 0.,
            uplift: 0.,
            ice: 0.,
            till: 0.,
            sand: 0.,
            face: 0.,
            loose: 0.,
            above: HIGH_M,
            crust: Crust::default(),
            pan: 0.,
            pool: marsh::DRY_M,
            ebb: 0.,
            tint: None,
        }
    }

    /// No liquid stands on an eroded world with this share of sea.
    fn dry(&self) -> bool {
        self.spec.landform.is_some() && self.spec.sea_fraction == 0.
    }

    /// No liquid stands in the basins of this world.
    fn drained(&self) -> bool {
        self.dry() || self.spec.landform.is_some_and(|s| s.drained)
    }

    /// Air that never carries any water, over eroded land. Nothing is wet,
    /// white or green there: bare rock, and dust between it.
    fn barren(&self) -> bool {
        let d = &self.spec;
        d.climate.humidity == 0. && d.landform.is_some() && d.globe.is_none()
    }

    /// Height of the plains, as a share of the relief, and how far inland a
    /// place lies.
    fn level(&self, n: Vec3) -> (f64, f64) {
        let shelf = self.shelf(n);
        (self.base(shelf, self.warp(n)), shelf)
    }
    /// Height of the plain at a place, before mountains stand on it. In a sea it
    /// is the floor, below zero, where a surface has no more height to tell.
    pub fn plain_m(&self, direction: Vec3) -> f64 {
        let (base, shelf) = self.level(direction);
        self.plain_at(base, shelf, || self.fire(direction).swell)
    }
    fn plain_at(&self, base: f64, shelf: f64, swell: impl FnOnce() -> f64) -> f64 {
        self.spec.relief_m
            * self
                .spec
                .landform
                .map_or(base, |s| self.footing(base, shelf, swell(), s))
    }
    fn shelf(&self, n: Vec3) -> f64 {
        let d = &self.spec;
        if let Some(g) = d.globe {
            return 0.5 + g.shelf(d.seed, d.radius_m, (n * d.radius_m).into()) - d.sea_fraction;
        }
        let land = &self.land;
        if let Some(lands) = d.landform.and_then(|s| s.impacts?.history?.lands) {
            let s = self.lands(lands, n) - d.sea_fraction;
            // Where most land is under the sea, what is left still has heights
            // of its own. The slope has no edge at the coast.
            let over = s.max(0.);
            return s + 2.5 * d.sea_fraction * over * over / (over + 0.05);
        }
        let continental = 0.50
            + 0.46 * noise(land, n * 2.45 + Vec3::new(1.87, 3.1, -0.28))
            + 0.16 * noise(land, n * 8.73 + Vec3::new(0.23, -4.7, 1.52));
        continental - self.spec.sea_fraction
    }
    /// Height of the land over the whole world, mostly 0 to 1.
    fn lands(&self, of: Lands, n: Vec3) -> f64 {
        let (land, wet) = (&self.land, &self.moisture);
        let p = n * of.many + Vec3::new(1.87, 3.1, -0.28);
        let bend = Vec3::new(
            noise(wet, p * 0.9),
            noise(wet, p * 0.9 + Vec3::repeat(5.3)),
            noise(wet, p * 0.9 + Vec3::repeat(-9.1)),
        );
        // Bays and capes are younger than the bends, which would draw them out
        // into brush strokes.
        let young = p + bend * (0.15 * of.bent);
        let p = p + bend * (0.75 * of.bent);
        // Bends within the bends, or all lines would curl alike.
        let small = p * 3.7;
        let p = p + Vec3::new(
            noise(wet, small),
            noise(wet, small + Vec3::repeat(5.3)),
            noise(wet, small + Vec3::repeat(-9.1)),
        ) * (0.06 + 0.08 * of.bent);
        let round = noise(land, p);
        // Two fields cross zero together along one line, which becomes the
        // crest of a chain or the middle of a strait. Its width changes.
        let line = noise(land, p * 0.8 + Vec3::new(4.4, -2.9, 6.1));
        let wide = 0.16 + 0.12 * noise(wet, p * 1.3 + Vec3::repeat(2.2));
        let crest = 1. - 3. * line * line / (line * line + wide * wide);
        let long = 0.22 * crest * of.chains.signum() + 0.4 * round * (1. - of.chains.abs());
        let long_share = of.chains.abs();
        let mut sum = 0.5 + 0.46 * round * (1. - long_share) + long * long_share;
        let (mut wave, mut size) = (2.7, 0.12 + 0.12 * of.ragged);
        // Turned from wave to wave, or the grid of the noise shows as square bays.
        let mut young = young;
        for i in 0..6 {
            let [x, y, z]: [f64; 3] = young.into();
            young = Vec3::new(
                2. * x - y + 2. * z,
                2. * x + 2. * y - z,
                2. * z + 2. * y - x,
            ) / 3.;
            let at = young * wave + Vec3::new(0.23, -4.7, 1.52) * f64::from(i + 1);
            sum += size * noise(land, at);
            wave *= 2.3;
            size *= 0.45 + 0.13 * of.ragged;
        }
        sum + 0.4 * n.dot(&Vec3::from(of.lean))
    }
    /// How far a dry sky lets old mountains wear down to a plain, by the warmth and
    /// the rain beyond what the air takes back.
    fn worn(plain_k: f64, spare: f64) -> f64 {
        (1. - fade((spare + 0.2) / 0.2)) * fade((plain_k - 277.) / 8.)
    }
    fn warp(&self, n: Vec3) -> Vec3 {
        let (wet, land) = (&self.moisture, &self.land);
        let p = n * (self.spec.radius_m / self.spec.range_m);
        p + Vec3::new(
            noise(wet, p * 0.84),
            noise(land, p * 0.73),
            noise(wet, p * 0.68 + Vec3::repeat(7.51)),
        ) * 0.29
    }
    fn base(&self, shelf: f64, w: Vec3) -> f64 {
        0.022 + 0.093 * shelf + 0.017 * noise(&self.moisture, w * 3.5)
    }
    /// The fire below a place on a globe.
    fn fire(&self, n: Vec3) -> Fire {
        let d = &self.spec;
        d.globe.map_or(Fire::default(), |g| {
            g.fire(d.seed, d.radius_m, (n * d.radius_m).into())
        })
    }
    /// The plain that eroded land stands on, as a share of the relief.
    fn footing(&self, base: f64, shelf: f64, swell: f64, shape: Shape) -> f64 {
        if self.dry() {
            // No sea to be the lowest place. Lift the plains, so that the
            // deepest crater or canyon still has a floor.
            let deepest = shape.impacts.map_or(0., |i| i.deepest());
            base.max(0.03) + 1.3 * deepest / self.spec.relief_m
        } else {
            // Towards a coast the land sinks as it is, so the sea runs up the
            // valleys first and leaves the spurs as headlands and islands.
            let shore = base - 0.35 * (1. - fade(shelf / 0.19)) - 1.5 * (-shelf).max(0.);
            // Hot crust lifts the floor of the sea, so its volcanoes reach the air.
            let shore = if swell > 0. && shore < RISE {
                shore + (RISE - shore) * swell
            } else {
                shore
            };
            if !shape.drained {
                return shore;
            }
            // Where no sea comes to lie, the land sinks only to the floor of a
            // basin, which rolls like the plains around it. The two join over
            // a hundredth of the relief.
            let floor = base - 0.093 * shelf + 0.008;
            let near = (1. - (shore - floor).abs() / 0.01).max(0.);
            shore.max(floor) + 0.0025 * near * near
        }
    }

    /// Mean of a summer day at the height of the plains.
    fn natural_k(&self, n: Vec3) -> f64 {
        let (d, c) = (&self.spec, &self.spec.climate);
        if let Some(f) = d.facing {
            return f.at(n.x);
        }
        let cold = match d.globe {
            Some(g) => g.cold(d.seed, d.radius_m, (n * d.radius_m).into()),
            None => n.z * n.z,
        };
        let summer = d.seasons.map_or(0., |s| s.summer(n.z));
        c.equator_k + (c.pole_k - c.equator_k) * cold + summer
    }
    /// The same, with what was set by hand.
    fn plain_k(&self, n: Vec3) -> f64 {
        self.places.kelvin(n, self.natural_k(n))
    }

    /// Water that falls here, before the shape of the land moves it.
    fn rain(&self, n: Vec3, w: Vec3) -> f64 {
        self.places.moist(n, self.natural_rain(n, w))
    }
    fn natural_rain(&self, n: Vec3, w: Vec3) -> f64 {
        let (d, wet) = (&self.spec, &self.moisture);
        match d.globe {
            Some(g) => {
                self.brought(g, n) + 0.05 * noise(wet, n * 23.) + 0.05 * noise(wet, w * 0.34)
            }
            None => d.climate.humidity + 0.29 * noise(wet, n * 4.79) + 0.21 * noise(wet, w * 0.34),
        }
    }

    /// What the wind brings to a place. It changes over whole regions, so it
    /// is worked out on a wide grid. Every point of that fades in and out, and
    /// no line of it shows.
    fn brought(&self, g: Globe, n: Vec3) -> f64 {
        /// Points of the grid along the radius.
        const POINTS: f64 = 44.;
        let at = n * POINTS;
        let near = at.map(|v| (v + 0.5).floor());
        let all = self
            .brought
            .at([near.x, near.y, near.z].map(|v| v as i64), || {
                std::array::from_fn(|i| {
                    let i = i as i32;
                    let around =
                        Vec3::new(f64::from(i % 3), f64::from(i / 3 % 3), f64::from(i / 9));
                    let point = near + around - Vec3::repeat(1.);
                    self.carried
                        .at([point.x, point.y, point.z].map(|v| v as i64), || {
                            self.carried(g, point.normalize())
                        })
                })
            });
        let share = |v: f64| {
            [
                0.5 * (0.5 - v) * (0.5 - v),
                0.75 - v * v,
                0.5 * (0.5 + v) * (0.5 + v),
            ]
        };
        let off = at - near;
        let [x, y, z] = [off.x, off.y, off.z].map(share);
        let mut sum = 0.;
        for k in 0..3 {
            for j in 0..3 {
                for i in 0..3 {
                    sum += x[i] * y[j] * z[k] * all[9 * k + 3 * j + i];
                }
            }
        }
        sum
    }
    fn carried(&self, g: Globe, n: Vec3) -> f64 {
        let d = &self.spec;
        let (seed, r) = (d.seed, d.radius_m);
        let seasons = d.seasons.unwrap_or(Season::EARTH);
        g.brought(
            |sine| seasons.rising(sine),
            |p| fade((0.03 - self.shelf(Vec3::from(p) / r)) / 0.08),
            |p| fade((g.gain(seed, r, p).v - 0.12) / 0.6),
            |p| {
                let [e, north] = g.wind(seed, r, p);
                let n = Vec3::from(p) / r;
                let flat = (n.x * n.x + n.y * n.y).sqrt();
                let east = Vec3::new(-n.y, n.x, 0.) / flat.max(0.05);
                let wind = east * e + n.cross(&east) * north;
                let speed = (wind.norm_squared() + 1.).sqrt();
                ((n - wind * (0.05 / speed)).normalize() * r).into()
            },
            |p| g.belt(seed, r, p),
            (n * r).into(),
        )
    }

    /// The climate of a place, at the height of the plains around it.
    pub fn climate_at(&self, direction: Vec3) -> Result<Zone, String> {
        let n = Chart::new(direction, self.spec.radius_m)?.up;
        let (d, c) = (&self.spec, &self.spec.climate);
        let kelvin = self.plain_k(n);
        let moist = self.rain(n, self.warp(n)).clamp(0., 1.);
        Ok(Zone {
            kelvin,
            yearly_k: self.yearly_k(n, kelvin, kelvin),
            moist,
            wind_m_s: self.places.wind(
                n,
                match d.globe {
                    Some(g) => g.wind(d.seed, d.radius_m, (n * d.radius_m).into()),
                    None => [c.wind_east_m_s, c.wind_north_m_s],
                },
            ),
        })
    }

    /// Ice on the sea at a place: its share of the water, 0 to 1, and how many
    /// metres thick it is. It follows the climate alone and changes over some
    /// hundred kilometres. Floes and ragged edges are up to who draws it.
    pub fn sea_ice(&self, direction: Vec3) -> [f64; 2] {
        self.ice_at(direction, self.plain_k(direction))
    }
    fn ice_at(&self, n: Vec3, plain_k: f64) -> [f64; 2] {
        let kelvin = plain_k + self.patchy_k(n);
        let yearly_k = self.yearly_k(n, kelvin, kelvin);
        let pack = polar::pack(yearly_k);
        [pack.share, pack.thick_m]
    }
    /// Warm and cold stretches of a climate.
    fn patchy_k(&self, n: Vec3) -> f64 {
        3.5 * noise(&self.moisture, n * 9.7)
    }

    /// How crowded and how old the volcanoes around a place are.
    pub fn fire_at(&self, direction: Vec3) -> Result<Fire, String> {
        Ok(self.fire(Chart::new(direction, self.spec.radius_m)?.up))
    }

    /// Mean of the year where a summer day has a mean of `kelvin`. Winters
    /// differ from summers more the further a place lies from the equator.
    fn yearly_k(&self, n: Vec3, kelvin: f64, plain_k: f64) -> f64 {
        if let Some(s) = self.spec.seasons {
            return kelvin - s.summer(n.z);
        }
        if self.spec.facing.is_some() {
            return kelvin;
        }
        let c = &self.spec.climate;
        let cold = ((c.equator_k - plain_k) / (c.equator_k - c.pole_k).max(1.)).clamp(0., 1.);
        kelvin - 2. - 17. * fade(cold / 0.5)
    }

    #[allow(clippy::too_many_arguments)]
    fn soil(
        &self,
        field: Vec3,
        kelvin: f64,
        plain_k: f64,
        [ice, sand, pan]: [f64; 3],
        (crust, raw, dark, beach, stained): (Crust, f64, f64, f64, f64),
        cover: Cover,
        moist: f64,
    ) -> Soil {
        let d = &self.spec;
        let yearly_k = self.yearly_k(field / d.radius_m, kelvin, plain_k);
        let Some(g) = d.globe else {
            return Soil {
                ice,
                sand,
                pan,
                yearly_k,
                ..Soil::default()
            };
        };
        let at = field.into();
        let arid = 1. - fade((moist - 0.1) / 0.3);
        let rust = g.iron(d.seed, d.radius_m, at);
        let raw = raw * (1. - ice) * (1. - 0.8 * sand);
        // Warm rain leaches everything but iron. Cold bogs keep it dissolved.
        let warm = fade((kelvin - 288.) / 12.);
        let iron = (0.15 + 0.6 * warm) * rust + 0.35 * arid * rust * warm + 0.12 * warm;
        let plants = cover.meadow + cover.forest + cover.riparian + 0.6 * cover.steppe;
        let pale = 0.34 + 0.3 * arid * (1. - 0.6 * rust) - 0.16 * plants;
        let to = |v: f64, end: f64, k: f64| v + (end - v) * k;
        let coarse = 0.36 + 0.34 * arid * (1. - warm * 0.2) + 0.3 * cover.stone;
        // Where lava or ash covers most of the ground, all that shows is made of it.
        let made = fade((raw - 0.2) / 0.4).max(raw);
        Soil {
            sulfur: 0.,
            hue: None,
            // Basalt rusts with age. Hot cinders rusted as they fell.
            iron: to(
                to(iron, 0.35 * iron, pan.max(dark * sand)),
                (0.06 + 0.5 * crust.age * warm).max(0.95 * crust.red),
                made,
            )
            .clamp(0., 1.),
            // Sand near volcanoes is ground lava, and black.
            pale: to(
                to(
                    to(to(pale, 0.72, pan), 0.62 - 0.56 * dark, sand),
                    0.03 + 0.2 * crust.age + 0.1 * crust.heat + 0.4 * stained,
                    made,
                ),
                0.05,
                beach,
            )
            .clamp(0., 1.),
            grain: to(
                to(to(coarse, 0.05, pan), 0.62, sand),
                0.95 - 0.2 * crust.ash,
                made,
            )
            .clamp(0., 1.),
            depth: ((0.16 + 0.75 * plants + 0.2 * cover.scrub) * (1. - cover.stone)).clamp(0., 1.),
            pan,
            ice,
            sand,
            yearly_k,
            lava: raw,
            rough: crust.rough,
            ash: crust.ash,
            heat: crust.heat * raw,
        }
    }

    /// How the coast lies around a place. It changes slowly, so near by it is
    /// worked out on a lattice, once for each corner.
    fn lie(
        &self,
        land: &Land,
        memo: &mut Memo,
        field: Vec3,
        [spacing, support]: [f64; 2],
        section: f64,
        slope: f64,
    ) -> Lie {
        const STEP: f64 = 2. * Lie::COARSE_M;
        let direct = spacing > 0.5 * STEP;
        // Drainage further limits the scale at which the five heights are
        // read. A contact mesh and a distant view can have different limits.
        let seen = memo.seen_m().min(support).to_bits();
        let mut look = |at: Vec3| {
            let n = at.normalize();
            let away = if n.z.abs() < 0.9 {
                Vec3::z()
            } else {
                Vec3::x()
            };
            let e = n.cross(&away).normalize();
            let u = n.cross(&e);
            let to = |t: Vec3| -> [f64; 3] {
                ((n * land.radius_m + t).normalize() * land.radius_m).into()
            };
            let centre = to(Vec3::zeros());
            let here = (land.plain)(centre);
            let rise = |t: Vec3| (land.plain)(to(t * 400.)) - here;
            let mut lie = Lie {
                fall: rise(e).hypot(rise(u)) / 400.,
                ..Lie::default()
            };
            if section == 0. {
                lie.steep = slope;
                return lie;
            }
            // The heights around tell a spur from a bend. What the land knows of
            // its crests and beds changes at once from one valley to the next,
            // and heights do not. Dunes and beds of rock play no part.
            let mut high = |at, plain: f64| {
                // Kept for whoever comes next, so nothing may come from the place
                // that asked first.
                let there = Land {
                    dry: (land.dry_at)(at),
                    ..*land
                };
                plain + there.ground(memo, at, plain, [0., 0.], support).height.v
            };
            let around = [e, -e, u, -u].map(|t| {
                let at = to(t * Lie::REACH_M);
                high(at, (land.plain)(at))
            });
            lie.measure(around, direct, || high(centre, here));
            lie
        };
        if direct {
            // Only a whole cross-section belongs to this point. The ground
            // slope and the section visible depend on the caller's spacing.
            if section == 0. {
                return look(field);
            }
            let point = std::array::from_fn(|i| field[i].to_bits());
            let mut lie = self.lies.at(ShorePoint::Exact(point, seen), || look(field));
            if section < 1. {
                lie.steep = lie.steep * section + slope * (1. - section);
                lie.crest *= section;
            }
            return lie;
        }
        let at = field / STEP;
        let low = at.map(f64::floor);
        let part = (at - low).map(fade);
        let mut mean = Lie::default();
        for k in 0..8 {
            let side = Vec3::new(f64::from(k & 1), f64::from(k >> 1 & 1), f64::from(k >> 2));
            let share: f64 = (0..3)
                .map(|i| if side[i] > 0. { part[i] } else { 1. - part[i] })
                .product();
            if share > 0. {
                let corner = low + side;
                let key = std::array::from_fn(|i| corner[i] as i64);
                let at = self
                    .lies
                    .at(ShorePoint::Corner(key, seen), || look(corner * STEP));
                mean.add(at, share);
            }
        }
        mean
    }

    /// Land shaped by water, impacts and time. See `landform`.
    #[allow(clippy::too_many_arguments)]
    fn eroded(
        &self,
        n: Vec3,
        (base, shelf, fire): (f64, f64, Fire),
        shape: Shape,
        mix @ [open, bedded, arid, spare, sheet, dry]: [f64; 6],
        sampled: Option<landform::Ground>,
        spacing: f64,
        memo: &mut Memo,
        reading: ShoreRead,
    ) -> Terrain {
        let full = reading == ShoreRead::Full;
        let d = &self.spec;
        let land = Land {
            seed: d.seed,
            range_m: d.range_m,
            relief_m: d.relief_m,
            shape,
            radius_m: d.radius_m,
            globe: d.globe,
            places: &self.places,
            dry,
            dry_at: &|at| {
                let n = Vec3::from(at) / d.radius_m;
                let plain_k = self.natural_k(n);
                Self::worn(
                    plain_k,
                    self.natural_rain(n, self.warp(n)) - Globe::need(plain_k),
                )
            },
            // The plain at another place. Only rivers look away from here.
            plain: &|at| {
                let n = Vec3::from(at) / d.radius_m;
                let (base, shelf) = self.level(n);
                let swell = self.fire(n).swell;
                d.relief_m * self.footing(base, shelf, swell, shape)
            },
        };
        // Near the limit of the relief the ground bends towards it, so the
        // highest peak of any seed keeps its shape and is not cut flat.
        let ground = self.footing(base, shelf, fire.swell, shape);
        let field = (n * d.radius_m).into();
        // A second look at the shore can change the waves' reach, never the
        // rock under them. Keep the unmodified sample for that call only.
        let rock = sampled.unwrap_or_else(|| {
            land.ground_at(
                memo,
                field,
                d.relief_m * ground,
                [open, bedded],
                spacing,
                Some(fire),
            )
        });
        let mut g = rock;
        let share = ground + g.height.v / d.relief_m;
        let over = (share - 0.7).max(0.) / 0.3;
        let share = share.min(0.7) + 0.3 * over / (1. + over);
        // Pits in a dry basin bend towards the lowest level in the same way.
        const PIT: f64 = 0.008;
        let share = if shape.drained && share < PIT {
            PIT * PIT / (2. * PIT - share)
        } else {
            share.max(0.)
        };
        let height = d.relief_m * share;
        let gradient = g.height.slope();
        // From orbit a single chart sample can span tens of kilometres. A
        // 30 m section there would reconstruct whole drainage networks for
        // each of its unrelated neighbours. Keep every flight-mesh section
        // and permanent grade, then widen the support of a distant view.
        // Internal surveys (no view spacing) always retain the original.
        let extra = if full || shape.shores.is_none_or(|s| s.depth_m > 14.) {
            0.
        } else {
            (spacing.min(memo.seen_m()) - 512.).clamp(0., d.radius_m)
        };
        let support = Lie::COARSE_M + extra;
        let mut filtered = false;
        let strand = shape.shores.map(|s| match d.globe {
            Some(_) => {
                // How the coast falls as a whole, not this side of a dune or the
                // floor of this valley.
                let lie = if s.reaches(height) {
                    let section = if full {
                        1.
                    } else {
                        s.section(d.seed, field, height, spacing)
                    };
                    filtered = section < 1. || extra > 0.;
                    let slope = if height > s.level_m { gradient } else { 0. };
                    self.lie(
                        &land,
                        memo,
                        n * d.radius_m,
                        [spacing, support],
                        section,
                        slope,
                    )
                } else {
                    Lie::default()
                };
                s.carve(d.seed, field, height, lie)
            }
            None => s.wear(d.seed, field, height),
        });
        let height = strand.map_or(height, |s| s.height_m);
        // Loose stone and soil cannot rest above their angle of repose. Spurs
        // are swept bare a little earlier, hollows fill first.
        let slope = if height > 0. { gradient } else { 0. };
        let slope = strand.map_or(slope, |s| slope * s.slope);
        // Water brings fine clay to the lowest ground of a dry plain and leaves
        // it there, level, when it dries. The level hardly changes over a day's
        // walk, so what lies below it is filled. Dunes wander over the clay and
        // stand on it. They keep their height.
        let dry = arid * fade((shelf - 0.05) / 0.1);
        let (mut height, mut slope, mut pan, mut filled) = (height, slope, 0., 0.);
        if dry > 0. {
            let own = noise(&self.moisture, n * (d.radius_m / 47_000.));
            let full = d.relief_m * (0.022 + 0.093 * shelf + 0.004 * own) + PAN_M;
            let gap = full - (height - g.piled);
            let fill = 0.5 * (gap + (gap * gap + 0.09).sqrt());
            filled = dry * fill;
            height += filled;
            // Clay lies in every small hollow. Samples far apart see the mean.
            let blur = 0.04 * (memo.seen_m() - 150.).max(0.);
            // Only the end of a drainage gets enough of it to stay bare.
            let lake = d.globe.map_or(1., |g| g.salty(d.seed, d.radius_m, field));
            pan = dry * lake * fade((gap - 0.1 + 0.5 * blur) / (1.2 + blur)) * (1. - g.sand);
            slope *= 1. - pan;
        }
        // Clay fills a dry coast to a level as well, and the tide wets its edge.
        let level = pan.max(strand.map_or(0., |s| s.flat));
        let ebb = match shape.shores {
            Some(s) if d.globe.is_some() && level > 0. => level * s.ebb(d.seed, field, height),
            _ => 0.,
        };
        // Where more rain falls than the air takes back, water stands in the same
        // low ground all year.
        let mut pool = marsh::DRY_M;
        let plain = fade((shelf - 0.02) / 0.06);
        if d.globe.is_some() && spare > 0. && plain > 0. {
            let own = noise(&self.moisture, n * (d.radius_m / 47_000.));
            let full = d.relief_m * (0.022 + 0.093 * shelf + 0.004 * own);
            // Towards drier land and the sea the level comes down below all
            // ground, or the flood would end in a wall. Water only stands where
            // the level is level.
            let share = plain * fade(spare / 0.1);
            let level = marsh::level(full + 9., share);
            let wet = marsh::flood(d.seed, field, height, level, spacing);
            // Land that the marsh has raised is no longer a beach.
            filled += (wet.height_m - height).max(0.);
            height = wet.height_m;
            slope *= wet.slope;
            pool = marsh::DRY_M + (wet.pool_m - marsh::DRY_M) * fade((share - 0.75) / 0.15);
            // Peat and mud bury fallen rock.
            g.loose *= 1. - fade((pool - marsh::DRY_M) / 0.4);
        }
        let outcrop = fade((slope + 0.13 * g.crest - 0.42) / 0.62);
        // Snow that never melts buries land under one smooth dome of ice, from
        // the coast up. Only high mountains stand out of it.
        let (mut buried, mut foot) = (0., 1.);
        if sheet > 0. && shelf > 0. {
            let own = noise(&self.moisture, n * (d.radius_m / 9000.));
            let far = shelf / 0.3;
            // It thins out towards the sea and where summers melt it.
            let thin = 1300. * (1. - sheet) + 60. * (1. - fade(shelf / 0.008));
            let top = 14. + 1150. * far / (far + 0.03).sqrt() * (1. + 0.02 * own) - thin;
            let gap = top - height;
            // Over water its thin end breaks off, bay by bay, and leaves a cliff
            // with a level top.
            let afloat = fade((SEA_M + 4. - height) / 4.);
            let whole = if afloat > 0. && top < SEA_M + 60. {
                let bite = |wide: f64| noise(&self.moisture, n * (d.radius_m / wide));
                let edge =
                    28. + 9. * bite(900.) + 6. * bite(210.) + 2.5 * bite(60.) + 1.5 * bite(27.);
                let in_ = top - SEA_M - edge;
                // The cliff is ice down to its foot, some way out below the water.
                foot = 1. - afloat * (1. - fade((in_ + 12.) / 6.));
                1. - afloat * (1. - fade(in_ / 1.4))
            } else {
                1.
            };
            if top > 0. {
                buried = fade((gap + 5.) / 20.) * foot;
                height += 0.5 * (gap + (gap * gap + 80.).sqrt()) * fade(top / 9.) * whole;
            }
            slope *= 1. - buried;
            // What stood in the hollows is part of the ice.
            pool = marsh::DRY_M + (pool - marsh::DRY_M) * (1. - buried);
        }
        // Clay, marsh and ice can raise deep ground back through the tide.
        // Read the whole section there and wherever works will move it.
        // The second reading cannot be filtered. The metre-scale tide band
        // still matters on a chart: crossing it can expose the deep plain.
        // A subpixel cannot move the bed. Far above, retain a quarter metre
        // for its share of the tide and all four metres at the centre.
        let tide = if reading == ShoreRead::Coverage {
            4. - 3.75 * fade(extra / 512.)
        } else {
            4.
        };
        if filtered
            && (shape
                .shores
                .is_some_and(|s| (height - s.level_m).abs() < tide)
                || self.grades_at(n).next().is_some()
                || self
                    .places
                    .at(n)
                    .any(|(p, _)| !matches!(p.ground, None | Some(place::Shaped::Mountain { .. })))
                || self
                    .roads
                    .as_ref()
                    .is_some_and(|r| r.build(n, height).is_some())
                || self
                    .benches
                    .as_ref()
                    .is_some_and(|b| b.level(n, height).is_some()))
        {
            return self.eroded(
                n,
                (base, shelf, fire),
                shape,
                mix,
                Some(rock),
                spacing,
                memo,
                ShoreRead::Full,
            );
        }
        let g = landform::Ground {
            crest: g.crest * (1. - buried),
            uplift: g.uplift * (1. - buried),
            loose: g.loose * (1. - buried),
            face: g.face * (1. - buried),
            ..g
        };
        // The faces of mountains are lost between samples far apart. How high
        // the range stands tells how much of it is bare.
        let outcrop = if d.globe.is_some() {
            let bare = 0.36 + 0.34 * ((g.uplift - 0.03) / 0.15).clamp(0., 1.);
            outcrop + (bare - outcrop).max(0.) * fade((spacing - 200.) / 500.)
        } else {
            outcrop
        };
        let relief = (base + g.uplift).clamp(0., 1.);
        // Water gathers in the beds, and lies where the bed is nearly level.
        let bed = fade((-0.12 - g.crest) / 0.6);
        // Samples too far apart to show the valleys see how much of the land is
        // valley floor, or everything would be drier from afar.
        let bed = if d.globe.is_some() {
            bed + (0.47 - bed).max(0.) * fade((spacing - 16.) / 90.)
        } else {
            bed
        };
        let bank = if self.dry() {
            0.
        } else {
            bed * (1. - fade(slope / 0.5)) * (1. - fade(relief / 0.55))
        };
        // On a globe the plains are wide, and only some of them are wet.
        let bank = match d.globe {
            Some(g) if bank > 0. => {
                bank * fade((slope - 0.06) / 0.1).max(g.soaked(d.seed, field, spare))
            }
            _ => bank,
        };
        // Ground that a river can wet stays wet, whatever the climate.
        // Wide coasts are level for miles, and wet only along the water itself.
        let reach_m = if d.globe.is_some() { 1.5 } else { 7. };
        let bank = bank + (1. - bank) * (1. - fade(g.above_m / reach_m));
        let bank = bank.max(fade((pool - marsh::DRY_M) / 0.4));
        // The sea takes what glaciers and wind bring down to it.
        let (ice, till, sand) = if height > 0. {
            (
                fade(g.ice / 4.).max(buried),
                g.till.clamp(0., 1.) * (1. - buried),
                // Clay that lifts low land above the reach of the waves buries
                // their sand.
                g.sand
                    .max(strand.map_or(0., |s| s.sand) * (1. - fade((filled - 0.5) / 2.5)))
                    * (1. - buried),
            )
        } else {
            (0., 0., 0.)
        };
        Terrain {
            relief,
            bank,
            outcrop,
            height,
            crest: g.crest,
            uplift: g.uplift.clamp(0., 1.),
            ice,
            till,
            sand,
            face: g.face,
            above: g.above_m,
            crust: if height > 0. {
                g.crust.fade(1. - buried)
            } else {
                Crust::default()
            },
            pan,
            pool,
            ebb,
            tint: g.tint,
            // Ice hides fallen rock and carries its own.
            loose: if height > 0. {
                (g.loose.max(strand.map_or(0., |s| s.loose)) * (1. - ice)).max(till)
            } else {
                0.
            },
        }
    }

    /// Tree-free global field in XYZ. Neighboring tiles sample the exact same
    /// direction, including across cube edges, poles and the longitude seam.
    fn sample(&self, n: Vec3, spacing: f64, memo: &mut Memo) -> Surface {
        self.classify(n, spacing, memo).0
    }

    /// Keep authoring order even where several shoulders meet.
    fn grades_at(&self, n: Vec3) -> std::iter::Peekable<impl Iterator<Item = (&Grade, f64)>> {
        let norm2 = n.norm_squared();
        self.spec
            .grades
            .iter()
            .zip(&self.charts)
            .filter_map(move |(g, c)| Some((g, c.distance(g, n, norm2)?)))
            .peekable()
    }

    /// If the first grade covers the site, it supersedes geology and rules
    /// out both roads and later bench cuts. Subsequent shoulders still
    /// blend into it.
    fn sample_height(&self, n: Vec3, spacing: f64, memo: &mut Memo) -> f64 {
        self.elevation(n, spacing, memo, ShoreRead::Surface)
    }

    fn elevation(&self, n: Vec3, spacing: f64, memo: &mut Memo, reading: ShoreRead) -> f64 {
        let mut grades = self.grades_at(n);
        if grades.peek().is_some_and(|&(_, distance)| distance == 0.) {
            // The first blend has zero weight on the previous elevation.
            let mut height = 0.;
            for (g, distance) in grades {
                height = g.elevation_m + (height - g.elevation_m) * fade(distance / g.shoulder_m);
            }
            return height;
        }
        self.survey(n, spacing, memo, grades, reading)
            .terrain
            .height
    }

    /// Finish all elevation changes before shading or assigning vegetation.
    fn survey<'a>(
        &self,
        n: Vec3,
        spacing: f64,
        memo: &mut Memo,
        grades: impl Iterator<Item = (&'a Grade, f64)>,
        reading: ShoreRead,
    ) -> Survey {
        let d = &self.spec;
        let land = &self.land;
        let shelf = self.shelf(n);
        let w = self.warp(n);
        let field = n * d.radius_m;
        let shelf_gain = fade(shelf / 0.19);
        // Samples far apart would show chance hits of these, not the land.
        let fine = 1. - fade((memo.seen_m() - 150.) / 450.);
        let broken = if fine > 0. {
            fine * noise(land, field / 89.2 + Vec3::new(7.23, 1.59, -0.4))
        } else {
            0.
        };
        let base = self.base(shelf, w);
        let fire = self.fire(n);
        let natural_k = self.natural_k(n);
        let plain_k = self.places.kelvin(n, natural_k);
        let rain = self.rain(n, w);
        let mut t = if let Some(shape) = d.landform {
            let open = if d.air.layers.is_empty() {
                1.
            } else {
                1. - Cover::held(plain_k, rain)
            };
            let at = field.into();
            let kind = match d.globe {
                Some(g) => {
                    let need = Globe::need(plain_k);
                    let arid = 1. - fade((rain - need + 0.4) / 0.12);
                    [
                        g.sandy(d.seed, d.radius_m, at, open * arid),
                        g.bedded(d.seed, d.radius_m, at, rain),
                        arid * fade((plain_k - 279.) / 6.),
                        // Water that never thaws is ice, not a pool.
                        (rain - need - 0.12).min(0.05 * (plain_k - 273.)),
                        // A cold place set by hand gets snow, not a sheet of ice.
                        Globe::sheet(natural_k),
                        // Frost breaks rock and fills the valleys of cold land.
                        Self::worn(plain_k, rain - need),
                    ]
                }
                None => [open, 1., 0., 0., 0., 0.],
            };
            self.eroded(
                n,
                (base, shelf, fire),
                shape,
                kind,
                None,
                spacing,
                memo,
                reading,
            )
        } else {
            self.ridged(w, base, shelf_gain, field, broken)
        };
        let wobble = || noise(land, field / 2130. + Vec3::new(4.1, 0.7, -2.9));
        self.places.shape(n, &mut t, d.relief_m, wobble);
        let mut site = None;
        // Distance to the closest level ground of a grade.
        let mut verge = f64::INFINITY;
        for (g, distance) in grades {
            verge = verge.min(distance);
            let blend = fade(distance / g.shoulder_m);
            t.height = g.elevation_m + (t.height - g.elevation_m) * blend;
            t.settle(blend);
            if distance == 0. {
                site = Some(g.id);
            }
        }
        if verge > 0.
            && let Some(deck) = self.roads.as_ref().and_then(|r| r.build(n, t.height))
        {
            let part = fade(verge / 16.);
            t.height += (deck.height_m - t.height) * part;
            let above = t.above;
            t.settle(1. - deck.share * part);
            t.above = above;
            if deck.level {
                site = d.roads.as_ref().map(|r| r.id);
            }
        }
        // Leave the runway and surveyed road grades continuous with their
        // shoulders. A later terrace can only adjust undeveloped ground.
        if site.is_none()
            && let Some(level) = self.benches.as_ref().and_then(|w| w.level(n, t.height))
        {
            t.height = level;
            t.settle(0.);
        }
        Survey {
            terrain: t,
            site,
            base,
            w,
            shelf,
            fine,
            broken,
            fire,
            plain_k,
            rain,
        }
    }

    /// The surface, and the biome that would be there without paving.
    fn classify(&self, n: Vec3, spacing: f64, memo: &mut Memo) -> (Surface, Biome) {
        self.classify_section(n, spacing, memo, ShoreRead::Surface)
    }

    fn classify_section(
        &self,
        n: Vec3,
        spacing: f64,
        memo: &mut Memo,
        reading: ShoreRead,
    ) -> (Surface, Biome) {
        self.classify_survey(n, self.survey(n, spacing, memo, self.grades_at(n), reading))
    }

    fn classify_survey(&self, n: Vec3, survey: Survey) -> (Surface, Biome) {
        let Survey {
            terrain: t,
            site,
            base,
            w,
            shelf,
            fine,
            broken,
            fire,
            plain_k,
            rain,
        } = survey;
        let d = &self.spec;
        let wet = &self.moisture;
        let land = &self.land;
        let field = n * d.radius_m;
        let climate = d.climate;
        let stand = if fine > 0. {
            (0.5 + fine * 0.57 * noise(wet, field / 322.7 + Vec3::new(1.8, 9.4, 4.1))
                + fine * 0.26 * noise(land, field / 113.5))
            .clamp(0., 1.)
        } else {
            0.5
        };
        let Terrain {
            relief,
            bank,
            outcrop,
            height,
            crest,
            uplift,
            ice,
            till,
            sand,
            face,
            mut loose,
            above,
            pool,
            ebb,
            mut crust,
            mut pan,
            tint,
        } = t;
        // Roots reach the water under a valley floor.
        let seep = 0.12 * (1. - fade(above / 35.));
        let rain = if self.barren() { -1. } else { rain };
        let moisture =
            (rain + 0.23 * bank + 0.23 * (stand - 0.5) + seep - 0.21 * relief).clamp(0., 1.);
        let temperature =
            (plain_k - climate.lapse_k_per_km * height * 0.001 + self.patchy_k(n) + 2.1 * broken)
                .max(1.);
        let brine = || d.landform.and_then(|s| s.impacts?.history?.sea);
        let natural = if ice > 0.5 {
            Biome::Glacier
        } else if d.air.layers.is_empty() {
            Biome::Basalt
        } else if height == 0. && !self.drained() && (shelf <= 0. || d.landform.is_some()) {
            let packed = match d.globe {
                Some(_) => Globe::packed(self.yearly_k(n, temperature, plain_k)) > 0.5,
                None => match brine() {
                    // Wind and currents break the edge of the ice.
                    Some(s) => {
                        let rough = [(11., 2.4), (37., 1.6), (120., 0.7), (390., 0.4)];
                        let own = |(wave, k): (f64, f64)| k * noise(&self.moisture, n * wave);
                        temperature + rough.map(own).iter().sum::<f64>() < s.freezes_k
                    }
                    None => temperature < 271.,
                },
            };
            if packed { Biome::SeaIce } else { Biome::Ocean }
        } else if sand > 0.5 || self.barren() && outcrop < 0.5 {
            Biome::Dune
        } else if self.barren() {
            Biome::Basalt
        } else if temperature <= 265. {
            Biome::Glacier
        } else if temperature < 276. && relief > 0.26 {
            Biome::Alpine
        } else if temperature < 279. {
            Biome::Tundra
        } else if shelf < 0.04 && !d.landform.is_some_and(|s| s.drained) {
            Biome::Coast
        } else if moisture < 0.23 {
            Biome::Dune
        } else if moisture < 0.47 {
            Biome::Steppe
        } else if temperature > 295.
            && moisture > 0.74
            && (d.globe.is_none()
                || Globe::frostless(temperature, self.yearly_k(n, temperature, plain_k)))
        {
            Biome::Rainforest
        } else {
            Biome::Woodland
        };
        let cover = if d.globe.is_some() {
            Globe::cover(temperature, moisture, outcrop, bank, [stand, 1. - fine])
        } else if self.barren() && !d.air.layers.is_empty() {
            Cover::bare(outcrop)
        } else {
            Cover::resolve(
                temperature,
                moisture,
                outcrop,
                bank,
                stand,
                d.air.layers.is_empty(),
            )
        };
        let mut dark = 0.;
        // Between the cones wide plains lie under the ash of them all.
        if height > 0.
            && let Some(plains) = landform::Plains::at(d.seed, field.into(), fire)
        {
            let stray = 0.12 * (stand - 0.5);
            let ash = plains.ash(stray);
            dark = plains.dark(stray);
            let level = 1. - fade((outcrop - 0.1) / 0.4);
            let fallen = Crust {
                lava: 1.,
                age: fire.age,
                rough: 0.5,
                ash: 1.,
                ..Crust::default()
            };
            crust = crust.under(fallen, ash * (1. - 0.6 * fire.runny) * level);
            // And others were flooded by lava from long cracks.
            let flood = plains.flood(stray);
            if flood > 0. {
                let runs = Crust {
                    lava: 1.,
                    age: (fire.age + 0.5 * globe::wave_value(d.seed, 31, field.into(), 6100.))
                        .clamp(0., 1.),
                    rough: 0.1 + 0.8 * landform::Plains::blocks(d.seed, field.into()).v,
                    ..Crust::default()
                };
                crust = crust.under(runs, flood * level * (1. - crust.lava));
            }
            pan *= 1. - ash;
            // Steam finds its way out in single places.
            let patch = globe::wave_value(d.seed, 32, field.into(), 640.);
            crust.heat *= fade((broken + 0.7 * patch - 0.36) / 0.5);
        }
        // Water runs away through cinders and the cracks of a fresh flow.
        let thirsty = crust.lava * crust.ash.max(1. - crust.age);
        let pool = marsh::DRY_M + (pool - marsh::DRY_M) * (1. - thirsty);
        let cover = if pool > marsh::DRY_M {
            // The wood on a bank shades out reeds and grass alike.
            let wood = marsh::wood(d.seed, field.into(), temperature, pool);
            Cover {
                forest: cover.forest + wood * (cover.riparian + cover.meadow),
                riparian: cover.riparian * (1. - wood),
                meadow: cover.meadow * (1. - wood),
                ..cover
            }
        } else {
            cover
        };
        // New rock has no soil. Rain and roots make some, sooner where it is
        // warm and wet, and in the cracks and hollows first.
        let green = fade(
            (1.35 * crust.age + 0.8 * (moisture - 0.5) + 0.3 * (stand - 0.5) - 0.12 * crest - 0.3)
                / 0.4,
        );
        // A wall holds no soil at any age.
        let raw = if d.globe.is_some() {
            crust.lava * (1. - green * (1. - fade((outcrop - 0.3) / 0.35)))
        } else {
            0.
        };
        // Waves grind lava to black sand, also where plants hide the rest of it.
        dark = dark.max(crust.lava * (1. - 0.5 * crust.age));
        let beach = dark
            * fade((SEA_M + 7. + 14. * (stand - 0.5) + 5. * broken - height) / 7.)
            * (1. - crust.bowl);
        // The water of a crater lake rises and falls and leaves its salts.
        let stained = crust.bowl * fade((SEA_M + 9. + 14. * (stand - 0.5) - height) / 5.);
        let cover = if raw > 0. {
            // Cinders lie loose like sand, lava is rock.
            let loose = raw * crust.ash;
            cover.under(0., raw - loose).under_sand(loose)
        } else {
            cover
        };
        // Salt and hard clay leave roots nothing.
        let cover = if pan > 0. {
            cover.under_sand(pan)
        } else {
            cover
        };
        let cover = if above < 0. {
            // A river washes its bed clean.
            cover.under(0., fade(above / -0.3))
        } else {
            cover
        };
        let cover = if sand > 0. {
            cover.under_sand(sand)
        } else {
            cover
        };
        // Little grows on deep fallen rock: rain runs through it and the
        // stones keep moving. A thin layer has soil between them.
        let heaped = 0.9 * fade((loose - 0.25) / 0.45);
        let cover = if heaped > 0. {
            cover.under(0., heaped)
        } else {
            cover
        };
        let cover = if ice > 0. || till > 0. {
            cover.under(ice, till)
        } else {
            cover
        };
        let cover = self.places.sow(n, cover, &mut loose);
        let biome = if site.is_some() {
            Biome::Paved
        } else {
            natural
        };
        let surface = Surface {
            height_m: height,
            temperature_k: temperature,
            moisture,
            rock: outcrop,
            crest,
            uplift,
            face,
            loose,
            above_m: above,
            // No plant of the marsh grows in what the tide leaves.
            pool_m: pool.max(marsh::DRY_M + 0.7 * ebb * (1. - ice)),
            cover,
            soil: {
                let soil = self.soil(
                    field,
                    temperature,
                    plain_k,
                    [ice, sand, pan],
                    (crust, raw, dark, beach, stained),
                    cover,
                    moisture,
                );
                let sea = match natural {
                    Biome::Ocean | Biome::SeaIce => brine(),
                    _ => None,
                };
                match (tint, sea) {
                    (Some(_), Some(sea)) if natural == Biome::SeaIce => sea.frozen(soil),
                    (Some(tint), Some(sea)) => {
                        let floor = Soil {
                            pale: tint.pale,
                            iron: tint.iron,
                            sulfur: tint.sulfur,
                            hue: tint.hue,
                            ..soil
                        };
                        let deep_m = d.landform.map_or(0., |s| {
                            -d.relief_m * self.footing(base, shelf, fire.swell, s)
                        });
                        // Rivers and waves stir up the floor in some places, and
                        // currents carry water of other colours.
                        let drift = |wave: f64| noise(&self.moisture, w * 0.4 + n * wave);
                        let stir = (0.45 + drift(9.) + 0.6 * drift(31.)).clamp(0., 1.);
                        let own = 1. + 0.3 * drift(3.) + 0.2 * drift(14.);
                        let crack = if sea.glows_k > 0. {
                            // Where it is hottest no crust lasts. Towards the shore of
                            // the cold side plates close it.
                            let hot = (temperature / sea.freezes_k - 1.) / 0.35 + 0.5 * drift(5.);
                            let wide = 0.05 + 0.75 * fade(hot).powi(2);
                            let edge = |k: f64| {
                                let bent = n * k + w * (0.06 * k);
                                1. - (noise(&self.moisture, bent).abs() / wide).min(1.)
                            };
                            edge(13.).max(0.8 * edge(37.)).max(0.6 * edge(90.))
                        } else {
                            0.
                        };
                        sea.over(floor, deep_m, [stir, own, crack])
                    }
                    // Dust settles on old flows, and the young ones are dark.
                    (Some(tint), None) => Soil {
                        pale: tint.pale * (1. - 0.45 * crust.lava * (0.75 - crust.age).max(0.)),
                        iron: tint.iron,
                        sulfur: tint.sulfur,
                        hue: tint.hue,
                        ..soil
                    },
                    (None, _) => soil,
                }
            },
            site,
            biome,
        };
        (surface, natural)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn height_only_preserves_view_and_lattice() {
        let layer = |height_m, density_kg_m3| crate::column::Layer {
            height_m,
            density_kg_m3,
            temperature_k: 288.,
            sound_m_s: 340.,
            wind_m_s: Vec3::zeros(),
        };
        let air = Column {
            layers: vec![layer(0., 1.22), layer(120_000., 0.)],
        };
        let mut d = terra(2026, air).unwrap();
        let center = Vec3::new(0.23, 0.7, 0.64).normalize();
        let chart = Chart::new(center, d.radius_m).unwrap();
        let first = Grade {
            id: 1,
            priority: 0,
            direction: center.into(),
            yaw_rad: 0.,
            half_extent_m: [120., 100.],
            shoulder_m: 32.,
            elevation_m: 182.,
        };
        let second = Grade {
            id: 2,
            priority: 1,
            direction: chart.direction(126., 0.).into(),
            half_extent_m: [32., 50.],
            elevation_m: 260.,
            ..first.clone()
        };
        d.grades = vec![second, first];
        d.roads = Some(Network {
            id: 3,
            direction: center.into(),
            roads: vec![Road {
                from: [-420., 0., 412.],
                to: [420., 0., 412.],
                half_m: [8., 8.],
            }],
        });
        let bench = Bench {
            centre_m: [0., 0.],
            half_extent_m: [300., 200.],
            yaw_rad: 0.,
            levels_m: [64., 94.],
        };
        for globe in [true, false] {
            if !globe {
                d.globe = None;
                d.landform = None;
            }
            let world = d
                .clone()
                .build()
                .unwrap()
                .with_benches(center, [bench])
                .unwrap();
            let (mut fast, mut full) = (Memo::default(), Memo::default());
            for (x, z, spacing) in [
                (0., 0., 8.),         // grade above both a road and a bench
                (80., 0., 8.),        // a later shoulder still changes this grade
                (100., 0., 34.),      // two overlapping levels
                (180., 0., 34.),      // shoulder beside a road
                (300., 0., 220.16),   // road through a bench
                (210., 140., 8.),     // bench alone
                (-750., -720., 600.), // bare terrain
            ] {
                let n = chart.direction(x, z);
                let height = world.view_height(n, spacing, &mut fast).unwrap();
                let surface = world.view(n, spacing, &mut full).unwrap();
                assert_eq!(
                    height.to_bits(),
                    surface.height_m.to_bits(),
                    "{x},{z} at {spacing}"
                );
            }
            assert!(world.view_height(Vec3::zeros(), 8., &mut fast).is_err());
            assert!(world.view_height(center, f64::NAN, &mut fast).is_err());
            // Lattice vertices use integer addresses directly. In particular,
            // changing stride must not reset the memo's view spacing.
            let patch = world.lattice(center, 8., 512).unwrap();
            for (i, j, stride) in [(10, 0, 1), (32, 0, 2), (-64, 120, 8)] {
                let height = patch.vertex_height(&mut fast, i, j, stride).unwrap();
                let surface = patch.vertex(&mut full, i, j, stride).unwrap();
                assert_eq!(
                    height.to_bits(),
                    surface.height_m.to_bits(),
                    "{i},{j} at {stride}"
                );
            }
        }
    }

    #[test]
    fn height_only_grade_bounds_match_unfiltered_projection() {
        let radius = 6_370_000.;
        for center in [
            Vec3::z(),
            Vec3::new(0., -9e-13, 1.),
            Vec3::new(1., -2., 3.).normalize(),
        ] {
            for (u, v, shoulder, yaw) in [(0.1, 0.1, 0.1, 0.), (99_000., 13., 8., 0.77)] {
                let grade = Grade {
                    id: 1,
                    priority: 0,
                    direction: center.into(),
                    yaw_rad: yaw,
                    half_extent_m: [u, v],
                    shoulder_m: shoulder,
                    elevation_m: 5.,
                };
                let bounded = GradeChart::new(&grade, radius).unwrap();
                let chart = Chart::new(center, radius).unwrap();
                let (s, c) = yaw.sin_cos();
                let corner = u.hypot(v);
                for delta in [-0.001, 0., 1e-6, 0.001, 5000.] {
                    let k = 1. + (shoulder + delta) / corner;
                    let point = chart.direction((u * c - v * s) * k, (u * s + v * c) * k);
                    for n in [center, point, -point] {
                        let reference = chart.offset(n).and_then(|[x, z]| {
                            let a = ((c * x + s * z).abs() - u).max(0.);
                            let b = ((c * z - s * x).abs() - v).max(0.);
                            let distance = (a * a + b * b).sqrt();
                            (distance < shoulder).then_some(distance)
                        });
                        assert_eq!(bounded.distance(&grade, n, n.norm_squared()), reference);
                    }
                }
            }
        }
    }

    #[test]
    fn a_planet_keeps_few_and_small_memos() {
        let kept = Kept::default();
        // More askers at once than it keeps.
        fn nest(kept: &Kept, deep: usize) {
            kept.lend(|_| {
                if deep > 0 {
                    nest(kept, deep - 1);
                }
            });
        }
        nest(&kept, 3 * Kept::MOST);
        assert_eq!(kept.0.lock().unwrap().len(), Kept::MOST);
        let land = Land {
            seed: 3,
            range_m: 9000.,
            relief_m: 4000.,
            shape: Shape::of(Nature {
                radius_m: 1e6,
                gravity_m_s2: 5.,
                air_kg_m3: 1.,
                liquid: 0.5,
                age: 0.5,
            })
            .unwrap(),
            radius_m: 1e6,
            globe: None,
            places: &Places::default(),
            plain: &|_| 0.,
            dry: 0.,
            dry_at: &|_| 0.,
        };
        // A long walk over new land fills a memo past its limit.
        let mut heavy = 0;
        for i in 0..3000 {
            let q = f64::from(i) * 0.9;
            let z = 1. - (2. * f64::from(i) + 1.) / 3000.;
            let c = (1. - z * z).sqrt();
            let at = [c * q.cos(), c * q.sin(), z].map(|x| x * land.radius_m);
            let light = kept.lend(|memo| {
                land.ground(memo, at, 0., [1., 1.], FINE_M);
                memo.is_light()
            });
            heavy += usize::from(!light);
        }
        assert!(heavy > 0, "the walk was too short to test the limit");
        let all = kept.0.lock().unwrap();
        assert!(all.len() < Kept::MOST);
        assert!(all.iter().all(|memo| memo.is_light()));
    }
}
