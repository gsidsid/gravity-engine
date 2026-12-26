//! The road survey is the last operation allowed to move the ground.
//! Read the finished land, then lease street frontages, not isolated roofs.
//! A second row can only grow out of an occupied court with a side passage.
use super::{CELL_M, Section, Site, Stream, Theme, WorldKey, airfield, apron, centre};
use gravity_environment::planet::{Memo, Planet};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet, VecDeque};

type Point = [f64; 2];
// x,z, half x,z, entrance ASL, height, cos,sin, family, storey variant,
// buried skirt, entrance setback, road elevation, road slope along local x.
type Lot = [f64; 14];
type Key = (i32, i32);

#[derive(Deserialize)]
struct Stock {
    half: Point,
    heights: [f64; 3],
    court: f64,
}
#[derive(Deserialize)]
struct Line {
    path: Vec<Point>,
    stops: Vec<Point>,
}
#[derive(Deserialize)]
struct Landing {
    deck: Vec<Point>,
    hall: [f64; 6],
    tower: [f64; 6],
    stairs: [f64; 6],
    service: [f64; 6],
    crew: [f64; 6],
}
#[derive(Deserialize)]
struct Stands {
    alpine: Landing,
    ice: Landing,
    badlands: Landing,
    #[serde(rename = "clearRadius")]
    radius: f64,
}

#[derive(Default, Serialize)]
pub(super) struct Town {
    #[serde(skip_serializing_if = "Vec::is_empty")]
    urban: Vec<Lot>,
    // Pairs of indices. The first enters from a lane beside the second.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    terraces_out: Vec<[usize; 2]>,
    // x,z,yaw cosine,sine,level, low foundation, street slope
    #[serde(skip_serializing_if = "Vec::is_empty")]
    courts: Vec<[f64; 7]>,
    // x,z, deck,cos,sin,road datum
    #[serde(skip_serializing_if = "Vec::is_empty")]
    landings: Vec<[f64; 6]>,
    // x,z, datum,cos,sin, outer pier reach below deck, street datum
    #[serde(skip_serializing_if = "Vec::is_empty")]
    overlooks: Vec<[f64; 7]>,
    #[serde(skip)]
    decks: Vec<Vec<Point>>,
    #[serde(skip)]
    bins: Grid,
    #[serde(skip)]
    highest: f64,
}

#[derive(Clone, Copy, Debug)]
struct Rect {
    x: f64,
    z: f64,
    u: f64,
    v: f64,
    c: f64,
    s: f64,
}
impl Rect {
    fn flat(x: f64, z: f64, u: f64, v: f64) -> Self {
        Self {
            x,
            z,
            u,
            v,
            c: 1.,
            s: 0.,
        }
    }
    fn point(self, u: f64, v: f64) -> Point {
        [
            self.x + self.c * u + self.s * v,
            self.z - self.s * u + self.c * v,
        ]
    }
    fn shift(self, u: f64, v: f64) -> Self {
        let [x, z] = self.point(u, v);
        Self { x, z, ..self }
    }
    fn expanded(self, m: f64) -> Self {
        Self {
            u: self.u + m,
            v: self.v + m,
            ..self
        }
    }
    fn extent(self) -> Point {
        [
            self.c.abs() * self.u + self.s.abs() * self.v,
            self.s.abs() * self.u + self.c.abs() * self.v,
        ]
    }
    fn intersects(self, q: Self) -> bool {
        let (dx, dz) = (self.x - q.x, self.z - q.z);
        let c = (self.c * q.c + self.s * q.s).abs();
        let s = (self.c * q.s - self.s * q.c).abs();
        (dx * self.c - dz * self.s).abs() <= self.u + q.u * c + q.v * s
            && (dx * self.s + dz * self.c).abs() <= self.v + q.v * c + q.u * s
            && (dx * q.c - dz * q.s).abs() <= q.u + self.u * c + self.v * s
            && (dx * q.s + dz * q.c).abs() <= q.v + self.v * c + self.u * s
    }
    fn cells(self) -> impl Iterator<Item = Key> {
        let [u, v] = self.extent();
        let bin = |d: f64| (d / 128.).floor() as i32;
        (bin(self.x - u)..=bin(self.x + u))
            .flat_map(move |i| (bin(self.z - v)..=bin(self.z + v)).map(move |j| (i, j)))
    }
}

