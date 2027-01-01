//! The inner city is a civil engineering project. Long runs of adjoining
//! plots share a working level, transfer floors, streets and utility shafts.
//! An earlier settlement can remain in use under the lid. Only its piers
//! must reach natural ground. The airport, landing shafts and the main final
//! are carved out of the city before any buildings are let.
use super::super::{airfield, apron};
use super::{
    Grid, Land, Plan, Point, Rect, Site, SiteFit, Stream, Theme, Town, WorldKey, frame,
    leases::{Fronts, Library, StockPlan, add, frontage_home},
    ramp,
};
use serde::Deserialize;
use std::collections::HashMap;
use std::f64::consts::FRAC_PI_2;

#[derive(Deserialize)]
struct Yard {
    site: [f64; 5],
}

use super::leases::TOWNS;
const STACKS: usize = TOWNS + 27;

fn protected(site: &Site, key: WorldKey) -> Result<Grid, String> {
    let mut sky = Grid::default();
    super::gate::reserve(&site.town.capital, &mut sky)?;
    let (x, z, u, v, _) = apron(key.theme);
    sky.add(Rect::flat(x, z, u + 9., v + 9.), 1.);
    let field = airfield(key.theme)?;
    for [x, z, u, v] in field.areas {
        sky.add(Rect::flat(x, z, u + 6., v + 6.), 1.);
    }
    sky.add(Rect::flat(0., 0., 224., 10100.), 1.);
    for &[x, z, r] in &site.pads {
        sky.add(Rect::flat(x, z, r + 36., r + 36.), 1.);
    }
    for &[x, z, _, c, s, ..] in &site.town.landings {
        sky.add(
            Rect {
                x,
                z,
                u: 93.,
                v: 100.,
                c,
                s,
            },
            1.,
        );
    }
    for &[x, z, _, _, c, s, ..] in &site.town.overlooks {
        sky.add(
            Rect {
                x,
                z,
                u: 57.,
                v: 106.,
                c,
                s,
            }
            .shift(0., -57.),
            1.,
        );
    }
    // A few light courts feed daylight all the way down to the first city.
    for &[x, z, _, _, c, s, role, ..] in &site.town.halls {
        if role == 1. {
            sky.add(
                Rect {
                    x,
                    z,
                    u: 63.,
                    v: 48.,
                    c,
                    s,
                },
                1.,
            );
        }
    }
    for &[x, z, _, _, c, s, ..] in &site.town.capital.quays {
        sky.add(
            Rect {
                x,
                z,
                u: 259.,
                v: 215.,
                c,
                s,
            }
            .shift(0., 102.),
            1.,
        );
    }
    let docks: Vec<Yard> = serde_json::from_str(include_str!(
        "../../../../../../web/src/sandbox/urban/basins.json"
    ))
    .map_err(|e| e.to_string())?;
    for &[x, z, _, _, c, s, id, ..] in &site.town.capital.basins {
        let [u, v, ..] = docks[id as usize].site;
        sky.add(
            Rect {
                x,
                z,
                u: u + 14.,
                v: v + 14.,
                c,
                s,
            },
            1.,
        );
    }
    Ok(sky)
}

#[derive(Clone, Copy)]
struct Plot {
    fit: SiteFit,
    min: f64,
    high: f64,
    program: usize,
    seed: u32,
    main: bool,
    monument: Option<usize>,
}

// Civil streets use real, level terraces. Local grade differences which are
// less than one service floor can share the higher neighbouring floor.
const LIFT: f64 = 24.;
impl Plot {
    fn height(&mut self, level: f64) {
        self.fit.level = level;
        self.fit.depth = level - self.min;
    }
}

struct Works<'a, 'b> {
    permit: Grid,
    land: &'a mut Land<'b>,
    site: &'a Site,
    ground: &'a Grid,
    plan: &'a Plan,
    plots: Vec<Plot>,
    bearings: Vec<[i32; 3]>,
}

impl Works<'_, '_> {
    fn building_line(&self, r: Rect) -> f64 {
        let (_, core, belt) = self.plan.sector([r.x, r.z]);
        let x = r.x - self.plan.centre[0] * 0.23;
        let z = r.z - self.plan.centre[1] * 0.33;
        // Conurbation follows the through line rather than a circle. Keep
        // the tallest ground in the city and splay the ends into the valley.
        let (s, c) = self.plan.angle.sin_cos();
        let long = x * c - z * s;
        let wide = z * c + x * s;
        let distance = long.hypot(wide * 1.16);
        let shoreline = 1_150. * (long / 1986. + self.plan.phase).sin() + 1_380. * belt;
        1. - ramp(8520., 13270., distance - shoreline - 575. * core)
    }

