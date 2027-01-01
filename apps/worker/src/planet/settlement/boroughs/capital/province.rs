//! A province grows along transport corridors. The route of the next
//! reach is bought before any of its plots. Passes are cheaper than high
//! crossings and to either side of the route the city dissolves into
//! small runs of street in the sheltered parts of the valley.
mod frontage;
mod grading;
mod junctions;
pub(super) mod outward;
mod regions;
mod rows;
use super::{
    Grid, Land, Plan, Point, Rect, Site, SiteFit, Stream, Theme, frame, leases::Library, ramp,
};
use std::collections::{HashMap, HashSet};

struct Survey<'a, 'b> {
    land: &'a mut Land<'b>,
    samples: HashMap<(i32, i32), f64>,
    /// Maximum height of an outer site before it counts as exposed.
    limit: f64,
    fringe: f64,
}

// The only close survey that depends on individual building corners is
// in the original town. Here a whole street gets one earthwork contract.
// Survey both the shoulder and the valley before choosing that contract.
// This lattice only selects the grades of the outer streets. Flight and
// street contacts use the full terrain and each district's exact cut.
const CONTOUR: f64 = 512.;

// Bias both signed 16-bit chart coordinates before interleaving. At
// 512 m per sample even the outer routes lie within 224 cells of town.
fn morton(i: i32, j: i32) -> u32 {
    fn spread(k: i32) -> u32 {
        let mut n = u32::from(k as u16 ^ 0x8000);
        n = (n | (n << 8)) & 0x00ff_00ff;
        n = (n | (n << 4)) & 0x0f0f_0f0f;
        n = (n | (n << 2)) & 0x3333_3333;
        (n | (n << 1)) & 0x5555_5555
    }
    spread(i) | (spread(j) << 1)
}

impl Survey<'_, '_> {
    // Each point uses four corners of the contour grid. Morton order
    // keeps adjacent corners in the same drainage and ice catchment long
    // enough to reuse the planet's bounded caches. No terrain is rounded,
    // and the sequence of purchases and grade decisions stays unchanged.
    fn prefetch(&mut self, points: impl Iterator<Item = Point>) -> Result<(), String> {
        let mut needed = HashSet::new();
        for [x, z] in points {
            let i = (x / CONTOUR).floor() as i32;
            let j = (z / CONTOUR).floor() as i32;
            needed.extend([(i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)]);
        }
        let mut ordered: Vec<_> = needed.into_iter().collect();
        ordered.sort_unstable_by_key(|&(x, z)| morton(x, z));
        self.samples.reserve(ordered.len());
        for (i, j) in ordered {
            self.reading(i, j)?;
        }
        Ok(())
    }
    fn reading(&mut self, i: i32, j: i32) -> Result<f64, String> {
        if let Some(&v) = self.samples.get(&(i, j)) {
            return Ok(v);
        }
        let planet = self.land.planet;
        // The terrain caches limit their own swath and drainage networks.
        // Retain adjacent valleys when a route crosses a survey batch.
        let up = self.land.plan.direction(
            planet.definition().radius_m,
            CONTOUR * i as f64,
            CONTOUR * j as f64,
        );
        let h = planet.planning_height(up, CONTOUR * 0.43, &mut self.land.memo)?;
        self.samples.insert((i, j), h);
        Ok(h)
    }
    fn contour(&mut self, [x, z]: Point) -> Result<f64, String> {
        let (x, z) = (x / CONTOUR, z / CONTOUR);
        let (i, j) = (x.floor() as i32, z.floor() as i32);
        let (a, b) = (x - i as f64, z - j as f64);
        let top = self.reading(i, j)? * (1. - a) + self.reading(i + 1, j)? * a;
        let base = self.reading(i, j + 1)? * (1. - a) + self.reading(i + 1, j + 1)? * a;
        Ok(top * (1. - b) + base * b)
    }

    // Complete the existing survey over the ring corridor, including
    // ridges where no ward could be purchased. Each grid reading is
    // shared by all links. No terrain or parcel is modified by a road.
    fn corridor(&mut self) -> Result<Vec<i16>, String> {
        self.prefetch((-41..41).flat_map(|z| {
            (-41..41).map(move |x| [f64::from(x) * CONTOUR, f64::from(z) * CONTOUR])
        }))?;
        let mut samples = Vec::with_capacity(83 * 83);
        for z in -41..=41 {
            for x in -41..=41 {
                samples.push(self.reading(x, z)?.ceil() as i16);
            }
        }
        Ok(samples)
    }
    fn bench(&mut self, q: Rect, reach: f64) -> Result<Option<SiteFit>, String> {
        let mid = self.contour([q.x, q.z])?;
        let rim = ramp(14500., self.fringe, reach);
        let wet = self.land.dry;
        if mid < wet + rim * 8. || mid > self.limit * (1.56 - rim * 0.83) {
            return Ok(None);
        }
        let mut hi = mid;
        let mut lo = mid;
        for x in [-q.u, q.u] {
            for z in [-q.v, q.v] {
                let h = self.contour(q.point(x, z))?;
                hi = hi.max(h);
                lo = lo.min(h);
            }
        }
        let slope = hi - lo;
        if lo < wet - 15. * (1. - rim) || slope > 387. - rim * 281. {
            return Ok(None);
        }
        // At the fringe build low, and accept only gentle sites. Toward
        // the inner belt allow cuttings in the uphill side of the street.
        let bed = mid + (hi - mid) * (0.38 + 0.46 * rim) + 59. - 23. * rim;
        let level = (bed / 3.).ceil() * 3.;
        let bottom = (lo - 76. - 0.35 * slope).floor();
        Ok(Some(SiteFit {
            lot: q,
            level,
            depth: level - bottom,
            suspended: false,
        }))
    }
}

