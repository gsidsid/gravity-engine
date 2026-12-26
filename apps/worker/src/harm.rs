//! Lasting damage of each part of the craft in the flight sandbox: how much strength it
//! lost, how black its skin is, and where the hull struck the ground. The rules are those
//! of shared worlds, in [`gravity_assembly::wear`].
//!
//! The four thermal nodes of the equipment model keep their temperatures. Within a node
//! the parts that face the air carry its full load and the others less, so a belly can
//! give way while the roof above it holds. A node is as strong as its weakest section.
use gravity_aero::hull::Hull;
use gravity_assembly::wear::{absorb, fatigue, order, scorch};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

pub(crate) const NODES: usize = 4;
const MARKS: usize = 8;
/// Energy of a blow for each kilogram of craft that breaks all of it.
const BREAKS_J_KG: f64 = 400.;
/// Mean push of the ground on a hull that crumples, in m/s².
const CRUSH: f64 = 200.;
/// Share of the heat of a node that a part in the lee of the flow is spared.
const LEE: f64 = 0.3;
/// Where nodes begin, as a share of the length from the tail.
const CUTS: [f64; 3] = [0.227, 0.63, 0.878];
const NOSE: usize = 0;
const POD: usize = 2;
const DRIVE: usize = 3;

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Level {
    /// Strength lost, 0 to 1. A part with 1 is destroyed.
    pub damage: f64,
    /// How black the skin is, 0 to 1.
    pub soot: f64,
    /// Side that the harm came from in body axes, weighted by how much each did.
    pub from: Vec3,
}

/// Where the hull struck something, in body axes.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Mark {
    pub part: usize,
    pub at_m: Vec3,
    /// Points into the hull.
    pub way: Vec3,
    pub size_m: f64,
}

#[derive(Clone, Debug, Default)]
struct Piece {
    points_m: Vec<Vec3>,
    /// Normal and area of each outer face.
    faces: Vec<(Vec3, f64)>,
    node: usize,
    /// Of the mass of the craft.
    share: f64,
    /// Part of the body. Wings and fins can break without taking the node along.
    body: bool,
}

/// What the parts of a craft are and how they hang together.
#[derive(Clone, Debug)]
pub(crate) struct Frame {
    pieces: Vec<Piece>,
    joints: Vec<[usize; 2]>,
}

/// The load on each part during one step.
pub(crate) struct Exposure {
    /// Share of the load of its node, 0 to 1.
    facing: Vec<f64>,
    /// Towards the wind.
    air: Vec3,
}

pub(crate) struct Load {
    /// Heat of each node before and after, as a share of its allowed rise.
    pub heat: [[f64; NODES]; 2],
    /// Part of that heat which came with the air.
    pub airborne: [f64; NODES],
    /// Air pressure over the rating of the node.
    pub pressure: [f64; NODES],
    pub dt: f64,
}

pub(crate) struct Blow {
    pub speed_m_s: f64,
    /// Up in body axes, or none when the ground is not known.
    pub up: Option<Vec3>,
    /// Height of the mass centre on its legs.
    pub support_m: f64,
}

impl Default for Frame {
    /// The four nodes in a row, for a caller that does not know the hull.
    fn default() -> Self {
        let piece = |(node, share)| Piece {
            node,
            share,
            body: true,
            ..Piece::default()
        };
        Self {
            pieces: [0.1, 0.2, 0.45, 0.25]
                .into_iter()
                .enumerate()
                .map(piece)
                .collect(),
            joints: vec![[0, 1], [1, 2], [2, 3]],
        }
    }
}

impl Frame {
    /// `parts` holds the corners of each part and whether it is a foil, in the order of
    /// the part IDs of `hull`.
    pub fn new(hull: &Hull, parts: Vec<(Vec<Vec3>, bool)>) -> Self {
        let [rear, front] = hull.ends();
        let along = (front - rear).normalize();
        let mut pieces: Vec<Piece> = parts
            .into_iter()
            .map(|(points_m, foil)| {
                let middle = points_m.iter().sum::<Vec3>() / points_m.len() as f64;
                let at = (middle - rear).dot(&along) / hull.length_m();
                Piece {
                    node: DRIVE - CUTS.iter().filter(|c| at > **c).count(),
                    points_m,
                    body: !foil,
                    ..Piece::default()
                }
            })
            .collect();
        for p in hull.patches().iter().filter(|p| p.covers.is_empty()) {
            pieces[p.part].faces.push((p.normal, p.area_m2));
        }
        let area = |p: &Piece| p.faces.iter().map(|f| f.1).sum::<f64>().max(0.01);
        let total: f64 = pieces.iter().map(area).sum();
        for p in &mut pieces {
            p.share = area(p) / total;
        }
        let joints = joints(&pieces);
        Self { pieces, joints }
    }

