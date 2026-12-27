//! What people decided for single places of a planet: a level field for a port,
//! a crater, the climate of a valley, land without trees. One list holds all of
//! it, and `Planet` reads that list. Nothing else makes an exception.
//!
//! See docs/design/places.md. What reaches a height uses only + - * /, square
//! root and floor.
use super::landform::Grad;
use super::{Chart, Cover, Terrain, fade};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashMap},
    sync::Arc,
};

/// One decision. Everything but its name, kind, position and area is optional.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Place {
    /// Unique on the planet, and never given to another place later.
    pub id: String,
    /// What stands here. `Planet` leaves it to whoever builds that.
    pub kind: String,
    #[serde(default)]
    pub name: String,
    /// Latitude and longitude in degrees.
    pub at: [f64; 2],
    /// Turn of its own east axis towards south, in degrees.
    #[serde(default)]
    pub turn_deg: f64,
    pub area: Area,
    /// Where places overlap, a higher one is applied later.
    #[serde(default)]
    pub order: i16,
    #[serde(default)]
    pub ground: Option<Shaped>,
    #[serde(default)]
    pub climate: Option<Local>,
    #[serde(default)]
    pub weather: Option<Factors>,
    #[serde(default)]
    pub sown: Option<Sown>,
    /// How its lights look at night from far away.
    #[serde(default)]
    pub light: Option<Light>,
    /// For the code of its kind only.
    #[serde(default)]
    pub data: Data,
}

/// Inside, a place counts in full. Over `edge_m` beyond, it fades out.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Area {
    /// Half the size along its own east and south axes.
    #[serde(default)]
    pub half_m: [f64; 2],
    /// Radius of a circle, or by how much the box grows with round corners.
    #[serde(default)]
    pub round_m: f64,
    pub edge_m: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", deny_unknown_fields)]
pub enum Shaped {
    /// One height for the whole area.
    Level { height_m: f64 },
    /// The land as it is, but higher or lower.
    Raise { by_m: f64 },
    /// How high mountains stand here, as a share of the tallest on the planet.
    /// Water cuts them like all others. Zero makes a plain.
    Mountain { height: f64 },
    /// A bowl as wide as the area, with a rim that falls off over the edge.
    Crater { depth_m: f64, rim_m: f64 },
}

/// The climate of the plains. What is left out stays as it is.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Local {
    /// Mean of a summer day.
    #[serde(default)]
    pub kelvin: Option<f64>,
    /// Water that falls and stays, 0 to 1.
    #[serde(default)]
    pub moist: Option<f64>,
    /// Prevailing wind, east and north.
    #[serde(default)]
    pub wind_m_s: Option<[f64; 2]>,
}

/// Low cloud with its steady rain, the layer in the middle, and high ice.
const CLOUDS: [&str; 3] = ["low", "middle", "veil"];

/// Factors on the weather that the climate gives: 0 for none, 1 for no change.
/// A cloud is `low`, `middle` or `veil`. A storm has the name of its kind.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Factors {
    #[serde(default)]
    pub clouds: BTreeMap<String, f64>,
    #[serde(default)]
    pub storms: BTreeMap<String, f64>,
    #[serde(default = "same")]
    pub fog: f64,
    #[serde(default = "same")]
    pub dust: f64,
}
impl Default for Factors {
    fn default() -> Self {
        Self {
            clouds: BTreeMap::new(),
            storms: BTreeMap::new(),
            fog: 1.,
            dust: 1.,
        }
    }
}
impl Factors {
    pub fn cloud(&self, name: &str) -> f64 {
        self.clouds.get(name).copied().unwrap_or(1.)
    }
    pub fn storm(&self, name: &str) -> f64 {
        self.storms.get(name).copied().unwrap_or(1.)
    }
}

/// How much of what would grow or lie here stays, 0 to 1.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Sown {
    /// Without trees there is grass.
    #[serde(default = "same")]
    pub trees: f64,
    /// Without grass and shrubs there is bare soil.
    #[serde(default = "same")]
    pub grass: f64,
    #[serde(default = "same")]
    pub rocks: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Light {
    /// 1 for a spaceport.
    pub strength: f64,
    /// Red, green and blue, 0 to 1.
    pub colour: [f64; 3],
    pub width_m: f64,
}

fn same() -> f64 {
    1.
}

