//! Map verified solver manifolds to the stable member identities which
//! formed the pre-edit geometry. The records below never apply an impulse.
use crate::{
    BodyState, Effect, Journal, Phase, Simulation, Touch,
    loads::{Candidate, Forces, MemberLoads, Stresses, member_impulse},
};
use gravity_spatial::{Point, Vec3};
use petgraph::unionfind::UnionFind;
use rapier3d_f64::parry::query::distance;
use std::collections::{BTreeMap, BTreeSet};

struct Hit {
    group: usize,
    point: Point,
    normal: Vec3,
    impulse: f64,
    peak: f64,
    closing: f64,
    heat: f64,
}

#[derive(Default)]
struct GroupBudget {
    fixed: bool,
    loss: f64,
    potential: f64,
    residual_p: Vec3,
    residual_h: Vec3,
}

#[derive(Default)]
pub(crate) struct Contacts {
    hits: BTreeMap<[u64; 2], Hit>,
    pub roots: BTreeSet<u64>,
    pub shocks: Stresses,
    external_p: Vec3,
    external_h: Vec3,
    external_work: f64,
    boundary_p: Vec3,
    boundary_h: Vec3,
    sink: f64,
}

fn velocity(b: Option<&BodyState>, point: Point) -> Vec3 {
    b.map_or_else(Vec3::zeros, |b| {
        b.velocity_m_s + b.spin_rad_s.cross(&(point - b.center_m))
    })
}

impl Simulation {
    fn member_index(&self, root: u64, index: u32) -> Result<u64, String> {
        if let Some(group) = self.bodies.get(&root) {
            return group
                .ids
                .get(index as usize)
                .copied()
                .ok_or("unknown compound manifold index".into());
        }
        if self.spec.boundaries.contains_key(&root) && index == 0 {
            Ok(root)
        } else {
            Err("unknown manifold body".into())
        }
    }

    /// Track normal impact work separately from resistance and backend
    /// residuals. Partition by connected dynamic constraints before assigning
    /// heat. Unrelated contacts on one fixed wall cannot heat one another.
    pub(crate) fn contacts_for(
        &self,
        c: &Candidate,
        f: &Forces,
        us: i64,
    ) -> Result<Contacts, String> {
        let dt = us as f64 * 1e-6;
        let mut result = Contacts::default();
        let ranks = self
            .bodies
            .keys()
            .enumerate()
            .map(|(i, &id)| (id, i))
            .collect::<BTreeMap<_, _>>();
        let mut graph = UnionFind::<usize>::new(ranks.len());
        for (hit, _) in &c.points {
            let [a, b] = hit.ids;
            if let (Some(&left), Some(&right)) = (ranks.get(&a), ranks.get(&b)) {
                graph.union(left, right);
            }
        }
        let mut budgets = BTreeMap::<usize, GroupBudget>::new();
        let mut impulses = BTreeMap::<u64, MemberLoads>::new();
        for (hit, indices) in &c.points {
            let [a, b] = hit.ids;
            let member_a = self.member_index(a, indices[0])?;
            let member_b = self.member_index(b, indices[1])?;
            let mut key = [member_a, member_b];
            let normal = if member_a > member_b {
                -hit.normal
            } else {
                hit.normal
            };
            key.sort();
            let group = graph.find(
                *ranks
                    .get(&a)
                    .or_else(|| ranks.get(&b))
                    .ok_or("contact without a dynamic member")?,
            );
            let budget = budgets.entry(group).or_default();
            budget.fixed |= !ranks.contains_key(&a) || !ranks.contains_key(&b);
            let closing = (velocity(f.before.get(&a), hit.point_m)
                - velocity(f.before.get(&b), hit.point_m))
            .dot(&hit.normal)
            .max(0.);
            let magnitude = hit.impulse_ns.max(0.);
            let potential = 0.5 * magnitude * closing;
            if !potential.is_finite() {
                return Err("invalid contact work".into());
            }
            budget.potential += potential;
            let record = result.hits.entry(key).or_insert(Hit {
                group,
                point: hit.point_m,
                normal,
                impulse: 0.,
                peak: 0.,
                closing: 0.,
                heat: 0.,
            });
            if magnitude > record.peak {
                record.peak = magnitude;
                record.point = hit.point_m;
                record.normal = normal;
            }
            record.impulse += magnitude;
            record.closing = record.closing.max(closing);
            record.heat += potential;
            for (root, id, sign) in [(a, member_a, -1.), (b, member_b, 1.)] {
                let Some(body) = self.bodies.get(&root) else {
                    continue;
                };
                result.roots.insert(root);
                let pose = c.island.datum(root)?;
                let lever = hit.point_m - pose * body.centers[&id];
                let amount = member_impulse(pose.rotation, hit.normal * (sign * magnitude), lever);
                let m = impulses.entry(root).or_default().entry(id).or_default();
                m.force_n += amount.force_n;
                m.torque_nm += amount.torque_nm;
            }
        }
        for (root, loads) in impulses {
            self.reactions(root, Vec3::zeros(), &loads, true, &mut result.shocks)?;
        }
        for (&root, b) in &self.bodies {
            let before = &f.before[&root];
            let after = c.island.observe(root)?;
            let pose = c.island.datum(root)?;
            let v = after.motion.velocity_m_s;
            let w = after.omega_rad_s;
            let initial_spin = before.inertia_kg_m2 * before.spin_rad_s;
            let final_spin =
                pose.rotation * (b.inertia * pose.rotation.inverse_transform_vector(&w));
            let applied = f.external[&root];
            let p = applied.force_n * dt;
            let center = 0.5 * (before.center_m.coords + after.motion.position_m.coords);
            let h = center.cross(&p) + applied.torque_nm * dt;
            let work = 0.5
                * ((v + before.velocity_m_s).dot(&p)
                    + (w + before.spin_rad_s).dot(&applied.torque_nm) * dt);
            result.external_p += p;
            result.external_h += h;
            result.external_work += work;
            if let Some(group) = budgets.get_mut(&graph.find(ranks[&root])) {
                let kinetic = 0.5 * (b.mass * v.norm_squared() + w.dot(&final_spin));
                group.loss += before.kinetic_j + work - kinetic;
                group.residual_p += (v - before.velocity_m_s) * b.mass - p;
                group.residual_h += final_spin - initial_spin
                    + (after.motion.position_m.coords.cross(&v)
                        - before.center_m.coords.cross(&before.velocity_m_s))
                        * b.mass
                    - h;
            }
        }
        for group in budgets.values() {
            if group.fixed {
                result.boundary_p += group.residual_p;
                result.boundary_h += group.residual_h;
            }
            result.sink += (group.loss - group.potential).max(0.);
        }
        for impact in result.hits.values_mut() {
            let budget = &budgets[&impact.group];
            if budget.potential > 0. {
                impact.heat *= (budget.loss / budget.potential).clamp(0., 1.);
            }
        }
        Ok(result)
    }

