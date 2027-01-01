//! Air on a craft of any shape, worked out from its parts.
//!
//! The outer faces of the parts are cut into patches and grouped into at most
//! [`SECTIONS`] sections. For each section and flow direction a table holds nine
//! sums over the patches, and [`weights`] turns them into a force for a Mach
//! number and a gas density. Nothing here asks what kind of craft it is.
//!
//! Table entries are filled when they are first needed. They depend on the
//! design alone, so a restored or repeated flight reads the same numbers.
mod hinge;
mod law;
mod planform;
mod solid;

use crate::hull::law::SUMS;
use gravity_assembly::{Form, Pose};
use gravity_contact::Wrench;
use gravity_environment::{Air, Atmosphere, wing::Wing};
use gravity_spatial::{Motion, Rotation, Vec3};
pub use hinge::{HINGES, Hinge};
pub use law::{stagnation, weights, winged};
use nalgebra::{Matrix3, Matrix3xX};
use serde::{Deserialize, Serialize};
use solid::{Solid, Spot, Tile};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

pub const SECTIONS: usize = 16;
/// Steps of the table along one edge of an octahedron. The nodes are about
/// seven degrees apart.
const STEPS: i32 = 12;
/// Patches that a craft is cut into, before finer cuts where parts meet.
pub const PATCHES: f64 = 2400.;
/// Craft longer than this read the air at three points.
const LONG_M: f64 = 30.;

/// One part of a craft, in design axes with the nose along +X.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Block {
    pub id: u32,
    pub pose: Pose,
    pub half_extents_m: Vec3,
    pub form: Option<Form>,
    /// Thin part that carries lift below the speed of sound, as a wing or fin.
    pub lifting: bool,
    #[serde(default)]
    pub hinge: Option<Hinge>,
}

#[derive(Clone, Debug)]
pub struct Patch {
    /// Index of the part in ascending order of part ID.
    pub part: usize,
    pub section: usize,
    pub at_m: Vec3,
    pub normal: Vec3,
    pub area_m2: f64,
    /// Parts that hide this face. It is outside once all of them are gone.
    pub covers: Vec<usize>,
    round: bool,
    rim: Option<Rim>,
    /// Place on its own face, away from the middle, in standard deviations.
    lead: Vec3,
}

/// A narrow rounded edge between two larger faces, as the shoulder of a capsule.
/// Flow that comes over the edge of a blunt face speeds up there, so the edge
/// feels less pressure than its slope alone would give.
#[derive(Clone, Copy, Debug)]
struct Rim {
    /// Mean normals of the faces on both sides.
    beside: [Vec3; 2],
    /// From 0, as wide as the part, to 1, narrow.
    narrow: f64,
}

struct Piece {
    id: u32,
    solid: Solid,
    lifting: bool,
    lift: Option<planform::Panel>,
    hinge: Option<Hinge>,
}

#[derive(Clone, Debug, Default)]
pub struct Section {
    /// Lowest part ID in the section. With the order it fixes the number.
    pub first: u32,
    pub parts: Vec<usize>,
    /// Centre of its outer area.
    pub at_m: Vec3,
    pub area_m2: f64,
    pub lifting: bool,
    /// Place among the hinged parts, when this is one. It has the section
    /// to itself.
    pub hinge: Option<usize>,
}

type Sums = [[f64; 6]; SUMS];
type Pressure = [[f32; 6]; SUMS];
type Node = Box<[OnceLock<Pressure>]>;

pub struct Hull {
    pieces: Vec<Piece>,
    patches: Vec<Patch>,
    sections: Vec<Section>,
    /// In patch order, including hidden faces that a rebuild can expose.
    by_section: Vec<Vec<usize>>,
    lost: BTreeSet<usize>,
    nodes: Vec<OnceLock<Node>>,
    /// Tables of the hinged parts, each in the frame that turns with it.
    turned: Vec<hinge::Table>,
    /// Ends of the box around the craft along its longest axis.
    span: [Vec3; 2],
    /// Force over dynamic pressure that no direction or Mach number exceeds.
    most_m2: f64,
}

/// Parts that broke off since the table was made. The table stays in use with
/// smaller shares, and faces that lay hidden take the flow.
#[derive(Clone, Debug)]
pub struct Loss {
    pub share: [f64; SECTIONS],
    pub bared: Vec<usize>,
    lost: BTreeSet<usize>,
    /// Remaining possible shields in the original ray-test order.
    present: Vec<usize>,
    empty: [bool; SECTIONS],
}

/// What changed on a craft since it was compiled.
#[derive(Clone, Copy, Debug, Default)]
pub struct Condition<'a> {
    pub loss: Option<&'a Loss>,
    /// Angle of each hinged part by ascending part ID. Missing ones are zero.
    pub turns_rad: &'a [f64],
}

/// Force and torque of the air in design axes, about the point asked for.
#[derive(Clone, Copy, Default)]
pub struct Reading {
    pub load: Wrench,
    pub dynamic_pressure_pa: f64,
    pub mach: f64,
}

/// Visit each force once, in the order of pressure rows in law.rs. The
/// table accumulates those rows separately. For an exposed fracture face
/// we can integrate them immediately, preserving the same rounding order.
fn pressures(
    patch: &Patch,
    flow: Vec3,
    clear: impl FnOnce() -> bool,
    mut add: impl FnMut(usize, Vec3),
) {
    let sine = flow.dot(&patch.normal);
    let full = patch.area_m2;
    let turned = law::lee(sine);
    let friction = || (patch.normal * sine - flow) * (full * (1. - turned));
    if sine > 0. {
        if !clear() {
            return;
        }
        let mut area = full;
        let rim = patch.rim.map(|rim| {
            let before = flow.dot(&rim.beside[0]).max(flow.dot(&rim.beside[1]));
            let over = rim.narrow * law::blunt(before) * law::fade((before - sine) / 0.15);
            area *= 1. - over;
            -patch.normal * (full * sine * over)
        });
        let blunt = law::blunt(sine);
        let edge = if patch.round { law::ROUND } else { 1. };
        let push = -patch.normal * (area * sine);
        if blunt > 0. {
            add(law::BLUNT, push * (sine * blunt * edge));
        }
        if blunt < 1. {
            add(law::POINTED, push * (sine * (1. - blunt)));
            // This share is wave drag. It acts along the flow, or a long
            // craft would get far more side force than cones and hulls have.
            add(law::SLIGHT, -flow * (area * sine * sine * (1. - blunt)));
        }
        add(law::FRICTION, friction());
        add(law::SHADOW, -flow * (full * sine));
        if blunt > 0. {
            add(law::BROAD, push * (blunt * edge));
            add(law::LEAD, push * (blunt * edge * patch.lead.dot(&flow)));
        }
        if let Some(edge) = rim {
            add(law::RIM, edge);
        }
    } else {
        if turned > 0. {
            add(law::LEE, patch.normal * (full * turned));
        }
        add(law::FRICTION, friction());
    }
}