/// Any JSON. Binary formats, which have no names, hold it as text.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Data(pub serde_json::Value);
impl Serialize for Data {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        if s.is_human_readable() {
            self.0.serialize(s)
        } else {
            self.0.to_string().serialize(s)
        }
    }
}
impl<'de> Deserialize<'de> for Data {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        if d.is_human_readable() {
            return serde_json::Value::deserialize(d).map(Self);
        }
        let text = String::deserialize(d)?;
        serde_json::from_str(&text)
            .map(Self)
            .map_err(serde::de::Error::custom)
    }
}

/// Sine and cosine of an angle in degrees, with the same bits on every machine.
fn turn(deg: f64) -> (f64, f64) {
    let quarter = (deg / 90. + 0.5).floor();
    let x = (deg - 90. * quarter) * (std::f64::consts::PI / 180.);
    let q = x * x;
    let (mut s, mut c) = (1., 1.);
    for k in (1..=9).rev() {
        let k = f64::from(2 * k);
        s = 1. - s * q / (k * (k + 1.));
        c = 1. - c * q / (k * (k - 1.));
    }
    let s = s * x;
    match (quarter - 4. * (quarter / 4.).floor()) as i32 {
        0 => (s, c),
        1 => (c, -s),
        2 => (-s, -c),
        _ => (-c, s),
    }
}

impl Place {
    /// Direction from the middle of the planet.
    pub fn direction(&self) -> Vec3 {
        let [(z, r), (s, c)] = self.at.map(turn);
        Vec3::new(r * c, r * s, z).normalize()
    }
    /// The furthest that it can matter, in metres.
    pub fn reach_m(&self) -> f64 {
        let [u, v] = self.area.half_m;
        // A crater is not quite round.
        1.1 * ((u * u + v * v).sqrt() + self.area.round_m) + self.area.edge_m
    }
    fn check(&self, radius_m: f64, relief_m: f64) -> Result<(), String> {
        let Area {
            half_m,
            round_m,
            edge_m,
        } = self.area;
        let within = |v: f64, low: f64, high: f64| (low..=high).contains(&v);
        let share = |v: f64| within(v, 0., 1.);
        let factor = |v: f64| within(v, 0., 10.);
        let widest = 0.1 * radius_m;
        let fine = (1..=64).contains(&self.id.len())
            && !self.kind.is_empty()
            && within(self.at[0], -90., 90.)
            && within(self.at[1], -180., 180.)
            && within(self.turn_deg, -360., 360.)
            && half_m.iter().all(|&v| within(v, 0., widest))
            && within(round_m, 0., widest)
            && within(edge_m, 1., widest)
            && match self.ground {
                None => true,
                Some(Shaped::Level { height_m }) => within(height_m, 0., relief_m),
                Some(Shaped::Raise { by_m }) => within(by_m, -relief_m, relief_m),
                Some(Shaped::Mountain { height }) => share(height),
                Some(Shaped::Crater { depth_m, rim_m }) => {
                    round_m > 0.
                        && half_m == [0.; 2]
                        && within(depth_m, 0., round_m.min(relief_m))
                        && within(rim_m, 0., round_m.min(relief_m))
                }
            }
            && self.climate.is_none_or(|c| {
                c.kelvin.is_none_or(|k| within(k, 30., 1000.))
                    && c.moist.is_none_or(share)
                    && c.wind_m_s
                        .is_none_or(|w| w.iter().all(|&v| within(v, -100., 100.)))
            })
            && self.weather.as_ref().is_none_or(|w| {
                let known = |name: &String| CLOUDS.contains(&name.as_str());
                w.clouds.keys().all(known)
                    && w.clouds
                        .values()
                        .chain(w.storms.values())
                        .chain([&w.fog, &w.dust])
                        .all(|&v| factor(v))
            })
            && self.light.is_none_or(|l| {
                factor(l.strength)
                    && l.colour.into_iter().all(share)
                    && within(l.width_m, 1., widest)
            })
            && self
                .sown
                .is_none_or(|s| [s.trees, s.grass, s.rocks].into_iter().all(share));
        if fine {
            Ok(())
        } else {
            Err(format!("invalid place {}", self.id))
        }
    }
}

struct Seated {
    place: Place,
    chart: Chart,
    /// Cosine and sine of its own axes.
    axes: [f64; 2],
}

/// The list of a planet with an index, so that a query sees only what is near.
#[derive(Clone, Default)]
pub struct Places {
    all: Arc<[Seated]>,
    cells: Arc<HashMap<[i32; 3], Vec<u32>>>,
    /// Where people decided how high mountains are, and how far that reaches.
    lifted: Arc<[(Vec3, f64)]>,
}

/// Cells along the radius of the planet.
const CELLS: f64 = 32.;