    fn end_contact(
        &mut self,
        key: [u64; 2],
        phase: Phase,
        parent: Option<u64>,
        log: &mut Journal,
    ) -> Result<(), String> {
        let t = self
            .contacts
            .remove(&key)
            .ok_or("unknown contact episode")?;
        self.event(
            log,
            phase,
            parent.or(Some(t.episode)),
            Effect::Released {
                episode: t.episode,
                members: key,
                impulse_ns: t.impulse_ns,
                heat_j: t.heat_j,
            },
        )?;
        Ok(())
    }
    pub(crate) fn end_internal_contacts(
        &mut self,
        parent: u64,
        log: &mut Journal,
    ) -> Result<(), String> {
        let internal = self
            .contacts
            .keys()
            .filter(|pair| self.body_of(pair[0]) == self.body_of(pair[1]))
            .copied()
            .collect::<Vec<_>>();
        for key in internal {
            self.end_contact(key, Phase::Orders, Some(parent), log)?;
        }
        Ok(())
    }
    pub(crate) fn apply_contacts(&mut self, c: &Contacts, log: &mut Journal) -> Result<(), String> {
        self.exchange.external_work_j += c.external_work;
        self.exchange.external_impulse_ns += c.external_p;
        self.exchange.external_moment_nms += c.external_h;
        self.exchange.boundary_impulse_ns += c.boundary_p;
        self.exchange.boundary_moment_nms += c.boundary_h;
        self.exchange.contact_sink_j += c.sink;
        let absent = self
            .contacts
            .keys()
            .filter(|pair| !c.hits.contains_key(*pair))
            .copied()
            .collect::<Vec<_>>();
        for key in absent {
            let a = self.collider(key[0])?;
            let b = self.collider(key[1])?;
            let gap = distance(&a.pose, a.shape.as_ref(), &b.pose, b.shape.as_ref())
                .map_err(|_| "unresolved contact clearance")?;
            // A one-micron persistence band joins observations across the
            // cold rebuild of a changed compound. A new impact is never
            // excluded from the physical solve, even inside the band.
            if gap > 1e-6 {
                self.end_contact(key, Phase::Contact, None, log)?;
            }
        }
        let mut damage = BTreeMap::<u64, f64>::new();
        for (&pair, h) in &c.hits {
            if !self.contacts.contains_key(&pair) {
                let id = self.event(
                    log,
                    Phase::Contact,
                    None,
                    Effect::Touch {
                        members: pair,
                        point_m: h.point,
                        normal: h.normal,
                        closing_m_s: h.closing,
                        impulse_ns: h.impulse,
                        heat_j: h.heat,
                    },
                )?;
                self.contacts.insert(
                    pair,
                    Touch {
                        episode: id,
                        members: pair,
                        began_us: self.now(),
                        impulse_ns: 0.,
                        heat_j: 0.,
                        max_closing_m_s: 0.,
                    },
                );
            }
            let touch = self.contacts.get_mut(&pair).unwrap();
            touch.impulse_ns += h.impulse;
            touch.heat_j += h.heat;
            touch.max_closing_m_s = touch.max_closing_m_s.max(h.closing);
            let count = pair
                .iter()
                .filter(|id| self.members.contains_key(id))
                .count();
            if count == 0 {
                return Err("missing dynamic contact owner".into());
            }
            for id in pair {
                if let Some(member) = self.members.get_mut(&id) {
                    member.last_contact = Some(touch.episode);
                    *damage.entry(id).or_default() += h.heat / count as f64;
                }
            }
        }
        for (id, absorbed) in damage {
            let member = self.members.get_mut(&id).unwrap();
            member.damage_j += absorbed;
            member.deposit(absorbed)?;
            self.exchange.contact_heat_j += absorbed;
        }
        Ok(())
    }
}

