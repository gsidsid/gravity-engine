//! The reference flight's planet recipes. Resolved surfaces are immutable.
//! Each Worker retains one physical neighborhood, even when the renderer
//! switches LOD or requests another forecast from the same seed.
mod aloft;
mod body;
mod close;
mod exposure;
pub(crate) use exposure::WeatherLevel;
mod field;
mod haven;
mod home;
mod roads;
mod seracs;
mod settlement;
pub(crate) mod solid;
mod stones;
mod sweep;
use gravity_environment::planet::{
    Bench, Climate, Cold, Definition, Dunes, Glaciers, Ice, Magma, Memo, Nature, Patch, Planet,
    Rivers, SEA_M, Sand, Shape, Shores, Soil, Storm, Systems, VERSION, Volcanoes,
    globe::SPIN_RAD_S,
    terra,
    water::{Sea, Wave},
};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::{cell::RefCell, rc::Rc};

#[derive(Deserialize, Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Theme {
    Alpine,
    Dune,
    Ice,
    Ocean,
    Meadow,
    Marsh,
    Badlands,
}
#[derive(Deserialize, Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(deny_unknown_fields)]
pub(crate) struct WorldKey {
    pub theme: Theme,
    pub seed: u32,
    #[serde(default)]
    pub port: bool,
    /// The land that a port levelled, seen from another station. The port itself
    /// is only solid on its own chart.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub town: bool,
    /// Latitude and longitude of the station in millionths of a degree. Ground
    /// is known on a square chart around it. A flight changes to another
    /// station on its way, and its own position does not change with that.
    /// Without it the station is where the prime meridian crosses the equator.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<[i32; 2]>,
    /// One planet with every climate, see `terra`. The theme then says nothing
    /// about the land.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub globe: bool,
    /// Turns of the globe between midsummer in the north and the start of the
    /// flight. The land is the same on every day.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub day: u32,
}
fn is_zero(day: &u32) -> bool {
    *day == 0
}

/// Some 90 years.
const MOST_DAYS: u32 = 100_000;

/// Turns the axes of a chart, up, east and north at its station, into those of
/// the planet.
#[derive(Clone, Copy)]
pub(crate) struct Seat {
    up: Vec3,
    east: Vec3,
    north: Vec3,
}

impl Seat {
    fn new([lat, lon]: [i32; 2]) -> Result<Self, String> {
        if lat.unsigned_abs() > 90_000_000 || lon.unsigned_abs() > 180_000_000 {
            return Err("landing site outside the planet".into());
        }
        let [(z, r), (s, c)] = [lat, lon].map(|v| (f64::from(v) * 1e-6).to_radians().sin_cos());
        // At a pole the meridian of the site still tells which way is east.
        Ok(Self {
            up: Vec3::new(r * c, r * s, z).normalize(),
            east: Vec3::new(-s, c, 0.),
            north: Vec3::new(-z * c, -z * s, r).normalize(),
        })
    }
    fn planet(self, v: Vec3) -> Vec3 {
        self.up * v.x + self.east * v.y + self.north * v.z
    }
    fn chart(self, v: Vec3) -> Vec3 {
        Vec3::new(v.dot(&self.up), v.dot(&self.east), v.dot(&self.north))
    }
}

pub(crate) struct World {
    key: WorldKey,
    seat: Option<Seat>,
    pub planet: Planet,
    pub land: Option<Patch>,
    pub sea: Option<Sea>,
    facilities: settlement::Site,
    /// What earlier tiles worked out. It saves time and never changes a height.
    memo: RefCell<Memo>,
    /// Loose rock near recent tiles. It saves time and never changes a stone.
    nest: RefCell<Option<stones::Field>>,
}

/// A drawing worker can cross between two stations during one flight.
/// They belong to this particular survey, even if a replacement has the
/// same seed. Never put their empty contact sites in the simulation cache.
struct DrawingSurvey {
    port: Rc<World>,
    stations: Vec<Rc<World>>,
}

impl DrawingSurvey {
    fn chart(&mut self, key: WorldKey) -> Result<Option<Rc<World>>, String> {
        if self.port.key == key {
            return Ok(Some(self.port.clone()));
        }
        if key.port
            || key.seed != self.port.key.seed
            || key.globe != self.port.key.globe
            || key.theme == Theme::Ocean
            || (key.town && key.place.is_none())
            || (!key.globe && !key.town)
        {
            return Ok(None);
        }
        if let Some(i) = self.stations.iter().position(|w| w.key == key) {
            self.stations[..=i].rotate_right(1);
            return Ok(Some(self.stations[0].clone()));
        }
        if key.visible_port(self.port.planet.definition().radius_m)? != Some(self.port.key) {
            return Ok(None);
        }
        // Same graded planet and excavations, different chart and lattice.
        let chart = key.world(self.port.planet.clone(), settlement::Site::empty(key.theme))?;
        self.stations.insert(0, chart.clone());
        self.stations.truncate(2);
        Ok(Some(chart))
    }
}

thread_local! {
    // A drawing worker receives the exact signed-off terrain, including
    // graded roads and excavations. It never owns the contact authority.
    static SURVEY: RefCell<Option<DrawingSurvey>> = const { RefCell::new(None) };
    /// The latest first. Two, because a flight that changes to another station
    /// asks for both for a while.
    static LAST: RefCell<Vec<Rc<World>>> = const { RefCell::new(Vec::new()) };
    /// Roads that another thread planned for the next world to resolve.
    static LAID: RefCell<Option<(WorldKey, Vec<roads::Section>)>> = const { RefCell::new(None) };
}

const RADIUS_M: f64 = crate::pull::Pull::OLDER.r;
/// Contact cells. Every tile on screen takes its vertices from this lattice.
const CELL_M: f64 = 8.;
/// Cells from the site to the edge of the landing patch, 20.544 km.
// Keep the original civil survey resolution around the current location.
// A port flight may cross several such surveys without leaving the physical
// world. Lattice vertices are lazy and shared by collision and drawing.
const HALF: i32 = 2568;
const PROVINCE: i32 = 16384;
impl WorldKey {
    fn up(self) -> Result<Vec3, String> {
        Ok(self
            .place
            .map(Seat::new)
            .transpose()?
            .map_or(Vec3::x(), |s| s.up))
    }

    /// A globe station sees the closest named port regardless of its own
    /// climate or town flag. The planet seed stays distinct from the layout seed.
    fn visible_port(self, radius_m: f64) -> Result<Option<Self>, String> {
        if self.globe {
            Ok(home::port_near(self.up()?, radius_m)?.map(|p| Self {
                theme: p.layout,
                port: true,
                town: false,
                place: Some(p.at),
                ..self
            }))
        } else {
            Ok((self.port || self.town).then_some(Self {
                port: true,
                town: false,
                place: None,
                ..self
            }))
        }
    }

    fn extent(self) -> i32 {
        if self.port { PROVINCE } else { HALF }
    }
    fn terrain_top(self) -> u8 {
        if self.port { 8 } else { 6 }
    }
}

impl WorldKey {
    /// How age, water and rock have shaped each kind of land.
    fn shape(self, climate: &Climate, relief_m: f64) -> Result<Option<Shape>, String> {
        let (wear, erosion, gully_m, strata_m) = match self.theme {
            Theme::Alpine => (0.15, 0.85, 1200., 0.),
            Theme::Dune => (0.9, 0.35, 900., 0.),
            Theme::Ice => (0.45, 0.7, 2200., 0.),
            Theme::Meadow => (0.8, 0.55, 1500., 0.),
            Theme::Badlands => (0.3, 0.85, 1300., 110.),
            Theme::Marsh => (0.9, 0.5, 1500., 0.),
            Theme::Ocean => return Ok(None),
        };
        let gravity_m_s2 = 9.81;
        let glaciers = match self.theme {
            Theme::Alpine | Theme::Ice => Glaciers::of(
                Cold {
                    ice: Ice::WATER,
                    gravity_m_s2,
                    equator_k: climate.equator_k,
                    pole_k: climate.pole_k,
                    lapse_k_per_km: climate.lapse_k_per_km,
                    snow_m: 0.85 * climate.humidity,
                    colder_k: if self.theme == Theme::Ice { 6. } else { 10. },
                },
                relief_m,
            )?,
            _ => None,
        };
        let volcanoes = match self.theme {
            Theme::Badlands => Volcanoes::of(
                Nature {
                    radius_m: RADIUS_M,
                    gravity_m_s2,
                    air_kg_m3: 1.22,
                    liquid: 0.19,
                    age: wear,
                },
                Magma {
                    viscosity_pa_s: 400_000.,
                    supply: 0.68,
                },
            )?
            // Vents that fit between the ranges of this land.
            .map(|v| Volcanoes {
                largest_m: v.largest_m.min(22_500.),
                height_m: v.height_m.min(0.85 * relief_m),
                ..v
            }),
            _ => None,
        };
        let dunes = match self.theme {
            Theme::Dune => Dunes::of(
                Sand {
                    gravity_m_s2,
                    air_kg_m3: 1.22,
                    grain_m: 0.18e-3,
                    grain_kg_m3: 2650.,
                    wind_m_s: climate.wind_east_m_s.hypot(climate.wind_north_m_s),
                    stirred_m: 1100.,
                    amount: 0.86,
                    turning: 0.27,
                },
                RADIUS_M,
            ),
            _ => None,
        };
        Ok(Some(Shape {
            wear,
            erosion,
            gully_m,
            strata_m,
            ridged: true,
            impacts: None,
            scarps: None,
            glaciers,
            volcanoes,
            dunes,
            rivers: if matches!(self.theme, Theme::Meadow | Theme::Marsh) {
                Rivers::of(Nature {
                    radius_m: RADIUS_M,
                    gravity_m_s2,
                    air_kg_m3: 1.22,
                    liquid: climate.humidity,
                    age: wear,
                })?
            } else {
                None
            },
            drained: self.sea_level_m().is_none(),
            // Reeds and mud hold the edge of a marsh. Elsewhere waves reach it.
            shores: self
                .sea_level_m()
                .filter(|_| self.theme != Theme::Marsh)
                .map(|level_m| Shores {
                    level_m,
                    reach_m: 24.,
                    depth_m: 14.,
                    beach: 0.62,
                }),
        }))
    }
    /// Mean level of open water, for the worlds that have some.
    fn sea_level_m(self) -> Option<f64> {
        match self.theme {
            _ if self.globe => Some(SEA_M),
            Theme::Marsh => Some(120.),
            Theme::Ocean | Theme::Alpine | Theme::Meadow => Some(12.),
            _ => None,
        }
    }
    fn recipe(self) -> Result<Definition, String> {
        if self.globe {
            let mut planet = terra(self.seed, crate::descent::atmosphere())?;
            planet.places = home::places()?.to_vec();
            return Ok(planet);
        }
        let (equator_k, pole_k, humidity, east, north, gust_m_s, relief_m, range_m) =
            match self.theme {
                Theme::Alpine => (286., 244., 0.6, 6., 3., 5.3, 3100., 7100.),
                Theme::Dune => (311., 263., 0.12, 14., -4., 8., 1330., 5100.),
                Theme::Ice => (268., 213., 0.82, -9., 4., 6., 2260., 8200.),
                Theme::Meadow => (294., 253., 0.52, 5., 4., 2.8, 1230., 5800.),
                Theme::Badlands => (305., 222., 0.325, -17., 7., 8., 2050., 4700.),
                Theme::Marsh => (297., 256., 0.91, 4., -9., 5., 1350., 7750.),
                Theme::Ocean => (298., 254., 0.68, 11., 5., 7., 1850., 6000.),
            };
        let sea = self.theme == Theme::Ocean;
        let climate = Climate {
            seed: self.seed ^ 0x3f01_8f92,
            equator_k,
            pole_k,
            lapse_k_per_km: if self.theme == Theme::Alpine {
                10.3
            } else {
                6.1
            },
            humidity,
            wind_east_m_s: east,
            wind_north_m_s: north,
            gust_m_s,
            cell_m: 4500.,
            mixing_height_m: 11500.,
        };
        let landform = self.shape(&climate, relief_m)?;
        Ok(Definition {
            version: VERSION,
            seed: self.seed,
            radius_m: RADIUS_M,
            spin_rad_s: crate::pull::Pull::OLDER.spin,
            relief_m,
            range_m,
            sea_fraction: if sea { 1. } else { 0.23 },
            climate,
            air: crate::descent::atmosphere(),
            grades: vec![],
            landform,
            roads: None,
            weather: Some(Systems::temperate(40_000.)),
            medium: None,
            globe: None,
            places: vec![],
            seasons: None,
            veil: None,
            facing: None,
        })
    }

