//! Metropolitan streets on the completed relief. Districts share a centreline
//! and an access level. Survey each bench before cutting it into parcels. A
//! working road, a cliff, a runway and a rail reservation are hard boundaries.
//! Outer streets issue a shared, bounded earthworks plan for flight and terrain.
mod galleries;
mod gate;
mod gateway;
pub(in crate::planet::settlement) use gate::footprint;
pub(super) use gate::{approaches, low_ground};
mod inner;
mod leases;
mod motorways;
mod province;
use super::{Grid, Land, Point, Rect, Site, Stream, Theme, Town, WorldKey, centre};
use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

type Trunk = (usize, usize, usize, usize, Vec<[i32; 3]>);

// The contact query keeps metric boxes. To send a neighbourhood to the
// renderer once, store the local addresses as integers around each street.
// entry: x,z,halfwidth,halfdepth,ASL,embed,c,s,first,count,land use,seed
// address: x,z,halfwidth,halfdepth,height,architectural type,variant,turn
// link: start/end in ASL order x,y,z, then half-width and mode
// quay: x,z,deck,skirt,c,s,terminal role,group,ordinal
#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub(super) struct Capital {
    pub(super) basins: Vec<[f64; 10]>,
    // Local flight terminal. Centre, deck ASL, height above old apron,
    // heading, and signed architectural programme.
    #[serde(skip_serializing_if = "Option::is_none")]
    gate: Option<[f64; 7]>,
    wards: Vec<[f64; 12]>,
    // Detached communities in purchase order. Each owns a contiguous
    // range of streets and a station, indexed in the shared ward array.
    // [line, first, count, station, economic purpose, transport mode]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    districts: Vec<[usize; 6]>,
    // From and to ward, service, purpose and equidistant samples along
    // the guideway [ASL running face, ground, free for a support].
    #[serde(skip_serializing_if = "Vec::is_empty")]
    trunks: Vec<Trunk>,
    // A1 survey every 32 m beyond P1 [obstruction ASL, ground, free].
    #[serde(skip_serializing_if = "Vec::is_empty")]
    arterial: Vec<[i32; 3]>,
    // Ward index and the local metre offsets of each tower supporting
    // a suspended upper street. Unsuspended blocks have a full basement.
    bearings: Vec<[i32; 3]>,
    // Index of a load tower, number of inhabited 64m storeys, first
    // architectural type, quarter turns. The local centre is the bearing.
    vaults: Vec<[i32; 4]>,
    // Bearing, use, quarter turns, length down to the footing (cm).
    plinths: Vec<[i32; 4]>,
    houses: Vec<[i32; 8]>,
    // Continuation of houses for streets with catalogue-only leases.
    // One 28-bit address per building. No repeated dimensions in transit.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    frontage: Vec<u32>,
    // Pairs of load-bearing outer streets, lower one first.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    galleries: Vec<[usize; 2]>,
    // Continuous elevated express routes. Stations are x, ASL, z, supporting
    // street index plus one (zero at plain joints), and station type.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    motorways: Vec<Vec<[f64; 5]>>,
    // Ring corridor relief in ASL metres. Row-major 512 m survey
    // lattice over the central 42 km, [-41, 41] in each direction.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    contours: Vec<i16>,
    walks: Vec<[f64; 8]>,
    quays: Vec<[f64; 9]>,
}

// Keep all three clear areas on each apron at exactly the surveyed datum.
// Local +Z points out of the hall. The smaller berths flank the carrier.
const APRON: [(f64, f64); 3] = [(0., 86.), (-162., 52.), (162., 52.)];

