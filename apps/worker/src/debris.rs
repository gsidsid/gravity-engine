//! Detached assemblies in the same inertial frame as the flying craft.
//! A checkpoint owns all dynamic state. The only cached data are convex
//! hulls and their rigid-body properties for the current airframe.
use crate::{
    airframe::{self, Design},
    harm::{self, Level},
    planet::{
        WeatherLevel, World, WorldKey,
        solid::{self, Balance, End, Hit, Joints, Motion},
    },
    pull::{Centre, Pull},
};
use gravity_contact::strike::{self, Isometry, MassProperties, Part, Path};
use gravity_spatial::{Point, Rotation, Vec3, canonical, rotation};
use nalgebra::Matrix3;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::{cell::RefCell, rc::Rc};

mod contact;
mod free;
mod ground;
mod stores;
#[cfg(test)]
mod tests;

const GAP_M: f64 = 0.015;
const FRICTION: f64 = 0.45;
/// Same outer limit as flight.worker's atmospheric integration.
const AIR_M: f64 = 120_000.;

/// Only radial motion can reach the atmosphere. Subtracting the full
/// orbital speed would needlessly resolve a distant station and make a
/// circular orbit switch from the analytic coast to a ballistic step.
fn vacuum_seconds(pull: Pull, p: Vec3, v: Vec3, burn_dv: f64) -> f64 {
    let radius = p.norm();
    let top = pull.r + AIR_M;
    if radius <= top {
        return 0.;
    }
    if burn_dv == 0. {
        let parameter = p.cross(&v).norm_squared() / pull.mu;
        let eccentricity = (1. + parameter * (v.norm_squared() / pull.mu - 2. / radius))
            .max(0.)
            .sqrt();
        if parameter / (1. + eccentricity) > top {
            return f64::INFINITY;
        }
    }
    // Before the first crossing, radial acceleration is bounded below
    // by minus the gravity at the boundary. This also covers radial falls.
    let speed = p.dot(&v) / radius - burn_dv;
    let g = pull.mu / (top * top);
    let root = (speed * speed + 2. * g * (radius - top)).sqrt();
    if speed < 0. {
        2. * (radius - top) / (root - speed)
    } else {
        (root + speed) / g
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Outlet {
    part: usize,
    at_m: Vec3,
    force_n: Vec3,
    exhaust_m_s: f64,
    fuel_kg: f64,
    /// (host part, fraction of this feed). Legacy and calibrated designs
    /// distribute their stores with the dry mass.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    tanks: Option<Vec<(usize, f64)>>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Debris {
    id: usize,
    parts: Vec<usize>,
    /// Inertial centre of mass, local offset in the original part axes.
    at_m: Vec3,
    center_m: Vec3,
    turn: [f64; 4],
    velocity_m_s: Vec3,
    /// Body axes, as on the parent craft.
    spin_rad_s: Vec3,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    resting: bool,
    /// Set once the entire assembly has cleared the craft's contact hull.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    armed: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    outlets: Vec<Outlet>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    parts: Box<RawValue>,
    world: Option<WorldKey>,
    /// Nearby obstacles for a piloted step with fragments in flight.
    site: Option<solid::Site>,
    centre: Option<Centre>,
    #[serde(default)]
    globe: bool,
    #[serde(default)]
    weather: WeatherLevel,
    time_s: f64,
    step_s: f64,
    from: End,
    to: End,
    omega_rad_s: Vec3,
    mass_kg: f64,
    inertia_kg_m2: f64,
    balance: Option<Balance>,
    dry_kg: f64,
    #[serde(default)]
    wear: Vec<Level>,
    #[serde(default)]
    debris: Vec<Debris>,
    /// Only on the second call, after the hardware accepted new damage.
    #[serde(default)]
    release: bool,
    /// The accepted flight has already debited this interval. A motor
    /// released inside the interval still exerts thrust until its end.
    #[serde(default)]
    paid_burn_kg: f64,
    /// The wheels or hull constrain a parked vehicle, but it can
    /// still sustain a fresh hit from a returning piece.
    #[serde(default)]
    grounded: bool,
    /// No piloted trajectory remains. Only loose bodies are active.
    #[serde(default)]
    orphaned: bool,
    #[serde(default)]
    prior: Vec<Level>,
    #[serde(default)]
    hits: Vec<harm::Hit>,
    #[serde(default)]
    outlets: Vec<Outlet>,
}

#[derive(Serialize)]
struct Outcome {
    position_m: Vec3,
    velocity_m_s: Vec3,
    attitude_xyzw: [f64; 4],
    omega_rad_s: Vec3,
    hits: Vec<Hit>,
    #[serde(skip_serializing_if = "Option::is_none")]
    felled: Option<Vec<solid::Felled>>,
    debris: Vec<Debris>,
}

/// One cached hull per connected group, with Parry's convex integrals for
/// each tank host. The same points work at every state of the reservoirs.
struct Hull {
    dry: MassProperties,
    weights: Vec<MassProperties>,
    radius: f64,
    parts: Vec<Part>,
    vertices: Vec<Vec3>,
}

/// Mass-normalised tensor about the current centre. Only groups with
/// off-centre stores need to update it during a burn.
#[derive(Clone)]
struct Shape {
    hull: Rc<Hull>,
    located_kg: f64,
    offset: Vec3,
    share: f64,
    center: Vec3,
    radius: f64,
    inertia: Matrix3<f64>,
    inverse: Matrix3<f64>,
    principal: [(f64, Vec3); 3],
}
type Shapes = (Rc<Design>, Vec<(u32, Rc<Shape>)>);
thread_local! {
    static SHAPES: RefCell<Option<Shapes>> = const { RefCell::new(None) };
}
impl Shape {
    fn weighed(hull: Rc<Hull>, mut bulk: MassProperties, located_kg: f64) -> Result<Self, String> {
        let center = bulk.local_com.coords;
        let offset = hull.dry.local_com.coords - center;
        let share = hull.dry.mass();
        bulk.set_mass(1., true);
        let inertia = bulk.reconstruct_inertia_matrix();
        let inverse = bulk.reconstruct_inverse_inertia_matrix();
        if !(share > 0. && (inertia * inverse - Matrix3::identity()).norm() < 1e-5) {
            return Err("degenerate mass properties".into());
        }
        let mut principal = [0, 1, 2].map(|i| {
            let axis =
                bulk.principal_inertia_local_frame * Matrix3::identity().column(i).into_owned();
            (axis.dot(&(inverse * axis)), axis)
        });
        principal.sort_by(|a, b| a.0.total_cmp(&b.0));
        Ok(Self {
            share,
            center,
            offset,
            radius: hull.radius + offset.norm(),
            inertia,
            inverse,
            principal,
            hull,
            located_kg,
        })
    }

    fn group(design: &Rc<Design>, all: &[Part], indices: &[usize]) -> Result<Rc<Self>, String> {
        let key = indices.iter().fold(0u32, |k, &i| k | (1 << i));
        SHAPES.with_borrow_mut(|slot| {
            if slot
                .as_ref()
                .is_none_or(|(old, _)| !Rc::ptr_eq(old, design))
            {
                *slot = Some((design.clone(), vec![]));
            }
            let (_, list) = slot.as_mut().unwrap();
            if let Some((_, shape)) = list.iter().find(|(saved, _)| *saved == key) {
                return Ok(shape.clone());
            }
            let frame = &design.frame;
            let weights: Vec<_> = indices
                .iter()
                .map(|&i| {
                    let mut m = all[i].shape.mass_properties(1.);
                    m.set_mass(frame.mass_share(i), true);
                    m
                })
                .collect();
            let dry = weights
                .iter()
                .copied()
                .reduce(|a, b| a + b)
                .ok_or("empty assembly")?;
            let center = dry.local_com.coords;
            let mut vertices = vec![];
            let mut parts = vec![];
            for &i in indices {
                let points: Vec<_> = frame
                    .points(i)
                    .iter()
                    .map(|p| Point::from(p - center))
                    .collect();
                parts.push(Part::convex(i, &points)?);
                vertices.extend(points.iter().map(|p| p.coords));
            }
            let radius = vertices.iter().map(|p| p.norm()).fold(0., f64::max);
            let hull = Rc::new(Hull {
                dry,
                weights,
                radius,
                parts,
                vertices,
            });
            let result = Rc::new(Self::weighed(hull, dry, 0.)?);
            if list.len() == all.len() {
                list.remove(0);
            }
            list.push((key, result.clone()));
            Ok(result)
        })
    }
}

struct Group {
    row: Debris,
    shape: Rc<Shape>,
}

/// The active ship follows its authority-provided trajectory. Only the
/// change caused by a new encounter is fed back into that trajectory.
struct Ship {
    path: Path,
    motion: Motion,
    parts: Vec<Part>,
    radius: f64,
    joints: Joints,
    site: Option<Box<solid::Survey>>,
    hits: Vec<Hit>,
}

struct Scene<'a> {
    q: &'a Input,
    pull: Pull,
    design: Rc<Design>,
    world: Option<Rc<World>>,
}

fn unit(q: &[f64; 4]) -> bool {
    (q.iter().map(|x| x * x).sum::<f64>() - 1.).abs() < 1e-5
}

impl Input {
    fn check(&self, design: &Design) -> Result<(), String> {
        let n = design.frame.count();
        let end = |p: &End| {
            unit(&p.attitude_xyzw) && p.position_m.norm() > 1000. && p.velocity_m_s.norm() < 1e6
        };
        let outlet = |o: &Outlet| {
            o.part < n
                && o.at_m.norm() <= 200.
                && o.force_n.norm() < 1e14
                && o.exhaust_m_s > 0.
                && (0. ..=1e14).contains(&o.fuel_kg)
        };
        let fit = |l: &[Level]| l.is_empty() || l.len() == n;
        if !(end(&self.from)
            && end(&self.to)
            && (self.site.is_none()
                || self.world.is_some()
                    && !self.orphaned
                    && !self.grounded
                    && !self.release
                    && !self.debris.is_empty()
                    && self.step_s > 0.
                    && self.step_s <= 1.)
            && !(self.orphaned && (self.grounded || self.release))
            && (0. ..=1e14).contains(&self.paid_burn_kg)
            && (self.release || self.paid_burn_kg == 0.)
            && self.time_s.abs() <= 1e11
            && (0. ..=120.001).contains(&self.step_s)
            && self.mass_kg > 0.
            && self.dry_kg > 0.
            && self.inertia_kg_m2 > 0.
            && self.balance.is_none_or(Balance::valid)
            && self.omega_rad_s.norm() < 1e6
            && self.centre.is_none_or(Centre::valid)
            && fit(&self.prior)
            && fit(&self.wear)
            && self.debris.len() <= n
            && self.outlets.len() <= 128
            && self.outlets.iter().all(outlet)
            && self.hits.len() <= 128)
        {
            return Err("debris step outside limits".into());
        }
        self.weather.check(self.world)?;
        for hit in &self.hits {
            hit.check(&design.frame)?;
        }
        let mut seen = [false; 32];
        for d in &self.debris {
            let first = d.parts.iter().min().copied().ok_or("empty assembly")?;
            let away = self.wear.get(first).ok_or("unknown assembly")?.away;
            if d.id != 1 + first
                // After a fatal event the uncontrolled hull is itself
                // one body. Never duplicate a still-piloted part, or
                // split the surviving structure into arbitrary rows.
                || away == 0
                    && (!self.orphaned
                        || d.parts.len() != self.wear.iter().filter(|p| p.away == 0).count())
                || d.parts.len() > n
                || d.parts.iter().any(|&i| {
                    i >= n || self.wear[i].away != away || std::mem::replace(&mut seen[i], true)
                })
                || !unit(&d.turn)
                || d.at_m.norm() <= 1000.
                || d.center_m.norm() > 200.
                || d.velocity_m_s.norm() > 1e6
                || d.spin_rad_s.norm() > 1e6
                || d.outlets.len() > 128
                || !d
                    .outlets
                    .iter()
                    .all(|o| outlet(o) && d.parts.contains(&o.part)
                        && o.valid_tanks(|i| d.parts.contains(&i)))
            {
                return Err("invalid detached body".into());
            }
        }
        Ok(())
    }

    fn path(&self) -> Result<Path, String> {
        let pose = |e: End| {
            rotation(e.attitude_xyzw).map(|r| Isometry::from_parts(e.position_m.into(), r))
        };
        Ok(Path {
            from: pose(self.from)?,
            to: pose(self.to)?,
            velocity: [self.from.velocity_m_s, self.to.velocity_m_s],
            spin: rotation(self.from.attitude_xyzw)? * self.omega_rad_s,
        })
    }

    fn new_groups(&self, rows: &[Debris]) -> Vec<Vec<usize>> {
        let mut groups: Vec<Vec<usize>> = vec![];
        for (i, l) in self.wear.iter().enumerate() {
            if l.away == 0
                || self.prior.get(i).is_some_and(|p| p.away != 0)
                || rows.iter().any(|d| d.parts.contains(&i))
            {
                continue;
            }
            // 255 denotes independently destroyed pieces. All other
            // nonzero values are connected components, e.g. wing + flap.
            if l.away != u8::MAX
                && let Some(g) = groups.iter_mut().find(|g| self.wear[g[0]].away == l.away)
            {
                g.push(i);
            } else {
                groups.push(vec![i]);
            }
        }
        groups
    }
}

impl Scene<'_> {
    fn release(&self, path: Path, all: &[Part], rows: &mut Vec<Debris>) -> Result<(), String> {
        let q = self.q;
        let mut paid = q.paid_burn_kg;
        for parts in q.new_groups(rows) {
            if !q
                .outlets
                .iter()
                .filter(|o| parts.contains(&o.part))
                .all(|o| o.valid_tanks(|i| parts.contains(&i)))
            {
                return Err("tank outside detached group".into());
            }
            let shape = Shape::group(&self.design, all, &parts)?;
            // A joint can lose its last reserve on the second or third
            // blow. That last contact fixes where it stopped following.
            let f = q
                .hits
                .iter()
                .rev()
                .find(|hit| parts.contains(&hit.part))
                .and_then(|hit| hit.fraction)
                .unwrap_or(1.);
            let here = path.at(f);
            let arm = here.rotation * shape.center;
            let row = Debris {
                id: parts[0] + 1,
                outlets: q
                    .outlets
                    .iter()
                    .filter(|o| parts.contains(&o.part))
                    .cloned()
                    .collect(),
                parts,
                at_m: here.translation.vector + arm,
                center_m: shape.center,
                turn: canonical(&here.rotation),
                velocity_m_s: path.velocity(f) + (here.rotation * q.omega_rad_s).cross(&arm),
                spin_rad_s: q.omega_rad_s,
                resting: false,
                armed: false,
            };
            let mut group = Group { row, shape };
            let elapsed = f * q.step_s;
            // The header holds its end-of-step allocation. Restore
            // just the measured share needed at the instant of the
            // cut. The ordinary burn consumes it on the remaining
            // path, even across multiple contact substeps.
            if paid > 0. && elapsed < q.step_s {
                for o in &mut group.row.outlets {
                    if o.fuel_kg > 0. {
                        let rate = o.force_n.norm() / o.exhaust_m_s;
                        let credit = paid.min(rate * (q.step_s - elapsed));
                        o.fuel_kg += credit;
                        paid -= credit;
                    }
                }
            }
            group.rebase(q.dry_kg)?;
            // A released tip can already be touching the obstacle. Apply
            // only the remainder to it, never a second step to older rows.
            if elapsed < q.step_s {
                self.advance(None, std::slice::from_mut(&mut group), elapsed)?;
            }
            rows.push(group.row);
        }
        Ok(())
    }
}