    // A ceiling over the occupied city needs real ground for its load
    // towers. Fit the strongest supports first, then look along the same
    // transverse girder for a solution clear of both roads and structures.
    // A block without bearing ground cannot be built.
    fn piers(&mut self, q: Rect) -> bool {
        let owner = self.plots.len() as i32;
        let start = self.bearings.len();
        let span = (q.u * 2. / 129.).ceil() as i32;
        let rows = (q.v * 2. / 126.).ceil() as i32;
        let u = q.u as i32 - 21;
        let v = q.v as i32 - 21;
        let columns = span.max(2);
        let rows = rows.max(2);
        let mut extremes = [u, -u, v, -v];
        for i in 0..columns {
            let x = (2 * i - columns + 1) * u / (columns - 1);
            'row: for j in 0..rows {
                let z = (2 * j - rows + 1) * v / (rows - 1);
                for (a, b) in [
                    (0, 0),
                    (0, 25),
                    (0, -25),
                    (22, 0),
                    (-22, 0),
                    (22, 24),
                    (-22, 24),
                    (22, -24),
                    (-22, -24),
                    (46, 0),
                    (-46, 0),
                    (0, 49),
                    (0, -49),
                    (46, 41),
                    (-46, 41),
                    (46, -41),
                    (-46, -41),
                ] {
                    let (dx, dz) = (x + a, z + b);
                    if dx.abs() > u
                        || dz.abs() > v
                        || self.bearings[start..]
                            .iter()
                            .any(|&[_, e, s]| (e - dx).abs() < 34 && (s - dz).abs() < 34)
                    {
                        continue;
                    }
                    let seat = Rect {
                        u: 11.,
                        v: 11.,
                        ..q.shift(dx as f64, dz as f64)
                    };
                    if self.ground.blocked(seat) || self.site.town.bins.blocked(seat) {
                        continue;
                    }
                    self.bearings.push([owner, dx, dz]);
                    extremes[0] = extremes[0].min(dx);
                    extremes[1] = extremes[1].max(dx);
                    extremes[2] = extremes[2].min(dz);
                    extremes[3] = extremes[3].max(dz);
                    continue 'row;
                }
            }
        }
        if self.bearings.len() - start < 2
            || extremes[0] > 39
            || extremes[1] < -39
            || extremes[2] > 39
            || extremes[3] < -39
            || (u > 135 && extremes[1] - extremes[0] < u)
        {
            self.bearings.truncate(start);
            return false;
        }
        true
    }

    fn parcel(&mut self, q: Rect, seed: u32, depth: usize) -> Result<(), String> {
        let fraction = self.building_line(q);
        if fraction <= 0. {
            return Ok(());
        }
        let mut dice = Stream(seed);
        if fraction < 0.83 && dice.range(0., 1.) > fraction + 0.17 {
            return Ok(());
        }
        // Split around a pad, never shrink a purchased building. Preserve
        // useful cross streets instead of dotting the gaps with towers.
        if self.permit.blocked(q.expanded(1.5)) {
            if depth >= 4 || q.u < 120. && q.v < 112. {
                return Ok(());
            }
            if self.permit.blocked(Rect { u: 3., v: 3., ..q })
                && [-1., 1.].into_iter().all(|i| {
                    [-1., 1.].into_iter().all(|j| {
                        self.permit.blocked(Rect {
                            u: 2.,
                            v: 2.,
                            ..q.shift(i * (q.u - 20.), j * (q.v - 18.))
                        })
                    })
                })
            {
                return Ok(());
            }
            let x = q.u > q.v || q.v < 112.;
            let split = if x { q.u } else { q.v };
            let half = (split * 0.5 - 3.).floor();
            for side in [-1., 1.] {
                let r = if x {
                    Rect {
                        u: half,
                        ..q.shift(side * (split - half), 0.)
                    }
                } else {
                    Rect {
                        v: half,
                        ..q.shift(0., side * (split - half))
                    }
                };
                self.parcel(r, dice.word(), depth + 1)?;
            }
            return Ok(());
        }
        // Reject impossible bearing layouts before surveying the site. Keep
        // the bearings provisional until this plot has passed the survey.
        let suspended = self.ground.blocked(q) || self.site.town.bins.blocked(q);
        let start = self.bearings.len();
        if suspended && !self.piers(q) {
            return Ok(());
        }
        // Test opposite corners first. The relief can only widen as we
        // proceed. All accepted plots still use the full 3x3 survey.
        let fringe = fraction < 0.85;
        let relief = if fringe {
            225. + fraction * 380.
        } else {
            1175.
        };
        let ceiling = if fringe { 1570. } else { 2600. };
        let mut hi = f64::NEG_INFINITY;
        let mut lo = f64::INFINITY;
        for (d, e) in [
            (-1., -1.),
            (1., 1.),
            (-1., 1.),
            (1., -1.),
            (0., 0.),
            (-1., 0.),
            (1., 0.),
            (0., -1.),
            (0., 1.),
        ] {
            let h = self.land.at(q.point(q.u * d, q.v * e))?;
            lo = lo.min(h);
            hi = hi.max(h);
            if hi - lo > relief || hi > ceiling || (fringe && lo < self.land.dry) {
                self.bearings.truncate(start);
                return Ok(());
            }
        }
        // Both existing addresses and their access ramps need head room.
        let [ax, az] = q.extent();
        let lower = self.site.roof(q.x, q.z, ax + 1., az + 1.);
        let (_, rise, belt) = self.plan.sector([q.x, q.z]);
        let tall = rise > 0.47 || (rise > 0.18 && belt > 0.17);
        let ground = hi + 42. + (hi - lo).min(240.) * 0.25;
        let canal = (0.5 + 0.5 * (q.x / 770. + q.z / 920. + self.plan.phase).cos()).powi(2);
        let apron_level = 180. + 80. + rise * 150. + canal * 71.;
        let crown = ground.max(lower + 74.).max(apron_level);
        let level = (crown / LIFT).ceil() * LIFT;
        let purpose = if tall && belt > -0.34 {
            2
        } else if belt < -0.38 && rise < 0.55 {
            3
        } else if belt.abs() < 0.19 || tall {
            1
        } else {
            0
        };
        let bottom = lo.floor() - 37.;
        self.permit.add(q, 1.);
        self.plots.push(Plot {
            fit: SiteFit {
                lot: q,
                level,
                depth: level - bottom,
                suspended,
            },
            min: bottom,
            high: hi,
            program: purpose,
            seed: dice.word(),
            main: depth == 0,
            monument: None,
        });
        Ok(())
    }

    // Local stations along four alignments. Different spans and staggered
    // changes of direction leave continuous sight lines for the expressway
    // alongside the terminal and short alleys at the district boundaries.
    fn spine(
        &mut self,
        p: Point,
        angle: f64,
        half: i32,
        depth: i32,
        seed: u32,
    ) -> Result<(), String> {
        let base = frame(p[0], p[1], 0., 0., angle);
        let mut key = Stream(seed);
        let mut back = -depth;
        while back + 105 < depth {
            let mut thickness = [308, 202, 270, 184, 248, 316, 154, 268][key.word() as usize % 8];
            if back + thickness + 140 > depth {
                thickness = depth - back
            }
            let v = (thickness / 2 - 5).min(178);
            if v < 50 {
                break;
            }
            let mut a = -half;
            while a + 160 < half {
                let mut length = [388, 604, 328, 514, 252, 470, 318, 540][key.word() as usize % 8];
                if a + length + 180 > half {
                    length = half - a
                }
                let gap = if key.word().is_multiple_of(7) { 18 } else { 5 };
                let u = (length / 2 - gap).min(334);
                if u >= 68 {
                    let run = Rect {
                        u: u as f64,
                        v: v as f64,
                        ..base.shift((a + length / 2) as f64, (back + thickness / 2) as f64)
                    };
                    self.parcel(run, key.word(), 0)?;
                }
                a += length;
            }
            back += thickness;
        }
        Ok(())
    }

    fn network(&mut self) -> Result<(), String> {
        let f = self.plan;
        let (x, z, u, v, _) = apron(f.theme);
        let (west, east, north, south) = (x - u, x + u, z - v, z + v);
        let mut dice = Stream(f.seed ^ 0x7da7d9e3);
        // Short avenues meet the apron at working tangents. Cut the rows at
        // different chainages so they never make a concentric airport ring.
        let right = match f.theme {
            Theme::Badlands => 2010,
            Theme::Ice => 1420,
            _ => 1720,
        };
        let left = match f.theme {
            Theme::Badlands => 913,
            Theme::Ice => 1100,
            _ => 980,
        };
        let drift = f.angle;
        // The oldest inland tram routes reserve the first traces through
        // the later, terminal-facing wards. Each curves back into a
        // different station concourse, dividing long unbroken frontages.
        let kink = match f.theme {
            Theme::Ice => -0.47,
            Theme::Badlands => 0.65,
            _ => 0.41,
        };
        for (centre, angle, length, breadth) in [
            ([east + 2130., z + 1790.], FRAC_PI_2 - kink, 3290, 620),
            (
                [east + 2620., z - 2400.],
                FRAC_PI_2 + 0.57 * kink,
                2740,
                813,
            ),
            (
                [west - 2520., z + 1680.],
                FRAC_PI_2 + 0.66 * kink,
                3630,
                726,
            ),
            ([west - 3030., z - 3380.], drift - 0.13, 3650, 776),
            ([x - 1670., north - 2410.], drift - 0.89, 2070, 603),
            ([x + 1560., south + 2820.], 0.65 * kink, 3510, 969),
        ] {
            self.spine(centre, angle, length, breadth, dice.word())?;
        }
        self.spine(
            [east + right as f64 + 13., z + 227.],
            FRAC_PI_2,
            3710,
            right,
            dice.word(),
        )?;
        self.spine(
            [west - left as f64 - 13., z - 174.],
            FRAC_PI_2,
            3180,
            left,
            dice.word(),
        )?;
        self.spine([x + 102., north - 1225.], 0., 3290, 1210, dice.word())?;
        self.spine([x - 210., south + 1473.], 0., 3420, 1460, dice.word())?;
        // Major manufacturing and residential watersheds. Each has its own
        // street bearing, plot rhythm and relationship to the central route.
        for (centre, angle, length, breadth) in [
            ([-5110., 1880.], drift + 0.12, 4450, 2360),
            ([4440., -4330.], drift + FRAC_PI_2, 5270, 2530),
            ([3500., 5430.], drift - 0.61, 5510, 2280),
            ([-2340., -5730.], drift - 0.34, 4710, 2110),
            ([6720., 1850.], drift + 1.17, 4840, 1790),
            ([-2410., 6740.], drift + 0.39, 4650, 2110),
            ([-5760., -2230.], drift + 1.23, 6590, 2890),
            ([-7340., 4150.], drift - 0.16, 5830, 2810),
            ([560., -6990.], drift + 0.7, 5180, 3170),
            ([7320., -1710.], drift - 0.27, 5480, 2830),
            ([-1420., 7940.], drift + 1.45, 6250, 2390),
            ([2560., 1420.], drift - 0.03, 4870, 3880),
            ([-2370., -1230.], drift + 0.31, 4020, 4350),
        ] {
            self.spine(centre, angle, length, breadth, dice.word())?;
        }
        // Offset outer settlements along the two outer shoulders of each
        // rail line, tapering away above the pass. Their inner ends also
        // mend the wedges left where the earlier survey axes turn.
        for j in 0..15 {
            let a = drift + 2.39996 * f64::from(j);
            let (s, c) = a.sin_cos();
            let r = 8840. + f64::from(j % 4) * 350.;
            self.spine(
                [c * r, -s * r],
                a + 0.46 + f64::from(j % 3) * 0.37,
                4180 + j % 3 * 480,
                1720 + j % 4 * 214,
                dice.word(),
            )?;
        }
        Ok(())
    }
}