/// Store indices, not copies of long diagonals. A contact sample or scatter
/// probe should visit a street corner, not all of the city's buildings.
#[derive(Default)]
struct Grid {
    cells: HashMap<Key, Vec<usize>>,
    records: Vec<(Rect, f64)>,
}
impl Grid {
    fn add(&mut self, r: Rect, h: f64) {
        let i = self.records.len();
        for k in r.cells() {
            self.cells.entry(k).or_default().push(i);
        }
        self.records.push((r, h));
    }
    fn top(&self, r: Rect) -> f64 {
        let mut highest = f64::NEG_INFINITY;
        let mut test = |&(q, h): &(Rect, f64)| {
            if h > highest && r.intersects(q) {
                highest = h
            }
        };
        // A long trajectory may sweep beyond the whole chart.
        if r.u + r.v > 2400. {
            self.records.iter().for_each(test);
        } else {
            for cell in r.cells() {
                if let Some(keys) = self.cells.get(&cell) {
                    for &i in keys {
                        test(&self.records[i]);
                    }
                }
            }
        }
        highest
    }
    fn blocked(&self, r: Rect) -> bool {
        self.top(r).is_finite()
    }
}

impl Town {
    pub(super) fn peak(&self) -> f64 {
        self.highest
    }
    pub(super) fn roof(&self, x: f64, z: f64, dx: f64, dz: f64) -> f64 {
        let mut h = self.bins.top(Rect::flat(x, z, dx, dz));
        for (&[a, b, y, ..], edges) in self.landings.iter().zip(&self.decks) {
            if h >= y || (a - x).abs() > dx + 95. || (b - z).abs() > dz + 95. {
                continue;
            }
            // World axes of the swept box plus all eight clipped edges.
            if edges.iter().all(|p| p[0] < x - dx)
                || edges.iter().all(|p| p[0] > x + dx)
                || edges.iter().all(|p| p[1] < z - dz)
                || edges.iter().all(|p| p[1] > z + dz)
            {
                continue;
            }
            if edges
                .iter()
                .zip(edges.iter().cycle().skip(1))
                .all(|(&[u, v], &[p, q])| {
                    (p - u) * (z - v) - (q - v) * (x - u)
                        >= -dx * (q - v).abs() - dz * (p - u).abs()
                })
            {
                h = y;
            }
        }
        h
    }
    pub(super) fn is_deck(&self, x: f64, z: f64, roof: f64) -> bool {
        self.landings
            .iter()
            .any(|&[a, b, y, ..]| roof == y && (a - x).hypot(b - z) <= 36.)
    }
    fn add(&mut self, r: Rect, h: f64) {
        self.highest = self.highest.max(h);
        self.bins.add(r, h);
    }
}

struct Land<'a> {
    planet: &'a Planet,
    memo: Memo,
    dry: f64,
}
impl Land<'_> {
    fn at(&mut self, [x, z]: Point) -> Result<f64, String> {
        let n = Vec3::new(self.planet.definition().radius_m, x, -z).normalize();
        self.planet
            .view(n, CELL_M, &mut self.memo)
            .map(|v| v.height_m)
    }
    // Read all four load points, then the centre. Limit the uphill cut
    // with respect to the street. The downhill side can use a full storey
    // of exposed foundations. Do not promote it to another level parcel.
    fn seat(&mut self, q: Rect, road: f64, upper: f64, drop: f64) -> Result<Option<Point>, String> {
        let mut lo = road;
        let mut hi = road;
        for (u, v) in [(-q.u, -q.v), (q.u, -q.v), (q.u, q.v), (-q.u, q.v), (0., 0.)] {
            let h = self.at(q.point(u, v))?;
            lo = lo.min(h);
            hi = hi.max(h);
            if lo < self.dry || hi - lo > drop || hi - road > upper {
                return Ok(None);
            }
        }
        Ok(Some([hi + 0.62, lo - 2.6]))
    }
}