fn sums_of(patch: &Patch, flow: Vec3, from: Vec3, out: &mut Sums, clear: impl FnOnce() -> bool) {
    pressures(patch, flow, clear, |sum, f| {
        let m = (patch.at_m - from).cross(&f);
        for i in 0..3 {
            out[sum][i] += f[i];
            out[sum][i + 3] += m[i];
        }
    });
}

/// Three table nodes around a direction and their shares.
fn around(flow: Vec3) -> [(usize, f64); 3] {
    let n = STEPS;
    let scale = n as f64 / flow.abs().sum();
    let (a, b) = (flow.x.abs() * scale, flow.y.abs() * scale);
    let (i, j) = ((a as i32).min(n), (b as i32).min(n));
    let (x, y) = (a - i as f64, b - j as f64);
    let node = |i: i32, j: i32| {
        // Rounding may step over the edge of the face. The share is zero there.
        let j = j.min(n - i);
        let sign = |v: f64, i: i32| if v < 0. { -i } else { i };
        let (u, v) = if flow.z < 0. && i + j < n {
            (
                sign(if i == 0 { 1. } else { flow.x }, n - j),
                sign(if j == 0 { 1. } else { flow.y }, n - i),
            )
        } else {
            (sign(flow.x, i), sign(flow.y, j))
        };
        ((u + n) * (2 * n + 1) + v + n) as usize
    };
    if x + y <= 1. {
        [
            (node(i, j), 1. - x - y),
            (node((i + 1).min(n), j), x),
            (node(i, (j + 1).min(n)), y),
        ]
    } else {
        [
            (node(i + 1, j + 1), x + y - 1.),
            (node(i, j + 1), 1. - x),
            (node(i + 1, j), 1. - y),
        ]
    }
}

const NODES: usize = ((2 * STEPS + 1) * (2 * STEPS + 1)) as usize;
fn empty<T>() -> Vec<OnceLock<T>> {
    std::iter::repeat_with(OnceLock::new).take(NODES).collect()
}

fn direction(node: usize) -> Vec3 {
    let n = STEPS;
    let (u, v) = (node as i32 / (2 * n + 1) - n, node as i32 % (2 * n + 1) - n);
    let (i, j) = (u.abs(), v.abs());
    let sign = |a: i32, b: i32| if a < 0 { -b } else { b } as f64;
    if i + j <= n {
        Vec3::new(u as f64, v as f64, (n - i - j) as f64).normalize()
    } else {
        Vec3::new(sign(u, n - j), sign(v, n - i), (n - i - j) as f64).normalize()
    }
}

impl Hull {
    pub fn compile(parts: Vec<Block>) -> Result<Self, String> {
        Self::compile_with(parts, PATCHES)
    }
    /// The same with a chosen number of patches, to measure the error of it.
    pub fn compile_with(mut parts: Vec<Block>, patches_wanted: f64) -> Result<Self, String> {
        if !(100.0..=1e6).contains(&patches_wanted) {
            return Err("patch count outside limits".into());
        }
        parts.sort_by_key(|p| p.id);
        if !(1..=1024).contains(&parts.len()) || parts.windows(2).any(|w| w[0].id == w[1].id) {
            return Err("a hull needs 1 to 1024 parts with their own IDs".into());
        }
        let mut pieces = vec![];
        for p in &parts {
            let solid = Solid::new(p.half_extents_m, p.form.as_ref(), p.pose)?;
            pieces.push(Piece {
                id: p.id,
                solid,
                lifting: p.lifting,
                lift: None,
                hinge: p.hinge,
            });
        }
        for i in 0..pieces.len() {
            if parts[i].lifting {
                let round =
                    matches!(parts[i].form, Some(ref f) if !matches!(f, Form::Convex { .. }));
                if round {
                    return Err(format!(
                        "lifting part {} is not a box or a convex hull",
                        parts[i].id
                    ));
                }
                pieces[i].lift = Some(
                    planform::panel(i, &pieces)
                        .map_err(|e| format!("lifting part {}: {e}", parts[i].id))?,
                );
            }
        }
        hinge::check(&pieces)?;
        planform::join(&mut pieces)?;
        let mut patches = vec![];
        let total: f64 = pieces.iter().map(|p| p.solid.area()).sum();
        // A flat tile is about half a square.
        let size = (1.6 * total / patches_wanted).sqrt();
        for part in 0..pieces.len() {
            let first = patches.len();
            for tile in pieces[part].solid.tiles(size) {
                lay(&pieces, part, tile, size, 0, &mut patches);
            }
            if matches!(parts[part].form, Some(Form::Convex { .. })) {
                find_rims(&pieces[part].solid, &mut patches[first..]);
            }
        }
        find_leads(&mut patches, size);
        // Suction behind blunt rear faces, which a wing profile leaves out.
        for (i, piece) in pieces.iter_mut().enumerate() {
            let Some(l) = &mut piece.lift else { continue };
            let faces = patches
                .iter()
                .filter(|p| p.part == i && p.covers.is_empty());
            let rear = |p: &Patch| {
                let sine = l.wing.forward.dot(&p.normal);
                -sine.min(0.) * law::lee(sine) * p.area_m2
            };
            let base: f64 = faces.map(rear).sum();
            l.wing.drag += weights(0.4, 0.)[law::LEE] * base / l.whole(|_| true).area_m2;
        }
        let mut span = [Vec3::repeat(f64::MAX), Vec3::repeat(f64::MIN)];
        for p in &patches {
            span = [span[0].inf(&p.at_m), span[1].sup(&p.at_m)];
        }
        let sections = divide(&pieces, &mut patches);
        let mut by_section = vec![vec![]; sections.len()];
        for (i, p) in patches.iter().enumerate() {
            by_section[p.section].push(i);
        }
        let turned = hinge::tables(&pieces, &sections);
        let axis = (span[1] - span[0]).imax();
        let middle = 0.5 * (span[0] + span[1]);
        let ends = [0, 1].map(|i| {
            let mut p = middle;
            p[axis] = span[i][axis];
            p
        });
        // Pressure acts on the windward projection, which is at most half of a
        // closed surface. Suction and friction can act on all of it.
        let area: f64 = patches.iter().map(|p| p.area_m2).sum();
        let wings: f64 = pieces
            .iter()
            .filter_map(|p| Some(p.lift.as_ref()?.most_m2(p.hinge.is_some())))
            .sum();
        let most_m2 =
            area * (0.5 * law::MOST_PRESSURE + law::MOST_SUCTION + law::MOST_FRICTION) + wings;
        Ok(Self {
            most_m2,
            pieces,
            patches,
            sections,
            by_section,
            lost: BTreeSet::new(),
            nodes: empty(),
            turned,
            span: ends,
        })
    }