fn contract(plots: &mut [Plot], plan: &Plan, lib: &Library) {
    // Landmarks belong to neighbourhoods. The foundry is on the industrial
    // flank, while the civic addresses follow the denser passenger approach.
    let mut seats: Vec<Point> = vec![];
    for role in [9, 10, 7, 8, 11, 12, 6, 2, 4, 5, 0, 1, 3] {
        let [u, v, _] = if role < 7 {
            lib.unique[role]
        } else {
            lib.citadels[role - 7]
        };
        let theta = role as f64 * 2.4 + plan.angle;
        let r = if role == 6 {
            290.
        } else if role < 7 {
            1480. + (role % 3) as f64 * 539.
        } else {
            3160. + (role % 3) as f64 * 718.
        };
        let [a, b] = plan.centre;
        let [tx, tz] = [a + r * theta.cos(), b + r * theta.sin()];
        let mut bid = f64::INFINITY;
        let mut choice = None;
        for (i, p) in plots.iter().enumerate() {
            let f = p.fit;
            let q = f.lot;
            if p.monument.is_some()
                || q.u < (u + 10) as f64
                || q.v < (v + 9) as f64
                || f.level > 1580.
                || seats.iter().any(|&[x, z]| (q.x - x).hypot(q.z - z) < 818.)
            {
                continue;
            }
            let waste = (q.u * q.v - f64::from(u * v)) * 0.047;
            let cost =
                (q.x - tx).hypot(q.z - tz) + waste + f.depth * 1.7 + (f.level - 570.).max(0.) * 2.1;
            if cost < bid {
                bid = cost;
                choice = Some(i);
            }
        }
        if let Some(i) = choice {
            let p = &mut plots[i];
            p.monument = Some(role);
            let q = p.fit.lot;
            seats.push([q.x, q.z]);
        }
    }
}

fn address(lib: &Library, entry: usize) -> StockPlan {
    if entry < TOWNS {
        lib.model(entry)
    } else if entry >= STACKS + lib.stacks.len() {
        let i = entry - STACKS - lib.stacks.len();
        StockPlan {
            family: 90 + i as i32,
            size: lib.fronts[i],
            variant: 0,
        }
    } else if entry >= STACKS {
        StockPlan {
            family: 52 + (entry - STACKS) as i32,
            size: lib.stacks[entry - STACKS],
            variant: 0,
        }
    } else {
        let i = entry - TOWNS;
        lib.home(i / 3, i % 3)
    }
}