fn course(s: &Section) -> (f64, f64, f64) {
    let (x, z) = (s.b[0] - s.a[0], s.b[1] - s.a[1]);
    let d = x.hypot(z);
    (x / d, -z / d, d)
}
fn reserve(site: &Site, key: WorldKey) -> Result<Grid, String> {
    let mut grid = Grid::default();
    let (x, z, u, v, _) = apron(key.theme);
    grid.add(Rect::flat(x, z, u, v), 1.);
    let field = airfield(key.theme)?;
    for [x, z, u, v] in field.areas {
        grid.add(Rect::flat(x, z, u + 10., v + 10.), 1.);
    }
    for &[x, z, u, v, _, _, c, s] in &site.services {
        grid.add(Rect { x, z, u, v, c, s }.expanded(5.), 1.);
    }
    for &[x, z, r] in &site.pads {
        grid.add(Rect::flat(x, z, r + 32., r + 32.), 1.);
    }
    for d in &site.districts {
        grid.add(Rect::flat(d.x, d.z, d.half_x + 4., d.half_z + 4.), 1.);
    }
    // Protect the longitudinal final, including the missed approach.
    grid.add(Rect::flat(0., 0., 215., 10000.), 1.);
    for s in &site.roads {
        let (c, sn, d) = course(s);
        grid.add(
            Rect {
                x: (s.a[0] + s.b[0]) * 0.5,
                z: (s.a[1] + s.b[1]) * 0.5,
                u: d * 0.5 + 2.,
                v: s.half.max(s.end_half) + 3.,
                c,
                s: sn,
            },
            1.,
        );
    }
    for line in corridors(key)? {
        for [x, z] in line.path {
            grid.add(Rect::flat(x, z, 32., 32.), 1.)
        }
        for [x, z] in line.stops {
            grid.add(Rect::flat(x, z, 160., 160.), 1.)
        }
    }
    Ok(grid)
}
fn corridors(key: WorldKey) -> Result<Vec<Line>, String> {
    let theme = match (key.theme, key.seed) {
        (Theme::Ice, 50) => "ice",
        (Theme::Badlands, 39) => "badlands",
        (Theme::Alpine, 7) => "alpine",
        _ => return Ok(vec![]),
    };
    let mut all: HashMap<String, Vec<Line>> =
        serde_json::from_str(include_str!("../../../../web/src/sandbox/urban/rail.json"))
            .map_err(|e| e.to_string())?;
    Ok(all.remove(theme).unwrap_or_default())
}
pub(super) fn railway(key: WorldKey) -> Result<Vec<[f64; 3]>, String> {
    let mut keep = vec![];
    for line in corridors(key)? {
        for [x, z] in line.path {
            keep.push([x, z, 30.]);
        }
        for [x, z] in line.stops {
            keep.push([x, z, 128.]);
        }
    }
    Ok(keep)
}
/// The mouth of each new side street is a real destination. The head of
/// the street runs into a turning court with lay-bys and pedestrian access.
/// Where a wider bench survives, the court also supplies a small shuttle port.
fn arrivals(
    site: &mut Site,
    key: WorldKey,
    grid: &mut Grid,
    land: &mut Land<'_>,
) -> Result<(), String> {
    let property: Stands = serde_json::from_str(include_str!(
        "../../../../web/src/sandbox/headhouses/urban/survey.json"
    ))
    .map_err(|e| e.to_string())?;
    let model = match key.theme {
        Theme::Ice => property.ice,
        Theme::Badlands => property.badlands,
        _ => property.alpine,
    };
    let hash = |p: Point| p.map(|v| (v + 0.).to_bits());
    let incoming: HashSet<_> = site.roads.iter().map(|r| hash(r.b)).collect();
    let town = &mut site.town;
    for section in &site.roads {
        let [x, z] = section.a;
        if incoming.contains(&hash(section.a))
            || site
                .districts
                .iter()
                .any(|d| (x - d.x).abs() <= d.half_x + 20. && (z - d.z).abs() <= d.half_z + 20.)
        {
            continue;
        }
        let (tx, neg_z, d) = course(section);
        let y = section.deck[0];
        let bearing = Rect {
            x,
            z,
            u: 23.,
            v: 20.,
            c: -neg_z,
            s: tx,
        };
        let mut low = y;
        for dx in [-21., 21.] {
            low = low.min(land.at(bearing.point(dx, -16.))?);
        }
        let grade = (section.deck[1] - y) / d;
        let level = y + 0.44;
        town.courts
            .push([x, z, bearing.c, bearing.s, level, y - low + 3., grade]);
        town.add(bearing, level + 0.22);
        grid.add(bearing.expanded(3.), 1.);
        let q = Rect {
            u: 63.,
            v: 63.,
            ..bearing.shift(0., -125.)
        };
        if grid.blocked(q.expanded(6.))
            || town
                .landings
                .iter()
                .any(|r| (r[0] - q.x).hypot(r[1] - q.z) < 840.)
        {
            continue;
        }
        let Some([deck, bottom]) = land.seat(q, y, 1.8, 11.)? else {
            continue;
        };
        if deck - bottom > 16. || land.at(bearing.point(0., -44.))? > deck + 0.4 {
            continue;
        }
        town.landings.push([q.x, q.z, deck, q.c, q.s, level]);
        site.pads.push([q.x, q.z, property.radius]);
        town.decks
            .push(model.deck.iter().map(|&[a, b]| q.point(a, b)).collect());
        for [a, b, u, v, _, roof] in [
            model.hall,
            model.tower,
            model.stairs,
            model.service,
            model.crew,
        ] {
            town.add(
                Rect {
                    u,
                    v,
                    ..q.shift(a, b)
                },
                deck + roof,
            );
        }
        let start = model.deck[4][1];
        let length = 125. - start - bearing.v;
        town.add(
            Rect {
                u: 5.,
                v: length * 0.5,
                ..q.shift(0., start + length * 0.5)
            },
            deck.max(level) + 11.,
        );
        grid.add(q.expanded(7.), 1.);
        grid.add(
            Rect {
                u: 8.,
                v: 35.,
                ..q.shift(0., 80.)
            },
            1.,
        );
    }
    Ok(())
}

