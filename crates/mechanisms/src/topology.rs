//! A weld edit is a projection of the currently solved rigid state. Replace
//! only the affected bodies. Unrelated warm starts stay in the same Island.
use crate::{
    Assembly, Cause, Effect, Joint, Journal, Phase, Port, Reason, Simulation, Spec, Totals,
};
use gravity_assembly::{Cluster, Part, Pose};
use gravity_contact::{Island, Placed};
use gravity_spatial::{Motion, Point, Vec3};
use petgraph::unionfind::UnionFind;
use rapier3d_f64::geometry::BoundingVolume;
use rapier3d_f64::{parry::query::contact, prelude::SharedShape};
use std::collections::BTreeMap;

impl Spec {
    pub(crate) fn compile_cluster(
        &self,
        parts: Vec<Part>,
        links: Vec<[Port; 2]>,
        v: Vec3,
        w: Vec3,
    ) -> Result<Cluster, String> {
        if links.len() + 1 != parts.len()
            || !(0.0..=1e5).contains(&v.norm())
            || !(0.0..=1e4).contains(&w.norm())
        {
            return Err("expected a tree and finite local motion".into());
        }
        let mut forms = BTreeMap::new();
        for p in &parts {
            let spec = self.members.get(&p.id).ok_or("unknown mechanical member")?;
            if let Some(f) = &spec.form {
                forms.insert(p.id, f.clone());
            }
        }
        Cluster::compile_shaped(parts, links, forms, v, w)
    }
}

impl Assembly {
    pub(crate) fn new(local: Cluster) -> Result<Self, String> {
        let properties = local.properties()?;
        let mut ids = Vec::new();
        let mut centers = BTreeMap::new();
        let mut radius: f64 = 0.;
        for (&id, p) in local.parts() {
            ids.push(id);
            let shape = local.shape(p)?;
            centers.insert(id, p.pose * shape.mass_properties(1.).local_com);
            let bound = shape.compute_bounding_sphere(&p.pose);
            radius = radius.max(bound.radius + (bound.center - properties.center_m).norm());
        }
        if !(1e-6..=1e5).contains(&radius) || properties.inertia_kg_m2.cholesky().is_none() {
            return Err("unsupported welded extent or inertia".into());
        }
        Ok(Self {
            local,
            ids,
            centers,
            inertia: properties.inertia_kg_m2,
            center: properties.center_m,
            mass: properties.mass_kg,
            radius,
        })
    }

    pub(crate) fn verify(&self, spec: &Spec, island: &Island, id: u64) -> Result<(), String> {
        let observation = island.observe(id)?;
        let pose = island.datum(id)?;
        if self.ids.first() != Some(&id)
            || !self.local.parts().keys().eq(self.ids.iter())
            || (island.mass(id)? - self.mass).abs() > 1e-9 * self.mass
            || (pose * self.center - observation.motion.position_m).norm() > 1e-6
            || !(0.0..=1e5).contains(&observation.motion.velocity_m_s.norm())
            || !(0.0..=1e4).contains(&observation.omega_rad_s.norm())
            || !(0.0..=1e7).contains(&pose.translation.vector.norm())
            || self.ids.iter().any(|k| !spec.members.contains_key(k))
        {
            return Err(format!(
                "invalid island geometry, mass or motion for body {id}"
            ));
        }
        Ok(())
    }
}

pub(crate) struct Collider {
    pub pose: Pose,
    pub shape: SharedShape,
}
impl Collider {
    fn interferes(&self, b: &Self) -> Result<bool, String> {
        if !self
            .shape
            .compute_aabb(&self.pose)
            .intersects(&b.shape.compute_aabb(&b.pose))
        {
            return Ok(false);
        }
        let point = contact(
            &self.pose,
            self.shape.as_ref(),
            &b.pose,
            b.shape.as_ref(),
            0.,
        )
        .map_err(|_| "unsupported clearance query")?;
        Ok(point.is_some_and(|p| !p.dist.is_finite() || p.dist < -1e-6))
    }
}

impl Simulation {
    pub(crate) fn collider(&self, member: u64) -> Result<Collider, String> {
        if let Some(fixed) = self.spec.boundaries.get(&member) {
            let (pose, shape) = fixed.shape()?;
            return Ok(Collider { pose, shape });
        }
        let root = self.body_of(member).ok_or("unknown collider member")?;
        let local = &self.bodies[&root].local;
        let p = &local.parts()[&member];
        Ok(Collider {
            pose: self.island.datum(root)? * p.pose,
            shape: local.shape(p)?,
        })
    }