// A different address can have almost the same street elevation. Read the
// signed envelope and the actual massing and facade schedules once. The
// estate additions occupy their published range starting at family 124.
#[derive(Clone, Copy, PartialEq, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
enum Outline {
    Bar,
    Cascade,
    Court,
    Kiln,
    Porch,
    Saw,
    Split,
    Vault,
    #[default]
    Other,
}

#[derive(Clone, Copy, PartialEq, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
enum Finish {
    Glass,
    Greenhouse,
    Iron,
    Portico,
    Terrace,
    #[default]
    Other,
}

#[derive(Clone, Copy, Deserialize, Default)]
struct Elevation {
    size: [i32; 3],
    plan: Outline,
    line: Finish,
}

fn elevations(lib: &Library) -> &'static [Elevation] {
    use Finish::*;
    use Outline::{Bar, Cascade, Court, Split};
    use std::sync::OnceLock;
    static DRAWINGS: OnceLock<Vec<Elevation>> = OnceLock::new();
    DRAWINGS.get_or_init(|| {
        let mut book = vec![Elevation::default(); 124];
        let original: Vec<Elevation> = serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/leases.json"
        ))
        .expect("estate elevations");
        book[16..46].copy_from_slice(&original);
        let additions: Vec<Elevation> = serde_json::from_str(include_str!(
            "../../../../../../web/src/sandbox/urban/estates/commissions.json"
        ))
        .expect("commission elevations");
        book.extend(additions);
        // The stacked addresses use a split, stepped, courtyard or slab
        // section with a communal walk, cargo lift, atrium or lobby.
        for (i, (plan, line)) in [
            (Cascade, Terrace),
            (Split, Glass),
            (Split, Iron),
            (Bar, Iron),
            (Court, Portico),
            (Bar, Terrace),
            (Split, Iron),
            (Cascade, Glass),
            (Court, Portico),
            (Split, Terrace),
            (Court, Portico),
            (Bar, Glass),
            (Cascade, Iron),
            (Split, Iron),
            (Split, Portico),
            (Split, Terrace),
        ]
        .into_iter()
        .enumerate()
        {
            book[52 + i].plan = plan;
            book[52 + i].line = line;
        }
        for (first, plans) in [
            (52, &lib.stacks[..]),
            (76, &lib.valley[..]),
            (82, &lib.commons[..]),
            (90, &lib.fronts[..]),
        ] {
            for (i, &size) in plans.iter().enumerate() {
                book[first + i].size = size
            }
        }
        book
    })
}

#[derive(Clone, Copy)]
struct Neighbour {
    x: i32,
    z: i32,
    u: i32,
    v: i32,
    h: i32,
    family: i32,
    turn: i32,
}

pub(super) struct Street {
    lots: Vec<Neighbour>,
    palette: Finish,
    stock: &'static [Elevation],
}

pub(super) struct View {
    neighbours: [Option<Neighbour>; 6],
    turn: i32,
    palette: Finish,
    stock: &'static [Elevation],
}

impl Street {
    pub(super) fn new(t: &Town, fit: SiteFit, lib: &Library, district: u32) -> Self {
        let mut street = Self {
            lots: Vec::with_capacity(24),
            palette: [
                Finish::Portico,
                Finish::Terrace,
                Finish::Iron,
                Finish::Greenhouse,
                Finish::Glass,
            ][district as usize % 5],
            stock: elevations(lib),
        };
        // Retain the actual neighbours at the last street joint. A change
        // of bearing or an isolated upper terrace breaks the sight line.
        let q = fit.lot;
        if let Some(&[x, z, u, v, y, _, c, s, start, count, purpose, _]) = t.capital.wards.last()
            && purpose != 12.
            && q.c == c
            && q.s == s
            && (fit.level - y).abs() < 100.
        {
            let dx = (x - q.x) * c - (z - q.z) * s;
            let dz = (x - q.x) * s + (z - q.z) * c;
            if dx.abs() < u + q.u + 62. && dz.abs() < v + q.v + 62. {
                for i in start as usize..start as usize + count as usize {
                    let [a, b, u, v, h, family, variant, turn] =
                        if let Some(&house) = t.capital.houses.get(i) {
                            house
                        } else {
                            let word = t.capital.frontage[i - t.capital.houses.len()];
                            let id = (word >> 21) as usize;
                            let model = frontage_home(lib, id).unwrap_or_else(|| StockPlan {
                                size: street.stock[id].size,
                                family: id as i32,
                                variant: 0,
                            });
                            let [u, v, h] = model.size;
                            if u == 0 {
                                continue;
                            }
                            [
                                ((word >> 9) & 1023) as i32 - 512,
                                (word & 511) as i32 - 256,
                                u,
                                v,
                                h,
                                model.family,
                                model.variant,
                                ((word >> 19) & 3) as i32,
                            ]
                        };
                    let (a, b) = (a + dx.round() as i32, b + dz.round() as i32);
                    if a.abs() <= q.u as i32 + u.max(v) + 62
                        && b.abs() <= q.v as i32 + u.max(v) + 62
                    {
                        street.record(
                            StockPlan {
                                size: [u, v, h],
                                family,
                                variant,
                            },
                            a,
                            b,
                            turn,
                        )
                    }
                }
            }
        }
        street
    }

    pub(super) fn record(&mut self, model: StockPlan, x: i32, z: i32, turn: i32) {
        let [mut u, mut v, h] = model.size;
        if turn % 2 == 1 {
            std::mem::swap(&mut u, &mut v)
        }
        self.lots.push(Neighbour {
            x,
            z,
            u,
            v,
            h,
            family: model.family,
            turn,
        })
    }

    // Place the origin at the near corner of the next bid. Both local
    // coordinates grow into the plot. A side street swaps its two axes.
    // Filter once per empty slot, not once for every catalogue entry.
    pub(super) fn view(&self, along: i32, lane: i32, hand: i32, bank: i32, turn: i32) -> View {
        let mut view = View {
            neighbours: [None; 6],
            turn,
            palette: self.palette,
            stock: self.stock,
        };
        let mut count = 0;
        for mut p in self.lots.iter().rev().copied() {
            if turn % 2 == 1 {
                (p.x, p.z, p.u, p.v) = (p.z, p.x, p.v, p.u)
            }
            p.x = p.x * hand - along;
            p.z = p.z * bank - lane;
            // Avoid diagonal neighbours that share only a corner.
            if p.x + p.u < -62
                || p.z + p.v < -62
                || p.x - p.u > 318
                || p.z - p.v > 212
                || p.x + p.u <= 0 && p.z + p.v <= 0
            {
                continue;
            }
            view.neighbours[count] = Some(p);
            count += 1;
            if count == view.neighbours.len() {
                break;
            }
        }
        view
    }
}