    pub fn patches(&self) -> &[Patch] {
        &self.patches
    }
    pub fn sections(&self) -> &[Section] {
        &self.sections
    }
    /// Rear and front end of the craft along its longest axis. `read` takes the
    /// air at these two points and halfway between them.
    pub fn ends(&self) -> [Vec3; 2] {
        self.span
    }
    pub fn length_m(&self) -> f64 {
        (self.span[1] - self.span[0]).norm()
    }
    /// Largest force that the air can put on the craft in any attitude, also
    /// after it lost parts. `speed_m_s` must include the wind and the speed of
    /// the outermost point due to spin. Divide by the mass for the acceleration.
    /// The bound is safe, not close: the true force is often a tenth of it.
    pub fn most_force_n(&self, density_kg_m3: f64, speed_m_s: f64) -> f64 {
        0.5 * density_kg_m3 * speed_m_s * speed_m_s * self.most_m2
    }
    pub fn part_id(&self, part: usize) -> u32 {
        self.pieces[part].id
    }
    /// Wing that stands for a lifting part and its flaps at low speed.
    pub fn wing(&self, part: usize) -> Option<Wing> {
        Some(self.pieces[part].lift.as_ref()?.whole(|_| true))
    }

    fn outside(&self, p: &Patch, lost: &BTreeSet<usize>) -> bool {
        !lost.contains(&p.part) && p.covers.iter().all(|c| lost.contains(c))
    }
    fn clear(&self, p: &Patch, flow: Vec3, lost: &BTreeSet<usize>) -> bool {
        let from = p.at_m + p.normal * 1e-6;
        !self
            .pieces
            .iter()
            .enumerate()
            .any(|(i, q)| i != p.part && !lost.contains(&i) && q.solid.blocks(from, flow))
    }
    /// A newly exposed face sees only the solids still attached to it.
    /// A single detached part has no other solid that can block this ray.
    fn clear_after(&self, p: &Patch, flow: Vec3, loss: &Loss) -> bool {
        let from = p.at_m + p.normal * 1e-6;
        loss.present
            .iter()
            .all(|&i| i == p.part || !self.pieces[i].solid.blocks(from, flow))
    }
    /// Sums over the patches themselves, without the table.
    pub(crate) fn direct(&self, flow: Vec3) -> Vec<Sums> {
        let mut out = vec![[[0.; 6]; SUMS]; self.sections.len()];
        for p in self.patches.iter().filter(|p| self.outside(p, &self.lost)) {
            let from = self.sections[p.section].at_m;
            sums_of(p, flow, from, &mut out[p.section], || {
                self.clear(p, flow, &self.lost)
            });
        }
        out
    }
    /// For each hinged part, the share of its travel for a stick about each
    /// body axis. It follows from the torques that the parts add about `center`
    /// in slow flight nose first, so that a stick about one axis leaves the
    /// others alone where the parts allow it.
    pub fn mixes(&self, center: Vec3) -> Result<Vec<Vec3>, String> {
        let air = Air {
            density_kg_m3: 1.,
            sound_m_s: 300.,
            temperature_k: 250.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        };
        let torque = |hinge: usize, angle| {
            let mut turns = [0.; HINGES];
            turns[hinge] = angle;
            let now = Condition {
                loss: None,
                turns_rad: &turns,
            };
            let r = self.read([&air; 3], Vec3::x() * 150., Vec3::zeros(), center, now)?;
            Ok::<_, String>(r.load.torque_nm)
        };
        let mut gains = vec![];
        for (i, table) in self.turned.iter().enumerate() {
            let [low, high] = table.hinge.travel_rad;
            gains.push(torque(i, high)? - torque(i, low)?);
        }
        if gains.is_empty() {
            return Ok(gains);
        }
        let mut gains = Matrix3xX::from_columns(&gains);
        let most = gains.amax();
        // Axes that these parts cannot steer in earnest are left out.
        for mut row in gains.row_iter_mut() {
            let size = row.amax();
            if size <= 0.05 * most {
                row.fill(0.);
            } else {
                row /= size;
            }
        }
        let mut mixes = gains.pseudo_inverse(0.1)?;
        for mut column in mixes.column_iter_mut() {
            let size = column.amax();
            if size > 0. {
                column /= size;
            }
        }
        Ok(mixes
            .row_iter()
            .map(|r| Vec3::new(r[0], r[1], r[2]))
            .collect())
    }
    /// Place of a part among the hinged ones.
    fn place(&self, part: usize) -> Option<usize> {
        self.pieces[part].hinge?;
        Some(
            self.pieces[..part]
                .iter()
                .filter(|p| p.hinge.is_some())
                .count(),
        )
    }
    /// Table entry of a hinged part at one of its stored angles. Fixed parts
    /// and the other hinged ones shade it from where they rest.
    fn turned_node(&self, hinge: usize, place: usize, i: usize) -> &[[f32; 6]; SUMS] {
        let table = &self.turned[hinge];
        table.nodes[place][i].get_or_init(|| {
            let h = &table.hinge;
            let (angle, turn) = (table.angles[place], h.rotation(table.angles[place]));
            let flow = direction(i);
            let from = self.sections[table.section].at_m;
            let mut out = [[0.; 6]; SUMS];
            for &index in &self.by_section[table.section] {
                let p = &self.patches[index];
                if p.part == table.part && self.outside(p, &self.lost) {
                    let seen = Patch {
                        at_m: h.moved(p.at_m, angle),
                        normal: turn * p.normal,
                        covers: vec![],
                        ..*p
                    };
                    sums_of(p, flow, from, &mut out, || {
                        self.clear(&seen, turn * flow, &self.lost)
                    });
                }
            }
            out.map(|row| row.map(|v| v as f32))
        })
    }
    /// An isolated engine can tumble through hundreds of directions the
    /// intact craft never sees. Fill only the requested section. Shadows
    /// are still cast by all solids and sums follow the order in direct().
    fn node(&self, i: usize, section: usize) -> &Pressure {
        let cells =
            self.nodes[i].get_or_init(|| self.sections.iter().map(|_| OnceLock::new()).collect());
        cells[section].get_or_init(|| {
            let mut sums = [[0.; 6]; SUMS];
            let flow = direction(i);
            let from = self.sections[section].at_m;
            for &index in &self.by_section[section] {
                let p = &self.patches[index];
                if self.outside(p, &self.lost) {
                    sums_of(p, flow, from, &mut sums, || self.clear(p, flow, &self.lost));
                }
            }
            sums.map(|row| row.map(|v| v as f32))
        })
    }
    /// Fill every table entry now. Returns the number of bytes that it holds.
    pub fn fill(&self) -> usize {
        (0..self.nodes.len())
            .map(|i| {
                let turned = (0..self.turned.len()).flat_map(|h| (0..3).map(move |k| (h, k)));
                let more: usize = turned
                    .map(|(h, k)| std::mem::size_of_val(self.turned_node(h, k, i)))
                    .sum();
                let fixed: usize = (0..self.sections.len())
                    .map(|section| std::mem::size_of_val(self.node(i, section)))
                    .sum();
                fixed + more
            })
            .sum()
    }

