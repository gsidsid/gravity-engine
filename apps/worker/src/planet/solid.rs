//! Hull contact with the surveyed city, rocks and trees. Buildings are
//! drawn from the resolved world's contact records. Rocks are the triangles
//! of the finest tile and trunks follow the axes and radii of visible trees.
use super::{World, WorldKey, rotate, stones};
use crate::{airframe, harm};
use gravity_contact::strike::{self, Blow, Bulk, Isometry, Obstacle, Part, Path, SharedShape};
use gravity_spatial::{Point, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::{cell::RefCell, collections::HashMap, rc::Rc};

mod response;
pub(crate) use response::{Balance, Motion};

/// Blows in one step. More would have to come from a thicket of trunks.
const BLOWS: usize = 6;
/// Bark and rock on a hull.
const FRICTION: f64 = 0.35;
/// Wood crushes much sooner than a frame does, so the hull takes the smaller
/// share of what it costs to break a trunk.
const SHARE: f64 = 0.3;
/// Energy to break a living conifer, in J for its width in cm: Dorren and
/// Berger, Tree Physiology 26 (2006), from trunks hit by a swung trolley.
fn breaks_j(width_m: f64) -> f64 {
    38.7 * (100. * width_m).powf(2.31)
}
/// Numbers for each point of a trunk: east, up and south of its foot, radius.
const KNOT: usize = 4;
/// Sides of a trunk.
const SIDES: u32 = 12;
/// Keep at most this many convex hulls from the preceding contact query.
/// Charge by pairs of rings, not by trees: one stem can have many knots.
const TRUNK_SEGMENTS: usize = 1024;

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct End {
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    pub attitude_xyzw: [f64; 4],
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    world: WorldKey,
    time_s: f64,
    step_s: f64,
    from: End,
    to: End,
    /// In body axes.
    omega_rad_s: Vec3,
    mass_kg: f64,
    inertia_kg_m2: f64,
    balance: Option<Balance>,
    /// Parts that are no longer there.
    lost: Vec<usize>,
    /// A flight that checks terrain and legs separately asks for surveyed
    /// structures here, even on a step far above the ground.
    #[serde(default)]
    structures: bool,
    /// Original dry mass and current wear, in hull order. The same limits
    /// drive hardware damage and the impulse transmitted through each root.
    dry_kg: Option<f64>,
    #[serde(default)]
    wear: Vec<harm::Level>,
    /// Rocks near the ship: low and high half of the key.
    rocks: Vec<[u32; 2]>,
    /// Trees near the ship: the caller's own number, and the foot.
    trunks: Vec<Tree>,
    parts: Box<RawValue>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Tree {
    id: u32,
    east_m: f64,
    south_m: f64,
    knots: Vec<f64>,
}

/// One hit on the hull, in body axes.
#[derive(Debug, Serialize)]
pub(crate) struct Hit {
    pub fraction: f64,
    pub part: usize,
    pub at_m: Vec3,
    /// Into the ship.
    pub normal: Vec3,
    pub speed_m_s: f64,
    /// What the ship takes of it.
    pub energy_j: f64,
    pub width_m: f64,
    pub kind: &'static str,
}

#[derive(Debug, Serialize)]
struct Felled {
    id: u32,
    /// The way that it falls, east and south, and the speed of the push.
    way: [f64; 2],
    speed_m_s: f64,
}

/// The end of the step after all blows.
#[derive(Debug, Serialize)]
struct Outcome {
    position_m: Vec3,
    velocity_m_s: Vec3,
    attitude_xyzw: [f64; 4],
    omega_rad_s: Vec3,
    hits: Vec<Hit>,
    felled: Vec<Felled>,
}

/// Rocks as contact knows them. They are made when a ship comes near.
struct Rocks {
    world: WorldKey,
    known: HashMap<u64, (stones::Lump, Option<Obstacle>)>,
}
type Hull = (String, Rc<Vec<Part>>);
type TrunkShapes = HashMap<Vec<u64>, SharedShape>;
thread_local! {
    static ROCKS: RefCell<Option<Rocks>> = const { RefCell::new(None) };
    static HULL: RefCell<Option<Hull>> = const { RefCell::new(None) };
    static TRUNKS: RefCell<TrunkShapes> = RefCell::default();
}
/// Rocks that are kept, and the smallest that a ship feels. Its feet press
/// smaller ones into the ground.
const KEPT: usize = 4096;
const LEAST_M: f64 = 0.5;

/// Rocks with their middle in a square of the landing chart: key (low and high
/// 32 bits), east, south and width of each. The caller leaves out those that it
/// does not draw, and names the others when it asks for blows.
pub fn rocks(world: WorldKey, low: [f64; 2], side: f64) -> Result<Vec<f64>, String> {
    let w = world.resolve()?;
    let found = stones::lumps(&w, low, side, LEAST_M)?;
    ROCKS.with_borrow_mut(|slot| {
        let fits = |r: &&mut Rocks| r.world == world && r.known.len() < KEPT;
        let kept = match slot.as_mut().filter(fits) {
            Some(r) => r,
            None => slot.insert(Rocks {
                world,
                known: HashMap::new(),
            }),
        };
        let row = |r: stones::Lump| {
            let row = [
                (r.key() & 0xffff_ffff) as f64,
                (r.key() >> 32) as f64,
                r.centre()[0],
                r.centre()[2],
                r.width(),
            ];
            kept.known.entry(r.key()).or_insert((r, None));
            row
        };
        Ok(found.into_iter().flat_map(row).collect())
    })
}

pub(crate) fn hull(text: &str) -> Result<Rc<Vec<Part>>, String> {
    if let Some(found) = HULL.with_borrow(|h| {
        let (_, parts) = h.as_ref().filter(|(key, _)| key == text)?;
        Some(parts.clone())
    }) {
        return Ok(found);
    }
    #[derive(Deserialize)]
    struct Shape {
        points_m: Vec<Vec3>,
    }
    let shapes: Vec<Shape> = serde_json::from_str(text).map_err(|e| e.to_string())?;
    let parts = shapes.iter().enumerate().map(|(i, s)| {
        let points: Vec<_> = s.points_m.iter().map(|v| Point::from(*v)).collect();
        Part::convex(i, &points)
    });
    let made = Rc::new(parts.collect::<Result<Vec<_>, _>>()?);
    HULL.set(Some((text.into(), made.clone())));
    Ok(made)
}

/// Flight axes and the axes around a place: east, up and south there. Distances
/// are those of the chart, which are true to a millimetre near the ship.
struct Chart<'a> {
    world: &'a World,
    turn: Rotation,
    spin: f64,
    radius: f64,
    rot: f64,
}
impl<'a> Chart<'a> {
    fn new(world: &'a World, r: Vec3, seconds: f64) -> Self {
        let d = world.planet.definition();
        let rot = d.spin_rad_s * seconds;
        let up = world.in_chart(rotate(r, -rot)).normalize();
        let south = (-Vec3::z() - up * -up.z).normalize();
        let east = up.cross(&south);
        let row = |v| rotate(world.on_planet(v), rot).transpose();
        let axes = nalgebra::Matrix3::from_rows(&[row(east), row(up), row(south)]);
        Self {
            world,
            turn: Rotation::from_matrix(&axes),
            spin: d.spin_rad_s,
            radius: d.radius_m,
            rot,
        }
    }
    fn place(&self, r: Vec3, later: f64) -> Vec3 {
        let v = self
            .world
            .in_chart(rotate(r, -self.rot - self.spin * later));
        let scale = self.radius / v.x;
        Vec3::new(v.y * scale, r.norm() - self.radius, -v.z * scale)
    }
    fn motion(&self, e: &End) -> Vec3 {
        self.turn * (e.velocity_m_s - Vec3::z().cross(&e.position_m) * self.spin)
    }
}

fn trunk_shape(knots: &[f64]) -> Result<SharedShape, String> {
    let mut shapes = vec![];
    let ring = |k: &[f64; KNOT]| {
        let [x, y, z, r] = *k;
        (0..SIDES).map(move |i| {
            let a = f64::from(i) * std::f64::consts::TAU / f64::from(SIDES);
            Point::new(x + r * a.cos(), y, z + r * a.sin())
        })
    };
    for two in knots.as_chunks::<KNOT>().0.windows(2) {
        let points: Vec<_> = ring(&two[0]).chain(ring(&two[1])).collect();
        let shape = SharedShape::convex_hull(&points).ok_or("a flat trunk")?;
        shapes.push((Isometry::identity(), shape));
    }
    Ok(SharedShape::compound(shapes))
}

/// Adjacent steps usually test the same trees. Only the local shape is a
/// function of the knots alone. Query today's ground, rebuild the placement
/// and bounds, and preserve input order even if tree IDs or the chart change.
fn plant(
    w: &World,
    trees: &[Tree],
    previous: &mut TrunkShapes,
    obstacles: &mut Vec<Obstacle>,
    mut room: usize,
) -> Result<(), String> {
    let mut keep = TrunkShapes::new();
    for t in trees {
        let foot = w
            .spot([t.east_m, t.south_m])
            .ok_or("a trunk outside the land")?
            .height;
        let segments = t.knots.len() / KNOT - 1;
        let shape = if segments > room {
            // Never drop a tree or change its geometry to meet the budget.
            trunk_shape(&t.knots)?
        } else {
            let key: Vec<_> = t.knots.iter().map(|n| n.to_bits()).collect();
            if let Some(known) = keep.get(&key) {
                known.clone()
            } else {
                let shape = match previous.remove(&key) {
                    Some(shape) => shape,
                    None => trunk_shape(&t.knots)?,
                };
                room -= segments;
                keep.insert(key, shape.clone());
                shape
            }
        };
        obstacles.push(Obstacle::new(
            Isometry::translation(t.east_m, foot, t.south_m),
            shape,
        ));
    }
    *previous = keep;
    Ok(())
}
/// Width of a trunk where it is hit.
fn width(t: &Tree, height: f64) -> f64 {
    let knots = t.knots.as_chunks::<KNOT>().0;
    let two = knots.windows(2).find(|k| k[1][1] >= height);
    let [a, b] = two.map_or([knots[knots.len() - 1]; 2], |k| [k[0], k[1]]);
    let f = ((height - a[1]) / (b[1] - a[1]).max(1e-6)).clamp(0., 1.);
    2. * (a[3] + (b[3] - a[3]) * f)
}

/// A part, and the name of the thing that it touches.
type Touching = (usize, (&'static str, usize));

#[derive(Clone, Copy)]
enum Thing {
    Rock(usize, f64),
    Trunk(usize),
    Structure(usize),
}
impl Thing {
    fn name(self) -> (&'static str, usize) {
        match self {
            Self::Rock(i, _) => ("rock", i),
            Self::Trunk(i) => ("trunk", i),
            Self::Structure(i) => ("structure", i),
        }
    }
}

pub fn bump(input: &str) -> Result<Option<String>, String> {
    resolve(read_step(input)?, false)
}

fn read_step(input: &str) -> Result<Input, String> {
    if input.len() > 200_000 {
        return Err("oversize contact request".into());
    }
    serde_json::from_str(input).map_err(|e| e.to_string())
}

/// A dense stand can exceed the JSON limit with fewer than a hundred
/// stems. Keep the same 256 stems the page selected, in the same order.
/// Each record is the page ID, east, south, knot count, then x,y,z,r per
/// knot. All four fields of every knot retain double precision.
pub fn bump_nearby(input: &str, mut packed: &[f64]) -> Result<Option<String>, String> {
    let mut q = read_step(input)?;
    if !q.trunks.is_empty() || packed.len() > 256 * (4 + KNOT * 256) {
        return Err("invalid packed trunk list".into());
    }
    while !packed.is_empty() {
        let [id, east_m, south_m, count, rest @ ..] = packed else {
            return Err("missing trunk header".into());
        };
        if q.trunks.len() >= 256
            || *id != f64::from(*id as u32)
            || !east_m.is_finite()
            || !south_m.is_finite()
            || !(2.0..=256.0).contains(count)
            || count.fract() != 0.
        {
            return Err("trunk header outside limits".into());
        }
        let (knots, tail) = rest
            .split_at_checked(*count as usize * KNOT)
            .ok_or("missing trunk knots")?;
        if knots.iter().any(|n| !n.is_finite()) {
            return Err("invalid trunk knot".into());
        }
        q.trunks.push(Tree {
            id: *id as u32,
            east_m: *east_m,
            south_m: *south_m,
            knots: knots.to_vec(),
        });
        packed = tail;
    }
    resolve(q, true)
}

/// The hull translates linearly and follows the short rotation in Path::at.
/// Every point of a part moves at most angle times its reach under that
/// rotation. Expand the endpoint translation sweep by that much on all
/// axes, plus a centimetre against floating point roundoff. A stem ring
/// lies in its knot's horizontal disc and every segment is a convex hull
/// of two rings. A separation here rules out contact at *every* look.
fn clear_of_trunks(w: &World, parts: &[Part], path: &Path, trees: &[Tree]) -> Result<bool, String> {
    let angle = path.from.rotation.angle_to(&path.to.rotation);
    let way = path.to.translation.vector - path.from.translation.vector;
    let mut low = Vec3::repeat(f64::INFINITY);
    let mut high = -low;
    for part in parts {
        let ball = part.shape.compute_local_bounding_sphere();
        let reach = ball.center().coords.norm() + ball.radius();
        let pad = Vec3::repeat(angle * reach + 0.01);
        let bounds = part.shape.compute_aabb(&path.from);
        low = low.inf(&(bounds.mins.coords - pad));
        high = high.sup(&(bounds.maxs.coords + pad));
    }
    low += way.inf(&Vec3::zeros());
    high += way.sup(&Vec3::zeros());
    for t in trees {
        let mut bottom = Vec3::repeat(f64::INFINITY);
        let mut top = -bottom;
        for &[x, y, z, radius] in t.knots.as_chunks::<KNOT>().0 {
            let p = Vec3::new(t.east_m + x, y, t.south_m + z);
            let r = Vec3::new(radius.abs(), 0., radius.abs());
            bottom = bottom.inf(&(p - r));
            top = top.sup(&(p + r));
        }
        if top.x < low.x || top.z < low.z || bottom.x > high.x || bottom.z > high.z {
            continue;
        }
        let foot = w
            .spot([t.east_m, t.south_m])
            .ok_or("a trunk outside the land")?
            .height;
        if top.y + foot >= low.y && bottom.y + foot <= high.y {
            return Ok(false);
        }
    }
    Ok(true)
}

/// Bound the chart lookup to a few neighbouring cells even for very
/// fast steps. Each interval is a continuous cast, never a point probe.
/// Response can turn the remaining path into a different street, so this
/// lookup also runs after every impulse.
fn structures(
    w: &World,
    parts: &[Part],
    path: &Path,
    out: &mut Vec<Obstacle>,
) -> Result<Option<strike::Touch>, String> {
    if parts.is_empty() {
        return Ok(None);
    }
    let distance = (path.to.translation.vector - path.from.translation.vector).norm();
    let angle = path.from.rotation.angle_to(&path.to.rotation);
    let count = (distance / 192.).max(angle / 0.5).ceil().max(1.);
    if !distance.is_finite() || count > 1024. {
        return Err("structure path outside the contact chart".into());
    }
    let mut leg = *path;
    for k in 0..count as u32 {
        let start = f64::from(k) / count;
        if count > 1. {
            let end = f64::from(k + 1) / count;
            leg.from = path.at(start);
            leg.to = path.at(end);
            leg.velocity = [path.velocity(start), path.velocity(end)];
        }
        let mut low = Vec3::repeat(f64::INFINITY);
        let mut high = -low;
        for p in parts {
            let (a, b) = p.swept_bounds(&leg);
            low = low.inf(&a.coords);
            high = high.sup(&b.coords);
        }
        out.clear();
        w.facilities.obstacles(low, high, out);
        if let Some(mut hit) = strike::swept(parts, &leg, out)? {
            hit.fraction = ((f64::from(k) + hit.fraction) / count).min(1.);
            return Ok(Some(hit));
        }
    }
    Ok(None)
}

impl World {
    /// Detached bodies can remain over a different station. Only the local
    /// chart owns its landing mesh and building coordinates.
    pub(crate) fn surveyed(&self, at: Vec3, time: f64, margin_m: f64) -> bool {
        let def = self.planet.definition();
        let local = self.in_chart(rotate(at, -time * def.spin_rad_s));
        let edge = super::CELL_M * f64::from(self.key.extent());
        local.x > margin_m
            && local.y.abs().max(local.z.abs()) * def.radius_m < local.x * (edge - margin_m)
    }

    /// Off-chart debris still falls to the rotating planet. No distant
    /// station or city is generated as a side effect of a trajectory.
    pub(crate) fn debris_floor(
        &self,
        at: Vec3,
        time: f64,
        crown: f64,
    ) -> Result<super::Ground, String> {
        if self.surveyed(at, time, 0.) {
            return self.support_floor(at, time, crown);
        }
        let normal = at.normalize();
        let local = rotate(normal, -time * self.planet.definition().spin_rad_s);
        self.distant_ground(normal, local, [0.; 2])
    }

    /// Same surveyed volumes and portals as the crewed craft, returning
    /// the contact point and normal in the body's inertial frame.
    pub(crate) fn debris_walls(
        &self,
        parts: &[Part],
        path: &Path,
        time: f64,
        dt: f64,
        reach: f64,
    ) -> Result<Option<strike::Touch>, String> {
        let start = path.from.translation.vector;
        let end = path.to.translation.vector;
        let top = self.planet.definition().radius_m + self.facilities.peak() + reach;
        if !self.key.port
            || start.norm().min(end.norm()) > top
            || !self.surveyed(start, time, 0.) && !self.surveyed(end, time + dt, 0.)
        {
            return Ok(None);
        }
        let chart = Chart::new(self, start, time);
        let spin = Vec3::z() * chart.spin;
        let turn = |later| chart.turn * Rotation::from_scaled_axis(-spin * later);
        let leg = Path {
            from: Isometry::from_parts(
                chart.place(start, 0.).into(),
                chart.turn * path.from.rotation,
            ),
            to: Isometry::from_parts(chart.place(end, dt).into(), turn(dt) * path.to.rotation),
            velocity: [
                chart.turn * (path.velocity[0] - spin.cross(&start)),
                turn(dt) * (path.velocity[1] - spin.cross(&end)),
            ],
            spin: chart.turn * (path.spin - spin),
        };
        let Some(mut hit) = structures(self, parts, &leg, &mut vec![])? else {
            return Ok(None);
        };
        let back = turn(dt * hit.fraction).inverse();
        let arm = hit.point.coords - leg.at(hit.fraction).translation.vector;
        hit.point = Point::from(path.at(hit.fraction).translation.vector + back * arm);
        hit.normal = back * hit.normal;
        Ok(Some(hit))
    }
}

/// Limit the whole impulse, including tangential drag. Scaling the impulse
/// by f removes energy f * (work + k) - f² * k, where k is the kinetic
/// energy of the velocity change. Use the smaller root, avoiding subtraction
/// of nearly equal terms when a weak hinge is hit at very high speed.
fn fracture(response: &strike::Response, blow: &mut Blow, work: f64) {
    let k = response.kinetic_j(blow.velocity, blow.spin);
    let a = blow.energy_j + k;
    let f = 2. * work / (a + (a * a - 4. * work * k).max(0.).sqrt());
    blow.velocity *= f;
    blow.spin *= f;
    blow.energy_j = work;
}

/// Mirror the authority's wear only while resolving an actual impact.
/// A snapped wing takes its hinges along, and the remaining path can still
/// strike a load-bearing part of the same ship. No wear state is cached.
pub(crate) struct Joints {
    design: Rc<airframe::Design>,
    wear: harm::Harm,
    dry_kg: f64,
}

impl Joints {
    pub(crate) fn for_hull(
        parts: &str,
        wear: &[harm::Level],
        lost: &[usize],
        dry_kg: f64,
    ) -> Result<Self, String> {
        let mut joints = Self::of(airframe::design(parts)?, wear, dry_kg)?;
        for &i in lost {
            if let Some(part) = joints.wear.parts.get_mut(i)
                && part.away == 0
            {
                part.away = u8::MAX;
            }
        }
        Ok(joints)
    }
    pub(crate) fn of(
        design: Rc<airframe::Design>,
        levels: &[harm::Level],
        dry_kg: f64,
    ) -> Result<Self, String> {
        let wear = harm::Harm::new(&design.frame, levels, &[], [1.; harm::NODES])?;
        Ok(Self {
            design,
            wear,
            dry_kg,
        })
    }
    pub(crate) fn limit(&self, part: usize, normal: Vec3) -> Option<f64> {
        self.design
            .frame
            .break_j(part, self.wear.parts[part], normal, self.dry_kg)
    }
    pub(crate) fn apply(&mut self, hit: &Hit, parts: &mut Vec<Part>) {
        self.wear.hit(
            &self.design.frame,
            &harm::Hit {
                fraction: Some(hit.fraction),
                part: hit.part,
                at_m: hit.at_m,
                normal: hit.normal,
                speed_m_s: hit.speed_m_s,
                energy_j: hit.energy_j,
                width_m: hit.width_m,
                _kind: hit.kind.into(),
            },
            self.dry_kg,
        );
        parts.retain(|p| self.wear.parts[p.id].away == 0);
    }
}

fn resolve(q: Input, shortcut: bool) -> Result<Option<String>, String> {
    let buildings = q.structures && q.world.port;
    let good = |e: &End| {
        let turn: f64 = e.attitude_xyzw.iter().map(|v| v * v).sum();
        e.position_m.norm() > 1000. && e.velocity_m_s.norm() < 1e5 && (turn - 1.).abs() < 1e-6
    };
    let knots = |t: &Tree| t.knots.len() >= 2 * KNOT && t.knots.len().is_multiple_of(KNOT);
    let fits = [q.from, q.to].iter().all(good)
        && (q.step_s > 0.
            || buildings
                && q.step_s == 0.
                && q.from.position_m == q.to.position_m
                && q.from.attitude_xyzw == q.to.attitude_xyzw)
        && q.step_s <= 1.
        && q.mass_kg > 0.
        && q.inertia_kg_m2 > 0.
        && q.balance.is_none_or(Balance::valid)
        && q.dry_kg.is_none_or(|m| m > 0.)
        && q.trunks.iter().all(knots)
        && q.rocks.len() + q.trunks.len() <= 512;
    if !fits {
        return Err("contact request outside limits".into());
    }
    let w = q.world.resolve()?;
    let mut things = vec![];
    let mut obstacles = vec![];
    if !q.rocks.is_empty() {
        ROCKS.with_borrow_mut(|slot| {
            let kept = slot.as_mut().filter(|r| r.world == q.world);
            let kept = kept.ok_or("ask for the rocks of this world first")?;
            for (i, &[low, high]) in q.rocks.iter().enumerate() {
                let key = u64::from(low) | u64::from(high) << 32;
                let (rock, made) = kept.known.get_mut(&key).ok_or("unknown rock")?;
                if made.is_none() {
                    *made = Some(rock.obstacle()?);
                }
                obstacles.extend(made.clone());
                things.push(Thing::Rock(i, rock.width()));
            }
            Ok::<_, String>(())
        })?;
    }
    let all = hull(q.parts.get())?;
    if !q.wear.is_empty() && q.wear.len() != all.len() {
        return Err("contact wear does not match hull".into());
    }
    let mut parts: Vec<_> = all
        .iter()
        .filter(|p| !q.lost.contains(&p.id) && q.wear.get(p.id).is_none_or(|l| l.away == 0))
        .cloned()
        .collect();
    let bulk = Bulk {
        mass_kg: q.mass_kg,
        inertia_kg_m2: q.inertia_kg_m2,
    };

    let chart = Chart::new(&w, q.from.position_m, q.time_s);
    let turned = |e: &End| {
        let [x, y, z, s] = e.attitude_xyzw;
        chart.turn * Rotation::new_normalize(nalgebra::Quaternion::new(s, x, y, z))
    };
    let pose =
        |e: &End, later| Isometry::from_parts(chart.place(e.position_m, later).into(), turned(e));
    let mut path = Path {
        from: pose(&q.from, 0.),
        to: pose(&q.to, q.step_s),
        velocity: [chart.motion(&q.from), chart.motion(&q.to)],
        spin: turned(&q.from) * q.omega_rad_s,
    };
    let start = path;
    let motion = Motion::new(&start, q.omega_rad_s, q.balance);
    let mut left = q.step_s;
    let mut hits: Vec<(Touching, Hit)> = vec![];
    let mut felled = vec![];
    let mut built = vec![];
    let mut joints = None;
    for k in 0..BLOWS {
        let wall = if buildings {
            structures(&w, &parts, &path, &mut built)?
        } else {
            None
        };
        if k == 0 {
            // A building or rock impact can throw the craft into a tree
            // clear of the original path. Keep all the trunks in that case.
            if wall.is_none()
                && q.rocks.is_empty()
                && (q.trunks.is_empty()
                    || shortcut && clear_of_trunks(&w, &parts, &path, &q.trunks)?)
            {
                return Ok(None);
            }
            if !q.trunks.is_empty() {
                TRUNKS.with_borrow_mut(|prior| {
                    plant(&w, &q.trunks, prior, &mut obstacles, TRUNK_SEGMENTS)
                })?;
                things.extend((0..q.trunks.len()).map(Thing::Trunk));
            }
        }
        let (t, thing) = match (wall, strike::first(&parts, &path, &obstacles)) {
            (Some(t), other) if other.is_none_or(|o| t.fraction <= o.fraction) => {
                (t, Thing::Structure(t.obstacle))
            }
            (_, Some(t)) => (t, things[t.obstacle]),
            _ => break,
        };
        let (limit, width_m) = match thing {
            Thing::Rock(_, width) => (None, width),
            Thing::Structure(i) => (None, built[i].shape.compute_local_aabb().extents().min()),
            Thing::Trunk(i) => {
                let foot = obstacles[t.obstacle].place.translation.vector;
                let wide = width(&q.trunks[i], t.point.y - foot.y);
                (Some(breaks_j(wide)), wide)
            }
        };
        let response = motion.response(bulk, &path, &t);
        let mut falls = limit.is_some_and(|e| response.closing_j() > e);
        let mut blow = response.blow(limit.filter(|_| falls), FRICTION);
        let here = path.at(t.fraction);
        let body = |v: Vec3| here.rotation.inverse_transform_vector(&v);
        let normal = body(t.normal);
        let share = if matches!(thing, Thing::Trunk(_)) {
            SHARE
        } else {
            1.
        };
        if joints.is_none()
            && let Some(dry) = q.dry_kg
        {
            joints = Some(Joints::for_hull(q.parts.get(), &q.wear, &q.lost, dry)?);
        }
        let mut energy_j = blow.energy_j * share;
        let mut broke = false;
        if let Some(cap) = joints.as_ref().and_then(|j| j.limit(t.part, normal))
            && energy_j >= cap
            && energy_j > 0.
        {
            fracture(&response, &mut blow, cap / share);
            energy_j = cap;
            broke = true;
            falls = false;
        }
        let hit = Hit {
            fraction: if q.step_s == 0. {
                0.
            } else {
                (1. - left / q.step_s * (1. - t.fraction)).clamp(0., 1.)
            },
            part: t.part,
            at_m: body(t.point.coords - here.translation.vector),
            normal,
            speed_m_s: t.speed_m_s,
            energy_j,
            width_m,
            kind: thing.name().0,
        };
        let place = (t.part, thing.name());
        if let Some(joints) = &mut joints {
            joints.apply(&hit, &mut parts);
            hits.push((place, hit));
        } else if !matches!(thing, Thing::Structure(_))
            && let Some((_, prior)) = hits.iter_mut().find(|(known, _)| *known == place)
        {
            // Preserve the legacy one-hit-per-object protocol.
            prior.energy_j += energy_j;
        } else {
            hits.push((place, hit));
        }
        // What is left of the step goes on with the new motion.
        let rest = left * (1. - t.fraction);
        let away = if t.depth_m > 0.01 && !falls && !broke {
            t.normal * (0.2 * t.depth_m).min(0.05)
        } else {
            Vec3::zeros()
        };
        path.from = here;
        path.velocity[0] = path.velocity(t.fraction);
        motion.apply(&mut path, (blow.velocity, blow.spin), rest, away);
        left = rest;
        if let (true, Thing::Trunk(i)) = (falls, thing) {
            let way = nalgebra::Vector2::new(-t.normal.x, -t.normal.z);
            let way = way.try_normalize(1e-9).unwrap_or(nalgebra::Vector2::x());
            felled.push(Felled {
                id: q.trunks[i].id,
                way: way.into(),
                speed_m_s: t.speed_m_s,
            });
            obstacles.swap_remove(t.obstacle);
            things.swap_remove(t.obstacle);
        }
    }
    if hits.is_empty() {
        return Ok(None);
    }
    // Only the change goes back to the flight axes, so nothing is rounded twice.
    let back = |v: Vec3| chart.turn.inverse_transform_vector(&v);
    let moved = path.to.translation.vector - start.to.translation.vector;
    let changed = path.velocity[1] - start.velocity[1];
    let attitude = chart.turn.inverse() * path.to.rotation;
    let c = attitude.coords;
    let outcome = Outcome {
        position_m: q.to.position_m + back(moved),
        velocity_m_s: q.to.velocity_m_s + back(changed),
        attitude_xyzw: [c.x, c.y, c.z, c.w],
        omega_rad_s: motion.omega(&path),
        hits: hits.into_iter().map(|(_, hit)| hit).collect(),
        felled,
    };
    serde_json::to_string(&outcome)
        .map(Some)
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::super::Theme;
    use super::*;
    use serde_json::{Value, json};

    const WORLD: WorldKey = WorldKey {
        theme: Theme::Alpine,
        seed: 7,
        port: false,
        town: false,
        place: None,
        globe: false,
        day: 0,
    };
    /// A place of the chart in flight axes at time zero.
    fn flight([east, south]: [f64; 2], height: f64) -> Vec3 {
        const R: f64 = 6_371_000.;
        Vec3::new(R, east, -south).normalize() * (R + height)
    }
    /// A hull of 18 by 3 by 4 m that flies east for a sixtieth of a second.
    fn request(at: [f64; 2], height: f64, speed: f64, rocks: &[u64], trunks: &Value) -> Value {
        let spin = WORLD.resolve().unwrap().planet.definition().spin_rad_s;
        // Nose east, roof up, right wing south.
        let r = flight(at, height);
        let up = r.normalize();
        let south = (-Vec3::z() + up * up.z).normalize();
        let axes = nalgebra::Matrix3::from_columns(&[up.cross(&south), up, south]);
        let q = Rotation::from_matrix(&axes).coords;
        let step = 1. / 60.;
        let v = up.cross(&south) * speed + Vec3::z().cross(&r) * spin;
        let end = |r: Vec3| json!({"position_m": r, "velocity_m_s": v, "attitude_xyzw": [q.x, q.y, q.z, q.w]});
        let corners: Vec<_> = (0..8)
            .map(|k| [0, 1, 2].map(|i| [9., 1.5, 2.][i] * if k >> i & 1 == 0 { -1. } else { 1. }))
            .collect();
        json!({
            "world": WORLD, "time_s": 0., "step_s": step, "from": end(r), "to": end(r + v * step),
            "omega_rad_s": [0., 0., 0.], "mass_kg": 12_000., "inertia_kg_m2": 216_000.,
            "lost": [], "rocks": rocks.iter().map(|k| [*k as u32, (*k >> 32) as u32]).collect::<Vec<_>>(), "trunks": trunks, "parts": [{"points_m": corners}],
        })
    }

    fn compare(input: &Value) -> Option<String> {
        let mut header = input.clone();
        let trees: Vec<Tree> = serde_json::from_value(header["trunks"].take()).unwrap();
        header["trunks"] = json!([]);
        let mut packed = Vec::new();
        for t in trees {
            packed.extend([
                f64::from(t.id),
                t.east_m,
                t.south_m,
                (t.knots.len() / KNOT) as f64,
            ]);
            packed.extend(t.knots);
        }
        let old = bump(&input.to_string()).unwrap();
        let new = bump_nearby(&header.to_string(), &packed).unwrap();
        assert_eq!(old, new, "different response at {:?}", input["from"]);
        new
    }

    fn fly(at: [f64; 2], height: f64, speed: f64, rocks: &[u64], trunks: &Value) -> Option<Value> {
        let out = compare(&request(at, height, speed, rocks, trunks))?;
        Some(serde_json::from_str(&out).unwrap())
    }

    #[test]
    fn packed_steps_preserve_turns_silhouettes_and_hits() {
        let at = [100., 1200.];
        super::rocks(WORLD, at, 20.).unwrap();
        let ground = WORLD.resolve().unwrap().spot(at).unwrap().height;
        let mut hits = 0;
        let mut misses = 0;
        for h in [4., 17.55, 22., 35.] {
            for angle in [-1.2, -0.04, 0., 0.25, 1.4] {
                for offset in [9.5, 11.5, 14.5, 32.] {
                    let trees = json!([
                        {"id":4,"east_m":100.+offset,"south_m":1200.,
                         "knots":[0.,0.,0.,0.4, -1.,8.,0.,0.25, -2.,16.,0.,0.125]},
                        {"id":4,"east_m":100.+offset,"south_m":1200.,
                         "knots":[0.,0.,0.,0.3, 0.5,5.,0.,0.2, 2.,10.,1.,0.1]},
                        {"id":9,"east_m":150.,"south_m":1200.,"knots":stem(9,150.).knots}
                    ]);
                    let mut q = request(at, ground + h, 160., &[], &trees);
                    let attitude: [f64; 4] =
                        serde_json::from_value(q["from"]["attitude_xyzw"].clone()).unwrap();
                    let [x, y, z, w] = attitude;
                    let start = Rotation::new_normalize(nalgebra::Quaternion::new(w, x, y, z));
                    let end = start * Rotation::from_euler_angles(0., 0., angle);
                    q["to"]["attitude_xyzw"] = json!(end.coords);
                    if compare(&q).is_some() {
                        hits += 1
                    } else {
                        misses += 1
                    }
                }
            }
        }
        assert!(hits > 0 && misses > 0);
    }

    #[test]
    fn dense_clearance_is_independent_of_the_json_and_rock_caches() {
        let at = [100., 1200.];
        let height = WORLD.resolve().unwrap().spot(at).unwrap().height + 50.;
        ROCKS.with_borrow_mut(|r| *r = None);
        let mut query = request(at, height, 160., &[], &json!([]));
        let mut packed = vec![];
        let mut trees = vec![];
        for i in 0..256 {
            let east = 98. + f64::from(i % 16) * 0.4;
            let south = 1198. + f64::from(i / 16) * 0.4;
            let knots: Vec<_> = (0..48)
                .flat_map(|k| [0.031 * f64::from(k), f64::from(k) * 0.5, 0.12345, 0.1])
                .collect();
            packed.extend([f64::from(i), east, south, 48.]);
            packed.extend(&knots);
            trees.push(json!({"id":i,"east_m":east,"south_m":south,"knots":knots}));
        }
        let header = query.to_string();
        query["trunks"] = json!(trees);
        assert_eq!(
            bump(&query.to_string()).unwrap_err(),
            "oversize contact request"
        );
        assert!(bump_nearby(&header, &packed).unwrap().is_none());
        for bad in [
            &[0., 1., 2.][..],
            &[-1., 1., 2., 3.],
            &[0., 1., 2., 2.5],
            &[0., 1., 2., f64::NAN],
            &packed[..packed.len() - 1],
        ] {
            assert!(bump_nearby(&header, bad).is_err());
        }
        packed.extend([9., 1., 2., 2., 0., 0., 0., 0.1, 0., 1., 0., 0.1]);
        assert!(bump_nearby(&header, &packed).is_err());
        packed[4] = f64::NAN;
        assert!(bump_nearby(&header, &packed).is_err());
    }

    #[test]
    fn a_hull_stops_at_the_drawn_rock() {
        let mut met = 0;
        for k in 0..40 {
            let place = [f64::from(k) * 60. - 1200., 900.];
            for r in super::rocks(WORLD, place, 60.).unwrap().as_chunks::<5>().0 {
                let &[low, high, x, z, width] = r;
                if width < 1.5 {
                    continue;
                }
                let key = low as u64 | (high as u64) << 32;
                let w = WORLD.resolve().unwrap();
                let rock = stones::lumps(&w, [x - 0.1, z - 0.1], 0.2, 1.4).unwrap();
                let rock = rock.iter().find(|r| r.key() == key).unwrap();
                let drawn = rock.obstacle().unwrap();
                let face = drawn.shape.compute_aabb(&drawn.place);
                let height = rock.centre()[1];
                let go =
                    |gap: f64| fly([face.mins.x - 9. - gap, z], height, 6., &[key], &json!([]));
                // 0.1 m of way in the step.
                assert!(go(0.2).is_none());
                let Some(out) = go(-0.3) else { continue };
                met += 1;
                let hit = &out["hits"][0];
                assert_eq!(hit["kind"], "rock");
                assert!((hit["at_m"][0].as_f64().unwrap() - 9.).abs() < 0.4, "{out}");
                let energy = hit["energy_j"].as_f64().unwrap();
                assert!(energy > 0. && energy <= 0.5 * 12_000. * 37., "{out}");
            }
        }
        assert!(met > 5, "{met}");
    }

    #[test]
    fn a_trunk_stops_a_slow_hull_and_gives_way_to_a_fast_one() {
        // Level from west to east, so the foot of the tree is at the height of
        // the ground under the hull.
        let at = [100., 1200.];
        super::rocks(WORLD, at, 20.).unwrap();
        let ground = WORLD.resolve().unwrap().spot(at).unwrap().height;
        let tree = |x: f64| {
            json!([{"id": 5, "east_m": at[0] + x, "south_m": at[1],
                "knots": [0., -0.3, 0., 0.2, 0., 8., 0., 0.15, 0., 16., 0., 0.02]}])
        };
        let speed = |out: &Value| {
            let v = |i: usize| out["velocity_m_s"][i].as_f64().unwrap();
            v(1) - 7.292_115e-5 * 6_371_000.
        };
        let slow = fly(at, ground + 5., 3., &[], &tree(9.2)).unwrap();
        assert_eq!(slow["felled"], json!([]));
        // It hits below the middle, so the hull keeps a little and pitches.
        assert!(speed(&slow).abs() < 0.5, "{slow}");
        let fast = fly(at, ground + 5., 60., &[], &tree(9.5)).unwrap();
        assert_eq!(fast["felled"][0]["id"], 5);
        assert!(
            fast["felled"][0]["way"][0].as_f64().unwrap() > 0.99,
            "{fast}"
        );
        assert!((57. ..60.).contains(&speed(&fast)), "{fast}");
        assert!(fly(at, ground + 5., 3., &[], &tree(12.)).is_none());
    }

    #[test]
    fn shifting_the_remaining_mass_reverses_the_turn_without_moving_the_contact_mark() {
        let at = [100., 1200.];
        let height = WORLD.resolve().unwrap().spot(at).unwrap().height + 5.;
        let tree = json!([{"id":5,"east_m":109.2,"south_m":1200.,
            "knots":[0.,-0.3,0.,0.2,0.,8.,0.,0.15,0.,16.,0.,0.02]}]);
        let mut q = request(at, height, 3., &[], &tree);
        let mut strike = |side: f64| -> Value {
            q["balance"] = json!({"center":[0.,0.,side],"rotational":[90000.,145000.,206000.]});
            serde_json::from_str(&compare(&q).unwrap()).unwrap()
        };
        let a = strike(-1.5);
        let b = strike(1.5);
        let yaw = |v: &Value| v["omega_rad_s"][1].as_f64().unwrap();
        assert!(yaw(&a) < -0.1 && yaw(&b) > 0.1, "{a} {b}");
        assert_eq!(a["hits"][0]["at_m"], b["hits"][0]["at_m"]);
        q["balance"]["rotational"][1] = json!(-1.);
        assert!(bump(&q.to_string()).is_err());
    }

    fn stem(id: u32, east_m: f64) -> Tree {
        Tree {
            id,
            east_m,
            south_m: 1200.,
            knots: vec![0., -0.3, 0., 0.2, 0., 8., 0., 0.15, 0., 16., 0., 0.02],
        }
    }

    #[test]
    fn only_the_local_shape_follows_a_tree_between_charts() {
        let mut shapes = TrunkShapes::new();
        let first = WORLD.resolve().unwrap();
        let mut old = vec![];
        plant(&first, &[stem(4, 100.)], &mut shapes, &mut old, 8).unwrap();
        let next = WorldKey { seed: 8, ..WORLD }.resolve().unwrap();
        let mut changed = stem(4, 100.);
        changed.knots[7] = 0.18;
        let mut signed = stem(4, 100.);
        signed.knots[0] = -0.;
        let trees = [changed, stem(42, 330.), signed, stem(52, -600.)];
        let mut moved = vec![];
        plant(&next, &trees, &mut shapes, &mut moved, 8).unwrap();
        assert_eq!(shapes.len(), 3);
        assert_eq!(moved.len(), trees.len());
        for (i, (t, o)) in trees.iter().zip(&moved).enumerate() {
            // Different ID and position can share geometry, while reusing
            // a slot with even a single changed input bit cannot.
            assert_eq!(
                std::ptr::eq(old[0].shape.as_ref(), o.shape.as_ref()),
                i == 1 || i == 3
            );
            let foot = next.spot([t.east_m, t.south_m]).unwrap().height;
            assert_eq!(
                o.place.translation.vector,
                Vec3::new(t.east_m, foot, t.south_m)
            );
        }
        let outside = stem(4, 1e9);
        assert!(plant(&next, &[outside], &mut shapes, &mut vec![], 8).is_err());
        plant(&next, &[stem(4, 100.)], &mut shapes, &mut vec![], 8).unwrap();
        assert_eq!(shapes.len(), 1);
    }

    #[test]
    fn the_shape_budget_counts_segments_without_removing_obstacles() {
        let world = WORLD.resolve().unwrap();
        let mut cache = TrunkShapes::new();
        let mut branch = stem(8, 101.);
        branch.knots[3] = 0.3;
        let mut small = stem(9, 102.);
        small.knots.truncate(8);
        let trees = [stem(7, 100.), branch, small];
        let mut full = vec![];
        plant(&world, &trees, &mut cache, &mut full, 5).unwrap();
        let mut limited = vec![];
        plant(&world, &trees, &mut cache, &mut limited, 3).unwrap();
        assert_eq!(cache.len(), 2);
        assert_eq!(limited.len(), trees.len());
        for (i, (a, b)) in full.iter().zip(&limited).enumerate() {
            assert_eq!(std::ptr::eq(a.shape.as_ref(), b.shape.as_ref()), i != 1);
            assert_eq!(
                a.shape.compute_aabb(&a.place),
                b.shape.compute_aabb(&b.place)
            );
        }
        plant(&world, &[], &mut cache, &mut vec![], 5).unwrap();
        assert!(cache.is_empty());
    }

    #[test]
    fn reusing_local_shapes_keeps_hits_and_felled_ids_exact() {
        let at = [100., 1200.];
        super::rocks(WORLD, at, 20.).unwrap();
        let height = WORLD.resolve().unwrap().spot(at).unwrap().height + 5.;
        let trees = |id, east| {
            json!([{"id": id, "east_m": east, "south_m": at[1],
                "knots": stem(0, 0.).knots}])
        };
        for (speed, east) in [(3., 109.2), (60., 109.5), (3., 112.)] {
            TRUNKS.with_borrow_mut(TrunkShapes::clear);
            let fresh = fly(at, height, speed, &[], &trees(17, east));
            let _ = fly(at, height, speed, &[], &trees(9, 109.5));
            let reused = fly(at, height, speed, &[], &trees(17, east));
            assert_eq!(fresh, reused);
            if speed == 60. {
                assert_eq!(reused.unwrap()["felled"][0]["id"], 17);
            }
        }
    }
}