    /// Time of the weather when the flight begins. Whole turns, so the planet
    /// faces the same way as on the first day.
    fn start_us(self) -> i64 {
        i64::from(self.day) * (std::f64::consts::TAU / SPIN_RAD_S * 1e6).round() as i64
    }
    pub fn resolve(self) -> Result<Rc<World>, String> {
        LAST.with(|slot| {
            let known = slot.borrow().iter().position(|w| w.key == self);
            if let Some(k) = known {
                let mut worlds = slot.borrow_mut();
                worlds[..=k].rotate_right(1);
                return Ok(worlds[0].clone());
            }
            if self.port && self.theme == Theme::Ocean {
                return Err("open sea has no graded spaceport".into());
            }
            if self.globe && self.theme == Theme::Ocean {
                return Err("the globe has no world of open sea".into());
            }
            if self.day > 0 && !self.globe || self.day > MOST_DAYS {
                return Err("invalid day of the flight".into());
            }
            if self.port && !self.globe && self.place.is_some() {
                return Err("a spaceport has its own place".into());
            }
            if self.town && (self.port || self.place.is_none()) {
                return Err("a port is seen from another station".into());
            }
            let mut recipe = self.recipe()?;
            let port = self.visible_port(recipe.radius_m)?;
            if self.port && port != Some(self) {
                return Err("no spaceport of this kind stands here".into());
            }
            let (facilities, planet) = match port {
                Some(port) if self.port => {
                    let plan = settlement::Plan::of(port)?;
                    let axis: Vec<_> = (-HALF..=HALF).map(|i| f64::from(i) * CELL_M).collect();
                    let roads = LAID
                        .take()
                        .filter(|(key, _)| *key == port)
                        .map(|(_, roads)| roads);
                    let mut site = settlement::Site::design(&plan, &mut recipe, &axis, roads)?;
                    let planet = recipe.build()?;
                    site.grow(port, &planet)?;
                    let planet = site.with_basins(planet, port)?;
                    let cuts = site.benches(planet.definition().relief_m);
                    (site, excavate(port, planet, cuts)?)
                }
                Some(port) => {
                    // Keep the surveyed benches as well as the graded land.
                    // Contacts stay on the port's chart, never the neighbour's.
                    let planet = port.resolve()?.planet.clone();
                    (settlement::Site::empty(self.theme), planet)
                }
                None => (settlement::Site::empty(self.theme), recipe.build()?),
            };
            let result = self.world(planet, facilities)?;
            let mut worlds = slot.borrow_mut();
            worlds.insert(0, result.clone());
            // The two charts of a crossing, and a port that both may see.
            worlds.truncate(3);
            Ok(result)
        })
    }

    fn world(self, planet: Planet, facilities: settlement::Site) -> Result<Rc<World>, String> {
        let seat = self.place.map(Seat::new).transpose()?;
        let land = if self.theme == Theme::Ocean {
            None
        } else {
            Some(planet.lattice(
                seat.map_or(Vec3::x(), |s| s.up),
                CELL_M,
                self.extent() as u32,
            )?)
        };
        // Away from the coast there is no sea to think of.
        let sea = self
            .sea_level_m()
            .filter(|&mean| land.as_ref().is_none_or(|p| p.height_bounds_m()[0] < mean));
        let sea = if let Some(mean_m) = sea {
            let sea = Sea {
                mean_m,
                gravity_m_s2: 9.81,
                waves: [
                    [29.0_f64, 0.31, 126.2, 4.81],
                    [38.0_f64, 0.41, 86.4, 0.67],
                    [17.0_f64, 0.38, 62.7, 2.25],
                    [53.0_f64, 0.305, 52.3, 5.89],
                    [-7.0_f64, 0.21, 48.9, 2.73],
                    [107.0_f64, 0.28, 39.2, 0.14],
                    [42.0_f64, 0.245, 32.8, 4.26],
                    [-32.0_f64, 0.212, 27.1, 3.19],
                    [83.0_f64, 0.177, 22.7, 1.43],
                    [61.0_f64, 0.119, 18.4, 5.48],
                    [-44.0_f64, 0.101, 14.1, 0.36],
                    [-13.0_f64, 0.079, 11.4, 2.18],
                    [119.0_f64, 0.067, 8.93, 4.08],
                    [8.0_f64, 0.044, 6.73, 5.98],
                    [-63.0_f64, 0.031, 5.31, 3.74],
                    [-25.0_f64, 0.019, 3.37, 1.79],
                ]
                .map(|[angle, amplitude_m, wavelength_m, phase_rad]| {
                    let (south, east) = angle.to_radians().sin_cos();
                    Wave {
                        east,
                        south,
                        amplitude_m: amplitude_m
                            * match self.theme {
                                Theme::Ocean => 1.,
                                Theme::Marsh if !self.globe => 0.14,
                                // Sheltered by the land around it.
                                _ => 0.3,
                            },
                        wavelength_m,
                        phase_rad,
                    }
                })
                .to_vec(),
            };
            sea.validate()?;
            Some(sea)
        } else {
            None
        };
        let result = Rc::new(World {
            memo: RefCell::default(),
            nest: RefCell::default(),
            facilities,
            key: self,
            seat,
            planet,
            land,
            sea,
        });
        Ok(result)
    }
}

fn read(input: &str) -> Result<Rc<World>, String> {
    if input.len() > 160 {
        return Err("invalid planet request".into());
    }
    serde_json::from_str::<WorldKey>(input)
        .map_err(|e| e.to_string())?
        .resolve()
}

use gravity_environment::{
    Air,
    planet::{Surface, Weather},
};
const RELIEF_M: f64 = 0.94;
const SPACING_M: f64 = 0.25;
const APRON_M: f64 = 180.;
fn detail_offsets() -> [i32; 257] {
    std::array::from_fn(|i| {
        let k = i as i32 - 128;
        let n = k.abs();
        k.signum()
            * match n {
                0..=48 => n,
                49..=80 => 48 + (n - 48) * 2,
                81..=100 => 112 + (n - 80) * 4,
                101..=116 => 192 + (n - 100) * 8,
                _ => 320 + (n - 116) * 16,
            }
    })
}

#[derive(Clone, Copy, Serialize)]
pub(crate) struct Sensors {
    #[serde(flatten)]
    pub weather: Weather,
    pub offset_m: [f64; 2],
    pub water: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pool_m: Option<f64>,
    pub obstruction: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub structure_ceiling_m: Option<f64>,
    pub wave_speed_m_s: f64,
    pub speed_m_s: f64,
    pub relative_air_m_s: [f64; 3],
}

pub use stones::{gravel, rocks, stones};

pub(crate) struct Ground {
    pub height: f64,
    pub normal: Vec3,
    pub offset: [f64; 2],
    pub water: bool,
    /// Positive depth from a still inland surface to its bed.
    pub pool_m: Option<f64>,
    pub obstruction: bool,
    pub speed: f64,
}

fn rotate(v: Vec3, a: f64) -> Vec3 {
    let (s, c) = a.sin_cos();
    Vec3::new(c * v.x - s * v.y, s * v.x + c * v.y, v.z)
}

impl World {
    /// A direction or place in the axes of the planet, from those of the chart.
    pub fn on_planet(&self, v: Vec3) -> Vec3 {
        self.seat.map_or(v, |s| s.planet(v))
    }
    /// The same the other way round.
    fn in_chart(&self, v: Vec3) -> Vec3 {
        self.seat.map_or(v, |s| s.chart(v))
    }
    /// Air and weather at an inertial place.
    pub fn observe(&self, r: Vec3, at_us: i64) -> Result<(Air, Weather), String> {
        self.planet.observe(r, at_us + self.key.start_us())
    }
    pub fn limits(&self) -> Result<(f64, f64, f64), String> {
        let mut peak = 0.0_f64;
        let mut slope = 0.0_f64;
        let mut rising = 0.;
        if let Some(p) = &self.land {
            let d = p.relief(SPACING_M, RELIEF_M)?;
            peak = self.facilities.peak().max(d.height_bounds_m()[1]);
            // Known only near a place. The sweep asks for it there.
            slope = 0.;
        }
        if let Some(sea) = &self.sea {
            peak = peak.max(sea.height_bounds_m()?[1]);
            slope = slope.max(1.);
            rising = sea
                .waves
                .iter()
                .map(|w| {
                    w.amplitude_m
                        * (sea.gravity_m_s2 * std::f64::consts::TAU / w.wavelength_m).sqrt()
                })
                .sum();
        }
        Ok((peak, slope, rising))
    }
    /// Conservative test before the sub-metre contact trace. Every point on
    /// the cubic is contained in its Bézier control hull. Bound its rotated
    /// projection, include detail lattice support and the swept roof volumes.
    pub fn clear_segment(&self, start: Vec3, epoch: f64, dt: f64, reach: f64) -> bool {
        let Some(mesh) = &self.land else { return false };
        let d = self.planet.definition();
        let p = self.in_chart(rotate(start, -d.spin_rad_s * epoch));
        let guard = reach + start.norm() * d.spin_rad_s.abs() * dt;
        if p.x <= guard {
            return false;
        }
        let [x, z] = [p.y * d.radius_m / p.x, -p.z * d.radius_m / p.x];
        let span = guard * (d.radius_m + x.abs().max(z.abs())) / (p.x - guard) + SPACING_M + 0.001;
        // High above any possible ground there is no need to look at it.
        let low = start.norm() - reach - d.radius_m;
        let highest = mesh.height_bounds_m()[1] + RELIEF_M;
        if low > highest.max(self.facilities.peak()) && self.sea.is_none() {
            return true;
        }
        let Ok(peak) = mesh.ceiling([x - span, z - span], [x + span, z + span]) else {
            return false;
        };
        if low <= peak + RELIEF_M
            || self
                .sea
                .as_ref()
                .is_some_and(|s| s.height_bounds_m().is_ok_and(|b| low <= b[1]))
        {
            return false;
        }
        self.facilities.roof(x, z, span, span) < low
    }
    /// Survey the whole column for a safe vertical approach. The caller
    /// supplies a radial direction, which can lie far below a viable pad.
    pub fn support(&self, r: Vec3, seconds: f64) -> Result<Ground, String> {
        self.support_for(r, seconds, f64::INFINITY)
    }