impl Places {
    pub(super) fn new(places: &[Place], radius_m: f64, relief_m: f64) -> Result<Self, String> {
        if places.len() > 1 << 14 {
            return Err("too many places".into());
        }
        let mut ids = std::collections::BTreeSet::new();
        let mut all = Vec::with_capacity(places.len());
        for place in places {
            place.check(radius_m, relief_m)?;
            if !ids.insert(place.id.as_str()) {
                return Err(format!("duplicate place {}", place.id));
            }
            let (s, c) = turn(place.turn_deg);
            all.push(Seated {
                chart: Chart::new(place.direction(), radius_m)?,
                axes: [c, s],
                place: place.clone(),
            });
        }
        // The order in the file has no meaning.
        all.sort_by(|a, b| {
            let key = |s: &Seated| (s.place.order, s.place.id.clone());
            key(a).cmp(&key(b))
        });
        let mut cells = HashMap::<_, Vec<u32>>::new();
        for (i, s) in all.iter().enumerate() {
            let wide = s.place.reach_m() / radius_m;
            let span = |a: usize| {
                let low = ((s.chart.up[a] - wide) * CELLS).floor() as i32;
                low..=((s.chart.up[a] + wide) * CELLS).floor() as i32
            };
            for x in span(0) {
                for y in span(1) {
                    for z in span(2) {
                        cells.entry([x, y, z]).or_default().push(i as u32);
                    }
                }
            }
        }
        let lifted = all
            .iter()
            .filter(|s| matches!(s.place.ground, Some(Shaped::Mountain { .. })))
            .map(|s| (s.chart.up, s.place.reach_m()))
            .collect();
        Ok(Self {
            lifted,
            all: all.into(),
            cells: Arc::new(cells),
        })
    }

    pub fn iter(&self) -> impl Iterator<Item = &Place> {
        self.all.iter().map(|s| &s.place)
    }

    /// Those around a direction, the one that is applied first at the front.
    fn near(&self, n: Vec3) -> impl Iterator<Item = &Seated> {
        let found = if self.all.is_empty() {
            None
        } else {
            let cell = |v: f64| (v * CELLS).floor() as i32;
            self.cells.get(&[cell(n.x), cell(n.y), cell(n.z)])
        };
        found.into_iter().flatten().map(|&i| &self.all[i as usize])
    }

    /// All that a place decides here, with how much it counts.
    pub fn at(&self, n: Vec3) -> impl Iterator<Item = (&Place, f64)> {
        self.near(n).filter_map(move |s| {
            let w = s.weight(n);
            (w > 0.).then_some((&s.place, w))
        })
    }

    fn mix(&self, n: Vec3, mut value: f64, of: impl Fn(&Local) -> Option<f64>) -> f64 {
        for s in self.near(n) {
            if let Some(to) = s.place.climate.as_ref().and_then(&of) {
                value += (to - value) * s.weight(n);
            }
        }
        value
    }
    pub(super) fn kelvin(&self, n: Vec3, natural: f64) -> f64 {
        self.mix(n, natural, |c| c.kelvin)
    }
    pub(super) fn moist(&self, n: Vec3, natural: f64) -> f64 {
        self.mix(n, natural, |c| c.moist)
    }
    pub(super) fn wind(&self, n: Vec3, natural: [f64; 2]) -> [f64; 2] {
        [0, 1].map(|k| self.mix(n, natural[k], |c| c.wind_m_s.map(|w| w[k])))
    }

    /// Factors on the weather, those of overlapping places multiplied.
    pub fn weather_at(&self, n: Vec3) -> Factors {
        let mut out = Factors::default();
        for (place, w) in self.at(n) {
            let Some(f) = &place.weather else { continue };
            let part = |v: f64| 1. + (v - 1.) * w;
            out.fog *= part(f.fog);
            out.dust *= part(f.dust);
            for (from, to) in [(&f.clouds, &mut out.clouds), (&f.storms, &mut out.storms)] {
                for (name, &v) in from {
                    *to.entry(name.clone()).or_insert(1.) *= part(v);
                }
            }
        }
        out
    }

    /// Whether mountains of a chosen height begin within `beyond_m` of a place.
    pub(super) fn lifts_near(&self, field: [f64; 3], radius_m: f64, beyond_m: f64) -> bool {
        let at = Vec3::from(field);
        self.lifted
            .iter()
            .any(|(up, reach)| (up * radius_m - at).norm() < reach + beyond_m)
    }