fn belvedere(
    town: &mut Town,
    land: &mut Land<'_>,
    grid: &mut Grid,
    street: Rect,
    road: f64,
) -> Result<bool, String> {
    // A recessed road shoulder, two sockets anchored to the high side,
    // exposed columns on the drop. The view must really open downhill.
    let q = Rect {
        u: 16.,
        v: 22.,
        ..street.shift(0., -27.)
    };
    if grid.blocked(q.expanded(2.))
        || town
            .overlooks
            .iter()
            .any(|r| (r[0] - q.x).hypot(r[1] - q.z) < 940.)
    {
        return Ok(false);
    }
    let mut low = road;
    for x in [0., -14., 14.] {
        let back = land.at(q.point(x, -21.))?;
        if back > road - 7.5 || back < road - 67. {
            return Ok(false);
        }
        let mid = land.at(q.point(x, 0.))?;
        if land.at(q.point(x, 17.))? > road + 0.65 || mid > road - 1. {
            return Ok(false);
        }
        low = low.min(back.min(mid));
    }
    let y = road + 1.75;
    town.overlooks
        .push([q.x, q.z, y, q.c, q.s, y - low + 5., road]);
    town.add(q, y + 1.32);
    town.add(
        Rect {
            u: 9.,
            v: 4.,
            ..q.shift(0., 9.)
        },
        y + 5.5,
    );
    grid.add(q.expanded(2.), 1.);
    Ok(true)
}