    /// Include an overhead span only once the top of the actual hull
    /// reaches its underside. Height and crown are both radial metres.
    pub fn support_for(&self, r: Vec3, seconds: f64, crown: f64) -> Result<Ground, String> {
        self.column(r, seconds, crown, false)
    }

    /// A flight that sweeps every attached part against the buildings
    /// still needs terrain and genuine landing surfaces beneath its feet.
    pub(super) fn support_floor(
        &self,
        r: Vec3,
        seconds: f64,
        crown: f64,
    ) -> Result<Ground, String> {
        self.column(r, seconds, crown, true)
    }

    /// Still pools already have their free surface as the mesh height.
    /// Keep wet grass and thin films load-bearing. The 1.6 metre tidal
    /// margin belongs to the sea, and frozen pools to the solid ground.
    fn pool(&self, height: f64, depth: f64, kelvin: f64, site: Option<u32>) -> Option<f64> {
        (self.key.globe
            && !self.key.port
            && site.is_none()
            && height >= SEA_M + 1.6
            && depth > 0.04
            && kelvin > 273.)
            .then_some(depth.min(1.5))
    }

    fn distant_ground(
        &self,
        normal: Vec3,
        local: Vec3,
        offset: [f64; 2],
    ) -> Result<Ground, String> {
        let s = self.planet.surface(local)?;
        let sea = self.key.sea_level_m().filter(|&level| level > s.height_m);
        let pool_m = self.pool(s.height_m, s.pool_m, s.temperature_k, s.site);
        Ok(Ground {
            height: sea.unwrap_or(s.height_m),
            normal,
            offset,
            water: sea.is_some() || pool_m.is_some(),
            pool_m,
            obstruction: false,
            speed: 0.,
        })
    }

    fn column(
        &self,
        r: Vec3,
        seconds: f64,
        crown: f64,
        floor_only: bool,
    ) -> Result<Ground, String> {
        let d = self.planet.definition();
        let rot = d.spin_rad_s * seconds;
        let body = rotate(r, -rot);
        let local = self.in_chart(body);
        let unit = local.normalize();
        let scale = d.radius_m / local.x.max(1.);
        let offset = [local.y * scale, -local.z * scale];
        let [east, south] = offset;
        // A low trajectory cannot be silently extrapolated over missing
        // terrain triangles. It has to change to a closer station before.
        if local.x <= 0. || east.abs().max(south.abs()) > CELL_M * f64::from(self.key.extent()) {
            if r.norm() < d.radius_m + d.relief_m + 25. {
                return Err("exit from active landing patch below safe handoff altitude".into());
            }
            // A distant survey sees mean water level, not the seabed.
            // Only the close chart needs the phase and slope of each wave.
            return self.distant_ground(r.normalize(), body.normalize(), offset);
        }
        let mut g = Ground {
            height: 0.,
            normal: r.normalize(),
            offset,
            water: false,
            pool_m: None,
            obstruction: false,
            speed: 0.,
        };
        if let Some(land) = &self.land {
            let (hit, depth, kelvin) = land.relief(SPACING_M, RELIEF_M)?.contact_with_pool(body)?;
            g.height = hit.height_m;
            g.normal = rotate(hit.normal, rot);
            g.pool_m = self.pool(g.height, depth, kelvin, hit.site);
            g.water = g.pool_m.is_some();
            // Solid service structures have vertical sides. Classify them
            // separately so a slow collision cannot become a safe landing.
            if self.key.port {
                let altitude = r.norm() - d.radius_m;
                let roof = self
                    .facilities
                    .roof_below(east, south, 0., 0., altitude + crown);
                if roof > g.height {
                    let deck = self.facilities.deck_surface(east, south, roof);
                    if !floor_only || deck && altitude >= roof {
                        g.height = roof;
                        g.obstruction = !deck;
                    }
                }
            }
        }
        if let Some(sea) = &self.sea {
            let hit = sea.sample(east, south, seconds)?;
            if hit.height_m > g.height {
                let x = hit.normal.x / hit.normal.y;
                let z = hit.normal.z / hit.normal.y;
                let tangent = Vec3::new(-(x * east + z * south) / d.radius_m, x, -z);
                let slope = d.radius_m / ((d.radius_m + hit.height_m) * unit.x);
                g.normal = rotate(self.on_planet((unit + tangent * slope).normalize()), rot);
                g.height = hit.height_m;
                g.speed = hit.vertical_m_s;
                g.water = true;
                g.pool_m = None;
            }
        }
        Ok(g)
    }
    pub fn sensors(
        &self,
        r: Vec3,
        velocity: Vec3,
        seconds: f64,
        level: WeatherLevel,
        crown: f64,
    ) -> Result<Sensors, String> {
        let g = self.support_for(r, seconds, crown)?;
        let (air, weather) = level.observe(self, r, (seconds * 1e6).round() as i64)?;
        let deck =
            Vec3::z().cross(&r) * self.planet.definition().spin_rad_s + r.normalize() * g.speed;
        Ok(Sensors {
            weather,
            water: g.water,
            pool_m: g.pool_m,
            obstruction: g.obstruction,
            structure_ceiling_m: self.key.port.then(|| self.facilities.peak()),
            offset_m: g.offset,
            wave_speed_m_s: g.speed,
            speed_m_s: (velocity - deck).norm(),
            relative_air_m_s: (velocity - air.velocity_m_s).into(),
        })
    }
}

impl World {
    /// Ice on the sea around the middle of the chart: its share there, how much
    /// that grows per metre east and south, and how thick it is where the share
    /// is full. Not a number on worlds whose weather alone decides.
    fn pack_ice(&self) -> [f64; 4] {
        let (Some(s), Some(_)) = (&self.seat, self.planet.definition().globe) else {
            return [f64::NAN; 4];
        };
        // As far as one can see from low over the water.
        const REACH_M: f64 = 15_000.;
        let turn = REACH_M / self.planet.definition().radius_m;
        let at = |way: Vec3| self.planet.sea_ice((s.up + way * turn).normalize());
        let [share, thick] = self.planet.sea_ice(s.up);
        let grows = |way: Vec3| (at(way)[0] - at(-way)[0]) / (2. * REACH_M);
        // Beyond the edge the ice in view is as thick as the nearest.
        let near = [s.east, -s.east, s.north, -s.north].map(at);
        let thick = near.iter().fold(thick, |m, v| m.max(v[1]));
        [share, grows(s.east), -grows(s.north), thick]
    }

    /// Volcanoes around the middle of the chart: how crowded they are, their
    /// age there, how much that grows per metre east and south, and how runny
    /// their lava is. Not a number where the land has none.
    fn volcanoes(&self) -> [f64; 5] {
        const REACH_M: f64 = 4_000.;
        let fire = |way: Vec3| self.planet.fire_at(way).ok().filter(|f| f.share > 0.05);
        let Some((s, here)) = self.seat.and_then(|s| Some((s, fire(s.up)?))) else {
            return [f64::NAN; 5];
        };
        let turn = REACH_M / self.planet.definition().radius_m;
        let age = |way: Vec3| fire((s.up + way * turn).normalize()).map_or(here.age, |f| f.age);
        let grows = |way: Vec3| (age(way) - age(-way)) / (2. * REACH_M);
        [
            here.share,
            here.age,
            grows(s.east),
            -grows(s.north),
            here.runny,
        ]
    }
}

fn survey_packet(w: &World, east: &[f64], south: &[f64], cells: usize) -> Vec<u8> {
    // LE header: revision, rows, wave count, cover channels, mean water level,
    // the wind, east and south, the ice on the sea, and the volcanoes. The
    // aligned double arrays precede the two packed float textures, and twelve bytes of soil for
    // each vertex come last.
    let sea = w.sea.as_ref();
    let count = sea.map_or(0, |s| s.waves.len());
    let mut out = Vec::with_capacity(112 + 40 * count + 16 * east.len() + 60 * cells);
    out.extend(
        [5, east.len() as u32, count as u32, 8]
            .into_iter()
            .flat_map(u32::to_le_bytes),
    );
    out.extend(sea.map_or(0., |s| s.mean_m).to_le_bytes());
    let up = w.seat.map_or(Vec3::x(), |s| s.up);
    let [e, n] = w.planet.climate_at(up).map_or([1., 0.], |z| z.wind_m_s);
    out.extend([e, -n].into_iter().flat_map(f64::to_le_bytes));
    out.extend(w.pack_ice().into_iter().flat_map(f64::to_le_bytes));
    out.extend(w.volcanoes().into_iter().flat_map(f64::to_le_bytes));
    if let Some(sea) = sea {
        for v in &sea.waves {
            out.extend(
                [v.east, v.south, v.amplitude_m, v.wavelength_m, v.phase_rad]
                    .into_iter()
                    .flat_map(f64::to_le_bytes),
            );
        }
    }
    out.extend(
        east.iter()
            .chain(south.iter())
            .flat_map(|v| v.to_le_bytes()),
    );
    out.resize(out.len() + 60 * cells, 0);
    out
}

/// Each band writes straight into the three output planes. Keeping the
/// original Surface for every point would cost several MB per worker.
fn put_surface(packet: &mut [u8], cells: usize, k: usize, s: &Surface) {
    let start = packet.len() - 60 * cells;
    let out = &mut packet[start..];
    let mut floats = |at: usize, values: &[f64]| {
        for (slot, v) in out[at..].chunks_exact_mut(4).zip(values) {
            slot.copy_from_slice(&(*v as f32).to_le_bytes());
        }
    };
    floats(16 * k, &[s.height_m, s.moisture, s.rock, s.temperature_k]);
    floats(16 * cells + 32 * k, &s.cover.layers());
    out[48 * cells + 12 * k..][..12].copy_from_slice(&earth(&s.soil));
}

fn encode(w: &World, east: &[f64], south: &[f64], surface: &[Surface]) -> Vec<u8> {
    let mut out = survey_packet(w, east, south, surface.len());
    for (k, s) in surface.iter().enumerate() {
        put_surface(&mut out, surface.len(), k, s);
    }
    out
}
/// Static plan in the same chart as the landscape. One upload per site.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn site_plan(input: &str) -> Result<String, String> {
    let w = read(input)?;
    serde_json::to_string(&w.facilities).map_err(|e| e.to_string())
}

/// The same graded roads and land parcels, without a second city transfer
/// when the pilot first descends into range of loose rocks.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn rubble_plan(input: &str) -> Result<String, String> {
    read(input)?.facilities.rubble_plan()
}

fn excavate(key: WorldKey, planet: Planet, cuts: Vec<[i32; 7]>) -> Result<Planet, String> {
    let metres = |v: i32| f64::from(v) / 10.;
    let rows = cuts.into_iter().map(|[x, z, u, v, turn, lo, hi]| Bench {
        centre_m: [metres(x), metres(z)],
        half_extent_m: [metres(u), metres(v)],
        yaw_rad: f64::from(turn) / 1e6,
        levels_m: [metres(lo), metres(hi)],
    });
    planet.with_benches(key.up()?, rows)
}