impl Capital {
    fn apron_berths(&self) -> impl Iterator<Item = [f64; 4]> + '_ {
        self.quays.iter().flat_map(|&[x, z, y, _, c, s, ..]| {
            APRON.map(|(a, r)| [x + a * c + 207. * s, z - a * s + 207. * c, y, r])
        })
    }
    fn berths(&self) -> impl Iterator<Item = [f64; 4]> + '_ {
        self.apron_berths().chain(self.upper_berths()).chain(
            self.basins
                .iter()
                .map(|&[x, z, y, _, _, _, _, _, b, d]| [x, z, y - d, b - 38.]),
        )
    }
    pub(super) fn is_deck(&self, x: f64, z: f64, roof: f64) -> bool {
        self.berths()
            .any(|[a, b, y, r]| y == roof && (a - x).powi(2) + (b - z).powi(2) <= r * r)
    }
    pub(super) fn empty(&self) -> bool {
        self.wards.is_empty() && self.quays.is_empty() && self.basins.is_empty()
    }

    // Every building is seated relative to its own ward. Its contact keeps
    // the ward axes even when the doorway turns and the half-sizes swap.
    pub(super) fn lease_frames(&self) -> impl Iterator<Item = [f64; 4]> {
        let total = self.houses.len() + self.frontage.len();
        self.wards
            .iter()
            .flat_map(move |&[x, z, u, v, _, _, c, s, first, count, ..]| {
                let ward = Rect { x, z, u, v, c, s };
                let start = first as usize;
                let end = start.saturating_add(count as usize).min(total);
                (start..end).map(move |i| {
                    let (a, b) = if let Some(&[a, b, ..]) = self.houses.get(i) {
                        (a, b)
                    } else {
                        let word = self.frontage[i - self.houses.len()];
                        (((word >> 9) & 1023) as i32 - 512, (word & 511) as i32 - 256)
                    };
                    let [x, z] = ward.point(f64::from(a), f64::from(b));
                    [x, z, c, s]
                })
            })
    }
}

fn frame(x: f64, z: f64, u: f64, v: f64, angle: f64) -> Rect {
    let (s, c) = angle.sin_cos();
    Rect { x, z, u, v, c, s }
}