impl View {
    pub(super) fn bid(&self, model: StockPlan, price: f64, best: f64) -> f64 {
        let order = self.stock[model.family as usize];
        // The local firm can use its district stock. Only perform detailed
        // frontage comparisons if the bid can still win after that credit.
        let bid = price + if order.line == self.palette { 0.43 } else { 0. };
        if bid <= best {
            return bid;
        }
        let [u, v, h] = model.size;
        let mut worst: f64 = 0.;
        for p in self.neighbours.iter().flatten() {
            // Negative separation means the intervals span one another.
            // Compare only facades with a visible run in common. Use the
            // actual candidate width, which changes from bid to bid.
            let dx = (p.x - 2 * u).max(-p.x) - p.u;
            let dz = (p.z - 2 * v).max(-p.z) - p.v;
            if dx.min(dz) > -5 || dx.max(dz) > 62 {
                continue;
            }
            let face = dx < 0 && (p.turn + 2) % 4 == self.turn;
            let weight = if face {
                1.23
            } else if dx.max(dz) > 38 {
                0.72
            } else {
                1.
            };
            let other = self.stock[p.family as usize];
            let level = (h - p.h).abs() <= 4.max(h.max(p.h) / 6);
            let same_span = (u - p.u).abs() * 5 <= u.max(p.u);
            let mut repeat = if p.family == model.family { 8. } else { 0. };
            if level {
                repeat += if same_span { 3.35 } else { 0.94 };
            }
            if order.plan != Outline::Other && order.plan == other.plan {
                repeat += 1.79;
            }
            if order.line != Finish::Other && order.line == other.line {
                repeat += 0.79;
            }
            worst = worst.max(weight * repeat);
        }
        bid - worst
    }
}

// The upper street hangs from its own slab. Its buildings share the
// slab datum, never the ground below the street. Reuse the dimensions
// of the occupied vaults, plinths and narrow cores in urban/soffit.ts
// and urban/undercroft/survey.ts.
const SOFFIT: f64 = 36.55;
fn bearings(t: &mut Town, plots: &[Plot]) {
    let mut bottom = vec![0.; t.capital.bearings.len()];
    let seat = |tower: [i32; 3], turn: i32, u: f64, v: f64| {
        let [id, x, z] = tower;
        let plot = plots[id as usize].fit;
        let (u, v) = if turn % 2 == 0 { (u, v) } else { (v, u) };
        (
            Rect {
                u,
                v,
                ..plot.lot.shift(x as f64, z as f64)
            },
            plot.level - SOFFIT,
        )
    };
    for (id, tower) in t.capital.bearings.iter().copied().enumerate() {
        let (r, y) = seat(tower, 0, 11., 11.);
        bottom[id] = y;
        t.bins.add(r, y);
    }
    for &[id, tiers, _, turn] in &t.capital.vaults {
        let i = id as usize;
        let (r, y) = seat(t.capital.bearings[i], turn, 42., 29.);
        bottom[i] = y - 64. * tiers as f64;
        t.bins.span(r, bottom[i], y);
    }
    for &[id, _, turn, cm] in &t.capital.plinths {
        let i = id as usize;
        let (r, _) = seat(t.capital.bearings[i], turn, 31., 23.);
        t.bins.span(r, bottom[i] - cm as f64 * 0.01, bottom[i]);
    }
}