/// One immutable drawing recipe per flight. The definition contains the
/// final grading of the ground, so no landscape thread has to lay out a
/// city, sample sites, or allocate hundreds of thousands of collision boxes.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn terrain_plan(input: &str) -> Result<String, String> {
    let w = read(input)?;
    let d = w.planet.definition();
    serde_json::to_string(&(w.key, d, w.facilities.benches(d.relief_m))).map_err(|e| e.to_string())
}

#[wasm_bindgen::prelude::wasm_bindgen]
pub fn lay_terrain(input: &str, plan: &str) -> Result<(), String> {
    if input.len() > 128 || plan.len() > 12 * 1024 * 1024 {
        return Err("invalid terrain plan".into());
    }
    let key: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let (source, d, cuts): (WorldKey, Definition, Vec<[i32; 7]>) =
        serde_json::from_str(plan).map_err(|e| e.to_string())?;
    if key != source
        || !key.port
        || key.theme == Theme::Ocean
        || d.seed != key.seed
        || d.globe.is_some() != key.globe
        || key.visible_port(d.radius_m)? != Some(key)
    {
        return Err("terrain plan belongs to another site".into());
    }
    let port = key.world(
        excavate(key, d.build()?, cuts)?,
        settlement::Site::empty(key.theme),
    )?;
    SURVEY.set(Some(DrawingSurvey {
        port,
        stations: Vec::new(),
    }));
    Ok(())
}

/// Only terrain drawing jobs use this cache. Simulation and radar obstacle
/// queries always resolve the complete site, even in the same WASM instance.
fn drawing(input: &str) -> Result<Rc<World>, String> {
    if input.len() > 128 {
        return Err("invalid planet request".into());
    }
    let key: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if let Some(w) = SURVEY.with_borrow_mut(|slot| match slot {
        Some(survey) => survey.chart(key),
        None => Ok(None),
    })? {
        return Ok(w);
    }
    key.resolve()
}

/// Highest contact surface under each part of a proposed air start. Rows
/// give east, south, two half spans and the top of the part above sea level,
/// in metres. A part underneath a bridge need not be raised to the road.
/// Negative infinity means the part has only terrain beneath it.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn launch_roofs(input: &str, footprints: &[f64]) -> Result<Vec<f64>, String> {
    let (parts, tail) = footprints.as_chunks::<5>();
    if !tail.is_empty() || parts.len() > 2048 || input.len() > 160 {
        return Err("invalid launch footprints".into());
    }
    let key: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let edge = CELL_M * f64::from(key.extent());
    if !key.port
        || !parts.iter().all(|&[x, z, dx, dz, top]| {
            x.abs() <= edge
                && z.abs() <= edge
                && (0. ..=128.).contains(&dx)
                && (0. ..=128.).contains(&dz)
                && top.is_finite()
        })
    {
        return Err("launch footprint outside port".into());
    }
    let w = key.resolve()?;
    Ok(parts
        .iter()
        .map(|&[x, z, dx, dz, top]| w.facilities.roof_below(x, z, dx, dz, top))
        .collect())
}

/// The road plan of a port as numbers, for `lay_roads` in another thread.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn planned_roads(input: &str) -> Result<Vec<f64>, String> {
    let w = read(input)?;
    Ok(w.facilities
        .roads()
        .iter()
        .flat_map(roads::Section::pack)
        .collect())
}

/// Use what `planned_roads` gave for the same world instead of planning again,
/// which takes about a second. Call it before anything else about the world.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn lay_roads(input: &str, plan: &[f64]) -> Result<(), String> {
    if input.len() > 160 {
        return Err("invalid planet request".into());
    }
    let key: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let (roads, rest) = plan.as_chunks::<{ roads::Section::NUMBERS }>();
    if !rest.is_empty() || plan.iter().any(|v| !v.is_finite()) {
        return Err("invalid road plan".into());
    }
    let roads = roads.iter().map(roads::Section::unpack).collect();
    LAID.set(Some((key, roads)));
    Ok(())
}

/// The roads of a port on land that the caller describes, for studies and
/// tests of the planner: parcels as [x, z, half x, half z], and heights in rows
/// on one axis for east and south. Returns the `roads` of a site plan.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn road_plan(input: &str, axis: &[f64], heights: &[f32]) -> Result<String, String> {
    #[derive(Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Request {
        theme: Theme,
        parcels: Vec<[f64; 4]>,
    }
    let q: Request = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let n = axis.len();
    if !(2..=1024).contains(&n)
        || heights.len() != n * n
        || q.parcels.len() > 128
        || axis.windows(2).any(|p| p[0].is_nan() || p[1] <= p[0])
        || q.parcels.iter().flatten().any(|v| !v.is_finite())
    {
        return Err("invalid road survey".into());
    }
    let parcels: Vec<_> = q
        .parcels
        .iter()
        .map(|&[x, z, w, d]| roads::Parcel {
            x,
            z,
            half: [w, d],
            stop: Some([x, z]),
        })
        .collect();
    let find = |v: f64| {
        let i = axis.partition_point(|&a| a <= v).clamp(1, n - 1) - 1;
        (i, ((v - axis[i]) / (axis[i + 1] - axis[i])).clamp(0., 1.))
    };
    let plan = roads::plan(q.theme, &parcels, &[], None, None, |x, z, _| {
        let ((i, u), (j, v)) = (find(x), find(z));
        let h = |i: usize, j: usize| f64::from(heights[j * n + i]);
        if u + v <= 1. {
            h(i, j) * (1. - u - v) + h(i + 1, j) * u + h(i, j + 1) * v
        } else {
            h(i + 1, j + 1) * (u + v - 1.) + h(i, j + 1) * (1. - u) + h(i + 1, j) * (1. - v)
        }
    });
    serde_json::to_string(&plan).map_err(|e| e.to_string())
}

/// Lattice address of the middle of a survey, `at` metres east and south of the
/// site. It lies on a vertex, inside the landing patch.
fn middle(at: [f64; 2], extent: i32) -> Result<[i32; 2], String> {
    let [x, z] = at.map(|v| v / CELL_M);
    let fits = |v: f64| v.abs() <= f64::from(extent) && v == v.trunc();
    if !fits(x) || !fits(z) {
        return Err("invalid survey centre".into());
    }
    Ok([x as i32, z as i32])
}

fn unit(v: f64) -> u8 {
    // WASM otherwise calls the general round routine for every soil byte.
    // After clamping the rounded endpoints, subtracting the integer part
    // is exact. Adding 0.5 before truncation can round a near-tie up.
    let x = v * 255.;
    if x >= 254.5 {
        return 255;
    }
    if x < 0.5 {
        return 0;
    }
    let low = x as u8;
    low + u8::from(x - f64::from(low) >= 0.5)
}

/// What the ground is made of: rust red iron, paleness, grain and depth of soil,
/// then dried clay, glacier ice, blown sand and the yearly mean above 200 K, then
/// young lava, how blocky it is, loose cinders and warm ground.
fn earth(s: &Soil) -> [u8; 12] {
    let yearly = (s.yearly_k - 200.) / 127.5;
    [
        s.iron, s.pale, s.grain, s.depth, s.pan, s.ice, s.sand, yearly, s.lava, s.rough, s.ash,
        s.heat,
    ]
    .map(unit)
}

/// Still water from half a metre below the ground, 0, to 1.5 m above it, 255.
fn pool(s: &Surface) -> u8 {
    depth(s.pool_m)
}
fn depth(metres: f64) -> u8 {
    unit((metres + 0.5) / 2.)
}

/// What plants ask of the ground.
fn growth(s: &Surface) -> [u8; 24] {
    let mut out = [0; 24];
    out[0] = unit(s.moisture);
    out[1] = unit(s.rock);
    out[2] = unit((s.temperature_k - 200.) / 127.5);
    out[3] = pool(s);
    out[4..12].copy_from_slice(&s.cover.layers().map(unit));
    out[12..].copy_from_slice(&earth(&s.soil));
    out
}

/// Heights of every `stride`-th lattice vertex, `half` strides to each side of
/// a place `at` metres east and south of the site, in rows `from..to`. Plants and
/// rocks stand on it. Behind the heights (f32) come 27 bytes for each vertex:
/// moisture, bare rock, temperature above 200 K, still water, eight covers and twelve of
/// `earth`, as in a tile, then the still water half a stride to the east, to the south and
/// to both, since a creek is narrower than a stride. The coarse survey is too wide away from
/// the site to say what grows.
pub fn seat(
    input: &str,
    stride: u32,
    half: u32,
    from: u32,
    to: u32,
    at: [f64; 2],
) -> Result<Vec<u8>, String> {
    plant(input, stride, half, from, to, at, false)
}

fn plant(
    input: &str,
    stride: u32,
    half: u32,
    from: u32,
    to: u32,
    at: [f64; 2],
    drawing_rows: bool,
) -> Result<Vec<u8>, String> {
    if !(1..=16).contains(&stride) || !(1..=320).contains(&half) || from >= to || to > 2 * half + 1
    {
        return Err("invalid ground grid".into());
    }
    let w = drawing(input)?;
    let land = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let [x, z] = middle(at, w.key.extent())?;
    let (half, step) = (half as i32, stride as i32);
    let mut memo = w.memo.borrow_mut();
    let width = 2 * half as usize + 1;
    let height = (to - from) as usize;
    let count = width * height;
    let extra = if drawing_rows {
        field::EXTRA * count
    } else {
        0
    };
    let mut out = vec![0; 31 * count + extra];
    let (heights, rest) = out.split_at_mut(4 * count);
    let (ground, edges) = rest.split_at_mut(27 * count);
    field::blocks(width, height, |k, i, j| {
        let x = x + (i as i32 - half) * step;
        let z = z + (j as i32 + from as i32 - half) * step;
        let s = land
            .vertex(&mut memo, x, z, stride)
            .ok_or("no even lattice")?;
        heights[4 * k..][..4].copy_from_slice(&(s.height_m as f32).to_le_bytes());
        let row = &mut ground[27 * k..][..27];
        row[..24].copy_from_slice(&growth(&s));
        if drawing_rows {
            field::record(&mut edges[field::EXTRA * k..][..field::EXTRA], &s);
        }
        let own = pool(&s);
        let mut between = [own; 3];
        // Dry land has no creeks. In a swamp the depth beside a vertex differs
        // by its own relief alone, and that is quick to work out.
        if own > 0 && step % 2 == 0 {
            let half = step / 2;
            let mire = |a, b, stride| land.mire(x + a, z + b, stride).ok_or("no even lattice");
            let level = s.pool_m + mire(0, 0, stride)?;
            for (to, [a, b]) in between.iter_mut().zip([[half, 0], [0, half], [half, half]]) {
                *to = depth(level - mire(a, b, stride / 2)?);
            }
        }
        row[24..].copy_from_slice(&between);
        Ok(())
    })?;
    Ok(out)
}

/// Lattice addresses of the coarse survey of the whole patch: every vertex
/// near the site, then ever fewer.
fn overview() -> Vec<i32> {
    const REACH: i32 = 176;
    const EVEN: i32 = 40;
    let grow = f64::from(HALF - REACH) / f64::from(REACH - EVEN).powi(3);
    (-REACH..=REACH)
        .map(|i| {
            let far = f64::from((i.abs() - EVEN).max(0));
            i + i.signum() * (grow * far * far * far).round() as i32
        })
        .collect()
}

