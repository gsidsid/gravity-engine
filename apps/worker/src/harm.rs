//! Lasting damage of each part of the craft in the flight sandbox: how much strength it
//! lost, how black its skin is, and where the hull struck the ground. The rules are those
//! of shared worlds, in [`gravity_assembly::wear`].
//!
//! The four thermal nodes of the equipment model keep their temperatures. Within a node
//! the parts that face the air carry its full load and the others less, so a belly can
//! give way while the roof above it holds. A node is as strong as its weakest section.
//!
//! Wings and fins bend for good under more than they are built for, and snap off at the
//! root when they are bent too far. A destroyed part lets go of its neighbours. What still
//! hangs together splits as in shared worlds: the heaviest rest stays the craft, other
//! large pieces fly on whole, and everything else is debris.
use gravity_aero::hull::Hull;
use gravity_assembly::wear::{PIECES, SOLID, absorb, fatigue, groups, heaviest, order, scorch};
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
/// Bend of a foil for each second at twice its rating, and for a blow that takes all its
/// strength, in rad.
const BENDS: f64 = 0.35;
const FOLDS: f64 = 0.7;
/// A foil that is bent this far snaps off.
const SNAPS: f64 = 0.5;
/// Number in `Level::away` of all that is too small or too broken to stay in one piece.
const DEBRIS: u8 = u8::MAX;
const NOSE: usize = 0;
const POD: usize = 2;
const DRIVE: usize = 3;

/// What an attached part does. Any number of parallel engine banks can
/// contribute to propulsion. A fairing can be lost without losing the
/// pressure vessel inside it. Untagged designs retain geometric stations.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum System {
    Hull,
    Cockpit,
    Tank,
    Engine,
    Fairing,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Level {
    /// Strength lost, 0 to 1. A part with 1 is destroyed.
    pub damage: f64,
    /// How black the skin is, 0 to 1.
    pub soot: f64,
    /// Side that the harm came from in body axes, weighted by how much each did.
    pub from: Vec3,
    /// How far a wing or fin is bent at its root, in rad, and the way its tip went.
    #[serde(default, skip_serializing_if = "straight")]
    pub bend: Vec3,
    /// 0 while the part is on the craft, then the number of the piece that it left with.
    /// `DEBRIS` has no shape of its own any more.
    #[serde(default, skip_serializing_if = "attached")]
    pub away: u8,
}
fn straight(bend: &Vec3) -> bool {
    *bend == Vec3::zeros()
}
fn attached(away: &u8) -> bool {
    *away == 0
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
    /// Local closing speed at the instant the scar was made. Older
    /// checkpoints retain their shape without replaying the impact.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub speed_m_s: Option<f64>,
}

#[derive(Clone, Debug, Default)]
struct Piece {
    points_m: Vec<Vec3>,
    /// Normal and area of each outer face.
    faces: Vec<(Vec3, f64)>,
    node: usize,
    system: Option<System>,
    release: Option<f64>,
    thrust: f64,
    /// Of the mass of the craft.
    share: f64,
    /// Part of the body. Wings and fins can break without taking the node along.
    body: bool,
    /// Across the flat side of a foil.
    flat: Vec3,
    /// The part that a foil hangs on.
    stem: Option<usize>,
}

/// A part of a craft as its maker describes it.
pub(crate) struct Shape {
    pub points_m: Vec<Vec3>,
    pub foil: bool,
    /// The part that it hangs on. Without it, parts are joined where they touch.
    pub on: Option<usize>,
    pub system: Option<System>,
    pub mass_share: Option<f64>,
    pub release_j_kg: Option<f64>,
    pub thrust_share: Option<f64>,
}

/// What the parts of a craft are and how they hang together.
#[derive(Clone, Debug)]
pub(crate) struct Frame {
    pieces: Vec<Piece>,
    joints: Vec<[usize; 2]>,
    engines: f64,
}

impl Piece {
    /// Vital system whose failure this part can cause, independent of the
    /// longitudinal zone from which it receives heat and pressure loads.
    fn service(&self) -> Option<usize> {
        match self.system {
            Some(System::Hull) => Some(NOSE),
            Some(System::Cockpit) => Some(1),
            Some(System::Tank) => Some(POD),
            Some(System::Engine) => Some(DRIVE),
            Some(System::Fairing) => None,
            None => self.body.then_some(self.node),
        }
    }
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

/// A physical strike in the axes of the struck craft.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Hit {
    /// Time within the step. Older callers report end-of-step blows.
    #[serde(default)]
    pub fraction: Option<f64>,
    pub part: usize,
    pub at_m: Vec3,
    /// Points into the craft.
    pub normal: Vec3,
    pub speed_m_s: f64,
    /// What the craft has to take.
    pub energy_j: f64,
    pub width_m: f64,
    /// What it was. The hull takes a trunk and a rock alike.
    #[serde(default, rename = "kind")]
    pub _kind: String,
}

