use super::*;

/// Motion is for the mass center, in the local, inertially oriented frame.
/// Shape geometry and inertia are in the same (possibly offset) body datum.
pub struct Placed {
    pub center: Motion,
    pub attitude: Rotation,
    pub spin: Vec3,
    pub shape: SharedShape,
    pub inertia: MassProperties,
    pub layers: u32,
    pub sensor: bool,
}
fn admissible(p: &MassProperties) -> bool {
    let i = p.principal_inertia();
    (1e-6..=1e12).contains(&p.mass())
        && p.local_com.coords.iter().all(|v| v.is_finite())
        && i.iter().all(|v| v.is_finite() && *v > 0.)
        && 2. * i.max() <= i.sum() * (1. + 1e-9)
        && (p.principal_inertia_local_frame.quaternion().norm() - 1.).abs() < 1e-9
}
impl Clone for Island {
    fn clone(&self) -> Self {
        let mut c = Self::new(self.frame, self.at_us);
        c.state = self.state.clone();
        c.index = self.index.clone();
        c.query.update(&c.state.shapes);
        c
    }
}
impl Serialize for Island {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        (self.frame, self.at_us, &self.state).serialize(s)
    }
}
impl<'de> Deserialize<'de> for Island {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let (frame, at, state) = <(u64, i64, Solver)>::deserialize(d)?;
        let mut c = Self::new(frame, at);
        for (key, body) in state.bodies.iter() {
            let id = u64::try_from(body.user_data).map_err(serde::de::Error::custom)?;
            if c.index.insert(id, key).is_some() {
                return Err(serde::de::Error::custom("duplicate solver ID"));
            }
        }
        c.state = state;
        c.query.update(&c.state.shapes);
        Ok(c)
    }
}
impl Island {
    pub fn at_us(&self) -> i64 {
        self.at_us
    }
    pub fn frame(&self) -> u64 {
        self.frame
    }
    pub fn ids(&self) -> impl Iterator<Item = u64> + '_ {
        self.index.keys().copied()
    }
    pub fn insert(&mut self, id: u64, p: Placed) -> Result<(), String> {
        p.center.validate()?;
        if p.center.frame != self.frame
            || p.center.at_us != self.at_us
            || p.layers == 0
            || !(0.0..1e-9).contains(&(p.attitude.quaternion().norm() - 1.).abs())
            || !p.spin.norm().is_finite()
            || !admissible(&p.inertia)
            || self.index.len() >= 4096
        {
            return Err("invalid rigid placement, frame, layers or inertia".into());
        }
        let datum = p.center.position_m.coords - p.attitude * p.inertia.local_com.coords;
        let body = RigidBodyBuilder::dynamic()
            .position(Isometry::from_parts(datum.into(), p.attitude))
            .linvel(p.center.velocity_m_s)
            .angvel(p.spin)
            .additional_mass_properties(p.inertia)
            .ccd_enabled(true);
        let shape = ColliderBuilder::new(p.shape)
            .density(0.)
            .sensor(p.sensor)
            .collision_groups(InteractionGroups::new(
                Group::from_bits_retain(p.layers),
                Group::ALL,
            ));
        self.add(id, body, shape)
    }
    pub fn fixed(
        &mut self,
        id: u64,
        pose: Isometry<f64>,
        shape: SharedShape,
        layers: u32,
    ) -> Result<(), String> {
        if layers == 0
            || !pose.translation.vector.iter().all(|v| v.is_finite())
            || !(0.0..=1e-9).contains(&(pose.rotation.quaternion().norm() - 1.).abs())
        {
            return Err("invalid fixed pose".into());
        }
        self.add(
            id,
            RigidBodyBuilder::fixed().position(pose),
            ColliderBuilder::new(shape).collision_groups(InteractionGroups::new(
                Group::from_bits_retain(layers),
                Group::ALL,
            )),
        )
    }
    pub fn kinematic(
        &mut self,
        id: u64,
        pose: Isometry<f64>,
        shape: SharedShape,
        layers: u32,
        velocity: Vec3,
        spin: Vec3,
    ) -> Result<(), String> {
        if layers == 0
            || self.index.len() >= 4096
            || !pose.translation.vector.norm().is_finite()
            || !(0.0..=1e-9).contains(&(pose.rotation.quaternion().norm() - 1.).abs())
            || !velocity.norm().is_finite()
            || !spin.norm().is_finite()
        {
            return Err("invalid kinematic pose or motion".into());
        }
        self.add(
            id,
            RigidBodyBuilder::kinematic_velocity_based()
                .position(pose)
                .linvel(velocity)
                .angvel(spin),
            ColliderBuilder::new(shape)
                .density(0.)
                .collision_groups(InteractionGroups::new(
                    Group::from_bits_retain(layers),
                    Group::ALL,
                )),
        )
    }
    /// Return active manifold points in the island frame, reprojected to the
    /// post-step poses. Distance and normal impulse belong to the solver step.
    pub fn manifolds(&self) -> Result<Vec<ImpactPoint>, String> {
        Ok(self
            .indexed_manifolds()?
            .into_iter()
            .map(|(p, _)| p)
            .collect())
    }
    /// Parry subshape indices correspond to the same ascending body-ID
    /// order as ImpactPoint::ids. For a Cluster these are zero-based member
    /// indices in ascending stable ID order. A primitive always has index 0.
    pub fn indexed_manifolds(&self) -> Result<Vec<(ImpactPoint, [u32; 2])>, String> {
        let mut points = vec![];
        for pair in self
            .state
            .narrow
            .contact_pairs()
            .filter(|p| p.has_any_active_contact)
        {
            let a = &self.state.shapes[pair.collider1];
            let b = &self.state.shapes[pair.collider2];
            let mut ids = [a.user_data as u64, b.user_data as u64];
            let flip = ids[0] > ids[1];
            if flip {
                ids.swap(0, 1);
            }
            for m in &pair.manifolds {
                if m.data.solver_contacts.is_empty() {
                    continue;
                }
                let indices = if flip {
                    [m.subshape2, m.subshape1]
                } else {
                    [m.subshape1, m.subshape2]
                };
                let t1 = a.position() * m.subshape_pos1.unwrap_or_default();
                let t2 = b.position() * m.subshape_pos2.unwrap_or_default();
                let normal = if flip { -m.data.normal } else { m.data.normal };
                for contact in &m.points {
                    if contact.data.impulse == 0. && contact.dist > 0. {
                        continue;
                    }
                    let point_m =
                        nalgebra::center(&(t1 * contact.local_p1), &(t2 * contact.local_p2));
                    if !point_m.coords.norm().is_finite()
                        || !(0.0..=1e-6).contains(&(normal.norm() - 1.).abs())
                        || !contact.data.impulse.is_finite()
                        || !contact.dist.is_finite()
                        || points.len() >= 65536
                    {
                        return Err("invalid or excessive manifold data".into());
                    }
                    points.push((
                        ImpactPoint {
                            ids,
                            point_m,
                            normal,
                            impulse_ns: contact.data.impulse,
                            distance_m: contact.dist,
                        },
                        indices,
                    ));
                }
            }
        }
        points.sort_by(|(a, ia), (b, ib)| {
            a.ids
                .cmp(&b.ids)
                .then_with(|| a.point_m.x.total_cmp(&b.point_m.x))
                .then_with(|| a.point_m.y.total_cmp(&b.point_m.y))
                .then_with(|| a.point_m.z.total_cmp(&b.point_m.z))
                .then_with(|| ia.cmp(ib))
        });
        Ok(points)
    }
    /// Opt in to more Rapier iterations for this body and its connected
    /// solver group. The value is absolute, persists in cuts, and defaults to
    /// zero. Record it with the provider settings in reproducible workloads.
    pub fn set_additional_solver_iterations(
        &mut self,
        id: u64,
        extra: usize,
    ) -> Result<(), String> {
        if extra > 64 {
            return Err("solver iteration budget exceeded".into());
        }
        let key = self.index.get(&id).ok_or("unknown body")?;
        self.state.bodies[*key].set_additional_solver_iterations(extra);
        Ok(())
    }
    pub fn constrain(
        &mut self,
        a: u64,
        b: u64,
        joint: impl Into<GenericJoint>,
    ) -> Result<(), String> {
        let &(Some(ha), Some(hb)) = &(self.index.get(&a), self.index.get(&b)) else {
            return Err("unknown joint members".into());
        };
        if a == b {
            return Err("self joint".into());
        }
        self.state.joints.insert(*ha, *hb, joint, true);
        Ok(())
    }
    /// Update a zero-density compound's complete mass source. Preserve the COM
    /// motion and take the post-exchange spin computed by the assembly module.
    pub fn refresh_mass(
        &mut self,
        id: u64,
        mass: MassProperties,
        omega: Vec3,
    ) -> Result<(), String> {
        let s = &mut self.state;
        let handle = self.index.get(&id).ok_or("missing compound")?;
        let b = &mut s.bodies[*handle];
        if !b.is_dynamic()
            || !admissible(&mass)
            || !omega.norm().is_finite()
            || b.colliders().iter().any(|h| s.shapes[*h].mass() != 0.)
        {
            return Err("invalid or ambiguous mass source".into());
        }
        let datum = b.center_of_mass().coords - b.rotation() * mass.local_com.coords;
        b.set_additional_mass_properties(mass, true);
        b.recompute_mass_properties_from_colliders(&s.shapes);
        b.set_translation(datum, true);
        b.set_angvel(omega, true);
        s.bodies
            .propagate_modified_body_positions_to_colliders(&mut s.shapes);
        self.query.update(&s.shapes);
        Ok(())
    }
    pub fn datum(&self, id: u64) -> Result<Isometry<f64>, String> {
        Ok(*self.state.bodies[*self.index.get(&id).ok_or("missing body")?].position())
    }
    pub fn mass(&self, id: u64) -> Result<f64, String> {
        Ok(self.state.bodies[*self.index.get(&id).ok_or("missing body")?].mass())
    }
    /// The contact shape of a body. Cheap, because shapes are shared.
    pub fn shape(&self, id: u64) -> Result<SharedShape, String> {
        let body = &self.state.bodies[*self.index.get(&id).ok_or("missing body")?];
        let collider = body.colliders().first().ok_or("body without a shape")?;
        Ok(self.state.shapes[*collider].shared_shape().clone())
    }
    pub fn remove(&mut self, id: u64) -> Result<(), String> {
        let handle = *self.index.get(&id).ok_or("missing body")?;
        let s = &mut self.state;
        if s.joints.attached_joints(handle).next().is_some() {
            return Err("release joints before removing body".into());
        }
        s.bodies
            .remove(
                handle,
                &mut s.islands,
                &mut s.shapes,
                &mut s.joints,
                &mut s.multibody,
                true,
            )
            .ok_or("stale body handle")?;
        self.index.remove(&id);
        self.query.update(&s.shapes);
        Ok(())
    }
}