    pub(crate) fn check_initial_clearance(&self) -> Result<(), String> {
        let ids = self
            .members
            .keys()
            .chain(self.spec.boundaries.keys())
            .copied()
            .collect::<Vec<_>>();
        let colliders = ids
            .iter()
            .map(|id| self.collider(*id))
            .collect::<Result<Vec<_>, _>>()?;
        for i in 0..self.members.len() {
            for j in i + 1..ids.len() {
                if colliders[i].interferes(&colliders[j])? {
                    return Err(format!(
                        "members {} and {} initially overlap",
                        ids[i], ids[j]
                    ));
                }
            }
        }
        Ok(())
    }

    /// Snapshot an active body as instantaneous member poses in the Island
    /// frame. Damage, contact identity and current wet masses travel with it.
    pub fn cluster(&self, body: u64) -> Result<Cluster, String> {
        let group = self.bodies.get(&body).ok_or("unknown body")?;
        let o = self.island.observe(body)?;
        let pose = self.island.datum(body)?;
        let parts = group
            .local
            .parts()
            .values()
            .map(|p| {
                let state = &self.members[&p.id];
                Part {
                    pose: pose * p.pose,
                    damage_j: state.damage_j,
                    last_contact: state.last_contact,
                    ..p.clone()
                }
            })
            .collect();
        self.spec.compile_cluster(
            parts,
            group.local.links().copied().collect(),
            o.motion.velocity_m_s,
            o.omega_rad_s,
        )
    }

    pub(crate) fn install(&mut self, world: Cluster) -> Result<u64, String> {
        let (&root, datum) = world.parts().first_key_value().ok_or("empty weld")?;
        let pose = datum.pose;
        let parts = world
            .parts()
            .values()
            .map(|p| Part {
                pose: if p.id == root {
                    Pose::identity()
                } else {
                    pose.inv_mul(&p.pose)
                },
                damage_j: 0.,
                last_contact: None,
                ..p.clone()
            })
            .collect::<Vec<_>>();
        let local = self.spec.compile_cluster(
            parts,
            world.links().copied().collect(),
            Vec3::zeros(),
            Vec3::zeros(),
        )?;
        let group = Assembly::new(local)?;
        self.island.insert(
            root,
            Placed {
                center: Motion {
                    at_us: self.now(),
                    frame: self.spec.frame,
                    position_m: pose * group.center,
                    velocity_m_s: world.velocity_m_s,
                },
                attitude: pose.rotation,
                spin: world.omega_rad_s,
                inertia: group.local.mass_properties()?,
                shape: group.local.compound()?,
                layers: 1,
                sensor: false,
            },
        )?;
        self.island
            .set_additional_solver_iterations(root, self.spec.extra_solver_iterations)?;
        group.verify(&self.spec, &self.island, root)?;
        for &member in &group.ids {
            if self.roots.insert(member, root).is_some() {
                return Err("multiple owners of a member".into());
            }
        }
        self.bodies.insert(root, group);
        Ok(root)
    }
    fn retire(&mut self, id: u64) -> Result<(), String> {
        self.island.remove(id)?;
        let old = self.bodies.remove(&id).ok_or("inactive mechanical body")?;
        for member in old.ids {
            self.roots.remove(&member);
        }
        Ok(())
    }

    pub(crate) fn update_revision(&mut self) -> Result<(), String> {
        self.advance_revision(1)
    }

    fn advance_revision(&mut self, edits: u64) -> Result<(), String> {
        self.revision = self
            .revision
            .checked_add(edits)
            .filter(|&n| n < 1 << 53)
            .ok_or("revision overflow")?;
        self.refresh_routes();
        Ok(())
    }

    pub(crate) fn finish_edit(&mut self, before: Totals, work: f64) -> Result<(), String> {
        self.check_edit(before, work)?;
        self.update_revision()
    }