    /// Note that parts broke off. Costs one pass over the patches and no table.
    pub fn lose(&self, ids: &BTreeSet<u32>) -> Loss {
        let mut lost = self.lost.clone();
        lost.extend((0..self.pieces.len()).filter(|&i| ids.contains(&self.pieces[i].id)));
        let mut share = [0.; SECTIONS];
        let mut bared = vec![];
        for (i, p) in self.patches.iter().enumerate() {
            if self.outside(p, &self.lost) {
                if !lost.contains(&p.part) {
                    share[p.section] += p.area_m2;
                }
            } else if self.outside(p, &lost) {
                bared.push(i);
            }
        }
        for (s, section) in share.iter_mut().zip(&self.sections) {
            *s /= section.area_m2.max(1e-300);
        }
        let present = (0..self.pieces.len())
            .filter(|i| !lost.contains(i))
            .collect();
        let mut empty = [true; SECTIONS];
        for (gone, section) in empty.iter_mut().zip(&self.sections) {
            *gone = section.parts.iter().all(|i| lost.contains(i));
        }
        Loss {
            share,
            bared,
            lost,
            present,
            empty,
        }
    }

    /// The same craft without the lost parts and with a new table. Sections
    /// keep their numbers, also when nothing is left of them.
    pub fn rebuilt(self, loss: &Loss) -> Self {
        let mut hull = Self {
            lost: loss.lost.clone(),
            nodes: vec![],
            ..self
        };
        hull.nodes = empty();
        hull.turned = hinge::tables(&hull.pieces, &hull.sections);
        let areas = hull.measure();
        for (s, a) in hull.sections.iter_mut().zip(areas) {
            s.area_m2 = a;
        }
        hull
    }
    fn measure(&self) -> Vec<f64> {
        let mut out = vec![0.; self.sections.len()];
        for p in self.patches.iter().filter(|p| self.outside(p, &self.lost)) {
            out[p.section] += p.area_m2;
        }
        out
    }

    /// Force on one section that moves at `velocity` through the air, about
    /// `about`. Both in design axes.
    pub fn section(
        &self,
        section: usize,
        velocity: Vec3,
        air: &Air,
        about: Vec3,
        now: Condition,
    ) -> Reading {
        let loss = now.loss;
        let speed = velocity.norm();
        if air.density_kg_m3 <= 0. || speed < 1e-9 {
            return Reading::default();
        }
        let s = &self.sections[section];
        let mach = speed / air.sound_m_s;
        let q = 0.5 * air.density_kg_m3 * speed * speed;
        let mut out = Reading {
            dynamic_pressure_pa: q,
            mach,
            ..Default::default()
        };
        // The planform in read() carries the entire low-speed wing load.
        // Do not build the parent's pressure tables for directions only
        // seen by a tumbling foil. Keep section pressure and Mach, even
        // on missing parts, as those feed the extrema of the reading.
        let faces = if s.lifting {
            1. - law::winged(mach)
        } else {
            1.
        };
        let share = loss.map_or(1., |l| l.share[section]);
        if faces == 0. || share == 0. && loss.is_some_and(|l| l.empty[section]) {
            return out;
        }
        // Everything below is in the frame that turns with a hinged part.
        let part = s.parts[0];
        let hinge = s.hinge.and_then(|i| Some((i, self.pieces[part].hinge?)));
        let angle = hinge.map_or(0., |(i, _)| now.turns_rad.get(i).copied().unwrap_or(0.));
        let turn = hinge.map_or(Rotation::identity(), |(_, h)| h.rotation(angle));
        let flow = turn.inverse_transform_vector(&(velocity / speed));
        let weights = weights(mach, law::knudsen(air.density_kg_m3, self.length_m()));
        let mut sum = [0.; 6];
        for (node, part) in around(flow) {
            if part <= 0. || share <= 0. {
                continue;
            }
            let mut take = |sums: &[[f32; 6]; SUMS], part: f64| {
                for (row, w) in sums.iter().zip(weights) {
                    for (a, b) in sum.iter_mut().zip(row) {
                        *a += part * w * *b as f64;
                    }
                }
            };
            match hinge {
                Some((i, _)) => {
                    for (k, x) in self.turned[i].places(angle) {
                        if x > 0. {
                            take(self.turned_node(i, k, node), part * x);
                        }
                    }
                }
                None => take(self.node(node, section), part),
            }
        }
        let arm = hinge.map_or(s.at_m, |(_, h)| h.moved(s.at_m, angle)) - about;
        let mut add = |mut force: Vec3, mut moment: Vec3, scale: f64| {
            if hinge.is_some() {
                force = turn * force;
                moment = turn * moment;
            }
            let force = force * scale;
            out.load.force_n += force;
            out.load.torque_nm += moment * scale + arm.cross(&force);
        };
        add(
            Vec3::new(sum[0], sum[1], sum[2]),
            Vec3::new(sum[3], sum[4], sum[5]),
            q * faces * share,
        );
        let Some(loss) = loss.filter(|l| !l.bared.is_empty()) else {
            return out;
        };
        let scales = weights.map(|w| q * faces * w);
        for &i in &loss.bared {
            let p = &self.patches[i];
            if p.section != section {
                continue;
            }
            let lever = p.at_m - s.at_m;
            pressures(
                p,
                flow,
                || self.clear_after(p, flow, loss),
                |row, f| {
                    let scale = scales[row];
                    if scale != 0. {
                        add(f, lever.cross(&f), scale);
                    }
                },
            );
        }
        out
    }