impl Hit {
    pub fn check(&self, frame: &Frame) -> Result<(), String> {
        let numbers = [self.speed_m_s, self.energy_j, self.width_m];
        if self.part < frame.pieces.len()
            && self.fraction.is_none_or(|f| (0.0..=1.).contains(&f))
            && self.at_m.iter().all(|v| v.is_finite())
            && (self.normal.norm() - 1.).abs() < 1e-3
            && numbers.iter().all(|v| v.is_finite() && *v >= 0.)
        {
            Ok(())
        } else {
            Err("invalid hit on the hull".into())
        }
    }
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
            engines: 0.,
        }
    }
}

impl Frame {
    /// `parts` are in the order of the part IDs of `hull`.
    pub fn new(hull: &Hull, parts: Vec<Shape>) -> Self {
        let [rear, front] = hull.ends();
        let along = (front - rear).normalize();
        let mut pieces: Vec<Piece> = parts
            .into_iter()
            .map(
                |Shape {
                     points_m,
                     foil,
                     on,
                     system,
                     mass_share,
                     release_j_kg,
                     thrust_share,
                 }| {
                    let middle = points_m.iter().sum::<Vec3>() / points_m.len() as f64;
                    let at = (middle - rear).dot(&along) / hull.length_m();
                    Piece {
                        node: DRIVE - CUTS.iter().filter(|c| at > **c).count(),
                        points_m,
                        system,
                        release: release_j_kg.map(|energy| energy / BREAKS_J_KG),
                        thrust: thrust_share.unwrap_or(1.),
                        share: mass_share.unwrap_or_default(),
                        body: !foil,
                        stem: on,
                        ..Piece::default()
                    }
                },
            )
            .collect();
        for p in hull.patches().iter().filter(|p| p.covers.is_empty()) {
            pieces[p.part].faces.push((p.normal, p.area_m2));
        }
        let mass = |p: &Piece| {
            if p.share > 0. {
                p.share
            } else {
                p.faces.iter().map(|f| f.1).sum::<f64>().max(0.01)
            }
        };
        let total: f64 = pieces.iter().map(mass).sum();
        for p in &mut pieces {
            p.share = mass(p) / total;
        }
        for p in pieces.iter_mut().filter(|p| !p.body) {
            let widest = p.faces.iter().max_by(|a, b| a.1.total_cmp(&b.1));
            p.flat = widest.map_or(Vec3::y(), |f| f.0);
        }
        let joints = joints(&pieces);
        // From the body outwards, so that a flap hangs on its wing.
        let root = pieces.iter().position(|p| p.body).unwrap_or(0);
        let way = order(pieces.len(), joints.iter().copied(), root, |_| true);
        for (at, &i) in way.iter().enumerate() {
            if !pieces[i].body && pieces[i].stem.is_none() {
                let on = |j: &&usize| {
                    joints
                        .iter()
                        .any(|&[a, b]| [a, b] == [i, **j] || [b, a] == [i, **j])
                };
                pieces[i].stem = way[..at].iter().find(on).copied();
            }
        }
        let engines = pieces
            .iter()
            .filter(|p| p.system == Some(System::Engine))
            .map(|p| p.thrust)
            .sum();
        Self {
            pieces,
            joints,
            engines,
        }
    }

    pub fn powered(&self) -> bool {
        self.engines > 0.
    }

    pub fn count(&self) -> usize {
        self.pieces.len()
    }

    pub(crate) fn mass_share(&self, i: usize) -> f64 {
        self.pieces[i].share
    }

    pub(crate) fn points(&self, i: usize) -> &[Vec3] {
        &self.pieces[i].points_m
    }

    /// Energy absorbed before a foil lets go of its mount. A previously
    /// bent foil can first straighten under a blow from the other side.
    /// Keep the physical impulse and the damage decision on the same
    /// threshold, including the case where material fails before the joint.
    pub(crate) fn break_j(
        &self,
        part: usize,
        level: Level,
        normal: Vec3,
        dry_kg: f64,
    ) -> Option<f64> {
        let p = self.pieces.get(part)?;
        if level.away != 0 {
            return None;
        }
        let strength = p.release.unwrap_or(1.);
        if p.body {
            return p
                .release
                .map(|_| (strength - level.damage).max(0.) * p.share * dry_kg * BREAKS_J_KG);
        }
        let projection = level.bend.dot(&yields(p, normal));
        let remaining = SNAPS * SNAPS - level.bend.norm_squared();
        let angle = (projection * projection + remaining).max(0.).sqrt() - projection;
        let reserve = (angle / FOLDS).min(strength - level.damage).max(0.);
        Some(reserve * p.share * dry_kg * BREAKS_J_KG)
    }