impl Simulation {
    /// A constant-twist Parry sweep only asks for a shorter solve. The
    /// acceleration envelope and the actual contacts remain Rapier-owned.
    pub(crate) fn approach_cap(&self, mut us: i64) -> Result<i64, String> {
        use gravity_contact::query::sweep;
        use rapier3d_f64::parry::query::NonlinearRigidMotion;
        if us <= 1 || self.bodies.len() + self.spec.boundaries.len() <= 1 {
            return Ok(us);
        }
        let mut actors = Vec::with_capacity(self.members.len() + self.spec.boundaries.len());
        for &id in self.members.keys().chain(self.spec.boundaries.keys()) {
            let c = self.collider(id)?;
            let bound = c.shape.compute_bounding_sphere(&c.pose);
            let root = self.body_of(id);
            let (path, speed) = if let Some(body) = root {
                let o = self.island.observe(body)?;
                let local = c.pose.inverse_transform_point(&o.motion.position_m);
                let motion =
                    NonlinearRigidMotion::new(c.pose, local, o.motion.velocity_m_s, o.omega_rad_s);
                let max_speed =
                    o.motion.velocity_m_s.norm() + o.omega_rad_s.norm() * self.bodies[&body].radius;
                (motion, max_speed)
            } else {
                (NonlinearRigidMotion::constant_position(c.pose), 0.)
            };
            actors.push((id, root, path, c.shape, bound, speed));
        }
        for (i, (a, left, first, ga, ba, va)) in actors.iter().enumerate().take(self.members.len())
        {
            for (b, right, second, gb, bb, vb) in &actors[i + 1..] {
                if left == right || va + vb == 0. {
                    continue;
                }
                let duration = us as f64 * 1e-6;
                if (ba.center - bb.center).norm() > ba.radius + bb.radius + (va + vb) * duration {
                    continue;
                }
                let mut key = [*a, *b];
                key.sort();
                if self.contacts.contains_key(&key) {
                    continue;
                }
                if let Some(hit) = sweep((first, ga), (second, gb), duration)?
                    && hit.time_s > 0.
                {
                    us = us.min((hit.time_s * 1e6).ceil() as i64).max(1);
                }
            }
        }
        Ok(us)
    }

    pub(crate) fn needs_refinement(&self, trial: &Candidate) -> Result<bool, String> {
        if self.overloaded(&trial.loads) {
            return Ok(true);
        }
        for (contact, indices) in &trial.points {
            if contact.impulse_ns <= 0. {
                continue;
            }
            let mut pair = [
                self.member_index(contact.ids[0], indices[0])?,
                self.member_index(contact.ids[1], indices[1])?,
            ];
            pair.sort();
            if self.contacts.get(&pair).is_none_or(|p| p.impulse_ns <= 0.) {
                return Ok(true);
            }
        }
        Ok(false)
    }
}