fn let_plot(t: &mut Town, p: Plot, plan: &Plan, lib: &Library) {
    let q = p.fit.lot;
    let start = t.capital.houses.len();
    let mut dice = Stream(p.seed);
    let (_, core, belt) = plan.sector([q.x, q.z]);
    if let Some(role) = p.monument {
        let (size, family) = if role < 7 {
            (lib.unique[role], 9 + role as i32)
        } else {
            (lib.citadels[role - 7], 46 + role as i32 - 7)
        };
        add(
            t,
            p.fit,
            StockPlan {
                size,
                family,
                variant: 0,
            },
            0,
            0,
            0,
        );
    } else {
        let mut recent = Vec::new();
        let mut fronts = Fronts::new();
        let (s, c) = plan.angle.sin_cos();
        let avenue = ((q.x * c - q.z * s) / 1536.).floor() as i32;
        let bank = ((q.z * c + q.x * s) / 974.).floor() as i32;
        let district = plan.seed
            ^ (avenue as u32).wrapping_mul(0x9e37_79b9)
            ^ (bank as u32).wrapping_mul(0x55b3_2787);
        let mut street = Street::new(t, p.fit, lib, district);
        // One large commission can replace several courses of leases.
        // Keep the opposite three corners and both through streets intact.
        let mut fund = Stream(p.seed ^ 0xa8a84246);
        let funded = (p.main || core > 0.3) && fund.word() % 5 < 2;
        let corner = if fund.word().is_multiple_of(2) { -1 } else { 1 };
        let bank = if fund.word().is_multiple_of(2) { -1 } else { 1 };
        let campus = funded
            .then(|| {
                lib.campus(
                    plan.theme,
                    p.program,
                    p.seed,
                    [
                        q.u as i32 - 15,
                        q.v as i32 - if p.main { 17 } else { 13 },
                        260,
                    ],
                )
            })
            .flatten();
        // Houses line the street first. Their entrances face the public
        // lane and the service edge faces the next lease, never the reverse.
        // Leave the centre cross street clear through both banks.
        for side in [-1, 1] {
            let turn = if side == 1 { 2 } else { 0 };
            let extent = q.v as i32 - 4;
            let mut lane = if p.main { 13 } else { 9 };
            let mut course = 0;
            while extent - lane >= 20 {
                let available = extent - lane;
                // Deep parcels on the through street can carry a full
                // structure, with a secondary mews behind them. A frontage
                // in a service alley only takes the stock that fits it.
                let depth = if available > 95 {
                    if course == 0 {
                        let limit = if p.program == 2 || core > 0.37 {
                            [60, 56, 62, 66, 58, 60]
                        } else {
                            [48, 54, 58, 52, 46, 62]
                        };
                        (available - 27).min(limit[dice.word() as usize % 6])
                    } else {
                        (available - 7) / 2
                    }
                } else {
                    available
                };
                let left = 9;
                for h in [-1, 1] {
                    let arm = Fronts::arm(course == 0, false, h);
                    let mut along = left + 2;
                    let outer = q.u as i32 - 4;
                    if side == bank
                        && h == corner
                        && let Some(asset) = campus
                    {
                        let [u, v, _] = asset.size;
                        if course == 0 {
                            add(t, p.fit, asset, (along + u) * h, side * (lane + v), turn);
                            street.record(asset, (along + u) * h, side * (lane + v), turn);
                            fronts.record(asset, arm);
                        }
                        // A shorter infill frontage may still fit between
                        // the civic flank and the end of this same street.
                        along += 2 * u + 6;
                    }
                    while outer - along >= 30 {
                        let view = street.view(along, lane, h, side, turn);
                        let mut best = f64::NEG_INFINITY;
                        let mut model = None;
                        let gap = if p.program == 3 {
                            5
                        } else {
                            2 + (dice.word() % 4) as i32
                        };
                        // Only signed floor plans that fit the street depth
                        // enter the bid. Choose by tenancy, neighbours and the
                        // actual remainder of the frontage, not by scaling.
                        for k in 0..STACKS + lib.stacks.len() + lib.fronts.len() {
                            let asset = address(lib, k);
                            let [u, v, height] = asset.size;
                            let rest = outer - along - 2 * u;
                            if rest < 0 || v * 2 > depth {
                                continue;
                            }
                            if k >= TOWNS && (5..7).contains(&((k - TOWNS) / 3)) {
                                continue;
                            }
                            let broad = (68..76).contains(&asset.family);
                            let purpose = if (90..102).contains(&asset.family) {
                                if course > 0 {
                                    // A through passage needs an unbroken approach.
                                    continue;
                                }
                                (asset.family - 90) as usize / 3
                            } else if broad {
                                if course > 0 || !p.main && core < 0.22 {
                                    continue;
                                }
                                // The shipyard belongs to the industrial waterfront.
                                // It isn't a residential tower with a steel finish.
                                match asset.family {
                                    69 => {
                                        if p.program == 3 {
                                            3
                                        } else {
                                            continue;
                                        }
                                    }
                                    71 | 75 => 0,
                                    70 | 73 => {
                                        if core > 0.16 {
                                            2
                                        } else {
                                            continue;
                                        }
                                    }
                                    _ => 1,
                                }
                            } else if k >= STACKS {
                                if course > 0
                                    || p.program == 3
                                    || core < 0.052
                                    || (height > 310 && core < 0.32)
                                {
                                    continue;
                                }
                                2
                            } else if k < TOWNS {
                                lib.rows[k].purpose
                            } else {
                                match asset.family {
                                    3 | 4 => 3,
                                    2 | 7 => 1,
                                    _ => 0,
                                }
                            };
                            let guided = match purpose {
                                2 => {
                                    if p.program == 2 {
                                        2.4
                                    } else if p.program == 3 || core < 0.15 {
                                        -2.2
                                    } else {
                                        0.9
                                    }
                                }
                                3 => {
                                    if p.program == 3 {
                                        2.9
                                    } else if course > 0 {
                                        0.0
                                    } else {
                                        -2.
                                    }
                                }
                                0 => {
                                    if p.program == 0 {
                                        2.1
                                    } else {
                                        1.1
                                    }
                                }
                                _ => {
                                    if p.program == 1 {
                                        2.2
                                    } else {
                                        0.69
                                    }
                                }
                            };
                            let height_bias = ((height as f64 / 140.).min(1.3) - 0.3)
                                * (1.1 * core + 0.27 * belt);
                            let mut score = dice.range(0., 2.8) + guided + height_bias;
                            if rest > 0 && rest < 32 {
                                score -= rest as f64 * 0.058;
                            }
                            if core > 0.12 && (32..54).contains(&rest) && depth >= 32 {
                                score -= 1.;
                            }
                            score -= f64::from((depth - 2 * v).max(0)) * 0.09;
                            if broad {
                                // A continuous public frontage can claim both
                                // leases on one side of the boulevard.
                                score += 1.27 + (u as f64 / 118.);
                                if recent.iter().any(|&prior| {
                                    (STACKS + 16..STACKS + lib.stacks.len()).contains(&prior)
                                }) {
                                    score -= 2.65
                                }
                            } else if (90..102).contains(&asset.family) {
                                score += if p.main { 0.61 } else { 0.28 };
                            } else if k >= STACKS {
                                // Keep the tall stock in streets, not a forest of
                                // detached crowns. Hold a break on the same side
                                // after each pair for daylight and cross views.
                                if recent
                                    .iter()
                                    .rev()
                                    .take(2)
                                    .filter(|&&a| (STACKS..STACKS + 16).contains(&a))
                                    .count()
                                    == 2
                                {
                                    continue;
                                }
                                score += core * 1.09 - 0.57;
                            } else if k >= TOWNS {
                                score -= 1.68 + 1.04 * core;
                            }
                            if !fronts.available(asset, arm) || recent.last() == Some(&k) {
                                continue;
                            }
                            if recent.iter().rev().take(8).any(|&prior| prior == k) {
                                score -= 5.6;
                            } else if fronts.already_here(asset) {
                                score -= 3.37;
                            }
                            let score = view.bid(asset, score, best);
                            if score > best {
                                best = score;
                                model = Some((asset, k));
                            }
                        }
                        let Some((a, k)) = model else { break };
                        let [u, v, _] = a.size;
                        let (x, z) = ((along + u) * h, side * (lane + v));
                        add(t, p.fit, a, x, z, turn);
                        street.record(a, x, z, turn);
                        fronts.record(a, arm);
                        recent.push(k);
                        along += u * 2 + gap;
                    }
                }
                course += 1;
                lane += depth + 7;
            }
        }
    }
    if p.fit.suspended {
        t.span(q, p.fit.level - SOFFIT, p.fit.level);
    } else {
        t.add(q, p.fit.level);
    }
    let use_code = if p.monument.is_some() {
        12
    } else {
        4 + p.program
    };
    let mask = if p.fit.suspended { 1 } else { 0 } + if p.main { 2 } else { 0 };
    t.capital.wards.push([
        q.x,
        q.z,
        q.u,
        q.v,
        p.fit.level,
        p.fit.depth,
        q.c,
        q.s,
        start as f64,
        (t.capital.houses.len() - start) as f64,
        use_code as f64,
        (u64::from(p.seed) * 4 + mask) as f64,
    ]);
}