/// Both calls use the same hull and mass convention as the crewed craft.
/// A release is separate because wear, heat and attachment propagation
/// can remove more than the part that sustained the original blow.
pub fn debris(input: &str) -> Result<String, String> {
    debris_nearby(input, &[])
}

pub fn debris_nearby(input: &str, packed: &[f64]) -> Result<String, String> {
    if input.len() > 300_000 {
        return Err("oversize debris request".into());
    }
    let mut q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if !packed.is_empty() && q.site.is_none() {
        return Err("packed trunks require a surveyed flight step".into());
    }
    let design = airframe::design(q.parts.get())?;
    q.check(&design)?;
    let mut rows = std::mem::take(&mut q.debris);
    let all = solid::hull(q.parts.get())?;
    let path = q.path()?;
    let mut ship = Ship {
        path,
        motion: Motion::new(&path, q.omega_rad_s, q.balance),
        parts: all
            .iter()
            .filter(|p| q.wear.get(p.id).is_none_or(|l| l.away == 0))
            .cloned()
            .collect(),
        radius: (0..all.len())
            .flat_map(|i| design.frame.points(i))
            .map(|v| v.norm())
            .fold(0., f64::max),
        joints: Joints::of(design.clone(), &q.wear, q.dry_kg)?,
        site: None,
        hits: vec![],
    };
    let pull = Pull::around(q.centre, q.globe || q.world.is_some_and(|w| w.globe));
    // No landing patch or weather query for distant orbital coasts or for
    // dormant fragments riding a rotating surface.
    // Even if each motor were the only dry mass attached to its tank
    // and spent its fuel entirely downwards, can it reach the air?
    let near = |p, v, outlets: &[Outlet]| {
        let dv = outlets
            .iter()
            .filter(|o| o.force_n.norm_squared() > 0.)
            .map(|o| o.fuel_kg * o.exhaust_m_s / (q.dry_kg * design.frame.mass_share(o.part)))
            .sum();
        vacuum_seconds(pull, p, v, dv) <= q.step_s
    };
    let low = if q.release {
        near(q.from.position_m, q.from.velocity_m_s, &q.outlets)
    } else {
        rows.iter().any(|r| {
            if r.resting && !r.powered() {
                // A crewed craft can wake a grounded piece in this step.
                !q.orphaned
                    && (q.from.position_m - r.at_m).norm()
                        <= 2. * ship.radius
                            + (q.to.position_m - q.from.position_m).norm()
                            + r.velocity_m_s.norm() * q.step_s
            } else {
                near(r.at_m, r.velocity_m_s, &r.outlets)
            }
        })
    };
    let world = q
        .world
        .filter(|_| low || q.site.is_some())
        .map(WorldKey::resolve)
        .transpose()?;
    if let Some(site) = q.site.take() {
        let w = world.clone().ok_or("surveyed flight needs a world")?;
        let leg = solid::FlightLeg {
            time_s: q.time_s,
            step_s: q.step_s,
            from: q.from,
            to: q.to,
            omega_rad_s: q.omega_rad_s,
            bulk: strike::Bulk {
                mass_kg: q.mass_kg,
                inertia_kg_m2: q.inertia_kg_m2,
            },
            balance: q.balance,
        };
        ship.site = Some(Box::new(solid::Survey::nearby(w, site, leg, packed)?));
    }
    let scene = Scene {
        q: &q,
        pull,
        design,
        world,
    };
    if q.release {
        scene.release(ship.path, &all, &mut rows)?;
    } else if !rows.is_empty() && q.step_s > 0. {
        let mut groups = vec![];
        for row in rows {
            let shape = Shape::group(&scene.design, &all, &row.parts)?;
            let mut group = Group { row, shape };
            group.rebase(q.dry_kg)?;
            groups.push(group);
        }
        groups.sort_by_key(|g| g.row.id);
        scene.advance((!q.orphaned).then_some(&mut ship), &mut groups, 0.)?;
        rows = groups.into_iter().map(|g| g.row).collect();
    }
    let mut out = Outcome {
        position_m: q.to.position_m,
        velocity_m_s: q.to.velocity_m_s,
        attitude_xyzw: q.to.attitude_xyzw,
        omega_rad_s: q.omega_rad_s,
        hits: ship.hits,
        felled: ship.site.map(|s| s.felled),
        debris: rows,
    };
    if !out.hits.is_empty() && !q.grounded {
        out.position_m = ship.path.to.translation.vector;
        out.velocity_m_s = ship.path.velocity[1];
        out.attitude_xyzw = canonical(&ship.path.to.rotation);
        out.omega_rad_s = ship.motion.omega(&ship.path);
    }
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

/// A single short rigid-body cast, with both angular rates in world
/// axes and inverse inertia in body axes. Sleeping bodies still have
/// their real inertia so another object can wake them by impact.
struct Leg {
    path: Path,
    spin_end: Vec3,
    inverse_kg: f64,
    inverse_inertia: Matrix3<f64>,
    resting: bool,
    supported: bool,
}
