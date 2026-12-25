//! Parry owns primitive geometry and mass integrals. Gravity owns source
//! attribution, datum continuity, and the loads transmitted at declared ports.
use super::*;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum Form {
    Sphere { radius_m: f64 },
    CylinderY { half_height_m: f64, radius_m: f64 },
    CapsuleY { half_segment_m: f64, radius_m: f64 },
    Convex { vertices_m: Vec<Point> },
}
impl Form {
    pub fn shape(&self) -> Result<SharedShape, String> {
        let length = |v: f64| (1e-5..=1e4).contains(&v);
        let shape = match self {
            Self::Sphere { radius_m: r } if length(*r) => SharedShape::ball(*r),
            Self::CylinderY {
                half_height_m: h,
                radius_m: r,
            } if length(*h) && length(*r) => SharedShape::cylinder(*h, *r),
            Self::CapsuleY {
                half_segment_m: h,
                radius_m: r,
            } if length(*h) && length(*r) => SharedShape::capsule_y(*h, *r),
            Self::Convex { vertices_m: v }
                if (4..=128).contains(&v.len())
                    && v.iter().all(|p| p.coords.iter().all(|x| x.abs() <= 1e4)) =>
            {
                SharedShape::convex_hull(v).ok_or("degenerate convex hull")?
            }
            _ => return Err("invalid geometry or convex vertex budget".into()),
        };
        let props = shape.mass_properties(1.);
        if !(1e-15..=1e14).contains(&props.mass())
            || !props
                .inv_principal_inertia_sqrt
                .iter()
                .all(|v| v.is_finite() && *v > 0.)
        {
            return Err("degenerate volume or inertia".into());
        }
        Ok(shape)
    }
}
#[derive(Debug, Clone, Copy, Default)]
pub struct Load {
    pub force_n: Vec3,
    /// About the member's own center of mass, in the assembly basis.
    pub torque_nm: Vec3,
}
#[derive(Debug)]
pub struct Reaction {
    pub parent: Port,
    pub child: Port,
    /// Required load from parent on child, measured at the socket.
    pub force_n: Vec3,
    pub torque_nm: Vec3,
}
impl Cluster {
    pub fn compile_shaped(
        parts: Vec<Part>,
        links: Vec<[Port; 2]>,
        forms: BTreeMap<u64, Form>,
        velocity: Vec3,
        omega: Vec3,
    ) -> Result<Self, String> {
        let mut c = Self::compile(parts, links, velocity, omega)?;
        if forms.keys().any(|id| !c.parts.contains_key(id)) {
            return Err("shape has no member".into());
        }
        c.forms = forms;
        c.properties()?;
        Ok(c)
    }
    pub fn shape(&self, p: &Part) -> Result<SharedShape, String> {
        if let Some(form) = self.forms.get(&p.id) {
            return form.shape();
        }
        let h = p.half_extents_m;
        if !h.iter().all(|x| (1e-5..=1e4).contains(x)) {
            return Err("invalid half extents".into());
        }
        Ok(SharedShape::cuboid(h.x, h.y, h.z))
    }
    pub(super) fn member_properties(&self, p: &Part) -> Result<MassProperties, String> {
        let boxes = p.properties()?;
        if !self.forms.contains_key(&p.id) {
            return Ok(boxes);
        }
        let shape = self.shape(p)?;
        let density = p.mass_kg / shape.mass_properties(1.).mass();
        let props = shape.mass_properties(density).transform_by(&p.pose);
        if (props.mass() - p.mass_kg).abs() > p.mass_kg * 1e-8 {
            return Err("inconsistent shape mass".into());
        }
        Ok(props)
    }
    pub fn links(&self) -> impl Iterator<Item = &[Port; 2]> {
        self.links.iter()
    }
    pub fn mass_properties(&self) -> Result<MassProperties, String> {
        self.combined()
    }
    /// Uniformly distributed contents follow each member's shape. A closed
    /// transfer preserves global center, linear momentum and intrinsic spin.
    pub fn redistribute(&self, from: u64, to: u64, kg: f64) -> Result<Self, String> {
        if from == to || !kg.is_finite() || kg <= 0. {
            return Err("invalid internal transfer".into());
        }
        let before = self.properties()?;
        let mut c = self.clone();
        c.parts.get_mut(&from).ok_or("missing source")?.mass_kg -= kg;
        c.parts.get_mut(&to).ok_or("missing destination")?.mass_kg += kg;
        let after = c.properties()?;
        if (before.mass_kg - after.mass_kg).abs() > 1e-10 * before.mass_kg {
            return Err("mass accounting".into());
        }
        let shift = before.center_m - after.center_m;
        for part in c.parts.values_mut() {
            part.pose.translation.vector += shift;
        }
        c.omega_rad_s = after
            .inertia_kg_m2
            .lu()
            .solve(&(before.inertia_kg_m2 * self.omega_rad_s))
            .ok_or("singular wet inertia")?;
        Ok(c)
    }
    /// Newton-Euler subtree reactions for an acyclic rigid weld. Closed loops
    /// need compliance or solved joint loads. They are statically indeterminate.
    pub fn reactions(
        &self,
        root: u64,
        acceleration: Vec3,
        alpha: Vec3,
        loads: &BTreeMap<u64, Load>,
    ) -> Result<Vec<Reaction>, String> {
        if self.links.len() + 1 != self.parts.len()
            || !self.parts.contains_key(&root)
            || !acceleration
                .iter()
                .chain(alpha.iter())
                .all(|v| v.is_finite())
            || loads.iter().any(|(id, l)| {
                !self.parts.contains_key(id)
                    || !l
                        .force_n
                        .iter()
                        .chain(l.torque_nm.iter())
                        .all(|v| v.is_finite())
            })
        {
            return Err("tree loads require a valid root, finite loads and an acyclic weld".into());
        }
        let mut children = BTreeMap::<u64, Vec<(Port, Port)>>::new();
        for &[a, b] in &self.links {
            children.entry(a.0).or_default().push((a, b));
            children.entry(b.0).or_default().push((b, a));
        }
        let mut order = vec![root];
        let mut parent = BTreeMap::new();
        let mut cursor = 0;
        while cursor < order.len() {
            let id = order[cursor];
            cursor += 1;
            for &(p, c) in children.get(&id).into_iter().flatten() {
                if c.0 != root && !parent.contains_key(&c.0) {
                    order.push(c.0);
                    parent.insert(c.0, (p, c));
                }
            }
        }
        if order.len() != self.parts.len() {
            return Err("disconnected weld graph".into());
        }
        let center = self.properties()?.center_m;
        let omega = self.omega_rad_s;
        let mut subtree = BTreeMap::<u64, Load>::new();
        let mut out = vec![];
        for &id in order.iter().rev().take(order.len() - 1) {
            let (p, c) = parent[&id];
            let props = self.member_properties(&self.parts[&id])?;
            let r = props.local_com - center;
            let inertia = props.reconstruct_inertia_matrix();
            let a = acceleration + alpha.cross(&r) + omega.cross(&omega.cross(&r));
            let load = loads.get(&id).copied().unwrap_or_default();
            let force = props.mass() * a - load.force_n;
            let moment = inertia * alpha + omega.cross(&(inertia * omega)) - load.torque_nm
                + r.cross(&force);
            let below = subtree.remove(&id).unwrap_or_default();
            let total = Load {
                force_n: force + below.force_n,
                torque_nm: moment + below.torque_nm,
            };
            let offset = self.socket(c)?.1 - center;
            out.push(Reaction {
                parent: p,
                child: c,
                force_n: total.force_n,
                torque_nm: total.torque_nm - offset.cross(&total.force_n),
            });
            let upstream = subtree.entry(p.0).or_default();
            upstream.force_n += total.force_n;
            upstream.torque_nm += total.torque_nm;
        }
        out.sort_by_key(|r| r.child);
        Ok(out)
    }