fn frontage(
    site: &mut Site,
    key: WorldKey,
    land: &mut Land<'_>,
    grid: &mut Grid,
    stock: &[Stock],
) -> Result<(), String> {
    let [cx, cz] = centre(key.theme);
    let (px, pz, pu, pv, _) = apron(key.theme);
    let town = &mut site.town;
    let mut rng = Stream(key.seed ^ 0x32d3_44f9);
    // Quantise along a continuous centreline. Cutting the same road into
    // many short bends must never concentrate a building on each vertex.
    for section in &site.roads {
        let (tx, nz, d) = course(section);
        for sign in [-1., 1.] {
            let period = if section.half >= 12. { 60. } else { 51. };
            let phi = if sign < 0. { 11. } else { 36. };
            let mut step = (phi - section.offset).rem_euclid(period);
            while step < d {
                let t = step / d;
                step += period;
                let [x, z] = [0, 1].map(|i| section.a[i] + (section.b[i] - section.a[i]) * t);
                let w = section.half + (section.end_half - section.half) * t;
                let grade = (section.deck[1] - section.deck[0]) / d * sign;
                let road = section.deck[0] + grade * sign * t * d;
                let street = Rect {
                    x,
                    z,
                    c: tx * sign,
                    s: nz * sign,
                    u: 0.,
                    v: 0.,
                }
                .shift(0., -w);
                let r = (x - cx).hypot((z - cz) * 0.88);
                let edge = ((x - px).abs() - pu).max((z - pz).abs() - pv).max(0.);
                // High occupancy radiates from passenger service. Secondary
                // jobs follow arterials; small local groups gather beside
                // existing depots rather than isolated peaks.
                let core = (1. - r / 2460.).clamp(0., 1.);
                let apron = (1. - edge / 4500.).clamp(0., 1.);
                let near = site.districts.iter().any(|d| {
                    (d.x - x).abs() < d.half_x + 380. && (d.z - z).abs() < d.half_z + 380.
                });
                let demand = (0.14
                    + apron * 0.98
                    + core * 0.82
                    + if near { 0.28 } else { 0. }
                    + if w > 12. { 0.14 } else { 0. })
                .min(1.);
                if rng.range(0., 1.) > demand {
                    continue;
                }
                // On a contour the high and low sides have different uses.
                let district = ((x / 413.).floor() as i32).wrapping_mul(4937)
                    ^ ((z / 487.).floor() as i32).wrapping_mul(3779)
                    ^ (key.seed as i32);
                let industrial = core < 0.19
                    && (district & 7 < if key.theme == Theme::Badlands { 5 } else { 3 });
                let roll = rng.word() % 10;
                let kind = match (industrial, roll) {
                    (true, 0..=3) if w >= 11. => 3,
                    (true, 0..=7) => 4,
                    (_, 0..=2) if core > 0.17 && w > 11. => 2,
                    (_, 0..=2) if edge > 1600. => 0,
                    (_, 0..=4) => 1,
                    (_, 5..=6) => 7,
                    (_, 7) => 8,
                    _ => 0,
                };
                let mut family = kind;
                let mut row_street = street;
                let mut parent = None;
                let mut level = road;
                let count = if core > 0.39 {
                    5
                } else if demand >= 0.99 {
                    3
                } else if near || demand > 0.64 {
                    2
                } else {
                    1
                };
                for depth in 0..count {
                    if depth > 0 {
                        if rng.range(0., 1.) > demand * 0.8 + core * 0.45 {
                            break;
                        }
                        family = if industrial {
                            4
                        } else if depth == 1 && core > 0.21 {
                            1
                        } else if district & 1 == 1 {
                            8
                        } else {
                            0
                        };
                    }
                    let kit = &stock[family];
                    let [u, v] = kit.half;
                    let walk = if depth > 0 { 12. } else { kit.court };
                    let rect = Rect {
                        u,
                        v,
                        ..row_street.shift(0., -walk - v)
                    };
                    // Include the front garden/drive and a side path in the
                    // lease. Leave the last few metres free for the verge.
                    let reach = if depth == 0 { walk - 7. } else { walk - 2. };
                    let area = Rect {
                        u: u + 3.3,
                        v: v + reach * 0.5,
                        ..rect.shift(0., reach * 0.5)
                    };
                    if grid.blocked(area) {
                        break;
                    }
                    let rise = if depth == 0 {
                        3.2 + grade.abs() * u
                    } else {
                        4.8
                    };
                    let Some([y, bottom]) = land.seat(rect, level, rise, 12.)? else {
                        if depth == 0 && grade.abs() < 0.072 && (town.overlooks.len() < 32) {
                            belvedere(town, land, grid, street, road)?;
                        }
                        break;
                    };
                    let variant = if core > 0.34 && depth < 2 {
                        2
                    } else if edge > 3400. || depth >= 3 {
                        0
                    } else {
                        (rng.word() as usize % 2) + usize::from(near && depth == 0)
                    };
                    let i = town.urban.len();
                    town.urban.push([
                        rect.x,
                        rect.z,
                        u,
                        v,
                        y,
                        kit.heights[variant],
                        rect.c,
                        rect.s,
                        family as f64,
                        variant as f64,
                        y - bottom,
                        walk,
                        level,
                        if depth == 0 { grade } else { 0. },
                    ]);
                    if let Some(prev) = parent {
                        town.terraces_out.push([i, prev]);
                    }
                    parent = Some(i);
                    row_street = rect.shift(0., -v);
                    level = y;
                    grid.add(area, 1.);
                }
            }
        }
    }
    Ok(())
}