    /// Coefficients straight from the patches, to measure the table against:
    /// force and moment over dynamic pressure about the design origin, for
    /// faces only.
    pub fn exact(&self, flow: Vec3, mach: f64) -> [Vec3; 2] {
        let w = weights(mach, 0.);
        let mut out = [Vec3::zeros(); 2];
        for (sums, s) in self.direct(flow).iter().zip(&self.sections) {
            let share = if s.lifting {
                1. - law::winged(mach)
            } else {
                1.
            };
            for (row, w) in sums.iter().zip(w) {
                let f = Vec3::new(row[0], row[1], row[2]) * w * share;
                out[0] += f;
                out[1] += Vec3::new(row[3], row[4], row[5]) * w * share + s.at_m.cross(&f);
            }
        }
        out
    }

    /// Air load on the whole craft in design axes about `center`. `velocity`
    /// is that of the centre, `spin` and the air velocities share its axes.
    pub fn read(
        &self,
        air: [&Air; 3],
        velocity: Vec3,
        spin: Vec3,
        center: Vec3,
        now: Condition,
    ) -> Result<Reading, String> {
        let loss = now.loss;
        let mut out = Reading::default();
        let along = self.span[1] - self.span[0];
        let length = along.norm_squared().max(1e-300);
        let mut take = |r: Reading| {
            out.load.force_n += r.load.force_n;
            out.load.torque_nm += r.load.torque_nm;
            out.dynamic_pressure_pa = out.dynamic_pressure_pa.max(r.dynamic_pressure_pa);
            out.mach = out.mach.max(r.mach);
        };
        let local = |at: Vec3| {
            let place = 2. * ((at - self.span[0]).dot(&along) / length).clamp(0., 1.);
            let (a, b, x) = if place < 1. {
                (air[0], air[1], place)
            } else {
                (air[1], air[2], place - 1.)
            };
            let blend = |a: f64, b: f64| a + (b - a) * x;
            Air {
                density_kg_m3: blend(a.density_kg_m3, b.density_kg_m3),
                sound_m_s: blend(a.sound_m_s, b.sound_m_s),
                temperature_k: blend(a.temperature_k, b.temperature_k),
                velocity_m_s: a.velocity_m_s.lerp(&b.velocity_m_s, x),
                until_us: a.until_us.min(b.until_us),
            }
        };
        let moving = |at: Vec3, air: &Air| velocity + spin.cross(&(at - center)) - air.velocity_m_s;
        for (i, s) in self.sections.iter().enumerate() {
            if s.area_m2 > 0. || loss.is_some() {
                let air = local(s.at_m);
                take(self.section(i, moving(s.at_m, &air), &air, center, now));
            }
        }
        for (i, p) in self.pieces.iter().enumerate() {
            let lost = loss.map_or(&self.lost, |l| &l.lost);
            let Some(panel) = p.lift.as_ref().filter(|_| !lost.contains(&i)) else {
                continue;
            };
            let angle = |part: usize| {
                let place = self.place(part);
                place
                    .and_then(|i| now.turns_rad.get(i))
                    .copied()
                    .unwrap_or(0.)
            };
            let at = panel.whole(|f| !lost.contains(&f)).offset_m;
            let air = local(at);
            let v = moving(at, &air);
            let share = law::winged(v.norm() / air.sound_m_s);
            if share > 0. && air.density_kg_m3 > 0. {
                // A hinged part behind a wing is its flap. Any other hinged
                // wing turns as a whole.
                let whole = p.hinge.map(|h| (h, angle(i)));
                let flap = |f: usize| (!lost.contains(&f)).then(|| angle(f));
                let mut r = panel.read(&air, v, whole, flap, center)?;
                r.load.force_n *= share;
                r.load.torque_nm *= share;
                take(r);
            }
        }
        Ok(out)
    }

    /// The same for a craft in flight, in inertial axes about its mass centre.
    pub fn sample(
        &self,
        field: &dyn Atmosphere,
        motion: &Motion,
        rotation: Rotation,
        spin: Vec3,
        center: Vec3,
        now: Condition,
    ) -> Result<Reading, String> {
        let at = |p: Vec3| {
            field.sample(
                motion.position_m.coords + rotation * (p - center),
                motion.at_us,
            )
        };
        let middle = 0.5 * (self.span[0] + self.span[1]);
        let mut air = if self.length_m() > LONG_M {
            [at(self.span[0])?, at(middle)?, at(self.span[1])?]
        } else {
            [at(middle)?; 3]
        };
        for a in &mut air {
            let v = (motion.velocity_m_s - a.velocity_m_s).norm();
            if a.until_us < motion.at_us
                || !(0.0..=100.).contains(&a.density_kg_m3)
                || !(1e-4..=1e6).contains(&a.sound_m_s)
                || !(0.0..=50000.).contains(&v)
            {
                return Err("air outside the model along the hull".into());
            }
            a.velocity_m_s = rotation.inverse_transform_vector(&a.velocity_m_s);
        }
        let turn = |v: Vec3| rotation.inverse_transform_vector(&v);
        let mut out = self.read(
            [&air[0], &air[1], &air[2]],
            turn(motion.velocity_m_s),
            turn(spin),
            center,
            now,
        )?;
        out.load.force_n = rotation * out.load.force_n;
        out.load.torque_nm = rotation * out.load.torque_nm;
        if !out.load.force_n.norm().is_finite() || !out.load.torque_nm.norm().is_finite() {
            return Err("hull load overflow".into());
        }
        Ok(out)
    }
}

/// Add a tile, cut finer where another part hides only some of it.
fn lay(pieces: &[Piece], part: usize, tile: Tile, size: f64, depth: usize, out: &mut Vec<Patch>) {
    let pose = &pieces[part].solid.pose;
    let gap = (0.02 * size).min(0.005);
    let covers = |s: &Spot| -> Vec<usize> {
        let at = (pose * gravity_spatial::Point::from(s.at + s.normal * gap)).coords;
        (0..pieces.len())
            .filter(|&i| i != part && pieces[i].solid.contains(at))
            .collect()
    };
    let spot = tile.spot();
    if spot.area_m2 <= 0. {
        return;
    }
    let hidden = covers(&spot);
    // Tiles of small round parts start out finer than the rest needs.
    if depth < 2 && spot.area_m2 > 0.1 * size * size {
        let quarters = tile.split();
        if quarters.iter().any(|q| covers(&q.spot()) != hidden) {
            for q in quarters {
                lay(pieces, part, q, size, depth + 1, out);
            }
            return;
        }
    }
    out.push(Patch {
        part,
        section: 0,
        at_m: (pose * gravity_spatial::Point::from(spot.at)).coords,
        normal: pose * spot.normal,
        area_m2: spot.area_m2,
        covers: hidden,
        round: tile.round(),
        rim: None,
        lead: Vec3::zeros(),
    });
}