// The widest gap to a neighbour tells what this place can show.
// The interpolated ground in a transport plan must use the same spacing
// as the terrain viewed from the cockpit, including at the patch edges.
fn separation(steps: &[i32], k: usize) -> u32 {
    let to = |a: usize, b: usize| steps[b] - steps[a];
    to(k.saturating_sub(1), k).max(to(k, (k + 1).min(steps.len() - 1))) as u32
}

/// A site-centred survey for support and clearance queries. Skip climate,
/// vegetation and soil while retaining both of the drawn grids. The first
/// float is the width n of the coarse map. Then n coordinates in metres,
/// n*n elevations, then (2*half+1)^2 elevations at the requested stride.
/// Like landscape and ground_seat the rows run from north to south.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn survey_heights(input: &str, stride: u32, half: u32) -> Result<Vec<f32>, String> {
    if !(1..=16).contains(&stride) || !(1..=320).contains(&half) {
        return Err("invalid ground grid".into());
    }
    let w = drawing(input)?;
    height_grids(&w, &overview(), stride, half as i32)
}

fn height_grids(w: &World, steps: &[i32], stride: u32, half: i32) -> Result<Vec<f32>, String> {
    let land = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let mut memo = w.memo.borrow_mut();
    let mut ask = |x, z, gap| {
        land.vertex_height(&mut memo, x, z, gap)
            .map(|h| h as f32)
            .ok_or("no even lattice")
    };
    let n = steps.len();
    let mut grid = Vec::with_capacity(1 + n + n * n + (2 * half as usize + 1).pow(2));
    grid.push(n as f32);
    grid.extend(steps.iter().map(|&x| (f64::from(x) * CELL_M) as f32));
    for (j, &z) in steps.iter().enumerate() {
        let across = separation(steps, j);
        for (i, &x) in steps.iter().enumerate() {
            grid.push(ask(x, z, across.max(separation(steps, i)))?);
        }
    }
    for j in -half..=half {
        for i in -half..=half {
            grid.push(ask(i * stride as i32, j * stride as i32, stride)?);
        }
    }
    Ok(grid)
}

/// Quads along one side of a drawn tile.
const TILE: i32 = 64;
/// One drawn tile: the lattice vertices at a stride of 2^level, with normals
/// from the same vertices and one ring around them. Little endian: vertex
/// count, lowest and highest ground, then per channel for all vertices height
/// (f32), normal x and z with crest and skylight (4 x i8), eight covers
/// (8 x u8), moisture, bare rock, temperature above 200 K, site (4 x u8), share
/// of the range's height, scarp face, fallen rock, still water (4 x u8), and `earth`
/// (12 x u8).
pub fn tile(input: &str, level: i32, x: i32, z: i32) -> Result<Vec<u8>, String> {
    drawn_tile(input, level, x, z, None)
}

fn drawn_tile(
    input: &str,
    level: i32,
    x: i32,
    z: i32,
    field: Option<field::Rows<'_>>,
) -> Result<Vec<u8>, String> {
    let w = drawing(input)?;
    let top = i32::from(w.key.terrain_top());
    if !(-2..=top).contains(&level) {
        return Err("invalid ground tile".into());
    }
    let edge = 1_i32 << (top - level);
    let side = -edge..edge;
    if !side.contains(&x) || !side.contains(&z) {
        return Err("invalid ground tile".into());
    }
    let land = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let row = (TILE + 3) as usize;
    let span = CELL_M * 2_f64.powi(level);
    let samples = if level < 0 {
        // Subsample the actual 25 cm landing surface at 4 m and 2 m.
        // Keep its wavelengths and phases, including the one-vertex rim
        // used to compute the same normal on both sides of a tile seam.
        let half = TILE / 2 + 1;
        let step = (span / SPACING_M) as i32;
        let offsets: Vec<_> = (-half..=half).map(|i| i * step).collect();
        let center = [x, z].map(|i| f64::from(i * TILE + TILE / 2) * span);
        land.relief(SPACING_M, RELIEF_M)?
            .window_at(center, &offsets)?
            .samples
            .iter()
            .map(field::Knot::of)
            .collect()
    } else {
        let stride = 1_i32 << level;
        let mut samples = Vec::with_capacity(row * row);
        samples.resize_with(row * row, field::Knot::default);
        let mut memo = w.memo.borrow_mut();
        let at = |tile: i32, i: usize| (tile * TILE + i as i32 - 1) * stride;
        field::blocks(row, row, |k, i, j| {
            samples[k] = match field.as_ref().and_then(|r| r.knot(k)) {
                Some(s) => s,
                None => field::Knot::of(
                    &land
                        .vertex(&mut memo, at(x, i), at(z, j), stride as u32)
                        .ok_or("no even lattice")?,
                ),
            };
            Ok(())
        })?;
        samples
    };
    let count = ((TILE + 1) * (TILE + 1)) as usize;
    let mut out = Vec::with_capacity(12 + count * 36);
    let inner =
        || (1..=TILE as usize + 1).flat_map(|j| (1..=TILE as usize + 1).map(move |i| j * row + i));
    let (mut low, mut high) = (f64::INFINITY, 0.0_f64);
    for k in inner() {
        low = low.min(samples[k].height_m);
        high = high.max(samples[k].height_m);
    }
    out.extend((count as u32).to_le_bytes());
    out.extend((low as f32).to_le_bytes());
    out.extend((high as f32).to_le_bytes());
    for k in inner() {
        out.extend((samples[k].height_m as f32).to_le_bytes());
    }
    for k in inner() {
        let h = |k: usize| samples[k].height_m;
        let gx = (h(k + 1) - h(k - 1)) / (2. * span);
        let gz = (h(k + row) - h(k - row)) / (2. * span);
        let bend = (h(k + 1) + h(k - 1) + h(k + row) + h(k - row) - 4. * h(k)) / span;
        let up = 1. / (1. + gx * gx + gz * gz).sqrt();
        out.extend([-gx * up, -gz * up, -bend].map(field::signed));
        out.push(samples[k].crest);
    }
    for k in inner() {
        out.extend_from_slice(&samples[k].growth[4..12]);
    }
    for k in inner() {
        let s = &samples[k];
        out.extend_from_slice(&s.growth[..3]);
        out.push(s.site);
    }
    for k in inner() {
        let s = &samples[k];
        out.extend(s.shape);
        out.push(s.growth[3]);
    }
    for k in inner() {
        out.extend_from_slice(&samples[k].growth[12..]);
    }
    Ok(out)
}

/// Some rows of the coarse survey, behind the header and axes of all of it.
fn band(
    w: &World,
    land: &Patch,
    rows: std::ops::Range<usize>,
    at: [f64; 2],
) -> Result<Vec<u8>, String> {
    let [x, z] = middle(at, w.key.extent())?;
    let steps = overview();
    let axis = |from: i32| -> Vec<_> {
        let line = steps.iter().map(|&i| f64::from(from + i) * CELL_M);
        line.collect()
    };
    let count = steps.len() * rows.len();
    let mut out = survey_packet(w, &axis(x), &axis(z), count);
    let gaps: Vec<_> = (0..steps.len()).map(|i| separation(&steps, i)).collect();
    let mut memo = w.memo.borrow_mut();
    field::blocks(steps.len(), rows.len(), |k, i, j| {
        let j = j + rows.start;
        let gap = gaps[i].max(gaps[j]);
        let s = land
            .vertex(&mut memo, x + steps[i], z + steps[j], gap)
            .ok_or("no even lattice")?;
        put_surface(&mut out, count, k, &s);
        Ok(())
    })?;
    Ok(out)
}

/// Share `part` of `parts` of the coarse survey, so that several workers can
/// make it together. Together the shares hold what `landscape` sends for a survey
/// around the site. This one may lie around another place.
pub fn share(input: &str, part: u32, parts: u32, at: [f64; 2]) -> Result<Vec<u8>, String> {
    if !(1..=64).contains(&parts) || part >= parts {
        return Err("invalid survey share".into());
    }
    let w = drawing(input)?;
    let land = w.land.as_ref().ok_or("no ground mesh at sea")?;
    let rows = overview().len();
    let edge = |k: u32| rows * k as usize / parts as usize;
    band(&w, land, edge(part)..edge(part + 1), at)
}

/// Radar overview only. Match the gnomonic landing chart, sampling the
/// planet recipe on a coarser grid out to the long-range instrument limit.
/// These observations have no authority over support or touchdown.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn regional_scan(input: &str) -> Result<Vec<u8>, String> {
    let w = drawing(input)?;
    let radius = w.planet.definition().radius_m;
    let axis: Vec<f64> = (-96..=96)
        .map(|i| {
            let t = f64::from(i) / 96.;
            t * (80000. + 456000. * t * t)
        })
        .collect();
    // Each sample leaves out what the ones beside it are too far away to show.
    let gap = |v: f64| {
        let t = (v.abs() / 80000.).min(1.);
        (80000. + 1368000. * t * t) / 96.
    };
    let mut memo = Memo::default();
    let mut samples = Vec::with_capacity(axis.len() * axis.len());
    for &south in &axis {
        for &east in &axis {
            let ray = Vec3::new(radius, east, -south).normalize();
            let spacing = gap(east).max(gap(south));
            samples.push(w.planet.view(w.on_planet(ray), spacing, &mut memo)?);
        }
    }
    Ok(encode(&w, &axis, &axis, &samples))
}