/// A skyline belongs to a continuous body of occupied streets. Measure
/// actual neighbors *after* rejecting troublesome lots. Grow a single
/// connected crown from the busiest surviving block on the passenger side.
/// Never grow a distant tower just because its random stream says so.
fn skyline(t: &mut Town, key: WorldKey, stock: &[Stock]) {
    let [x, z] = centre(key.theme);
    let mut near = vec![vec![]; t.urban.len()];
    let mut core = vec![];
    let mut seed = None;
    let mut best = f64::NEG_INFINITY;
    for (i, b) in t.urban.iter().enumerate() {
        if (b[0] - x).hypot(b[1] - z) < 1500. {
            core.push(i)
        }
    }
    for &i in &core {
        let p = t.urban[i];
        for &j in &core {
            let q = t.urban[j];
            if i != j && (p[4] - q[4]).abs() < 30. && (p[0] - q[0]).hypot(p[1] - q[1]) < 172. {
                near[i].push(j);
            }
        }
        let score = near[i].len() as f64 - (p[0] - x).hypot(p[1] - z) / 65.;
        if near[i].len() >= 8 && score > best {
            best = score;
            seed = Some(i);
        }
    }
    if let Some(i) = seed {
        let [a, b, ..] = t.urban[i];
        let mut visited = HashSet::from([i]);
        let mut queue = VecDeque::from([i]);
        while let Some(i) = queue.pop_front() {
            let p = &mut t.urban[i];
            let radius = (p[0] - a).hypot((p[1] - b) * 0.82);
            if radius > 980. || near[i].len() < 5 {
                continue;
            }
            for &j in &near[i] {
                if visited.insert(j) {
                    queue.push_back(j);
                }
            }
            if near[i].len() < 8 || p[2] < 19. || p[13].abs() > 0.07 {
                continue;
            }
            // Keep the certified footprint. Variant controls real storeys,
            // with a double-height civic atrium on the tallest buildings.
            let v = if radius < 214. && near[i].len() >= 12 {
                2
            } else if radius < 495. {
                1
            } else {
                0
            };
            let family = if p[2] >= 23. && v >= 1 && i % 3 == 0 {
                6
            } else {
                5
            };
            p[8] = family as f64;
            p[9] = v as f64;
            p[5] = stock[family].heights[v];
        }
    }
    for i in 0..t.urban.len() {
        let [x, z, u, v, y, h, c, s, ..] = t.urban[i];
        t.add(Rect { x, z, u, v, c, s }, y + h);
    }
}

impl Site {
    pub(in crate::planet) fn grow(&mut self, key: WorldKey, planet: &Planet) -> Result<(), String> {
        let stock: Vec<Stock> =
            serde_json::from_str(include_str!("../../../../web/src/sandbox/urban/stock.json"))
                .map_err(|e| e.to_string())?;
        let mut land = Land {
            planet,
            memo: Memo::default(),
            dry: key.sea_level_m().unwrap_or(-10.) + 3.,
        };
        let mut grid = reserve(self, key)?;
        arrivals(self, key, &mut grid, &mut land)?;
        frontage(self, key, &mut land, &mut grid, &stock)?;
        skyline(&mut self.town, key, &stock);
        Ok(())
    }
}