    pub fn compound(&self) -> Result<SharedShape, String> {
        let shapes = self
            .parts()
            .values()
            .map(|p| Ok::<_, String>((p.pose, self.shape(p)?)))
            .collect::<Result<Vec<_>, _>>()?;
        Ok(SharedShape::compound(shapes))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn pair() -> Cluster {
        Cluster::compile_shaped(
            vec![part(1, -1., 3.), part(2, 1., 7.)],
            vec![[Port(1, 1), Port(2, 1)]],
            [
                (1, Form::Sphere { radius_m: 0.7 }),
                (
                    2,
                    Form::CylinderY {
                        half_height_m: 0.8,
                        radius_m: 0.5,
                    },
                ),
            ]
            .into(),
            Vec3::new(4., -7., 6.),
            Vec3::new(0.9, -0.5, 3.),
        )
        .unwrap()
    }
    #[test]
    fn closed_transfer_preserves_center_linear_and_angular_momentum() {
        let c = pair();
        let filled = c.redistribute(1, 2, 2.).unwrap();
        let (before, after) = (c.budget().unwrap(), filled.budget().unwrap());
        assert!(
            (c.properties().unwrap().center_m - filled.properties().unwrap().center_m).norm()
                < 1e-10
        );
        assert!((before.angular_kg_m2_s - after.angular_kg_m2_s).norm() < 1e-9);
        assert!((before.momentum_kg_m_s - after.momentum_kg_m_s).norm() < 1e-9);
        let parts = filled.detach(Port(1, 1), 1., Some(10)).unwrap();
        let restored = parts[0]
            .weld(&parts[1], [Port(1, 1), Port(2, 1)], 0.01)
            .unwrap()
            .0;
        assert!(
            (restored.properties().unwrap().inertia_kg_m2
                - filled.properties().unwrap().inertia_kg_m2)
                .norm()
                < 1e-9
        );
        assert!(matches!(restored.forms[&1], Form::Sphere { .. }));
    }
    #[test]
    fn known_cantilever_and_spinning_pair() {
        let mut c = pair();
        c.omega_rad_s = Vec3::zeros();
        let loads = [(
            2,
            Load {
                force_n: Vec3::y() * 20.,
                ..Default::default()
            },
        )]
        .into();
        let r = &c
            .reactions(1, Vec3::zeros(), Vec3::zeros(), &loads)
            .unwrap()[0];
        assert!((r.force_n.y + 20.).abs() < 1e-9);
        assert!((r.torque_nm.z + 20.).abs() < 1e-9);
        c.omega_rad_s = Vec3::z() * 3.;
        let r = &c
            .reactions(1, Vec3::zeros(), Vec3::zeros(), &BTreeMap::new())
            .unwrap()[0];
        assert!((r.force_n.x + 7. * 0.6 * 9.).abs() < 1e-9);
        assert!(r.torque_nm.norm() < 1e-9);
    }
    #[test]
    fn hull_and_capsule_mass_domains() {
        let vertices_m = vec![
            Point::origin(),
            Vec3::x().into(),
            Vec3::y().into(),
            Vec3::z().into(),
        ];
        let shape = Form::Convex { vertices_m }.shape().unwrap();
        assert!((shape.mass_properties(6.).mass() - 1.).abs() < 1e-8);
        assert!(
            Form::Convex {
                vertices_m: vec![Point::origin(); 4]
            }
            .shape()
            .is_err()
        );
        assert!(
            Form::CapsuleY {
                half_segment_m: 0.5,
                radius_m: 0.1
            }
            .shape()
            .is_ok()
        );
    }
}
