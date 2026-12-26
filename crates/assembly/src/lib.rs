//! Small welded assemblies. All poses use one nearby nonrotating frame at a resolved edge.
//! Member positions are *instantaneous* poses. Re-sample moving geometry before the next edit.
use gravity_spatial::{Point, Vec3};
use nalgebra::{Isometry3, Matrix3};
use petgraph::{algo::kosaraju_scc, graphmap::UnGraphMap};
use rapier3d_f64::prelude::{ColliderBuilder, MassProperties, RigidBodyBuilder, SharedShape};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

pub type Pose = Isometry3<f64>;
pub mod fairing;
mod hardware;
pub use hardware::{Form, Load, Reaction};
pub mod wear;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Socket {
    pub kind: String,
    pub offset_m: Point,
    pub outward: Vec3,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Part {
    pub id: u64,
    pub pose: Pose,
    pub half_extents_m: Vec3,
    pub mass_kg: f64,
    pub sockets: BTreeMap<u32, Socket>,
    pub damage_j: f64,
    pub last_contact: Option<u64>,
}

impl Part {
    fn properties(&self) -> Result<MassProperties, String> {
        let half = self.half_extents_m;
        if !(1e-6..=1e12).contains(&self.mass_kg)
            || !half.iter().all(|v| (1e-5..=1e4).contains(v))
            || !self.pose.translation.vector.iter().all(|v| v.abs() < 1e8)
            || !(0.0..=1e-9).contains(&(self.pose.rotation.quaternion().norm() - 1.).abs())
            || !(0.0..=f64::MAX).contains(&self.damage_j)
        {
            return Err(format!(
                "part {} invalid mass, geometry, pose or damage",
                self.id
            ));
        }
        for (key, socket) in &self.sockets {
            if socket.kind.is_empty()
                || socket.kind.len() > 96
                || !socket.offset_m.coords.iter().all(|x| x.abs() < 1e5)
                || !(0.0..=1e-9).contains(&(socket.outward.norm() - 1.).abs())
            {
                return Err(format!("part {} invalid socket {key}", self.id));
            }
        }
        let density = self.mass_kg / (8. * half.product());
        Ok(MassProperties::from_cuboid(density, half).transform_by(&self.pose))
    }
}

#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Port(pub u64, pub u32);

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Cluster {
    parts: BTreeMap<u64, Part>,
    links: BTreeSet<[Port; 2]>,
    #[serde(default)]
    forms: BTreeMap<u64, Form>,
    pub velocity_m_s: Vec3,
    pub omega_rad_s: Vec3,
}

#[derive(Debug)]
pub struct Properties {
    pub center_m: Point,
    pub mass_kg: f64,
    pub inertia_kg_m2: Matrix3<f64>,
}

#[derive(Debug, Serialize)]
pub struct Budget {
    pub momentum_kg_m_s: Vec3,
    pub angular_kg_m2_s: Vec3,
    pub kinetic_j: f64,
}

impl Cluster {
    pub fn compile(
        parts: Vec<Part>,
        links: Vec<[Port; 2]>,
        velocity_m_s: Vec3,
        omega_rad_s: Vec3,
    ) -> Result<Self, String> {
        if !(1..=512).contains(&parts.len())
            || links.len() > 1024
            || !velocity_m_s
                .iter()
                .chain(omega_rad_s.iter())
                .all(|x| x.is_finite())
        {
            return Err("invalid assembly size or motion".into());
        }
        let mut cluster = Self {
            parts: BTreeMap::new(),
            links: BTreeSet::new(),
            forms: BTreeMap::new(),
            omega_rad_s,
            velocity_m_s,
        };
        for part in parts {
            part.properties()?;
            if cluster.parts.insert(part.id, part).is_some() {
                return Err("duplicate member ID".into());
            }
        }
        let mut used = BTreeSet::new();
        for mut edge in links {
            edge.sort();
            let [a, b] = edge;
            if a.0 == b.0 || !used.insert(a) || !used.insert(b) {
                return Err(format!("self-link or occupied port {edge:?}"));
            }
            let (ka, pa, na) = cluster.socket(a)?;
            let (kb, pb, nb) = cluster.socket(b)?;
            if ka != kb || (pa - pb).norm() > 0.001 || (na + nb).norm() > 1e-5 {
                return Err(format!("mismatched socket {edge:?}"));
            }
            cluster.links.insert(edge);
        }
        if cluster.components().len() != 1 {
            return Err("disconnected weld graph".into());
        }
        Ok(cluster)
    }