/// Number the patches so that those of one unbroken face share a number. They
/// belong together when they are neighbours and turn by less than 35 degrees.
fn find_faces(patches: &[Patch], size: f64) -> Vec<usize> {
    fn top(up: &mut [usize], mut i: usize) -> usize {
        while up[i] != i {
            up[i] = up[up[i]];
            i = up[i];
        }
        i
    }
    let reach = 1.3 * size;
    let cell = |at: Vec3| [at.x, at.y, at.z].map(|v| (v / reach).floor() as i64);
    let mut cells: BTreeMap<[i64; 3], Vec<usize>> = BTreeMap::new();
    let mut up: Vec<usize> = (0..patches.len()).collect();
    for (i, p) in patches.iter().enumerate() {
        if !p.covers.is_empty() || p.rim.is_some() {
            continue;
        }
        let [x, y, z] = cell(p.at_m);
        for n in 0..27 {
            let at = [x + n % 3 - 1, y + n / 3 % 3 - 1, z + n / 9 - 1];
            for &j in cells.get(&at).into_iter().flatten() {
                let q = &patches[j];
                if (q.at_m - p.at_m).norm_squared() < reach * reach
                    && q.normal.dot(&p.normal) > 0.82
                {
                    let (a, b) = (top(&mut up, i), top(&mut up, j));
                    up[a.max(b)] = a.min(b);
                }
            }
        }
        cells.entry([x, y, z]).or_default().push(i);
    }
    (0..patches.len()).map(|i| top(&mut up, i)).collect()
}

/// Find where each patch lies on the face around it. That is everything on the
/// same unbroken face that turns away from it by less than 35 degrees, so
/// cutting a part in two changes nothing, separate plates stay separate and
/// every patch of a ball is in the middle.
fn find_leads(patches: &mut [Patch], size: f64) {
    let faces = find_faces(patches, size);
    let key = |face: usize, n: Vec3| (face, [n.x, n.y, n.z].map(|v| (v * 1e6).round() as i64));
    // Area, first and second moment of all patches of a face with one normal.
    let mut sides: BTreeMap<_, (Vec3, f64, Vec3, Matrix3<f64>)> = BTreeMap::new();
    for (p, &face) in patches.iter().zip(&faces) {
        if !p.covers.is_empty() || p.rim.is_some() {
            continue;
        }
        let zero = (p.normal, 0., Vec3::zeros(), Matrix3::zeros());
        let s = sides.entry(key(face, p.normal)).or_insert(zero);
        s.1 += p.area_m2;
        s.2 += p.at_m * p.area_m2;
        s.3 += p.at_m * p.at_m.transpose() * p.area_m2;
    }
    let mut found = BTreeMap::new();
    for (p, &number) in patches.iter_mut().zip(&faces) {
        if !p.covers.is_empty() || p.rim.is_some() {
            continue;
        }
        let (middle, scale) = *found.entry(key(number, p.normal)).or_insert_with(|| {
            let whole = (number, [i64::MIN; 3])..=(number, [i64::MAX; 3]);
            let face = || {
                let all = sides.range(whole.clone()).map(|(_, s)| s);
                all.filter(|s| s.0.dot(&p.normal) > 0.82)
            };
            let area: f64 = face().map(|s| s.1).sum();
            let middle = face().map(|s| s.2).sum::<Vec3>() / area;
            let square = face().fold(Matrix3::zeros(), |m, s| m + s.3 / area);
            let out = face().map(|s| s.0 * s.1).sum::<Vec3>().normalize();
            let along = Matrix3::identity() - out * out.transpose();
            let spread = along * (square - middle * middle.transpose()) * along;
            let axes = spread.symmetric_eigen();
            let mut order = [0, 1, 2];
            order.sort_by(|&a, &b| axes.eigenvalues[b].total_cmp(&axes.eigenvalues[a]));
            let [long, short, _] = order.map(|i| axes.eigenvalues[i]);
            let mut scale = Matrix3::zeros();
            if short > 1e-6 * long {
                // Flow along a long face only shifts the pressure near its
                // ends, so the shift falls with the square of width by length.
                for (i, share) in [(order[0], short / long), (order[1], 1.)] {
                    let v = axes.eigenvectors.column(i);
                    scale += v * v.transpose() * (share / axes.eigenvalues[i].sqrt());
                }
            }
            (middle, scale * along)
        });
        p.lead = scale * (p.at_m - middle);
    }
}

/// Mark the patches of a part that lie on a narrow rounded edge.
fn find_rims(solid: &Solid, patches: &mut [Patch]) {
    let reach = 0.15 * (solid.bounds[1] - solid.bounds[0]).amin();
    let mut order: Vec<usize> = (0..patches.len()).collect();
    order.sort_by(|&a, &b| patches[a].at_m.x.total_cmp(&patches[b].at_m.x));
    let mut rims = vec![None; patches.len()];
    for (rim, p) in rims.iter_mut().zip(&*patches) {
        let (mut own, mut other) = (0., [Vec3::zeros(); 2]);
        let mut across = Vec3::zeros();
        let from = order.partition_point(|&i| patches[i].at_m.x < p.at_m.x - reach);
        let near = order[from..].iter().map(|&i| &patches[i]);
        for q in near.take_while(|q| q.at_m.x <= p.at_m.x + reach) {
            if (q.at_m - p.at_m).norm_squared() > reach * reach {
                continue;
            }
            // Turned by less than 15 degrees.
            if q.normal.dot(&p.normal) > 0.9659 {
                own += q.area_m2;
                continue;
            }
            let lean = q.normal - p.normal * q.normal.dot(&p.normal);
            if across == Vec3::zeros() {
                across = lean;
            }
            other[usize::from(lean.dot(&across) < 0.)] += q.normal * q.area_m2;
        }
        let sides = other.map(|n| n.norm());
        // A sharp edge has a face on one side only.
        if sides[0].min(sides[1]) <= 0.1 * own {
            continue;
        }
        let narrow = law::fade((0.65 - own / (own + sides[0] + sides[1])) / 0.25);
        if narrow > 0. {
            let beside = [other[0] / sides[0], other[1] / sides[1]];
            *rim = Some(Rim { beside, narrow });
        }
    }
    // The faces beside a rim keep the pressure that a sharp edge would lose.
    let beside: Vec<Vec3> = rims.iter().flatten().flat_map(|r| r.beside).collect();
    for (p, rim) in patches.iter_mut().zip(rims) {
        p.rim = rim;
        p.round |= rim.is_none() && beside.iter().any(|n| n.dot(&p.normal) > 0.94);
    }
}