fn trim(x: f64) -> f64 {
    (x * 10.).round() / 10.
}
fn ramp(low: f64, high: f64, v: f64) -> f64 {
    let t = ((v - low) / (high - low)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Control points are shared by the entire city, so adjacent streets turn
/// together. A second, much longer curve follows the principal watershed.
struct Plan {
    centre: Point,
    angle: f64,
    phase: f64,
    seed: u32,
    theme: Theme,
}

impl Plan {
    fn new(key: WorldKey) -> Self {
        Self {
            centre: centre(key.theme),
            angle: match key.theme {
                Theme::Alpine => 0.327,
                Theme::Ice => -0.149,
                _ => 0.653,
            },
            phase: f64::from(key.seed % 237) * 0.421,
            seed: key.seed,
            theme: key.theme,
        }
    }
    fn sector(&self, p: Point) -> (f64, f64, f64) {
        let [x, z] = p;
        let [a, b] = self.centre;
        let f = self.phase;
        let mixed = 0.43 * (x / 1200. + f).sin()
            + 0.32 * (z / 1790. + f).cos()
            + 0.25 * ((x - z) / 780. - f).sin();
        let edge = x.hypot(z * 1.06) + mixed * 2290. + 1430. * ((x * 0.36 + z) / 2830. + f).cos();
        // A single CBD follows the travel side of the airport. Secondary
        // business corridors are linked to it by the mid-rise city.
        let core = ((x - a) * 0.89).hypot((z - b) * 0.73);
        let density = 1. - ramp(14200., 20300., edge);
        let rise = 1. - ramp(640., 6850., core + 390. * mixed);
        (density, rise, mixed)
    }
}
#[derive(Clone, Copy)]
struct SiteFit {
    lot: Rect,
    level: f64,
    depth: f64,
    suspended: bool,
}

fn grade(r: Rect, land: &mut Land<'_>, cut: f64, margin: f64) -> Result<Option<SiteFit>, String> {
    let mut low = f64::INFINITY;
    let mut high = f64::NEG_INFINITY;
    // Include centreline and quarter points, especially the ridge between
    // building rows. Early out while climbing an exposed rock wall.
    for (a, b) in [
        (-1., -1.),
        (1., 1.),
        (1., -1.),
        (-1., 1.),
        (0., 0.),
        (-0.5, -1.),
        (0.5, 1.),
        (0., 1.),
        (0., -1.),
        (-1., 0.),
        (1., 0.),
        (0.5, -1.),
        (-0.5, 1.),
        (-0.5, 0.),
        (0.5, 0.),
    ] {
        let y = land.at(r.point(a * r.u, b * r.v))?;
        high = high.max(y);
        low = low.min(y);
        if high - low > cut || low < land.dry {
            return Ok(None);
        }
    }
    let level = trim(high + margin + ((high - low) * 0.075).min(13.));
    Ok(Some(SiteFit {
        lot: r,
        level,
        depth: trim(level - low + 31.),
        suspended: false,
    }))
}

/// A quay is an assembly, never a solitary tower on an isolated square.
/// Its cargo side faces the flight field. The covered passenger concourse
/// carries through the height change between adjoining terminal buildings.
fn piers(plan: &Plan, t: &mut Town, grid: &mut Grid, land: &mut Land<'_>) -> Result<(), String> {
    let mut rng = Stream(plan.seed ^ 0x9263_3584);
    let mut fronts = vec![];
    let tilt = match plan.theme {
        Theme::Alpine => -0.09,
        Theme::Ice => 0.11,
        _ => -0.23,
    };
    // Each line starts as a tangential bank, then steps out around the
    // footprint if a transfer lobby, railway or ravine breaks continuity.
    for (sector, heading) in [0., 0.56, -0.56, 1., 0.25, -0.25, 0.75, -0.75]
        .iter()
        .enumerate()
    {
        let mut best = vec![];
        let mut high = f64::NEG_INFINITY;
        for step in 0..21 {
            let a = heading * PI + tilt + rng.range(-0.14, 0.14);
            let distance = if plan.theme == Theme::Ice {
                2570.
            } else {
                2060.
            } + step as f64 * 136.;
            let parent = frame(
                distance * a.cos(),
                distance * a.sin(),
                253.,
                205.,
                -a - PI * 0.5,
            );
            let mut chain: Vec<SiteFit> = vec![];
            for i in -3..=3 {
                let r = parent.shift(i as f64 * 537., 0.);
                if grid.blocked(r.expanded(4.)) || r.x.abs() < 490. {
                    chain.clear();
                    continue;
                }
                let Some(mut fit) = grade(r, land, 252., 32.)? else {
                    chain.clear();
                    continue;
                };
                let lift = (t.bins.top(r.expanded(4.)) + 44. - fit.level).max(0.);
                fit.level += lift;
                fit.depth += lift;
                if chain
                    .last()
                    .is_some_and(|p| (p.level - fit.level).abs() > 121.)
                {
                    chain.clear();
                }
                chain.push(fit);
                if chain.len() < 2 {
                    continue;
                }
                let value = chain.len() as f64 * 1.28
                    - distance * 0.00095
                    - chain.iter().map(|p| p.depth * 0.0019).sum::<f64>();
                if value > high {
                    high = value;
                    best.clone_from(&chain);
                }
            }
            if best.len() >= 5 {
                break;
            }
        }
        if best.len() < 2 {
            continue;
        }
        let length = best.len();
        let floor = best
            .iter()
            .map(|q| q.level)
            .fold(f64::NEG_INFINITY, f64::max);
        for (i, fit) in best.into_iter().enumerate() {
            let q = fit.lot;
            let role = if i == length / 2 {
                0
            } else if i == 0 || i % 3 == 2 {
                2
            } else {
                1
            };
            let top = [360., 148., 226.][role];
            let deck = fit.level.max(floor - 36.);
            let [x, z] = q.point(0., -102.);
            if i > 0 {
                let [a, b] = q.point(-268.5, -102.);
                let previous: &[f64; 9] = fronts.last().unwrap();
                t.span(
                    Rect {
                        x: a,
                        z: b,
                        u: 28.5,
                        v: 15.9,
                        ..q
                    },
                    deck.min(previous[2]) + 34.,
                    deck.max(previous[2]) + 58.28,
                );
            }
            let side = if (sector + i) % 2 == 0 { 1. } else { -1. };
            for m in [-1., 1.] {
                for (dx, dz, u, v, h) in [
                    (125., 121., 18., 18., 40.),
                    (239., 253., 8., 8., 16.),
                    (99., if side == m { 184. } else { 244. }, 1.5, 10., 2.74),
                ] {
                    t.add(
                        Rect {
                            u,
                            v,
                            ..q.shift(m * dx, dz - 102.)
                        },
                        deck + h,
                    );
                }
                if m == side || role == 2 {
                    t.add(
                        Rect {
                            u: 17.,
                            v: 32.,
                            ..q.shift(m * 233., 90.)
                        },
                        deck + 17.,
                    );
                }
            }
            fronts.push([
                x,
                z,
                deck,
                fit.depth + deck - fit.level,
                q.c,
                q.s,
                role as f64,
                sector as f64,
                i as f64,
            ]);
            grid.add(q.expanded(5.), 1.);
            t.add(q, deck);
            t.add(
                Rect {
                    x,
                    z,
                    u: 240.,
                    v: 103.,
                    ..q
                },
                deck + top,
            );
        }
        if fronts.len() >= 24 {
            break;
        }
    }
    t.capital.quays = fronts;
    Ok(())
}

fn axis_point(r: Rect, edge: usize) -> Point {
    match edge {
        0 => r.point(r.u, 0.),
        1 => r.point(-r.u, 0.),
        2 => r.point(0., r.v),
        _ => r.point(0., -r.v),
    }
}

/// Start on all of the surveyed airport margins. An isolated cell which
/// cannot get a street or escalator never becomes a tower island.
pub(super) fn build(
    site: &mut Site,
    key: WorldKey,
    land: &mut Land<'_>,
    grid: &mut Grid,
    street: &Grid,
) -> Result<(), String> {
    let plan = Plan::new(key);
    let t = &mut site.town;
    for &[x, z, u, v, _, _, c, s] in &t.station_boxes {
        grid.add(Rect { x, z, u, v, c, s }, 1.);
    }
    for &[x, z, u, v, _, _, c, s, ..] in &t.station_lots {
        grid.add(Rect { x, z, u, v, c, s }, 1.);
    }
    // The small apron banks and dug-in landing pits need clear sky.
    // Allocate them after the main port has claimed its air rights.
    let airspace = gate::approaches(key.theme)?;
    for &(area, ..) in &airspace.records {
        grid.add(area, 1.);
    }
    super::basins::excavate(site, key, land, street, grid)?;
    let t = &mut site.town;
    piers(&plan, t, grid, land)?;
    gate::raise(t, key.theme, site.base)?;
    site.pads
        .extend(t.capital.berths().map(|[x, z, _, r]| [x, z, r]));
    let lib = leases::read()?;
    inner::build(site, &plan, key, &lib, land, grid, street)?;
    province::build(site, &plan, &lib, land, grid, street)?;
    let terraces = site.benches(land.planet.definition().relief_m);
    motorways::build(&mut site.town, land, key, terraces)?;
    province::outward::survey(&mut site.town, land)?;
    gateway::survey(&mut site.town, land)
}

// Transmit a compact immutable drawing of the civil works to the ground
// workers. Reach, levels and bearings are quantised once, before either
// the aircraft's contact model or its visual terrain is constructed.
// Values in decimetres except heading in microradians.
impl Site {
    pub(in crate::planet) fn benches(&self, relief: f64) -> Vec<[i32; 7]> {
        let city = &self.town.capital;
        let dm = |x: f64| (x * 10.).round() as i32;
        city.wards
            .iter()
            .filter_map(|&[x, z, u, v, y, d, c, s, start, ..]| {
                // The inner city can span older, occupied streets. Only the
                // solid foundations on newly leased ground permit earthworks.
                if start < city.houses.len() as f64 || city.frontage.is_empty() {
                    return None;
                }
                let high = (y - 29.).clamp(0., relief);
                let low = (y - d + 27.).clamp(0., high);
                Some([
                    dm(x),
                    dm(z),
                    dm(u),
                    dm(v),
                    (-s.atan2(c) * 1e6).round() as i32,
                    dm(low),
                    dm(high),
                ])
            })
            .chain(city.galleries.iter().filter_map(|&[i, j]| {
                galleries::section(city.wards[i], city.wards[j]).map(|q| q.bench(relief))
            }))
            .collect()
    }
}