// A nearby abutment can carry a bridge or keep a common grade, depending on
// the two site levels. Each face accepts at most one crossing. The centre of
// a public road and the joint on its opposite side meet at the same point.
pub(super) fn link(plots: &[Option<SiteFit>], t: &mut Town, sky: &Grid) {
    type Abutment = (usize, usize, Point);
    let mut ends: HashMap<(i32, i32), Vec<Abutment>> = HashMap::new();
    let mut pairs = vec![];
    for (i, p) in plots.iter().enumerate() {
        let Some(p) = p else {
            continue;
        };
        for d in 0..4 {
            let pt = super::axis_point(p.lot, d);
            let key = ((pt[0] / 180.).floor() as i32, (pt[1] / 180.).floor() as i32);
            for ax in -1..=1 {
                for az in -1..=1 {
                    if let Some(options) = ends.get(&(key.0 + ax, key.1 + az)) {
                        for &(j, e, other) in options {
                            let dist = (pt[0] - other[0]).hypot(pt[1] - other[1]);
                            if !(4.0..=173.).contains(&dist) {
                                continue;
                            }
                            let dir = [(other[0] - pt[0]) / dist, (other[1] - pt[1]) / dist];
                            let out = |q: Rect, id: usize| {
                                let (u, v) = match id {
                                    0 => (1., 0.),
                                    1 => (-1., 0.),
                                    2 => (0., 1.),
                                    _ => (0., -1.),
                                };
                                dir[0] * (q.c * u + q.s * v) + dir[1] * (q.c * v - q.s * u)
                            };
                            if out(p.lot, d) < 0.78 || out(plots[j].unwrap().lot, e) > -0.78 {
                                continue;
                            }
                            let step = (p.level - plots[j].unwrap().level).abs();
                            if step > 96. {
                                continue;
                            }
                            pairs.push((dist + step, i, d, j, e, pt, other));
                        }
                    }
                }
            }
            ends.entry(key).or_default().push((i, d, pt));
        }
    }
    pairs.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut open = vec![[true; 4]; plots.len()];
    let mut junctions = Grid::default();
    for (_, i, d, j, e, [x, z], [a, b]) in pairs {
        if !open[i][d] || !open[j][e] {
            continue;
        }
        let len = (a - x).hypot(b - z);
        let (c, s) = ((b - z) / len, (a - x) / len);
        let path = Rect {
            x: (a + x) * 0.5,
            z: (b + z) * 0.5,
            u: 4.5,
            v: (len * 0.5 - 4.).max(0.5),
            c,
            s,
        };
        if sky.blocked(path) || junctions.blocked(path) {
            continue;
        }
        let (y, h) = (plots[i].unwrap().level, plots[j].unwrap().level);
        let step = (y - h).abs();
        let kind = if d < 2 && e < 2 && step < len * 0.12 {
            0
        } else if step < len * 0.24 {
            1
        } else {
            2
        };
        if kind == 2 && step > len * 0.73 {
            continue;
        }
        let u = if kind == 0 { 9.8 } else { 4.5 };
        let rect = Rect {
            u,
            v: len * 0.5,
            ..path
        };
        junctions.add(rect, 1.);
        t.capital.walks.push([x, y, z, a, h, b, u, kind as f64]);
        t.span(
            rect,
            y.min(h) - 4.,
            y.max(h) + if kind == 0 { 1.4 } else { 6.4 },
        );
        open[i][d] = false;
        open[j][e] = false;
    }
}

pub(super) fn build(
    site: &mut Site,
    plan: &Plan,
    key: WorldKey,
    lib: &Library,
    land: &mut Land<'_>,
    grid: &mut Grid,
    street: &Grid,
) -> Result<(), String> {
    let mut works = Works {
        land,
        site,
        ground: street,
        plan,
        permit: protected(site, key)?,
        plots: vec![],
        bearings: vec![],
    };
    works.network()?;
    let mut plots = works.plots;
    let permit = works.permit;
    let mut towers = works.bearings;
    // In a common block, lift lower parcels to the next useful public
    // transfer floor. Keep major changes in level as terraces.
    let mut levels = HashMap::new();
    for p in &plots {
        let k = (
            (p.fit.lot.x / 1300.).floor() as i32,
            (p.fit.lot.z / 1300.).floor() as i32,
        );
        let entry = levels.entry(k).or_insert(0_f64);
        *entry = entry.max(p.fit.level);
    }
    for p in &mut plots {
        let q = p.fit.lot;
        let level = levels[&((q.x / 1300.).floor() as i32, (q.z / 1300.).floor() as i32)];
        if level - p.fit.level <= 108. {
            p.height(level)
        }
    }
    // The structural survey is carried out before the upper buildings
    // enter the contact grid. A lower shop cannot hang into an older roof.
    let vaults = occupy(&plots, &mut towers, site, street);
    site.town.capital.plinths = ground_floors(&plots, &mut towers, &vaults, site, street, land)?;
    site.town.capital.bearings = towers;
    site.town.capital.vaults = vaults;
    contract(&mut plots, plan, lib);
    let t = &mut site.town;
    let fronts: Vec<_> = plots
        .iter()
        .map(|p| p.monument.is_none().then_some(p.fit))
        .collect();
    link(&fronts, t, &permit);
    bearings(t, &plots);
    for p in plots {
        grid.add(p.fit.lot.expanded(2.), 1.);
        let_plot(t, p, plan, lib);
    }
    Ok(())
}