    /// `wind` points towards the oncoming air, in body axes.
    pub fn exposure(&self, wind: Vec3) -> Exposure {
        let mean = |p: &Piece| {
            let [mut met, mut all] = [0., 1e-9];
            for (normal, area) in &p.faces {
                met += area * normal.dot(&wind).max(0.);
                all += area;
            }
            met / all
        };
        let open: Vec<f64> = self.pieces.iter().map(mean).collect();
        let facing = self.pieces.iter().zip(&open).map(|(p, own)| {
            let kin = self.pieces.iter().zip(&open);
            let kin = kin.filter(|(o, _)| (o.node, o.body) == (p.node, p.body));
            let most = kin.map(|(_, open)| *open).fold(0., f64::max);
            if most > 1e-3 { own / most } else { 1. }
        });
        Exposure {
            facing: facing.collect(),
            air: wind,
        }
    }
}

/// Parts are joined where they touch. One that touches nothing hangs on the nearest.
fn joints(pieces: &[Piece]) -> Vec<[usize; 2]> {
    let boxes: Vec<[Vec3; 2]> = pieces
        .iter()
        .map(|p| {
            let fold = |f: fn(&Vec3, &Vec3) -> Vec3| {
                let first = p.points_m[0];
                p.points_m.iter().fold(first, |a, b| f(&a, b))
            };
            [fold(Vec3::inf), fold(Vec3::sup)]
        })
        .collect();
    let gap = |a: usize, b: usize| {
        let ([a0, a1], [b0, b1]) = (boxes[a], boxes[b]);
        (b0 - a1).sup(&(a0 - b1)).sup(&Vec3::zeros()).norm()
    };
    let mut list = vec![];
    let mut group: Vec<usize> = (0..pieces.len()).collect();
    let mut join = |a: usize, b: usize, group: &mut Vec<usize>| {
        let (from, to) = (group[b], group[a]);
        group
            .iter_mut()
            .filter(|g| **g == from)
            .for_each(|g| *g = to);
        list.push([a, b]);
    };
    for b in 1..pieces.len() {
        for a in 0..b {
            if gap(a, b) < 0.05 {
                join(a, b, &mut group);
            }
        }
    }
    loop {
        let pairs = (1..pieces.len()).flat_map(|b| (0..b).map(move |a| (a, b)));
        let apart = pairs.filter(|&(a, b)| group[a] != group[b]);
        let Some((a, b)) = apart.min_by(|x, y| gap(x.0, x.1).total_cmp(&gap(y.0, y.1))) else {
            return list;
        };
        join(a, b, &mut group);
    }
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Harm {
    pub parts: Vec<Level>,
    pub marks: Vec<Mark>,
}

impl Level {
    /// Returns how much of it the part could still take.
    fn wear(&mut self, amount: f64, from: Vec3) -> f64 {
        let taken = amount.clamp(0., 1. - self.damage);
        // Exactly 1 once nothing is left.
        self.damage = if amount >= 1. - self.damage {
            1.
        } else {
            self.damage + taken
        };
        self.from += from * taken;
        taken
    }
}

impl Harm {
    /// `reserve` is the strength left in each node. It stands in for the parts when a
    /// flight was saved before they were told apart.
    pub fn new(
        frame: &Frame,
        parts: &[Level],
        marks: &[Mark],
        reserve: [f64; NODES],
    ) -> Result<Self, String> {
        let old = |p: &Piece| Level {
            damage: if p.body { 1. - reserve[p.node] } else { 0. },
            ..Level::default()
        };
        let parts = match parts {
            [] => frame.pieces.iter().map(old).collect(),
            list => list.to_vec(),
        };
        let share = |v: f64| (0. ..=1.).contains(&v);
        let near = |v: &Vec3, top: f64| (0. ..=top).contains(&v.norm());
        if parts.len() != frame.pieces.len()
            || marks.len() > MARKS
            || !parts
                .iter()
                .all(|p| share(p.damage) && share(p.soot) && near(&p.from, 2.001))
            || !marks.iter().all(|m| {
                m.part < parts.len()
                    && near(&m.at_m, 200.)
                    && near(&m.way, 1.001)
                    && (0. ..=3.).contains(&m.size_m)
            })
        {
            return Err("invalid part damage or marks".into());
        }
        Ok(Self {
            parts,
            marks: marks.to_vec(),
        })
    }

    pub fn is_none(&self) -> bool {
        self.marks.is_empty() && self.parts.iter().all(|p| *p == Level::default())
    }

    /// Strength left in each node.
    pub fn reserve(&self, frame: &Frame) -> [f64; NODES] {
        let mut left = [1.; NODES];
        for (p, level) in frame.pieces.iter().zip(&self.parts).filter(|x| x.0.body) {
            left[p.node] = f64::min(left[p.node], 1. - level.damage);
        }
        left
    }

    /// Heat above the limit breaks a part at once.
    pub fn advance(&mut self, frame: &Frame, on: &Exposure, load: &Load) {
        for (i, (p, level)) in frame.pieces.iter().zip(&mut self.parts).enumerate() {
            let k = p.node;
            let facing = on.facing[i];
            let own = 1. - LEE * (1. - facing) * load.airborne[k];
            let [before, after] = load.heat.map(|heat| heat[k] * own);
            // The rest of the heat came from the engines behind.
            let side = on.air * load.airborne[k] - Vec3::x() * (1. - load.airborne[k]);
            let black = (scorch(after) - level.soot).max(0.);
            level.soot += black;
            level.from += side * black;
            let hot = 0.5 * (fatigue(before) + fatigue(after)) * load.dt;
            level.wear(if after >= 1. { 1. } else { hot }, side);
            let pressed = 0.5 * (load.pressure[k] * facing - 1.).max(0.).powi(2);
            level.wear(pressed * load.dt, on.air);
        }
    }

    /// The lowest parts of the hull take the blow, as deep as its speed crumples them,
    /// and pass on what they cannot take. Legs hold the hull up until they are pushed in.
    pub fn strike(&mut self, frame: &Frame, axis_up: f64, blow: &Blow) {
        let severity = 0.5 * blow.speed_m_s.powi(2) / BREAKS_J_KG;
        let up = blow.up.unwrap_or_default();
        let mut hits: Vec<Mark> = vec![];
        let pieces = frame.pieces.iter().enumerate();
        let mut points: Vec<(f64, usize, Vec3)> = pieces
            .flat_map(|(i, p)| p.points_m.iter().map(move |at| (-at.dot(&up), i, *at)))
            .collect();
        points.sort_by(|a, b| b.0.total_cmp(&a.0));
        if let (Some(_), Some(&(reach, ..))) = (blow.up, points.first()) {
            let clearance = (blow.support_m - reach).max(0.);
            let depth = blow.speed_m_s.powi(2) / (2. * CRUSH) - clearance;
            let size_m = (0.5 + 1.2 * depth.max(0.)).min(2.4);
            for (low, part, at_m) in points {
                if hits.len() == MARKS || !hits.is_empty() && low < reach - depth {
                    break;
                }
                if hits.iter().all(|m| (m.at_m - at_m).norm() > 1.1 * size_m) {
                    hits.push(Mark {
                        part,
                        at_m,
                        way: up,
                        size_m,
                    });
                }
            }
            if depth > 0. && self.marks.is_empty() {
                self.marks.clone_from(&hits);
            }
        }
        // Without a hull or a ground, the end of the craft that leads is struck.
        let end = match axis_up {
            c if c > 0.7 => DRIVE,
            c if c < -0.7 => NOSE,
            _ => POD,
        };
        let struck: Vec<usize> = match hits.as_slice() {
            [] => vec![frame.pieces.iter().position(|p| p.node == end).unwrap_or(0)],
            hits => hits.iter().map(|m| m.part).collect(),
        };
        let count = frame.pieces.len();
        for part in &struck {
            let way = order(count, frame.joints.iter().copied(), *part, |_| true);
            absorb(
                severity / struck.len() as f64,
                &way,
                |i| frame.pieces[i].share,
                |i, amount| self.parts[i].wear(amount, -up),
            );
        }
    }
}