#[derive(Clone, Copy)]
struct Reach {
    road: Rect,
    distance: f64,
    seed: u32,
    route: usize,
    limits: [[f64; 2]; 2],
}

// A switch in the course of a road is a place for a square or an
// interchange. Take smaller pieces only at the seam of two alignments.
fn refine(mut q: Rect, grid: &Grid, street: &Grid, reach: f64) -> Option<Rect> {
    let fits = |b: Rect| {
        !grid.blocked(b.expanded(3.)) && (reach > 23800. || !street.blocked(b.expanded(19.)))
    };
    if fits(q) {
        return Some(q);
    }
    if reach > 36500.
        || grid.blocked(Rect {
            u: 14.,
            v: 14.,
            ..q
        })
    {
        return None;
    }
    q.u = (q.u - 46.).max(112.).min(q.u);
    q.v = (q.v - 21.).max(79.).min(q.v);
    if fits(q) {
        return Some(q);
    }
    if q.u < 158. || reach > 23900. {
        return None;
    }
    for side in [-1., 1.] {
        let b = Rect {
            u: q.u * 0.64,
            ..q.shift(side * q.u * 0.36, 0.)
        };
        if fits(b) {
            return Some(b);
        }
    }
    None
}

#[derive(Clone, Copy)]
struct Block {
    fit: SiteFit,
    seed: u32,
    district: u32,
    reach: f64,
    front: bool,
}

pub(super) fn build(
    site: &mut Site,
    plan: &Plan,
    lib: &Library,
    land: &mut Land,
    grid: &mut Grid,
    street: &Grid,
) -> Result<(), String> {
    // A through line may continue into the inner wards. Its parcels use
    // this ground grid, independently of the raised city's permit grid.
    // Honour the same cuts through the port and the glacier in both.
    super::gate::reserve(&site.town.capital, grid)?;
    // Protect the short paths added by the inner survey, as well as the
    // airfield, docks and earlier roads already reserved in the grid.
    for &[x, _, z, a, _, b, u, _] in &site.town.capital.walks {
        let len = (x - a).hypot(z - b);
        grid.add(
            Rect {
                x: (x + a) * 0.5,
                z: (z + b) * 0.5,
                u: u + 1.,
                v: len * 0.5,
                c: (b - z) / len,
                s: (a - x) / len,
            },
            1.,
        );
    }
    let limit = land.planet.definition().relief_m * 0.79;
    let mut survey = Survey {
        land,
        limit,
        fringe: match plan.theme {
            Theme::Alpine => 30_000.,
            Theme::Ice => 39_000.,
            _ => 41_000.,
        },
        samples: HashMap::new(),
    };
    let plans = regions::reaches(plan, &mut survey)?;
    let mut blocks = rows::purchase(&plans, &mut survey, grid, street)?;
    site.town.capital.contours = survey.corridor()?;
    let town = &mut site.town;
    grading::agree(&mut blocks);
    junctions::link(
        &mut blocks,
        town,
        grid,
        street,
        survey.land,
        plan.theme,
        plan.angle,
    )?;
    let first = town.capital.wards.len();
    outward::reserve(&mut town.capital, &blocks, &mut survey)?;
    drop(survey);
    let book = frontage::library(lib);
    let easements = outward::easements(&mut town.capital, &blocks);
    // Measure each settlement from its actual interchange. Its station
    // may be later in street order and inaccessible via capital.wards yet.
    for (index, (&b, reserved)) in blocks.iter().zip(&easements).enumerate() {
        let centre = town
            .capital
            .districts
            .iter()
            .find(|&&[_, start, n, ..]| (start..start + n).contains(&(first + index)))
            .map(|d| (d[4], blocks[d[3] - first].fit.lot));
        frontage::develop(town, plan, b, &book, lib, reserved, centre)
    }
    super::galleries::infill(town, first, grid, street);
    Ok(())
}

#[test]
fn adjacent_contours_keep_the_exact_height_of_each_street_in_purchase_order() {
    let key = crate::planet::WorldKey {
        theme: Theme::Ice,
        seed: 2026,
        port: true,
        globe: true,
        town: false,
        day: 0,
        place: Some([-71158700, -144331400]),
    };
    let planet = key.recipe().unwrap().build().unwrap();
    let streets = [
        [92053.25, -633.125],
        [-0.25, -512.],
        [-89580., 10240.],
        [92053.25, -633.125],
        [0., -0.25],
        [6000., 2000.],
    ];
    let measure = |ahead: &[Point]| {
        let mut land = Land {
            planet: &planet,
            plan: crate::planet::settlement::Plan::of(key).unwrap(),
            memo: Default::default(),
            dry: 0.,
        };
        let mut survey = Survey {
            land: &mut land,
            limit: 0.,
            fringe: 39_000.,
            samples: HashMap::new(),
        };
        survey.prefetch(ahead.iter().rev().copied()).unwrap();
        let count = survey.samples.len();
        let heights = streets.map(|p| survey.contour(p).unwrap().to_bits());
        (count, heights)
    };
    // The last parcel moves when its neighbour is sold, leaving one miss.
    let (count, prepared) = measure(&streets[..5]);
    assert_eq!(count, 14);
    assert_eq!(prepared, measure(&[]).1);
}