/// Infill is paid for by space under a particular deck. Follow the original
/// pier layout, moving a bearing in from an edge only when the new seat and
/// its entire shaft are clear of the old railways, roads and houses. Central
/// plant risers have to pass uninterrupted through all the tiers above.
fn occupy(plots: &[Plot], towers: &mut [[i32; 3]], site: &Site, street: &Grid) -> Vec<[i32; 4]> {
    let mut leases = Vec::new();
    let mut start = 0;
    for (index, plot) in plots.iter().enumerate() {
        if !plot.fit.suspended {
            continue;
        }
        let mut end = start;
        while end < towers.len() && towers[end][0] == index as i32 {
            end += 1
        }
        let q = plot.fit.lot;
        let mut occupied: Vec<[i32; 4]> = vec![];
        // The market and housing sit side by side on the passenger
        // deck. The crane hall and cold chain use the freight side.
        let district = match plot.program {
            0 => 0,
            1 => 3,
            2 => 2,
            _ => 1,
        };
        let mut dice = Stream(plot.seed ^ 0xbb3e1981);
        let ceiling = plot.fit.level - SOFFIT;
        for i in start..end {
            let [_, a, b] = towers[i];
            let side = if a.abs() * 2 > q.u as i32 && b.abs() * 2 < q.v as i32 {
                1
            } else {
                0
            };
            // Try to open a shop to the long side of the block first.
            for turn in [side, 1 - side] {
                let (u, v) = if turn == 0 { (42, 29) } else { (29, 42) };
                let (limit_x, limit_z) = (q.u as i32 - u - 7, q.v as i32 - v - 7);
                if limit_x < 0 || limit_z < 0 {
                    continue;
                }
                let x = a.clamp(-limit_x, limit_x);
                let z = b.clamp(-limit_z, limit_z);
                if occupied
                    .iter()
                    .any(|&[tx, tz, r, s]| (tx - x).abs() < r + u + 5 && (tz - z).abs() < s + v + 5)
                {
                    continue;
                }
                if (start..end).any(|j| {
                    j != i && (towers[j][1] - x).abs() < u + 17 && (towers[j][2] - z).abs() < v + 17
                }) {
                    continue;
                }
                let seat = Rect {
                    u: 11.,
                    v: 11.,
                    ..q.shift(x as f64, z as f64)
                };
                if (a != x || b != z) && (street.blocked(seat) || site.town.bins.blocked(seat)) {
                    continue;
                }
                let block = Rect {
                    u: u as f64,
                    v: v as f64,
                    ..seat
                };
                let [dx, dz] = block.extent();
                // The ceiling is below the primary utility girders.
                // Leave circulating space for trucks and actual trains.
                let lower = site.roof(block.x, block.z, dx + 3., dz + 3.);
                let ground = (plot.high + 18.).max(lower + 23.);
                let tiers = ((ceiling - ground) / 64.).floor().min(4.) as i32;
                if tiers < 1 {
                    continue;
                }
                let class = if occupied.is_empty() {
                    district
                } else {
                    let front = if plot.program == 3 {
                        [1, 3, 2]
                    } else {
                        [0, 2, 3]
                    };
                    front[(dice.word() % 3) as usize]
                };
                let face = if turn == 0 { b < 0 } else { a < 0 };
                towers[i] = [index as i32, x, z];
                leases.push([i as i32, tiers, class, turn + 2 * (face as i32)]);
                occupied.push([x, z, u, v]);
                break;
            }
        }
        start = end;
    }
    debug_assert_eq!(start, towers.len());
    leases
}

/// The plinth must fit at ground level, not just between the apartments
/// at the top. A few narrow piers remain where an older street occupies
/// the full span. A new retaining wall may never close off that street.
fn ground_floors(
    plots: &[Plot],
    towers: &mut [[i32; 3]],
    vaults: &[[i32; 4]],
    site: &Site,
    street: &Grid,
    land: &mut Land<'_>,
) -> Result<Vec<[i32; 4]>, String> {
    let mut high = vec![None; towers.len()];
    for &[i, tiers, _, turn] in vaults {
        high[i as usize] = Some((tiers, turn));
    }
    let mut bases = Vec::new();
    let mut start = 0;
    for (index, plot) in plots.iter().enumerate() {
        if !plot.fit.suspended {
            continue;
        }
        let mut end = start;
        while end < towers.len() && towers[end][0] == index as i32 {
            end += 1
        }
        let q = plot.fit.lot;
        let mut used = vec![];
        for i in start..end {
            let [_, a, b] = towers[i];
            if let Some((_, turn)) = high[i] {
                let (u, v) = if turn % 2 == 0 { (42, 29) } else { (29, 42) };
                used.push((i, a, b, u, v));
            }
        }
        for i in start..end {
            let [_, a, b] = towers[i];
            let (tiers, rot) = high[i].unwrap_or_else(|| {
                (
                    0,
                    if a.abs() > b.abs() {
                        if a < 0 { 3 } else { 1 }
                    } else if b < 0 {
                        2
                    } else {
                        0
                    },
                )
            });
            let ceiling = plot.fit.level - SOFFIT - f64::from(64 * tiers);
            for turn in [rot, (rot + 1) % 4] {
                if turn != rot && tiers > 0 {
                    break;
                }
                let (u, v) = if turn % 2 == 0 { (31, 23) } else { (23, 31) };
                let (lx, lz) = (q.u as i32 - u - 5, q.v as i32 - v - 5);
                if lx < 0 || lz < 0 {
                    continue;
                }
                let x = a.clamp(-lx, lx);
                let z = b.clamp(-lz, lz);
                if used.iter().any(|&(j, tx, tz, r, s)| {
                    i != j && (tx - x).abs() < r + u + 3 && (tz - z).abs() < s + v + 3
                }) {
                    continue;
                }
                if (start..end).any(|j| {
                    j != i && (towers[j][1] - x).abs() < u + 17 && (towers[j][2] - z).abs() < v + 17
                }) {
                    continue;
                }
                let r = Rect {
                    u: u as f64,
                    v: v as f64,
                    ..q.shift(x as f64, z as f64)
                };
                if site.town.bins.blocked(r.expanded(2.)) || street.blocked(r.expanded(2.)) {
                    continue;
                }
                // Survey front edge and both rear load points. Modest
                // embed masks the interpolation error of a coarser mesh.
                let mut foot = land.at([r.x, r.z])?;
                for k in [-1., 1.] {
                    for j in [-1., 1.] {
                        foot = foot.min(land.at(r.point(k * r.u, j * r.v))?);
                    }
                }
                let length = ceiling - foot + 9.;
                if !length.is_nan() && !(55. ..=912.).contains(&length) {
                    continue;
                }
                towers[i] = [index as i32, x, z];
                if tiers == 0 {
                    used.push((i, x, z, u, v));
                }
                let role = match plot.program {
                    3 => 2,
                    1 => 0,
                    _ => 1,
                };
                bases.push([i as i32, role, turn, (length * 100.).ceil() as i32]);
                break;
            }
        }
        start = end;
    }
    Ok(bases)
}