    /// How high mountains stand, `field` being metres from the middle of the
    /// planet.
    pub(super) fn gain(&self, field: [f64; 3], radius_m: f64, mut gain: Grad) -> Grad {
        let n = Vec3::from(field) / radius_m;
        for s in self.near(n) {
            if let Some(Shaped::Mountain { height }) = s.place.ground {
                let w = s.weight(n);
                if w == 0. {
                    continue;
                }
                // The slope of the weight itself, over a hundredth of the edge.
                let h = 0.01 * s.place.area.edge_m;
                let g = std::array::from_fn(|a| {
                    let mut to = field;
                    to[a] += h;
                    (s.weight(Vec3::from(to) / radius_m) - w) / h
                });
                let w = Grad { v: w, g };
                let gap = Grad {
                    v: height,
                    g: [0.; 3],
                }
                .plus(gain.scale(-1.));
                gain = gain.plus(gap.times(w));
            }
        }
        gain
    }

    /// The land after all that is shaped here. `wobble` is noise from -1 to 1
    /// that keeps a crater from being a perfect circle.
    pub(super) fn shape(&self, n: Vec3, t: &mut Terrain, relief_m: f64, wobble: impl Fn() -> f64) {
        for s in self.near(n) {
            match s.place.ground {
                None | Some(Shaped::Mountain { .. }) => {}
                Some(Shaped::Level { height_m }) => {
                    let w = s.weight(n);
                    t.height += (height_m - t.height) * w;
                    t.settle(1. - w);
                }
                Some(Shaped::Raise { by_m }) => t.height += by_m * s.weight(n),
                Some(Shaped::Crater { depth_m, rim_m }) => {
                    let Some(gap) = s.gap(n, 0.06 * wobble()) else {
                        continue;
                    };
                    let Area {
                        round_m, edge_m, ..
                    } = s.place.area;
                    let (up, slope, inside) = if gap < 0. {
                        let x = 1. + gap / round_m;
                        let deep = depth_m + rim_m;
                        (deep * x * x - depth_m, 2. * deep * x / round_m, 1. - x * x)
                    } else if gap < edge_m {
                        // Steep outside of the rim and long towards the edge.
                        let x = 1. - gap / edge_m;
                        (rim_m * x * x * x, 3. * rim_m * x * x / edge_m, 0.)
                    } else {
                        continue;
                    };
                    // The blow took most of the older hills away.
                    t.settle(1. - 0.8 * inside);
                    t.height += up;
                    t.outcrop = t.outcrop.max(fade((slope - 0.25) / 0.5));
                    t.crest = t.crest.max(1. - (gap / (0.1 * round_m)).abs());
                }
            }
        }
        t.height = t.height.clamp(0., relief_m);
    }

    /// Plants and rocks after what was decided about them.
    pub(super) fn sow(&self, n: Vec3, mut cover: Cover, loose: &mut f64) -> Cover {
        for (place, w) in self.at(n) {
            let Some(sown) = place.sown else { continue };
            let [trees, grass, rocks] =
                [sown.trees, sown.grass, sown.rocks].map(|v| 1. + (v - 1.) * w);
            *loose *= rocks;
            let felled = cover.forest * (1. - trees);
            cover.forest -= felled;
            cover.meadow += felled;
            for part in [
                &mut cover.meadow,
                &mut cover.steppe,
                &mut cover.scrub,
                &mut cover.riparian,
            ] {
                let gone = *part * (1. - grass);
                *part -= gone;
                cover.desert += gone;
            }
        }
        cover
    }
}

impl Seated {
    /// Metres outside of the area, less than zero in it. `wobble` is a share
    /// of the radius.
    fn gap(&self, n: Vec3, wobble: f64) -> Option<f64> {
        let [x, z] = self.chart.offset(n)?;
        let [c, s] = self.axes;
        let Area {
            half_m, round_m, ..
        } = self.place.area;
        let a = ((c * x + s * z).abs() - half_m[0]).max(0.);
        let b = ((c * z - s * x).abs() - half_m[1]).max(0.);
        Some((a * a + b * b).sqrt() * (1. + wobble) - round_m)
    }
    fn weight(&self, n: Vec3) -> f64 {
        self.gap(n, 0.)
            .map_or(0., |gap| 1. - fade(gap / self.place.area.edge_m))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn angles_are_right_everywhere() {
        for k in -72..=72 {
            let deg = f64::from(k) * 5. + 0.37;
            let ((s, c), (t, d)) = (turn(deg), deg.to_radians().sin_cos());
            assert!((s - t).abs() < 1e-14 && (c - d).abs() < 1e-14, "{deg}");
        }
        assert_eq!(turn(90.), (1., -0.));
        assert_eq!(turn(180.).1, -1.);
    }
}