    fn check_edit(&mut self, before: Totals, work: f64) -> Result<(), String> {
        let after = self.totals()?;
        let mass = (after.mass_kg - before.mass_kg).abs();
        let p = (after.momentum_ns - before.momentum_ns).norm();
        let h = (after.angular_momentum_nms - before.angular_momentum_nms).norm();
        let w = (after.kinetic_j - before.kinetic_j - work).abs();
        let x = &mut self.exchange;
        x.peak_edit_mass_error_kg = x.peak_edit_mass_error_kg.max(mass);
        x.peak_edit_momentum_error_ns = x.peak_edit_momentum_error_ns.max(p);
        x.peak_edit_angular_error_nms = x.peak_edit_angular_error_nms.max(h);
        x.peak_edit_work_error_j = x.peak_edit_work_error_j.max(w);
        if ![mass, p, h, w].iter().all(|v| v.is_finite())
            || mass > 1e-10 * before.mass_kg.max(1.)
            || p > 1e-8
                * (1. + before.momentum_ns.norm() + (2. * before.mass_kg * before.kinetic_j).sqrt())
            || h > 1e-7 * (1. + before.angular_momentum_nms.norm() + before.kinetic_j.sqrt())
            || w > 1e-8 * (1. + before.kinetic_j + work.abs())
        {
            return Err(format!(
                "topology conservation failure dM={mass}, dP={p}, dL={h}, dK={w}"
            ));
        }
        Ok(())
    }

    /// Apply forced breaks which were all selected against one configuration.
    /// Events keep the order of the joints. A body losing one joint is split
    /// as in an order. A body losing several is rebuilt once.
    pub(crate) fn sever(
        &mut self,
        breaks: BTreeMap<u64, (Cause, u64)>,
        journal: &mut Journal,
    ) -> Result<Option<u64>, String> {
        let mut groups = BTreeMap::<u64, Vec<u64>>::new();
        for id in breaks.keys() {
            let root = self.roots[&self.spec.joints[id].owner()];
            groups.entry(root).or_default().push(*id);
        }
        groups.retain(|_, joints| joints.len() > 1);
        let mut parted = BTreeMap::new();
        if !groups.is_empty() {
            let before = self.totals()?;
            for (root, joints) in &groups {
                self.shatter(*root, joints, &mut parted)?;
            }
            self.check_edit(before, 0.)?;
            self.advance_revision(parted.len() as u64)?;
        }
        let mut last = None;
        for (id, (cause, parent)) in breaks {
            last = Some(match parted.remove(&id) {
                None => self.split(id, cause, false, Some(parent), journal)?,
                Some(Parting { children, point }) => self.event(
                    journal,
                    Phase::Consequences,
                    Some(parent),
                    Effect::Split {
                        joint: id,
                        cause,
                        children,
                        point_m: point,
                        impulse_on_second_ns: Vec3::zeros(),
                        work_j: 0.,
                        heat_j: 0.,
                    },
                )?,
            });
        }
        Ok(last)
    }

    /// Break several joints of one body. Every piece is placed directly from
    /// the pose of the whole. A chain of single splits would convert the poses
    /// again for each joint, and that rounding error triples every time.
    fn shatter(
        &mut self,
        root: u64,
        joints: &[u64],
        parted: &mut BTreeMap<u64, Parting>,
    ) -> Result<(), String> {
        let old = self.cluster(root)?;
        let edges = joints
            .iter()
            .map(|id| self.spec.joints[id].ports)
            .collect::<Vec<_>>();
        let pieces = old.sever(&edges)?;
        if pieces.len() != joints.len() + 1 {
            return Err("tree edges did not split".into());
        }
        for (&id, children) in joints.iter().zip(successive_children(&pieces, &edges)) {
            let [a, b] = self.spec.joints[&id].ports.map(|p| {
                let part = &old.parts()[&p.0];
                part.pose * part.sockets[&p.1].offset_m
            });
            let point = nalgebra::center(&a, &b);
            parted.insert(id, Parting { children, point });
        }
        self.retire(root)?;
        for piece in pieces {
            self.install(piece)?;
        }
        for id in joints {
            let state = self.joints.get_mut(id).unwrap();
            state.latched = false;
            state.broken = true;
            state.pending = false;
            state.waiting = None;
        }
        Ok(())
    }