impl Island {
    /// Measure everything from another origin, which changes no distance or relative speed.
    /// Contacts keep their impulses, so a fight goes on where it was.
    pub fn shift(&mut self, by_m: Vec3, by_m_s: Vec3) -> Result<(), String> {
        if !by_m.norm().is_finite() || !by_m_s.norm().is_finite() {
            return Err("nonfinite shift".into());
        }
        let s = &mut self.state;
        for &handle in self.index.values() {
            let b = &mut s.bodies[handle];
            b.set_translation(b.translation() + by_m, true);
            b.set_linvel(b.linvel() + by_m_s, true);
        }
        s.bodies
            .propagate_modified_body_positions_to_colliders(&mut s.shapes);
        self.query.update(&s.shapes);
        Ok(())
    }
    pub fn set_velocity(&mut self, id: u64, velocity: Vec3) -> Result<(), String> {
        if !velocity.norm().is_finite() {
            return Err("nonfinite velocity".into());
        }
        let b = &mut self.state.bodies[*self.index.get(&id).ok_or("missing body")?];
        if !b.is_dynamic() {
            return Err("expected dynamic body".into());
        }
        b.set_linvel(velocity, true);
        Ok(())
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ImpactPoint {
    pub ids: [u64; 2],
    pub point_m: Point,
    /// Unit vector pointing from the lower stable ID to the higher one.
    pub normal: Vec3,
    pub impulse_ns: f64,
    pub distance_m: f64,
}