    /// Without the shape of the hull there is nothing that could come off.
    fn is_plain(&self) -> bool {
        self.pieces.iter().any(|p| p.points_m.is_empty())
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
    for (i, p) in pieces.iter().enumerate() {
        if let Some(on) = p.stem {
            join(on, i, &mut group);
        }
    }
    let free = |i: usize| pieces[i].stem.is_none();
    for b in 1..pieces.len() {
        for a in 0..b {
            if free(a) && free(b) && gap(a, b) < 0.05 {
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
    /// It stops where it snaps.
    fn fold(&mut self, by: Vec3) {
        self.bend = (self.bend + by).cap_magnitude(SNAPS);
    }
    fn snapped(&self) -> bool {
        self.bend.norm() > SNAPS * (1. - 1e-9)
    }
}

/// The side of a foil that something pushing towards `way` bends it to.
fn yields(p: &Piece, way: Vec3) -> Vec3 {
    p.flat * p.flat.dot(&way).signum()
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
            damage: p.service().map_or(0., |system| 1. - reserve[system]),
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
            || !parts.iter().all(|p| {
                share(p.damage)
                    && share(p.soot)
                    && near(&p.from, 2.001)
                    && near(&p.bend, SNAPS + 1e-9)
                    && (p.away < PIECES as u8 || p.away == DEBRIS)
            })
            || parts.iter().all(|p| p.away > 0)
            || !marks.iter().all(|m| {
                m.part < parts.len()
                    && near(&m.at_m, 200.)
                    && near(&m.way, 1.001)
                    && (0. ..=3.).contains(&m.size_m)
                    && m.speed_m_s.is_none_or(|v| v.is_finite() && v >= 0.)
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
        let mut thrust = 0.;
        for (p, level) in frame.pieces.iter().zip(&self.parts) {
            let Some(system) = p.service() else {
                continue;
            };
            let own = if level.away > 0 {
                0.
            } else {
                1. - level.damage
            };
            if p.system == Some(System::Engine) {
                thrust += own * p.thrust;
            } else if system != DRIVE || !frame.powered() {
                left[system] = f64::min(left[system], own);
            }
        }
        if frame.powered() {
            left[DRIVE] = (thrust / frame.engines).clamp(0., 1.);
        }
        left
    }

    /// A breach may detach other critical systems at the same instant.
    /// Name the destroyed system before an intact one left on the far side
    /// of the fracture. This remains recoverable after a checkpoint load.
    pub fn breach(&self, frame: &Frame) -> Option<System> {
        frame.pieces.iter().zip(&self.parts).find_map(|(p, l)| {
            if l.damage >= 1.
                && matches!(
                    p.system,
                    Some(System::Cockpit | System::Tank | System::Hull)
                )
            {
                p.system
            } else {
                None
            }
        })
    }

    /// Share of the mass of the craft that is gone.
    pub fn shed(&self, frame: &Frame) -> f64 {
        let parts = frame.pieces.iter().zip(&self.parts);
        let gone = parts.filter(|(_, l)| l.away > 0).map(|(p, _)| p.share);
        gone.fold(0., |sum, share| sum + share)
    }

    /// Let go of what no longer holds.
    fn part(&mut self, frame: &Frame) {
        let list = &self.parts;
        let held = |i: usize| list[i].away == 0 && list[i].damage < 1.;
        let severed = |i: usize| {
            list[i].snapped() || frame.pieces[i].release.is_some_and(|w| list[i].damage >= w)
        };
        let broken = |i: usize| list[i].away == 0 && (list[i].damage >= 1. || severed(i));
        if frame.is_plain() || !(0..list.len()).any(broken) {
            return;
        }
        let mass = |g: &[usize]| g.iter().map(|&i| frame.pieces[i].share).sum::<f64>();
        // A snapped foil keeps what hangs on it.
        let lets = |i: usize, j: usize| severed(i) && frame.pieces[j].stem != Some(i);
        let joints = frame.joints.iter().copied();
        let joints: Vec<_> = joints
            .filter(|&[a, b]| !lets(a, b) && !lets(b, a))
            .collect();
        let mut pieces = groups(list.len(), &joints, held);
        // Keep following the crew compartment, even when the fuel or
        // cargo module that sheared off outweighs it.
        let crew = pieces.iter().position(|g| {
            g.iter()
                .any(|&i| frame.pieces[i].system == Some(System::Cockpit))
        });
        let kept = match crew.or_else(|| heaviest(pieces.iter().map(|g| mass(g)))) {
            Some(i) => pieces.remove(i),
            // Nothing is sound. One part still stands for the craft.
            None => {
                let rest: Vec<usize> = (0..list.len()).filter(|&i| list[i].away == 0).collect();
                let most = rest
                    .iter()
                    .position(|&i| frame.pieces[i].system == Some(System::Cockpit))
                    .or_else(|| heaviest(rest.iter().map(|&i| mass(&[i]))));
                most.map(|i| vec![rest[i]]).unwrap_or_default()
            }
        };
        pieces.sort_by(|a, b| mass(b).total_cmp(&mass(a)));
        let used = list.iter().map(|l| l.away).filter(|a| *a != DEBRIS).max();
        let mut next = used.unwrap_or(0) + 1;
        let mut away = vec![DEBRIS; list.len()];
        for g in pieces {
            if (next as usize) < PIECES && mass(&g) >= SOLID {
                g.iter().for_each(|&i| away[i] = next);
                next += 1;
            }
        }
        for (i, level) in self.parts.iter_mut().enumerate() {
            if level.away == 0 && !kept.contains(&i) {
                level.away = away[i];
            }
        }
    }

    /// Heat above the limit breaks a part at once.
    pub fn advance(&mut self, frame: &Frame, on: &Exposure, load: &Load) {
        let parts = frame.pieces.iter().zip(&mut self.parts).enumerate();
        for (i, (p, level)) in parts.filter(|(_, (_, l))| l.away == 0) {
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
            if !p.body {
                // What has lost strength gives way sooner.
                let over = load.pressure[k] * facing / (1. - 0.5 * level.damage) - 1.;
                level.fold(yields(p, -on.air) * (BENDS * over.max(0.) * load.dt));
            }
            level.wear(pressed * load.dt, on.air);
        }
        self.part(frame);
    }

    /// The lowest parts of the hull take the blow, as deep as its speed crumples them,
    /// and pass on what they cannot take. Legs hold the hull up until they are pushed in.
    pub fn strike(&mut self, frame: &Frame, axis_up: f64, blow: &Blow) {
        let severity = 0.5 * blow.speed_m_s.powi(2) / BREAKS_J_KG;
        let up = blow.up.unwrap_or_default();
        let mut hits: Vec<Mark> = vec![];
        let held: Vec<bool> = self.parts.iter().map(|l| l.away == 0).collect();
        let pieces = frame.pieces.iter().enumerate().filter(|(i, _)| held[*i]);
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
                        speed_m_s: Some(blow.speed_m_s),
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
            [] => {
                let mut on = (0..frame.pieces.len()).filter(|&i| held[i]);
                let any = on.clone().next().unwrap_or(0);
                vec![on.find(|&i| frame.pieces[i].node == end).unwrap_or(any)]
            }
            hits => hits.iter().map(|m| m.part).collect(),
        };
        for part in &struck {
            self.take(frame, *part, severity / struck.len() as f64, up);
        }
        self.part(frame);
    }

    /// A part runs into something that stands in its way. `dry_kg` is the whole craft.
    pub fn hit(&mut self, frame: &Frame, hit: &Hit, dry_kg: f64) {
        if self.parts[hit.part].away > 0 {
            return;
        }
        let before = self.parts[hit.part].damage;
        // Once a joint lets go, the rest of the impulse goes with the
        // departing part. It cannot tear through unrelated sound panels.
        let capacity = frame.break_j(hit.part, self.parts[hit.part], hit.normal, dry_kg);
        let work = hit.energy_j.min(capacity.unwrap_or(f64::INFINITY));
        let severity = work / (dry_kg * BREAKS_J_KG);
        self.take(frame, hit.part, severity, hit.normal);
        if capacity.is_some_and(|limit| hit.energy_j >= limit) && !self.parts[hit.part].snapped() {
            // Material rather than bending was the limiting factor. Round
            // the exact edge back to one after converting joules to shares.
            self.parts[hit.part].damage = frame.pieces[hit.part].release.unwrap_or(1.).max(before);
        }
        // A touch that harms nothing leaves the older marks alone.
        if self.parts[hit.part].damage - before > 0.02 {
            if self.marks.len() == MARKS {
                self.marks.remove(0);
            }
            self.marks.push(Mark {
                part: hit.part,
                at_m: hit.at_m,
                way: hit.normal,
                size_m: (0.4 + hit.width_m).min(2.4),
                speed_m_s: Some(hit.speed_m_s),
            });
        }
        self.part(frame);
    }

    /// Wear a part and pass on what it cannot take to those that it still holds on to.
    fn take(&mut self, frame: &Frame, part: usize, severity: f64, push: Vec3) {
        let held: Vec<bool> = self.parts.iter().map(|l| l.away == 0).collect();
        let joints = frame.joints.iter().copied();
        let way = order(frame.pieces.len(), joints, part, |i| held[i]);
        absorb(
            severity,
            &way,
            |i| frame.pieces[i].share,
            |i, amount| {
                let taken = self.parts[i].wear(amount, -push);
                if !frame.pieces[i].body {
                    self.parts[i].fold(yields(&frame.pieces[i], push) * (FOLDS * taken));
                }
                taken
            },
        );
    }
}