    pub(crate) fn split(
        &mut self,
        id: u64,
        cause: Cause,
        powered: bool,
        parent: Option<u64>,
        journal: &mut Journal,
    ) -> Result<u64, String> {
        let j = self.spec.joints[&id].clone();
        let forced = cause != Cause::Release;
        let phase = if forced {
            Phase::Consequences
        } else {
            Phase::Orders
        };
        let before = self.totals()?;
        let root = self.roots[&j.owner()];
        let old = self.cluster(root)?;
        let mut parts = old.detach(j.ports[0], 0., None)?;
        if parts.len() != 2 {
            return Err("a tree edge did not split".into());
        }
        if !parts[0].parts().contains_key(&j.owner()) {
            parts.swap(0, 1);
        }
        let [a, b] = socket_frames(&old, &old, &j)?;
        let point = nalgebra::center(&a.point, &b.point);
        let mut kick = Vec3::zeros();
        let mut work = 0.;
        let mut heat = 0.;
        if powered {
            let piston = j.piston.ok_or("absent release piston")?;
            if !self.joints[&id].ready || forced {
                return Err("unavailable stored energy".into());
            }
            let source = piston.charge_nj as f64 * 1e-9;
            let mut inverse = 0.;
            let mut responses = Vec::new();
            for (i, c) in parts.iter().enumerate() {
                let props = c.properties()?;
                let n = if i == 0 { -a.outward } else { a.outward };
                let moment = (point - props.center_m).cross(&n);
                let dw = props
                    .inertia_kg_m2
                    .cholesky()
                    .ok_or("invalid release inertia")?
                    .solve(&moment);
                inverse += 1. / props.mass_kg + moment.dot(&dw);
                responses.push((n / props.mass_kg, dw));
            }
            // Both children share a single rigid point velocity just before
            // release. J² times inverse effective mass / 2 is the exact work.
            let impulse = (2. * source * piston.efficiency / inverse)
                .sqrt()
                .min(piston.max_impulse_ns);
            if !impulse.is_finite() || impulse <= 0. {
                return Err("invalid powered release".into());
            }
            kick = a.outward * impulse;
            work = 0.5 * impulse * impulse * inverse;
            heat = (source - work).max(0.);
            for (c, (dv, dw)) in parts.iter_mut().zip(responses) {
                c.velocity_m_s += dv * impulse;
                c.omega_rad_s += dw * impulse;
            }
            let state = self.joints.get_mut(&id).unwrap();
            state.ready = false;
            state.filled_us = 0;
            state.spent_mg = state
                .spent_mg
                .checked_add(piston.dose_mg)
                .ok_or("gas return overflow")?;
            self.exchange.stroke_nj = self
                .exchange
                .stroke_nj
                .checked_add(piston.charge_nj)
                .ok_or("stroke overflow")?;
            self.exchange.stroke_work_j += work;
            self.exchange.stroke_heat_j += heat;
            self.members.get_mut(&j.owner()).unwrap().deposit(heat)?;
        }
        self.retire(root)?;
        for child in parts {
            self.install(child)?;
        }
        let state = self.joints.get_mut(&id).unwrap();
        state.latched = false;
        if forced {
            state.broken = true;
            state.pending = false;
            state.waiting = None;
        }
        self.finish_edit(before, work)?;
        let children = j.ports.map(|p| self.roots[&p.0]);
        self.event(
            journal,
            phase,
            parent,
            Effect::Split {
                joint: id,
                cause,
                children,
                point_m: point,
                impulse_on_second_ns: kick,
                work_j: work,
                heat_j: heat,
            },
        )
    }