    fn socket(&self, port: Port) -> Result<(&str, Point, Vec3), String> {
        let p = self
            .parts
            .get(&port.0)
            .ok_or_else(|| format!("missing member {}", port.0))?;
        let s = p
            .sockets
            .get(&port.1)
            .ok_or_else(|| format!("missing socket {port:?}"))?;
        Ok((&s.kind, p.pose * s.offset_m, p.pose.rotation * s.outward))
    }

    fn components(&self) -> Vec<Vec<u64>> {
        let mut graph = UnGraphMap::<u64, ()>::new();
        for &id in self.parts.keys() {
            graph.add_node(id);
        }
        for &[a, b] in &self.links {
            graph.add_edge(a.0, b.0, ());
        }
        let mut components = kosaraju_scc(&graph);
        for ids in &mut components {
            ids.sort();
        }
        components.sort();
        components
    }

    fn combined(&self) -> Result<MassProperties, String> {
        let mut iter = self.parts.values().map(|part| self.member_properties(part));
        let first = iter.next().ok_or("empty assembly")??;
        iter.try_fold(first, |a, b| Ok(a + b?))
    }
    pub fn properties(&self) -> Result<Properties, String> {
        let full = self.combined()?;
        Ok(Properties {
            center_m: full.local_com,
            mass_kg: full.mass(),
            inertia_kg_m2: full.reconstruct_inertia_matrix(),
        })
    }
    pub fn parts(&self) -> &BTreeMap<u64, Part> {
        &self.parts
    }
    pub fn budget(&self) -> Result<Budget, String> {
        let p = self.properties()?;
        let momentum_kg_m_s = p.mass_kg * self.velocity_m_s;
        let spin = p.inertia_kg_m2 * self.omega_rad_s;
        Ok(Budget {
            momentum_kg_m_s,
            angular_kg_m2_s: spin + p.center_m.coords.cross(&momentum_kg_m_s),
            kinetic_j: 0.5
                * (self.omega_rad_s.dot(&spin) + self.velocity_m_s.dot(&momentum_kg_m_s)),
        })
    }

    /// One body and one zero-density compound. Pose origin is the common local datum.
    pub fn builders(&self) -> Result<(RigidBodyBuilder, ColliderBuilder), String> {
        let props = self.combined()?;
        let shapes = self
            .parts
            .values()
            .map(|p| Ok::<_, String>((p.pose, self.shape(p)?)))
            .collect::<Result<Vec<_>, _>>()?;
        Ok((
            RigidBodyBuilder::dynamic()
                .can_sleep(false)
                .linvel(self.velocity_m_s)
                .angvel(self.omega_rad_s)
                .additional_mass_properties(props),
            ColliderBuilder::compound(shapes).density(0.),
        ))
    }

    /// Break one occupied port. Damage and an already applied contact ID survive the split.
    pub fn detach(
        &self,
        port: Port,
        damage_j: f64,
        contact: Option<u64>,
    ) -> Result<Vec<Self>, String> {
        if !(damage_j >= 0. && damage_j.is_finite()) {
            return Err("invalid damage".into());
        }
        let mut next = self.clone();
        let edge = next
            .links
            .iter()
            .find(|edge| edge.contains(&port))
            .copied()
            .ok_or("port is not connected")?;
        next.links.remove(&edge);
        let part = next.parts.get_mut(&port.0).ok_or("missing port member")?;
        if contact.is_some() && part.last_contact == contact {
            return Err("duplicate contact".into());
        }
        part.damage_j += damage_j;
        if contact.is_some() {
            part.last_contact = contact;
        }
        let center = self.properties()?.center_m;
        let mut output = Vec::new();
        for ids in next.components() {
            let mut child = next.clone();
            child.forms.retain(|id, _| ids.binary_search(id).is_ok());
            child.parts.retain(|id, _| ids.binary_search(id).is_ok());
            child
                .links
                .retain(|[a, b]| child.parts.contains_key(&a.0) && child.parts.contains_key(&b.0));
            let offset = child.properties()?.center_m - center;
            child.velocity_m_s += self.omega_rad_s.cross(&offset);
            output.push(child);
        }
        Ok(output)
    }