pub fn landscape(input: &str, detail: bool, east: f64, south: f64) -> Result<Vec<u8>, String> {
    if !east.is_finite() || !south.is_finite() {
        return Err("invalid surface origin".into());
    }
    let w = drawing(input)?;
    if let Some(land) = &w.land {
        if detail {
            close::draw(&w, land, [east, south])
        } else {
            band(&w, land, 0..overview().len(), [0.; 2])
        }
    } else if detail {
        Err("no ground mesh at sea".into())
    } else {
        Ok(encode(&w, &[], &[], &[]))
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Outlook {
    world: WorldKey,
    #[serde(default)]
    weather: WeatherLevel,
    /// Inertial position, as in a flight state.
    position_m: [f64; 3],
    time_s: f64,
    reach_m: f64,
    /// Lightning is listed from `time_s` for this long, up to a minute.
    #[serde(default)]
    span_s: f64,
    /// Clear sunlight on level ground. It dries wet ground.
    #[serde(default)]
    sun_w_m2: f64,
}

#[derive(Serialize)]
struct Nearby {
    #[serde(flatten)]
    storm: Storm,
    /// Centre in the landing chart, east and south, as `offset_m` of a flight.
    center_m: [f64; 2],
}

#[derive(Serialize)]
struct Flash {
    /// Seconds after `time_s`.
    after_s: f64,
    center_m: [f64; 2],
    base_m: f64,
    strength: f64,
}

/// Storms around a craft, the next lightning, and what the weather has left on
/// the ground below. For drawing and forecasts. Flight does not read it.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn outlook(input: &str) -> Result<String, String> {
    if input.len() > 1024 {
        return Err("oversize outlook request".into());
    }
    let q: Outlook = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if !(0. ..=1e12).contains(&q.time_s) || !(0. ..=60.).contains(&q.span_s) {
        return Err("outlook time outside limits".into());
    }
    q.weather.check(Some(q.world))?;
    let w = q.world.resolve()?;
    let d = w.planet.definition();
    let body = rotate(q.position_m.into(), -q.time_s * d.spin_rad_s)
        .try_normalize(1.)
        .ok_or("invalid outlook position")?;
    let t = (q.time_s * 1e6).round() as i64 + q.world.start_us();
    let center_m = |v: [f64; 3]| {
        let v = w.in_chart(v.into());
        [v.y, -v.z].map(|n| n * d.radius_m / v.x.max(1e-3))
    };
    let activity = q.weather.activity();
    let storms: Vec<_> = w
        .planet
        .storms(body, q.reach_m, t)?
        .into_iter()
        .filter(|_| activity > 0.)
        .map(|mut storm| {
            storm.severity *= activity;
            Nearby {
                center_m: center_m(storm.direction),
                storm,
            }
        })
        .collect();
    let lightning: Vec<_> = w
        .planet
        .lightning(body, q.reach_m, t, t + (q.span_s * 1e6) as i64)?
        .into_iter()
        .filter(|_| activity > 0.)
        .map(|s| Flash {
            after_s: (s.at_us - t) as f64 * 1e-6,
            center_m: center_m(s.direction),
            base_m: s.base_m,
            strength: s.strength * activity,
        })
        .collect();
    let ground = q.weather.ground(&w.planet, body, t, q.sun_w_m2)?;
    serde_json::to_string(&serde_json::json!({
        "storms": storms,
        "lightning": lightning,
        "ground": ground,
    }))
    .map_err(|e| e.to_string())
}

thread_local! {
    static SOUGHT: RefCell<Option<haven::Seek>> = const { RefCell::new(None) };
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Course {
    world: WorldKey,
    /// Inertial, as in a flight state.
    position_m: [f64; 3],
    velocity_m_s: [f64; 3],
    time_s: f64,
    /// How far to look ahead, up to ten seconds.
    ahead_s: f64,
}

/// Half the width of the ground that a step of flight looks at.
const BESIDE_M: f64 = 40.;

/// Works out one more part of the ground on the way of a craft, which takes as
/// long as a few steps. A step that comes there later need not wait for it, and
/// gives the same result as without. False once the ground ahead is known.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn ground_ahead(input: &str) -> Result<bool, String> {
    if input.len() > 512 {
        return Err("oversize course".into());
    }
    let q: Course = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if !(0. ..=1e12).contains(&q.time_s) || !(0. ..=10.).contains(&q.ahead_s) {
        return Err("course outside limits".into());
    }
    let w = q.world.resolve()?;
    let Some(land) = &w.land else {
        return Ok(false);
    };
    let spin = w.planet.definition().spin_rad_s;
    let below = |after: f64| {
        let r = Vec3::from(q.position_m) + Vec3::from(q.velocity_m_s) * after;
        land.offset(rotate(r, -spin * (q.time_s + after)).try_normalize(1.)?)
    };
    Ok(match (below(0.), below(q.ahead_s)) {
        (Some(a), Some(b)) => land.prepare(a, b, BESIDE_M),
        _ => false,
    })
}

/// Begins a search for the nearest level, dry and open ground around a place of
/// the landing chart. It replaces the one before. `trees` holds east, south,
/// crown radius and height of the top for each tree near it.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn seek_haven(input: &str, trees: &[f32]) -> Result<(), String> {
    if input.len() > 512 {
        return Err("oversize landing request".into());
    }
    let q: haven::Search = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let numbers = [q.offset_m[0], q.offset_m[1], q.altitude_m];
    if !numbers.iter().all(|v| v.is_finite())
        || !(0. ..=2000.).contains(&q.reach_m)
        || !trees.len().is_multiple_of(4)
        || !trees.iter().all(|v| v.is_finite())
    {
        return Err("landing request outside limits".into());
    }
    SOUGHT.set(Some(haven::Seek::new(q, haven::Trees::new(trees))?));
    Ok(())
}

/// Tries up to `places` more places. Nothing comes back while the search goes
/// on. Its answer is the place, with the altitude to cross to it, or `null` if
/// there is none in reach.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn haven(places: u32) -> Result<Option<String>, String> {
    SOUGHT.with_borrow_mut(|slot| {
        let seek = slot.as_mut().ok_or("no landing search")?;
        let Some(found) = seek.advance(places) else {
            return Ok(None);
        };
        *slot = None;
        serde_json::to_string(&found)
            .map(Some)
            .map_err(|e| e.to_string())
    })
}

/// Changes whenever the worker discards registered collision rocks. A
/// cached square is only usable while its keys belong to this registry.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn solid_rock_epoch() -> u32 {
    solid::rock_epoch()
}

/// Loose rocks that a ship can run into, with their middle in a square of the
/// landing chart `side` metres wide from its low corner: low and high half of
/// the key, east, south and width of each.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn solid_rocks(world: &str, east: f64, south: f64, side: f64) -> Result<Vec<f64>, String> {
    let key: WorldKey = serde_json::from_str(world).map_err(|e| e.to_string())?;
    if ![east, south].iter().all(|v| v.is_finite()) || !(0. ..=128.).contains(&side) {
        return Err("rocks outside limits".into());
    }
    solid::rocks(key, [east, south], side)
}

/// What a step of flight runs into among the rocks and trunks near the ship.
/// Nothing comes back for a free way.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn bump(input: &str) -> Result<Option<String>, String> {
    solid::bump(input)
}

/// As for bump, with the ordered trunk coordinates separate from the step.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn bump_nearby(input: &str, trunks: &[f64]) -> Result<Option<String>, String> {
    solid::bump_nearby(input, trunks)
}