    pub(crate) fn dock(
        &mut self,
        id: u64,
        journal: &mut Journal,
    ) -> Result<Result<u64, Reason>, String> {
        let state = self.joints[&id];
        if state.latched {
            return Ok(Err(Reason::AlreadyAttached));
        }
        let j = self.spec.joints[&id].clone();
        if state.broken || j.ports.iter().any(|p| self.members[&p.0].failure.is_some()) {
            return Ok(Err(Reason::Failed));
        }
        let [ra, rb] = j.ports.map(|p| self.roots[&p.0]);
        if ra == rb {
            return Ok(Err(Reason::Cycle));
        }
        let a = self.cluster(ra)?;
        let b = self.cluster(rb)?;
        if a.links().any(|p| p.contains(&j.ports[0])) || b.links().any(|p| p.contains(&j.ports[1]))
        {
            return Ok(Err(Reason::Occupied));
        }
        let [u, v] = socket_frames(&a, &b, &j)?;
        if let Some(r) = misaligned(&a, &b, &j)? {
            return Ok(Err(r));
        }
        let point_speed = (u.velocity - v.velocity).norm();
        let spin = (a.omega_rad_s - b.omega_rad_s).norm();
        if point_speed > j.capture_speed_m_s {
            return Ok(Err(Reason::PointSpeed));
        }
        if spin > j.capture_spin_rad_s {
            return Ok(Err(Reason::RelativeSpin));
        }
        for &x in a.parts().keys() {
            let left = self.collider(x)?;
            for &y in b.parts().keys() {
                if left.interferes(&self.collider(y)?)? {
                    return Ok(Err(Reason::Interference));
                }
            }
        }
        let before = self.totals()?;
        let (joined, loss) = a.weld(&b, j.ports, j.capture_speed_m_s)?;
        self.retire(ra)?;
        self.retire(rb)?;
        let root = self.install(joined)?;
        self.joints.get_mut(&id).unwrap().latched = true;
        for p in j.ports {
            self.members.get_mut(&p.0).unwrap().deposit(0.5 * loss)?;
        }
        self.exchange.capture_heat_j += loss;
        self.finish_edit(before, -loss)?;
        let event = self.event(
            journal,
            Phase::Orders,
            None,
            Effect::Joined {
                joint: id,
                body: root,
                speed_m_s: point_speed,
                spin_rad_s: spin,
                heat_j: loss,
            },
        )?;
        // A pair which has become internal no longer has a physical manifold.
        self.end_internal_contacts(event, journal)?;
        Ok(Ok(event))
    }
}

/// What the event of one break in a batch reports.
struct Parting {
    children: [u64; 2],
    point: Point,
}

/// The two bodies on either side of each edge, had the edges broken one after
/// another in the given order. Joining the pieces again from the last edge to
/// the first passes through the same bodies.
fn successive_children(pieces: &[Cluster], edges: &[[Port; 2]]) -> Vec<[u64; 2]> {
    let mut index = BTreeMap::new();
    let mut lowest = Vec::with_capacity(pieces.len());
    for (i, piece) in pieces.iter().enumerate() {
        index.extend(piece.parts().keys().map(|&id| (id, i)));
        lowest.push(*piece.parts().keys().next().unwrap());
    }
    let mut joined = UnionFind::<usize>::new(pieces.len());
    let mut children = edges
        .iter()
        .rev()
        .map(|edge| {
            let sides = edge.map(|p| joined.find(index[&p.0]));
            let bodies = sides.map(|i| lowest[i]);
            joined.union(sides[0], sides[1]);
            lowest[joined.find(sides[0])] = bodies[0].min(bodies[1]);
            bodies
        })
        .collect::<Vec<_>>();
    children.reverse();
    children
}

struct SocketFrame {
    point: Point,
    outward: Vec3,
    velocity: Vec3,
    tangent: Option<Vec3>,
}
fn socket_frames(a: &Cluster, b: &Cluster, j: &Joint) -> Result<[SocketFrame; 2], String> {
    let endpoint = |group: &Cluster, index: usize| -> Result<SocketFrame, String> {
        let port = j.ports[index];
        let p = group.parts().get(&port.0).ok_or("wrong socket binding")?;
        let s = p.sockets.get(&port.1).ok_or("missing attachment socket")?;
        let point = p.pose * s.offset_m;
        let center = group.properties()?.center_m;
        Ok(SocketFrame {
            point,
            outward: p.pose.rotation * s.outward,
            velocity: group.velocity_m_s + group.omega_rad_s.cross(&(point - center)),
            tangent: j
                .key
                .as_ref()
                .map(|key| p.pose.rotation * key.tangents[index]),
        })
    };
    Ok([endpoint(a, 0)?, endpoint(b, 1)?])
}
pub(crate) fn misaligned(a: &Cluster, b: &Cluster, j: &Joint) -> Result<Option<Reason>, String> {
    let [u, v] = socket_frames(a, b, j)?;
    let [p, q] = j.ports;
    if a.parts()[&p.0].sockets[&p.1].kind != b.parts()[&q.0].sockets[&q.1].kind {
        return Ok(Some(Reason::Incompatible));
    }
    if (u.point - v.point).norm() > 0.001 || (u.outward + v.outward).norm() > 1e-5 {
        return Ok(Some(Reason::Misaligned));
    }
    if let (Some(t), Some(s), Some(k)) = (u.tangent, v.tangent, &j.key)
        && t.cross(&s).norm().atan2(t.dot(&s)) > k.tolerance_rad + 1e-12
    {
        return Ok(Some(Reason::Misaligned));
    }
    Ok(None)
}