    /// Break several welds at once. The rigid pieces come back in ascending
    /// order of their lowest member ID and keep the motion they had together.
    pub fn sever(&self, broken: &[[Port; 2]]) -> Result<Vec<Self>, String> {
        let mut rest = self.clone();
        for edge in broken {
            let mut edge = *edge;
            edge.sort();
            if !rest.links.remove(&edge) {
                return Err(format!("weld {edge:?} is not connected"));
            }
        }
        let center = self.properties()?.center_m;
        let pieces = rest.components();
        let owner = pieces
            .iter()
            .enumerate()
            .flat_map(|(i, ids)| ids.iter().map(move |&id| (id, i)))
            .collect::<BTreeMap<_, _>>();
        let mut output = vec![
            Self {
                parts: BTreeMap::new(),
                links: BTreeSet::new(),
                forms: BTreeMap::new(),
                velocity_m_s: self.velocity_m_s,
                omega_rad_s: self.omega_rad_s,
            };
            pieces.len()
        ];
        for (id, part) in rest.parts {
            output[owner[&id]].parts.insert(id, part);
        }
        for edge in rest.links {
            output[owner[&edge[0].0]].links.insert(edge);
        }
        for (id, form) in rest.forms {
            output[owner[&id]].forms.insert(id, form);
        }
        for piece in &mut output {
            let offset = piece.properties()?.center_m - center;
            piece.velocity_m_s += self.omega_rad_s.cross(&offset);
        }
        Ok(output)
    }