/// Rows of the chart of the whole planet, `aloft::SAMPLE` bytes a sample.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn planet_rows(world: &str, width: u32, from: u32, end: u32) -> Result<Vec<u8>, String> {
    aloft::whole(world, width, from, end)
}
/// Rows of the chart of another body in the sky, from its file in `worlds`.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn body_rows(name: &str, width: u32, from: u32, end: u32) -> Result<Vec<u8>, String> {
    body::rows(name, width, [from, end])
}
/// One tile of the planet from above, `aloft::TILE` samples to a side.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn planet_tile(world: &str, face: u32, level: u32, x: i32, y: i32) -> Result<Vec<u8>, String> {
    aloft::tile(world, [face, level], [x, y])
}
/// Weather of the whole planet at a time, for rows of a chart: four bytes a
/// sample, how much is under cloud, how heaped it is, high ice, and a full one.
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn planet_sky(
    world: &str,
    width: u32,
    from: u32,
    end: u32,
    seconds: f64,
) -> Result<Vec<u8>, String> {
    aloft::sky(world, width, [from, end], seconds)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    #[test]
    fn terrain_bytes_match_rounded_saturation_at_every_boundary() {
        let check = |v: f64| assert_eq!(unit(v), (v * 255.).round().clamp(0., 255.) as u8, "{v:?}");
        for i in 0..=255 {
            for level in [f64::from(i), f64::from(i) + 0.5] {
                let v = level / 255.;
                for x in [v.next_down(), v, v.next_up()] {
                    check(x);
                }
            }
        }
        for v in [-1., -0., 2., f64::INFINITY, f64::NEG_INFINITY, f64::NAN] {
            check(v);
        }
    }

    #[test]
    fn streamed_contact_packets_match_the_complete_landing_surface() {
        let key = json!({"theme":"badlands","seed":39,"port":false}).to_string();
        let w = drawing(&key).unwrap();
        let surface = w
            .land
            .as_ref()
            .unwrap()
            .relief(SPACING_M, RELIEF_M)
            .unwrap();
        let edge = f64::from(w.key.extent()) * CELL_M - 128.;
        for (east, south) in [
            (0., 0.),
            (-122., 30.5),
            (133.25, -197.),
            (edge, -edge),
            (-edge, edge),
        ] {
            let snapped = [east, south].map(|v: f64| (v / 4.).round() * 4.);
            let grid = surface.window_at(snapped, &detail_offsets()).unwrap();
            let old = encode(&w, &grid.east_m, &grid.south_m, &grid.samples);
            let streamed = landscape(&key, true, east, south).unwrap();
            assert!(old == streamed, "contact bytes at {east}, {south}");
        }
        assert!(landscape(&key, true, edge + 4., 0.).is_err());
    }

    #[test]
    fn drawing_survey_follows_stations_and_replaces_their_cuts() {
        LAST.take();
        let port = WorldKey {
            theme: Theme::Badlands,
            seed: 39,
            port: true,
            town: false,
            place: None,
            globe: false,
            day: 0,
        };
        let station = |lon| WorldKey {
            port: false,
            town: true,
            place: Some([0, lon]),
            ..port
        };
        let input = |key: WorldKey| serde_json::to_string(&key).unwrap();
        // One bench suffices to distinguish two surveys of the same world.
        // Don't run the city generator to test the drawing cache.
        let mut d = port.recipe().unwrap();
        d.grades.clear();
        d.landform = None;
        let plan = |level: i32| {
            let cuts = [[0, 0, 800, 800, 0, level, level]];
            serde_json::to_string(&(port, &d, cuts)).unwrap()
        };
        let height = |w: &World| {
            w.planet
                .view(Vec3::x(), CELL_M, &mut Memo::default())
                .unwrap()
                .height_m
        };
        let visit = |lon| drawing(&input(station(lon))).unwrap();
        lay_terrain(&input(port), &plan(1730)).unwrap();
        let home = drawing(&input(port)).unwrap();
        let a = visit(90_000);
        assert_eq!(height(&home), 173.);
        // The light transport survey shares the contact lattice and the
        // coarse spacing of the actual terrain. Cover the grade and its rim.
        let steps = [-24, -9, -8, 0, 7, 21];
        let grid = height_grids(&home, &steps, 2, 4).unwrap();
        assert_eq!(&grid[..7], &[6., -192., -72., -64., 0., 56., 168.]);
        let mut expected = Vec::new();
        let land = home.land.as_ref().unwrap();
        let mut memo = Memo::default();
        for (z, dz) in steps.into_iter().zip([15, 15, 8, 8, 14, 14]) {
            for (x, dx) in steps.into_iter().zip([15, 15, 8, 8, 14, 14]) {
                expected.push(land.vertex(&mut memo, x, z, dx.max(dz)).unwrap().height_m as f32);
            }
        }
        assert_eq!(&grid[7..43], expected);
        let seats = seat(&input(port), 2, 4, 0, 9, [0.; 2]).unwrap();
        assert_eq!(seats.len(), 81 * (4 + 27));
        assert_eq!(grid.len(), 43 + 81);
        for (k, h) in grid[43..].iter().enumerate() {
            assert_eq!(&seats[k * 4..k * 4 + 4], &h.to_le_bytes());
        }
        assert!(survey_heights(&input(port), 0, 2).is_err());
        assert!(survey_heights(&input(port), 2, 321).is_err());
        assert_eq!(height(&a), height(&home));
        assert_eq!(a.key, station(90_000));
        assert_ne!(
            a.land.as_ref().unwrap().direction(0., 0.).unwrap(),
            home.land.as_ref().unwrap().direction(0., 0.).unwrap()
        );
        let b = visit(100_000);
        assert!(Rc::ptr_eq(&a, &visit(90_000)));
        let _c = visit(110_000);
        assert!(Rc::ptr_eq(&a, &visit(90_000)));
        assert!(!Rc::ptr_eq(&b, &visit(100_000)));
        assert!(Rc::ptr_eq(&home, &drawing(&input(port)).unwrap()));

        let other = WorldKey { seed: 40, ..port };
        assert!(lay_terrain(&input(other), &plan(2710)).is_err());
        assert!(Rc::ptr_eq(&a, &visit(90_000)));
        lay_terrain(&input(port), &plan(2710)).unwrap();
        let fresh = visit(90_000);
        assert!(!Rc::ptr_eq(&a, &fresh));
        assert_eq!(height(&fresh), 271.);
        assert_eq!(height(&a), 173.);
        assert!(LAST.with_borrow(Vec::is_empty));
        SURVEY.take();
    }

    #[test]
    fn drawing_survey_matches_only_valid_charts_of_its_own_port() {
        let town = WorldKey {
            theme: Theme::Ice,
            seed: 50,
            port: false,
            town: true,
            place: Some([0, 90_000]),
            globe: false,
            day: 0,
        };
        let key = town.visible_port(RADIUS_M).unwrap().unwrap();
        let planet = key.recipe().unwrap().build().unwrap();
        let port = key
            .world(planet, settlement::Site::empty(key.theme))
            .unwrap();
        let mut survey = DrawingSurvey {
            port,
            stations: Vec::new(),
        };
        for other in [
            WorldKey { seed: 51, ..town },
            WorldKey {
                theme: Theme::Alpine,
                ..town
            },
            WorldKey {
                town: false,
                ..town
            },
            WorldKey { port: true, ..town },
            WorldKey {
                globe: true,
                ..town
            },
            WorldKey {
                place: None,
                ..town
            },
        ] {
            assert!(survey.chart(other).unwrap().is_none());
        }
        assert!(
            survey
                .chart(WorldKey {
                    place: Some([i32::MIN, 0]),
                    ..town
                })
                .is_err()
        );
        assert!(survey.stations.is_empty());
    }

    #[test]
    fn drawing_survey_uses_the_named_ports_axis_and_home_seed() {
        LAST.take();
        let mut ports = home::places()
            .unwrap()
            .iter()
            .filter(|p| p.kind == "spaceport")
            .map(|p| p.at.map(|v| (v * 1e6).round() as i32));
        let at = ports.next().unwrap();
        let other = ports.next().unwrap();
        let nearby = WorldKey {
            theme: Theme::Meadow,
            seed: 2026,
            port: false,
            town: false,
            place: Some([at[0] + 90_000, at[1]]),
            globe: true,
            day: 0,
        };
        let d = nearby.recipe().unwrap();
        let port = nearby.visible_port(d.radius_m).unwrap().unwrap();
        assert_eq!(port.place, Some(at));
        assert_eq!(port.seed, nearby.seed);
        let input = |key: WorldKey| serde_json::to_string(&key).unwrap();
        let cuts = [[0, 0, 800, 800, 0, 1730, 1730]];
        let plan = serde_json::to_string(&(port, &d, cuts)).unwrap();
        lay_terrain(&input(port), &plan).unwrap();

        let station = drawing(&input(nearby)).unwrap();
        let height = station
            .planet
            .view(port.up().unwrap(), CELL_M, &mut Memo::default())
            .unwrap();
        assert_eq!(height.height_m, 173.);
        assert!(Rc::ptr_eq(&station, &drawing(&input(nearby)).unwrap()));
        assert!(LAST.with_borrow(Vec::is_empty));
        let mut survey = SURVEY.take().unwrap();
        for key in [
            WorldKey {
                place: Some(other),
                ..nearby
            },
            WorldKey {
                seed: nearby.seed + 1,
                ..nearby
            },
            WorldKey {
                globe: false,
                town: true,
                ..nearby
            },
            WorldKey {
                theme: Theme::Ocean,
                ..nearby
            },
        ] {
            assert!(survey.chart(key).unwrap().is_none());
        }
    }

    #[test]
    fn fine_tiles_use_the_same_relief_as_landing_and_match_the_next_tile() {
        let key = json!({"theme":"badlands","seed":39,"port":false}).to_string();
        let w = drawing(&key).unwrap();
        let land = w.land.as_ref().unwrap();
        let relief = land.relief(SPACING_M, RELIEF_M).unwrap();
        let height = |data: &[u8], i: usize, j: usize| {
            let k = 12 + 4 * (j * 65 + i);
            f32::from_le_bytes(data[k..k + 4].try_into().unwrap())
        };
        let near = tile(&key, -2, -1, 0).unwrap();
        let east = tile(&key, -2, 0, 0).unwrap();
        let mid = tile(&key, -1, -1, 0).unwrap();
        for j in 0..=64 {
            assert_eq!(height(&near, 64, j), height(&east, 0, j));
            let normal = |bytes: &[u8], i| {
                let k = 12 + 4 * (65 * 65 + j * 65 + i);
                <[u8; 4]>::try_from(&bytes[k..k + 4]).unwrap()
            };
            assert_eq!(normal(&near, 64), normal(&east, 0));
            for i in 0..=64 {
                if i % 2 == 0 && j % 2 == 0 {
                    assert_eq!(height(&near, i, j), height(&mid, 32 + i / 2, j / 2));
                }
                if i % 7 == 0 && j % 7 == 0 {
                    let x = 2. * i as f64 - 128.;
                    let z = 2. * j as f64;
                    let y = relief
                        .contact(land.direction(x, z).unwrap())
                        .unwrap()
                        .height_m;
                    assert_eq!(height(&near, i, j), y as f32);
                }
            }
        }
        for level in [-3, 7, 255] {
            assert!(tile(&key, level, 0, 0).is_err());
        }
        assert!(tile(&key, -2, 256, 0).is_err());
        assert!(tile(&key, -1, 100, 0).is_err());
    }

    #[test]
    fn a_launch_can_clear_the_range_gate_floor_and_still_hit_a_pier() {
        let site = r#"{"theme":"alpine","seed":7,"port":true}"#;
        let floor = [-823., -320., 4., 5., 274.];
        let pier = [-823., -130., 0., 0., 274.];
        let high = [-823., -320., 4., 5., 920.];
        let rows = [floor, pier, high];
        assert_eq!(
            launch_roofs(site, rows.as_flattened()).unwrap(),
            [227., 556., 556.]
        );
        assert!(launch_roofs(site, &floor[..4]).is_err());
        assert!(launch_roofs(site, &[-823., -320., -1., 5., 274.]).is_err());
        assert!(launch_roofs(site, &[-823., -320., 4., 5., f64::NAN]).is_err());
        assert!(launch_roofs(site, &vec![0.; 5 * 2049]).is_err());
        assert!(launch_roofs(r#"{"theme":"dune","seed":77}"#, &floor).is_err());
    }

    #[test]
    fn a_road_plan_from_another_thread_gives_the_same_ground() {
        let key = json!({"theme":"ice","seed":50,"port":true}).to_string();
        let see = || (site_plan(&key).unwrap(), tile(&key, 3, 2, 1).unwrap());
        let own = see();
        let plan = planned_roads(&key).unwrap();
        // A plan for another world is not used.
        for other in [&key, &key.replace("50", "51")] {
            LAST.take();
            lay_roads(other, &plan).unwrap();
            assert!(own == see());
        }
        // Without the last road the site differs, so the plan is what counts.
        LAST.take();
        lay_roads(&key, &plan[..plan.len() - roads::Section::NUMBERS]).unwrap();
        assert!(own.0 != site_plan(&key).unwrap());
        assert!(lay_roads(&key, &plan[1..]).is_err());
        assert!(lay_roads(&key, &[f64::NAN; roads::Section::NUMBERS]).is_err());
    }

    #[test]
    fn estuary_pools_match_the_contact_lattice_and_leave_exposed_banks_dry() {
        let key = json!({"theme":"marsh","seed":2026,"port":false,"globe":true,
            "place":[52_068_900,-17_662_900]})
        .to_string();
        let world = read(&key).unwrap();
        let radius = world.planet.definition().radius_m;
        let up = |x, z: f64| world.on_planet(Vec3::new(radius, x, -z)).normalize();
        let center = up(0., 0.);
        let pond = world.support(center * (radius + 200.), 0.).unwrap();
        assert!(pond.water && !pond.obstruction);
        assert!((0.50..0.53).contains(&pond.pool_m.unwrap()));
        assert_eq!(pond.speed, 0.);
        // If the search has no room to reach dry ground, the suggested
        // water landing must stay on this creek, far above the ocean.
        let request = haven::Search {
            world: world.key,
            offset_m: [0.; 2],
            altitude_m: pond.height + 40.,
            reach_m: 1.,
        };
        let mut find = haven::Seek::new(request, haven::Trees::default()).unwrap();
        let fallback = find.advance(64).unwrap().unwrap();
        assert!(fallback.water && (fallback.ground_m - pond.height).abs() < 1e-5);
        let bank = world.support(up(-40., -40.) * (radius + 200.), 0.).unwrap();
        assert!(!bank.water && bank.pool_m.is_none());
        assert!(bank.height > pond.height);
        // Sample the two triangles of a cell across the creek. Contact
        // and the renderer must interpolate the same signed depths.
        let seat = seat(&key, 1, 2, 0, 5, [0.; 2]).unwrap();
        let depth = |x: usize, z: usize| {
            f64::from(seat[4 * 25 + ((z + 2) * 5 + x + 2) * 27 + 3]) / 127.5 - 0.5
        };
        for (x, z, a, b, c) in [
            (2., 2., depth(0, 0), depth(1, 0), depth(0, 1)),
            (6., 6., depth(1, 1), depth(1, 0), depth(0, 1)),
        ] {
            let expected = 0.5 * a + 0.25 * (b + c);
            let g = world.support(up(x, z) * (radius + 200.), 0.).unwrap();
            assert!((g.pool_m.unwrap_or(0.) - expected.max(0.)).abs() < 0.005);
        }
        // Neither a tidal flat, site, frozen pool nor wet turf is a pond.
        for (height, d, k, site) in [
            (SEA_M + 1., 0.19, 293., None),
            (100., 0.9, 290., Some(4)),
            (100., 0.8, 272., None),
            (100., 0.02, 290., None),
        ] {
            assert!(world.pool(height, d, k, site).is_none());
        }
    }

    #[test]
    fn plants_know_the_creeks_between_the_points_of_their_grid() {
        let key = json!({"theme":"marsh","seed":2026,"port":false,"globe":true,
            "place":[39_265_600,-156_583_800]})
        .to_string();
        let (half, at) = (40_i32, [128., 1536.]);
        let row = 2 * half as usize + 1;
        let bytes = seat(&key, 2, half as u32, 0, row as u32, at).unwrap();
        let w = read(&key).unwrap();
        let land = w.land.as_ref().unwrap();
        let [x, z] = middle(at, w.key.extent()).unwrap();
        let mut memo = Memo::default();
        // On a bank or in the water: what a tree has to know.
        let (mut all, mut wrong, mut missed) = (0, 0, 0);
        for k in 0..row * row {
            let record = &bytes[4 * row * row + 27 * k..][..27];
            if record[3] == 0 {
                continue;
            }
            let (i, j) = ((k % row) as i32 - half, (k / row) as i32 - half);
            for (n, [a, b]) in [[1, 0], [0, 1], [1, 1]].into_iter().enumerate() {
                let s = land.vertex(&mut memo, x + 2 * i + a, z + 2 * j + b, 1);
                let wet = |byte: u8| f64::from(byte) / 127.5 - 0.5 > -0.1;
                let is = wet(pool(&s.unwrap()));
                all += 1;
                wrong += i32::from(is != wet(record[24 + n]));
                missed += i32::from(is != wet(record[3]));
            }
        }
        println!("{wrong} of {all} wrong, {missed} without the creeks");
        assert!(all > 10_000 && missed > 1000, "{all} {missed}");
        assert!(
            wrong * 25 < all && wrong * 5 < missed,
            "{wrong} of {all}, {missed}"
        );
    }

    #[test]
    fn a_flight_can_start_anywhere_and_its_survey_can_move() {
        let key = |place: [i32; 2]| {
            json!({"theme":"badlands","seed":39,"port":false,"place":place}).to_string()
        };
        let r = 6_371_000.;
        for place in [[-73_090_000, -91_280_000], [12_345_678, 179_999_000]] {
            let key = key(place);
            let w = read(&key).unwrap();
            let [lat, lon] = place.map(|v| (f64::from(v) * 1e-6).to_radians());
            let up = Vec3::new(lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin());
            let there = w.planet.view(up, CELL_M, &mut Memo::default()).unwrap();
            // The ship stands on that ground, within the finest relief.
            let ground = w.support(up * (r + 100.), 0.).unwrap();
            assert!((ground.height - there.height_m).abs() < 1.);

            // Two surveys see the same ground where they overlap.
            let half = 8;
            let around = |at| seat(&key, 16, half, 0, 2 * half + 1, at).unwrap();
            let (here, moved) = (around([0.; 2]), around([512., -256.]));
            let row = 2 * half as usize + 1;
            for j in 0..row - 2 {
                for i in 4..row {
                    let (a, b) = (j * row + i, (j + 2) * row + i - 4);
                    assert_eq!(here[4 * a..4 * a + 4], moved[4 * b..4 * b + 4]);
                    let (a, b) = (4 * row * row + 27 * a, 4 * row * row + 27 * b);
                    assert_eq!(here[a..a + 27], moved[b..b + 27]);
                }
            }
            assert!(seat(&key, 16, half, 0, 1, [3., 0.]).is_err());
            assert!(share(&key, 0, 3, [f64::NAN, 0.]).is_err());
        }
        assert!(read(&key([90_000_001, 0])).is_err());
        assert!(read(&key([0, 0]).replace("false", "true")).is_err());
    }

    #[test]
    fn a_port_levels_the_land_that_other_stations_see() {
        let world = |port, town, place| WorldKey {
            theme: Theme::Alpine,
            seed: 7,
            port,
            town,
            place,
            globe: false,
            day: 0,
        };
        let away = Some([0, 90_000]);
        let port = world(true, false, None).resolve().unwrap();
        let [town, wild] = [true, false].map(|t| world(false, t, away).resolve().unwrap());
        let mut most = 0.0_f64;
        for i in 0..200 {
            let [east, south] = [f64::from(i % 20), f64::from(i / 20)].map(|v| v * 160. - 1500.);
            let up = Vec3::new(6_371_000., east, -south).normalize();
            let [p, t, w] = [&port, &town, &wild].map(|w| {
                w.planet
                    .view(up, CELL_M, &mut Memo::default())
                    .unwrap()
                    .height_m
            });
            assert_eq!(p, t);
            most = most.max((p - w).abs());
        }
        assert!(most > 5., "{most}");
        assert!(world(true, true, None).resolve().is_err());
        assert!(world(false, true, None).resolve().is_err());
    }

    #[test]
    fn two_stations_agree_on_the_ground_between_them() {
        let world = |place| WorldKey {
            theme: Theme::Alpine,
            seed: 7,
            port: false,
            town: false,
            place,
            globe: false,
            day: 0,
        };
        let [a, b] = [None, Some([90_000, 0])].map(|p| world(p).resolve().unwrap());
        let r = 6_371_000.;
        for i in 0..200 {
            let east = f64::from(i) * 13.7 - 900.;
            let n = Vec3::new(r, east, 5003. + f64::from(i) * 3.1).normalize();
            let time = f64::from(i);
            let at = rotate(n * (r + 3000.), time * a.planet.definition().spin_rad_s);
            let [g, h] = [&a, &b].map(|w| w.support(at, time).unwrap());
            // Their triangles differ, the land under them does not.
            assert!(
                (g.height - h.height).abs() < 2.5,
                "{} {}",
                g.height,
                h.height
            );
            assert!(
                (g.offset[1] - h.offset[1] + 10_007.5).abs() < 10.,
                "{:?} {:?}",
                g.offset,
                h.offset
            );
            let [p, q] = [&a, &b].map(|w| {
                w.sensors(at, Vec3::zeros(), time, WeatherLevel::default(), 0.)
                    .unwrap()
            });
            assert_eq!(p.relative_air_m_s, q.relative_air_m_s);
        }
    }

    #[test]
    fn no_land_is_a_flat_floor() {
        for (theme, seed, sea) in [
            ("ice", 50, false),
            ("dune", 77, false),
            ("meadow", 26, true),
        ] {
            let key = json!({"theme":theme,"seed":seed,"port":false}).to_string();
            let w = read(&key).unwrap();
            let mut floors = 0;
            for i in 0..600 {
                let z = 1. - (f64::from(i) + 0.5) / 300.;
                let (s, c) = (f64::from(i) * 2.399_963).sin_cos();
                let ring = (1. - z * z).sqrt();
                let at = Vec3::new(ring * c, ring * s, z);
                let found = w.planet.view(at, 64., &mut Memo::default()).unwrap();
                floors += i32::from(found.height_m == 0.);
            }
            // Under a sea the bed may be level, on dry land it never is.
            assert_eq!(floors > 0, sea, "{theme} has {floors}");
            assert_eq!(w.key.sea_level_m().is_some(), sea);
        }
    }

    #[test]
    fn distant_survey_sees_water_above_the_seabed() {
        let key = json!({"theme":"meadow","seed":2026,"port":false,
            "globe":true,"place":[-10_588_300,-99_859_700]});
        let world = read(&key.to_string()).unwrap();
        let radius = world.planet.definition().radius_m;
        for (east, wet) in [(30_000., false), (300_000., true)] {
            let up = world.on_planet(Vec3::new(radius, east, 0.)).normalize();
            let bed = world.planet.surface(up).unwrap().height_m;
            let survey = world.support(up * (radius + 52_500.), 0.).unwrap();
            assert_eq!(bed < SEA_M, wet);
            assert_eq!(survey.water, wet);
            assert!((survey.height - bed.max(SEA_M)).abs() < 1e-6);
            // The distant estimate must never stand in for contact geometry.
            assert!(world.support(up * (radius + 500.), 0.).is_err());
        }
    }

    #[test]
    fn a_globe_has_every_climate_on_one_planet() {
        let key = |theme: &str, place: [i32; 2]| {
            json!({"theme":theme,"seed":2026,"port":false,"globe":true,"place":place}).to_string()
        };
        // The theme is only a look. The land is the same.
        let place = [21_000_000, 12_000_000];
        assert!(tile(&key("dune", place), 2, 0, 0) == tile(&key("ice", place), 2, 0, 0));
        assert!(read(&key("ocean", place)).is_err());
        assert!(read(&key("dune", place).replace("false", "true")).is_err());
        // A chart at the pole is cold, one at the equator is not.
        let warmth = |lat| {
            let all = seat(&key("dune", [lat, 0]), 16, 2, 0, 5, [0.; 2]).unwrap();
            200. + f64::from(all[4 * 25 + 2]) / 2.
        };
        assert!(warmth(88_000_000) < 266. && warmth(0) > 285.);
    }

    #[test]
    fn ground_worked_out_ahead_is_the_same_ground() {
        // On the globe the axes of the site are not those of the planet.
        let key = json!({"theme":"alpine","seed":2026,"port":false,
            "place":[51_579_500,-132_399_300],"globe":true});
        let world: WorldKey = serde_json::from_value(key.clone()).unwrap();
        let w = world.resolve().unwrap();
        let d = w.planet.definition();
        let spot = |s: f64| w.on_planet(Vec3::new(d.radius_m + 9000., 200. * s, 90. * s));
        let at = |s: f64| rotate(spot(s), d.spin_rad_s * s);
        let speed = (at(1e-3) - at(0.)) / 1e-3;
        let ask = json!({"world":key,"position_m":<[f64; 3]>::from(at(0.)),
            "velocity_m_s":<[f64; 3]>::from(speed),"time_s":0.,"ahead_s":2.});
        let parts = (0..100)
            .take_while(|_| ground_ahead(&ask.to_string()).unwrap())
            .count();
        assert!((4..40).contains(&parts), "{parts}");
        let up = w.on_planet(Vec3::x());
        let fresh = w.planet.lattice(up, CELL_M, HALF as u32).unwrap();
        for k in 0..=20 {
            let place = spot(0.1 * f64::from(k)).normalize();
            let [a, b] =
                [w.land.as_ref().unwrap(), &fresh].map(|p| p.contact(place).unwrap().height_m);
            assert_eq!(a.to_bits(), b.to_bits());
        }
        // Nothing on the way was left out.
        let half = json!({"world":key,"position_m":<[f64; 3]>::from(at(1.)),
            "velocity_m_s":<[f64; 3]>::from(speed),"time_s":1.,"ahead_s":0.5});
        assert!(!ground_ahead(&half.to_string()).unwrap());
        assert!(ground_ahead("{}").is_err());
    }

    #[test]
    fn an_outlook_agrees_with_the_air_that_a_flight_meets() {
        let key = json!({"theme":"meadow","seed":7,"port":false});
        let world = WorldKey {
            theme: Theme::Meadow,
            seed: 7,
            port: false,
            town: false,
            place: None,
            globe: false,
            day: 0,
        };
        let w = world.resolve().unwrap();
        let r = Vec3::x() * 6_373_000.;
        let (mut stormy, mut flashes) = (0, 0);
        for hour in 0..200 {
            let time_s = f64::from(hour) * 1800.;
            let at = rotate(r, time_s * w.planet.definition().spin_rad_s);
            let ask = json!({"world":key,"position_m":<[f64; 3]>::from(at),"time_s":time_s,
                "reach_m":60000.,"span_s":2.});
            let out: Value = serde_json::from_str(&outlook(&ask.to_string()).unwrap()).unwrap();
            let storms = out["storms"].as_array().unwrap();
            let here = w
                .sensors(at, Vec3::zeros(), time_s, WeatherLevel::default(), 0.)
                .unwrap()
                .weather;
            // A storm at this point is in the list and covers the point.
            if here.storm.is_some() {
                stormy += 1;
                assert!(storms.iter().any(|s| {
                    let [e, z]: [f64; 2] = serde_json::from_value(s["center_m"].clone()).unwrap();
                    s["kind"] == json!(here.storm)
                        && e.hypot(z) <= s["radius_m"].as_f64().unwrap() * 1.01
                }));
            }
            assert!(storms.iter().all(|s| s["id"].as_u64().unwrap() < 1 << 53));
            flashes += out["lightning"].as_array().unwrap().len();
        }
        println!("{stormy} of 200 samples in a storm, {flashes} flashes");
        assert!((4..120).contains(&stormy), "{stormy}");
        assert!(outlook("{}").is_err());
    }
}