/// Group parts into sections and give the patches their numbers.
fn divide(pieces: &[Piece], patches: &mut [Patch]) -> Vec<Section> {
    struct Group {
        parts: Vec<usize>,
        slices: usize,
        area: f64,
        at: Vec3,
    }
    let mut groups: Vec<Group> = (0..pieces.len())
        .map(|i| Group {
            parts: vec![i],
            slices: 1,
            area: 0.,
            at: Vec3::zeros(),
        })
        .collect();
    for p in patches.iter().filter(|p| p.covers.is_empty()) {
        groups[p.part].area += p.area_m2;
        groups[p.part].at += p.at_m * p.area_m2;
    }
    let lifts = |g: &Group| pieces[g.parts[0]].lifting;
    let hinged = |g: &Group| pieces[g.parts[0]].hinge.is_some();
    // Too many: join the smallest to its nearest neighbour of the same sort.
    while groups.len() > SECTIONS {
        let center = |g: &Group| g.at / g.area.max(1e-300);
        let mut order: Vec<usize> = (0..groups.len()).filter(|&i| !hinged(&groups[i])).collect();
        order.sort_by(|&a, &b| groups[a].area.total_cmp(&groups[b].area).then(a.cmp(&b)));
        let pair = order.iter().find_map(|&a| {
            let near = (0..groups.len())
                .filter(|&b| {
                    b != a && !hinged(&groups[b]) && lifts(&groups[a]) == lifts(&groups[b])
                })
                .min_by(|&b, &c| {
                    let far = |i: usize| (center(&groups[i]) - center(&groups[a])).norm_squared();
                    far(b).total_cmp(&far(c)).then(b.cmp(&c))
                });
            Some((a, near?))
        });
        let Some((a, b)) = pair else { break };
        let (keep, gone) = (a.min(b), a.max(b));
        let g = groups.remove(gone);
        groups[keep].parts.extend(g.parts);
        groups[keep].area += g.area;
        groups[keep].at += g.at;
    }
    // Room left: cut long parts, so that each piece feels its own flow.
    let long = |g: &Group| {
        let b = pieces[g.parts[0]].solid.bounds;
        if g.parts.len() > 1 || lifts(g) || hinged(g) {
            0.
        } else {
            (b[1] - b[0]).amax()
        }
    };
    let mut whole = [Vec3::repeat(f64::MAX), Vec3::repeat(f64::MIN)];
    for p in patches.iter() {
        whole = [whole[0].inf(&p.at_m), whole[1].sup(&p.at_m)];
    }
    let enough = (whole[1] - whole[0]).amax() / 8.;
    while groups.iter().map(|g| g.slices).sum::<usize>() < SECTIONS {
        let most = |g: &Group| long(g) / g.slices as f64;
        let mut best = 0;
        for i in 1..groups.len() {
            if most(&groups[i]) > most(&groups[best]) {
                best = i;
            }
        }
        if most(&groups[best]) <= enough {
            break;
        }
        groups[best].slices += 1;
    }
    let mut sections: Vec<Section> = vec![];
    let mut place = vec![(0, 1); pieces.len()];
    for g in &mut groups {
        g.parts.sort_unstable();
        for &p in &g.parts {
            place[p] = (sections.len(), g.slices);
        }
        for _ in 0..g.slices {
            sections.push(Section {
                first: pieces[g.parts[0]].id,
                parts: g.parts.clone(),
                lifting: pieces[g.parts[0]].lifting,
                hinge: pieces[g.parts[0]].hinge.map(|_| {
                    let before = &pieces[..g.parts[0]];
                    before.iter().filter(|p| p.hinge.is_some()).count()
                }),
                ..Default::default()
            });
        }
    }
    for p in patches {
        let (first, slices) = place[p.part];
        let solid = &pieces[p.part].solid;
        let at = solid.pose.inverse_transform_point(&p.at_m.into()).coords;
        let axis = (solid.bounds[1] - solid.bounds[0]).imax();
        let x =
            (at[axis] - solid.bounds[0][axis]) / (solid.bounds[1][axis] - solid.bounds[0][axis]);
        p.section = first + ((x * slices as f64) as usize).min(slices - 1);
        if p.covers.is_empty() {
            let s = &mut sections[p.section];
            s.area_m2 += p.area_m2;
            s.at_m += p.at_m * p.area_m2;
        }
    }
    for s in &mut sections {
        s.at_m /= s.area_m2.max(1e-300);
    }
    sections
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_section_is_lazy_and_matches_every_direct_sum_before_and_after_loss() {
        // Overlapping, sliced hull sections, so losing one exposes faces
        // and changes the shielding, while retaining all section numbers.
        let blocks = (0..4)
            .map(|i| Block {
                id: i + 1,
                pose: Pose::translation(i as f64 * 2.8, 0., 0.),
                half_extents_m: Vec3::new(1.5, 1., 0.75),
                form: None,
                lifting: false,
                hinge: None,
            })
            .collect();
        let hull = Hull::compile(blocks).unwrap();
        let compare = |h: &Hull| {
            assert!(h.sections.len() > 3);
            let last = h.sections.len() - 1;
            h.node(2, last);
            let cells = h.nodes[2].get().unwrap();
            assert!(cells[last].get().is_some());
            assert!(cells[..last].iter().all(|n| n.get().is_none()));
            for i in (0..NODES).step_by(37).chain([2, NODES - 1]) {
                let full = h.direct(direction(i));
                for s in (0..h.sections.len()).rev() {
                    let expected = full[s].map(|row| row.map(|v| v as f32));
                    assert_eq!(*h.node(i, s), expected);
                }
            }
        };
        compare(&hull);
        let loss = hull.lose(&BTreeSet::from([2]));
        assert!(!loss.bared.is_empty());
        compare(&hull.rebuilt(&loss));
    }

    #[test]
    fn separated_foil_uses_only_its_planform_until_face_pressure_blends_in() {
        let air = Air {
            density_kg_m3: 1.,
            sound_m_s: 300.,
            temperature_k: 280.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        };
        let hinge = Hinge {
            pivot_m: Vec3::z() * 4.,
            axis: Vec3::z(),
            travel_rad: [-0.4, 0.4],
            rate_rad_s: 1.,
            mix: None,
        };
        for moving in [false, true] {
            let parts = vec![
                Block {
                    id: 1,
                    pose: Pose::identity(),
                    half_extents_m: Vec3::new(3., 1., 1.),
                    lifting: false,
                    form: None,
                    hinge: None,
                },
                Block {
                    id: 2,
                    pose: Pose::translation(0., 0., 4.),
                    half_extents_m: Vec3::new(1., 0.08, 2.),
                    lifting: true,
                    form: None,
                    hinge: moving.then_some(hinge),
                },
            ];
            let hull = Hull::compile(parts).unwrap();
            let loss = hull.lose(&BTreeSet::from([1]));
            let only = Condition {
                loss: Some(&loss),
                turns_rad: &[0.18],
            };
            let wing = hull.pieces[1].lift.as_ref().unwrap();
            let section = hull.sections.iter().position(|s| s.lifting).unwrap();
            let about = Vec3::z() * 4.;
            let cold = || {
                hull.nodes.iter().all(|n| n.get().is_none())
                    && hull
                        .turned
                        .iter()
                        .all(|h| h.nodes.iter().flatten().all(|n| n.get().is_none()))
            };
            for v in [
                Vec3::new(220., -47., 10.),
                Vec3::new(-40., 265., 12.),
                Vec3::x() * 360.,
            ] {
                let out = hull.read([&air; 3], v, Vec3::zeros(), about, only).unwrap();
                let expected = wing
                    .read(&air, v, moving.then_some((hinge, 0.18)), |_| None, about)
                    .unwrap();
                assert_eq!(out.load.force_n, expected.load.force_n);
                assert_eq!(out.load.torque_nm, expected.load.torque_nm);
                assert!(out.load.force_n.norm() > 0.);
                let intact = hull.section(section, v, &air, about, Condition::default());
                assert_eq!(intact.load.force_n, Vec3::zeros());
                assert_eq!(intact.mach, v.norm() / air.sound_m_s);
                assert_eq!(intact.dynamic_pressure_pa, 0.5 * v.norm() * v.norm());
                assert!(cold());
            }
            for mach in [1.8, 6.] {
                let v = Vec3::new(1., -0.5, 0.).normalize() * (mach * air.sound_m_s);
                assert!(
                    hull.section(section, v, &air, about, only)
                        .load
                        .force_n
                        .norm()
                        > 0.
                );
                assert!(!cold());
            }
        }
    }

    #[test]
    fn exposed_faces_match_all_solids_and_all_rows_exactly() {
        let block = |id, x, half| Block {
            id,
            pose: Pose::translation(x, 0., 0.),
            half_extents_m: Vec3::repeat(half),
            lifting: false,
            form: None,
            hinge: (id == 1).then_some(Hinge {
                pivot_m: Vec3::new(-2., 0.3, 0.),
                axis: Vec3::z(),
                travel_rad: [-0.4, 0.4],
                rate_rad_s: 1.,
                mix: None,
            }),
        };
        // Part 4 starts wholly inside part 2. Once uncovered, it has
        // fracture faces but no share of the original pressure table.
        let hull = Hull::compile(vec![
            block(1, -2.8, 1.5),
            block(2, 0., 1.5),
            block(3, 2.8, 1.5),
            block(4, 0., 0.65),
        ])
        .unwrap();
        let about = Vec3::new(0.8, -0.5, 0.4);
        let turns = [0.27];
        let mut blocked = false;
        for missing in [
            vec![],
            vec![2],
            vec![2, 3, 4],
            vec![1, 2, 3],
            vec![1, 2, 3, 4],
        ] {
            let loss = hull.lose(&missing.iter().copied().collect());
            let mut table = loss.clone();
            table.bared.clear();
            let now = Condition {
                loss: Some(&loss),
                turns_rad: &turns,
            };
            let prior = Condition {
                loss: Some(&table),
                ..now
            };
            for (density, velocity) in [
                (1.2, Vec3::x() * 130.),
                (1., Vec3::new(-270., -86., 12.)),
                (1e-5, Vec3::new(480., 205., -130.)),
                (1e-10, Vec3::new(-5900., 810., 340.)),
            ] {
                let air = Air {
                    density_kg_m3: density,
                    sound_m_s: 331.,
                    temperature_k: 274.,
                    velocity_m_s: Vec3::zeros(),
                    until_us: i64::MAX,
                };
                let mut expected = Reading::default();
                let spin = Vec3::new(-14., 5., 11.);
                for (section, s) in hull.sections.iter().enumerate() {
                    let v = velocity + spin.cross(&(s.at_m - about));
                    let mut r = hull.section(section, v, &air, about, prior);
                    let hinge = hull.pieces[s.parts[0]].hinge;
                    let at = hinge.map_or(s.at_m, |h| h.moved(s.at_m, turns[0]));
                    let turn = hinge.map_or(Rotation::identity(), |h| h.rotation(turns[0]));
                    let flow = turn.inverse_transform_vector(&(v / v.norm()));
                    let weights = weights(r.mach, law::knudsen(density, hull.length_m()));
                    // Reference integration deliberately checks all original
                    // solids and applies all nine rows, including zeros.
                    for &index in &loss.bared {
                        let patch = &hull.patches[index];
                        if patch.section != section {
                            continue;
                        }
                        let mut sums = [[0.; 6]; SUMS];
                        sums_of(patch, flow, s.at_m, &mut sums, || {
                            let clear = hull.clear(patch, flow, &loss.lost);
                            blocked |= !clear;
                            clear
                        });
                        for (row, w) in sums.iter().zip(weights) {
                            let scale = r.dynamic_pressure_pa * w;
                            let force = turn * Vec3::new(row[0], row[1], row[2]) * scale;
                            r.load.force_n += force;
                            r.load.torque_nm += turn * Vec3::new(row[3], row[4], row[5]) * scale
                                + (at - about).cross(&force);
                        }
                    }
                    expected.load.force_n += r.load.force_n;
                    expected.load.torque_nm += r.load.torque_nm;
                    expected.dynamic_pressure_pa =
                        expected.dynamic_pressure_pa.max(r.dynamic_pressure_pa);
                    expected.mach = expected.mach.max(r.mach);
                }
                let actual = hull.read([&air; 3], velocity, spin, about, now).unwrap();
                assert_eq!(
                    actual.load.force_n.map(f64::to_bits),
                    expected.load.force_n.map(f64::to_bits)
                );
                assert_eq!(
                    actual.load.torque_nm.map(f64::to_bits),
                    expected.load.torque_nm.map(f64::to_bits)
                );
                assert_eq!(actual.mach, expected.mach);
                assert_eq!(actual.dynamic_pressure_pa, expected.dynamic_pressure_pa);
                if missing == [1, 2, 3] {
                    assert!(actual.load.force_n.norm() > 0.);
                }
            }
        }
        assert!(
            blocked,
            "a surviving solid must shield at least one newly exposed face"
        );
    }
}