    /// Perfectly inelastic capture. Return dissipated kinetic energy for the caller to account.
    pub fn weld(
        &self,
        other: &Self,
        ports: [Port; 2],
        max_speed_m_s: f64,
    ) -> Result<(Self, f64), String> {
        let a = self.properties()?;
        let b = other.properties()?;
        let pa = self.socket(ports[0])?.1;
        let pb = other.socket(ports[1])?.1;
        let va = self.velocity_m_s + self.omega_rad_s.cross(&(pa - a.center_m));
        let vb = other.velocity_m_s + other.omega_rad_s.cross(&(pb - b.center_m));
        if !(max_speed_m_s.is_finite() && (va - vb).norm() <= max_speed_m_s) {
            return Err("excessive closing speed".into());
        }
        let parts = self
            .parts
            .values()
            .chain(other.parts.values())
            .cloned()
            .collect();
        let mut edges: Vec<_> = self.links.iter().chain(&other.links).copied().collect();
        edges.push(ports);
        let mut forms = self.forms.clone();
        forms.extend(other.forms.clone());
        let mut result = Self::compile_shaped(parts, edges, forms, Vec3::zeros(), Vec3::zeros())?;
        let p = result.properties()?;
        let (a, b) = (self.budget()?, other.budget()?);
        let linear = a.momentum_kg_m_s + b.momentum_kg_m_s;
        result.velocity_m_s = linear / p.mass_kg;
        let spin = a.angular_kg_m2_s + b.angular_kg_m2_s - p.center_m.coords.cross(&linear);
        result.omega_rad_s = p
            .inertia_kg_m2
            .lu()
            .solve(&spin)
            .ok_or("singular inertia")?;
        let before = a.kinetic_j + b.kinetic_j;
        let lost = before - result.budget()?.kinetic_j;
        if !lost.is_finite() || lost < -1e-10 * before.max(1.) {
            return Err("unphysical kinetic gain".into());
        }
        Ok((result, lost.max(0.)))
    }
}

fn part(id: u64, side: f64, mass: f64) -> Part {
    Part {
        id,
        pose: Pose::translation(side, side * 0.3, 0.),
        half_extents_m: Vec3::new(1., 0.5, 0.25),
        mass_kg: mass,
        damage_j: 0.,
        last_contact: None,
        sockets: [(
            1,
            Socket {
                kind: "flange".into(),
                offset_m: Point::new(-side, -side * 0.3, 0.),
                outward: -side * Vec3::x(),
            },
        )]
        .into(),
    }
}

#[derive(Serialize)]
pub struct Probe {
    pub mass_kg: f64,
    pub members: usize,
    pub groups_after_split: usize,
    pub angular_error_kg_m2_s: f64,
    pub linear_error_kg_m_s: f64,
    pub lost_j: f64,
    pub damage_j: f64,
}
pub fn probe() -> Result<Probe, String> {
    let link = [Port(1, 1), Port(2, 1)];
    let group = Cluster::compile(
        vec![part(1, -1., 3.), part(2, 1., 2.)],
        vec![link],
        Vec3::new(10., 2., -1.),
        Vec3::new(1., 0.2, -3.),
    )?;
    let initial = group.budget()?;
    let children = group.detach(link[0], 2., Some(7))?;
    let [left, right] = children.as_slice() else {
        return Err("weld did not separate".into());
    };
    let (joined, lost_j) = left.weld(right, link, 1e-8)?;
    let final_state = joined.budget()?;
    Ok(Probe {
        mass_kg: joined.properties()?.mass_kg,
        members: joined.parts.len(),
        groups_after_split: children.len(),
        angular_error_kg_m2_s: (initial.angular_kg_m2_s - final_state.angular_kg_m2_s).norm(),
        linear_error_kg_m_s: (initial.momentum_kg_m_s - final_state.momentum_kg_m_s).norm(),
        lost_j,
        damage_j: joined.parts[&1].damage_j,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rapier3d_f64::prelude::{ColliderSet, RigidBodySet};
    #[test]
    fn spin_split_rejoin_preserves_inertia_motion_and_history() {
        let link = [Port(1, 1), Port(2, 1)];
        let p = Cluster::compile(
            vec![part(2, 1., 2.), part(1, -1., 3.)],
            vec![link],
            Vec3::new(10., 2., -1.),
            Vec3::new(1., 0.2, -3.),
        )
        .unwrap();
        let old = p.properties().unwrap();
        assert!((old.inertia_kg_m2[(0, 1)] + 1.44).abs() < 1e-10);
        let (rb, co) = p.builders().unwrap();
        let mut bodies = RigidBodySet::new();
        let h = bodies.insert(rb);
        let mut colliders = ColliderSet::new();
        colliders.insert_with_parent(co, h, &mut bodies);
        bodies[h].recompute_mass_properties_from_colliders(&colliders);
        assert!((bodies[h].mass() - 5.).abs() < 1e-10);
        assert!((bodies[h].center_of_mass() - old.center_m).norm() < 1e-10);
        let original = p.budget().unwrap();
        let children = p.detach(link[0], 2., Some(7)).unwrap();
        let a = children[0].budget().unwrap();
        let b = children[1].budget().unwrap();
        assert!((a.angular_kg_m2_s + b.angular_kg_m2_s - original.angular_kg_m2_s).norm() < 1e-9);
        assert!((a.momentum_kg_m_s + b.momentum_kg_m_s - original.momentum_kg_m_s).norm() < 1e-9);
        assert!((a.kinetic_j + b.kinetic_j - original.kinetic_j).abs() < 1e-9);
        let (joined, loss) = children[0].weld(&children[1], link, 1e-8).unwrap();
        assert!(loss < 1e-9);
        assert!((joined.omega_rad_s - p.omega_rad_s).norm() < 1e-9);
        assert_eq!(joined.parts()[&1].damage_j, 2.);
        assert!(joined.detach(link[0], 2., Some(7)).is_err());
    }
    #[test]
    fn severed_pieces_match_a_chain_of_single_splits() {
        let socket = |x: f64| Socket {
            kind: "flange".into(),
            offset_m: Point::new(0.5 * x, 0., 0.),
            outward: Vec3::x() * x,
        };
        let parts = (1..=4)
            .map(|id| Part {
                pose: Pose::translation(id as f64, 0., 0.),
                half_extents_m: Vec3::new(0.4, 0.3, 0.2),
                sockets: [(1, socket(1.)), (2, socket(-1.))].into(),
                ..part(id, 1., 1. + id as f64)
            })
            .collect();
        let links = [1, 2, 3].map(|id| [Port(id, 1), Port(id + 1, 2)]);
        let whole = Cluster::compile(
            parts,
            links.to_vec(),
            Vec3::new(10., 2., -1.),
            Vec3::new(1., 0.2, -3.),
        )
        .unwrap();
        let pieces = whole.sever(&[links[2], links[0]]).unwrap();
        let ids = pieces
            .iter()
            .map(|c| c.parts().keys().copied().collect::<Vec<_>>())
            .collect::<Vec<_>>();
        assert_eq!(ids, [vec![1], vec![2, 3], vec![4]]);
        assert_eq!(pieces[1].links().collect::<Vec<_>>(), [&links[1]]);
        let first = whole.detach(links[0][0], 0., None).unwrap();
        let rest = first[1].detach(links[2][0], 0., None).unwrap();
        for (a, b) in pieces.iter().zip([&first[0], &rest[0], &rest[1]]) {
            assert!((a.velocity_m_s - b.velocity_m_s).norm() < 1e-12);
            assert_eq!(a.omega_rad_s, b.omega_rad_s);
        }
        assert!(whole.sever(&[links[0], links[0]]).is_err());
        assert!(whole.sever(&[[Port(1, 1), Port(3, 2)]]).is_err());
    }
    #[test]
    fn invalid_or_busy_ports_are_atomic() {
        let edge = [Port(1, 1), Port(2, 1)];
        let parts = vec![part(1, -1., 1.), part(2, 1., 1.)];
        for links in [vec![], vec![edge, edge], vec![[Port(1, 5), Port(2, 1)]]] {
            assert!(Cluster::compile(parts.clone(), links, Vec3::zeros(), Vec3::zeros()).is_err());
        }
    }
}
