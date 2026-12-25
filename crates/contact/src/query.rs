//! Frame-tagged, authority-local scene queries. Results are ordered before
//! truncation. An application must still apply its observer policy.
use super::*;
use rapier3d_f64::parry::query::{NonlinearRigidMotion, ShapeCastStatus, cast_shapes_nonlinear};

#[derive(Debug, Clone, Copy)]
pub enum Purpose {
    Physical,
    Sensor,
    All,
}
#[derive(Debug, Clone, Copy)]
pub struct Query {
    pub frame: u64,
    pub at_us: i64,
    pub layer_mask: u32,
    pub purpose: Purpose,
    pub exclude: Option<u64>,
    pub cap: usize,
}
#[derive(Debug, Clone, Serialize)]
pub struct Hit {
    pub id: u64,
    pub distance_m: f64,
    pub point_m: Point,
    pub normal: Vec3,
    pub frame: u64,
    pub at_us: i64,
    pub uncertainty_m: f64,
}
pub struct Results {
    pub hits: Vec<Hit>,
    pub truncated: bool,
}
#[derive(Clone, Debug)]
pub struct Sweep {
    pub time_s: f64,
    /// None at an unresolved or initially penetrating contact.
    pub normal_a: Option<Vec3>,
    pub contact_a: Option<Point>,
    pub contact_b: Option<Point>,
}
impl Query {
    fn filter(self, island: &Island) -> Result<QueryFilter<'static>, String> {
        if self.frame != island.frame
            || self.at_us != island.at_us
            || self.layer_mask == 0
            || !(1..=1024).contains(&self.cap)
        {
            return Err("stale query, frame, layer mask or result budget".into());
        }
        let mut filter = QueryFilter::default().groups(InteractionGroups::new(
            Group::ALL,
            Group::from_bits_retain(self.layer_mask),
        ));
        if let Some(id) = self.exclude {
            filter = filter.exclude_rigid_body(*island.index.get(&id).ok_or("unknown exclusion")?);
        }
        Ok(match self.purpose {
            Purpose::Physical => filter.exclude_sensors(),
            Purpose::Sensor => filter.exclude_solids(),
            Purpose::All => filter,
        })
    }
    fn finish(self, mut hits: Vec<Hit>) -> Results {
        hits.sort_by(|a, b| a.distance_m.total_cmp(&b.distance_m).then(a.id.cmp(&b.id)));
        let truncated = hits.len() > self.cap;
        hits.truncate(self.cap);
        Results { hits, truncated }
    }
    pub fn ray(
        self,
        island: &Island,
        origin: Point,
        direction: Vec3,
        range_m: f64,
    ) -> Result<Results, String> {
        let filter = self.filter(island)?;
        if !origin.coords.norm().is_finite()
            || !direction.norm().is_finite()
            || !(0.0..=1e9).contains(&range_m)
        {
            return Err("invalid ray".into());
        }
        let ray = Ray::new(origin, direction.try_normalize(1e-12).ok_or("zero ray")?);
        let s = &island.state;
        let mut hits = vec![];
        island.query.intersections_with_ray(
            &s.bodies,
            &s.shapes,
            &ray,
            range_m,
            true,
            filter,
            |h, hit| {
                hits.push(Hit {
                    id: s.shapes[h].user_data as u64,
                    distance_m: hit.time_of_impact,
                    point_m: ray.point_at(hit.time_of_impact),
                    normal: hit.normal,
                    frame: self.frame,
                    at_us: self.at_us,
                    uncertainty_m: 64. * f64::EPSILON * (origin.coords.norm() + range_m + 1.),
                });
                true
            },
        );
        Ok(self.finish(hits))
    }
    pub fn overlaps(
        self,
        island: &Island,
        pose: Isometry<f64>,
        shape: &SharedShape,
    ) -> Result<Results, String> {
        let filter = self.filter(island)?;
        if !pose.translation.vector.norm().is_finite()
            || !(0.0..=1e-9).contains(&(pose.rotation.quaternion().norm() - 1.).abs())
        {
            return Err("invalid volume".into());
        }
        let s = &island.state;
        let mut hits = vec![];
        let mut error = false;
        island.query.intersections_with_shape(
            &s.bodies,
            &s.shapes,
            &pose,
            shape.as_ref(),
            filter,
            |h| {
                let collider = &s.shapes[h];
                let Ok(Some(point)) = rapier3d_f64::parry::query::contact(
                    &pose,
                    shape.as_ref(),
                    collider.position(),
                    collider.shape(),
                    1e-8,
                ) else {
                    error = true;
                    return false;
                };
                hits.push(Hit {
                    id: collider.user_data as u64,
                    distance_m: (point.point2.coords - pose.translation.vector).norm(),
                    point_m: point.point2,
                    normal: *point.normal2,
                    frame: self.frame,
                    at_us: self.at_us,
                    uncertainty_m: 1e-8,
                });
                true
            },
        );
        if error {
            return Err("unresolved overlap".into());
        }
        Ok(self.finish(hits))
    }
}
/// Constant twist, not a replacement for a curved-trajectory guard. A tentative
/// bracket only requests promotion. Rapier alone resolves the physical impulse.
pub fn sweep(
    a: (&NonlinearRigidMotion, &SharedShape),
    b: (&NonlinearRigidMotion, &SharedShape),
    seconds: f64,
) -> Result<Option<Sweep>, String> {
    if !(0.0..=30.).contains(&seconds)
        || [a.0, b.0].iter().any(|m| {
            !m.linvel
                .iter()
                .chain(m.angvel.iter())
                .chain(m.local_center.coords.iter())
                .chain(m.start.translation.vector.iter())
                .all(|x| x.is_finite())
                || !(0.0..=1e-9).contains(&(m.start.rotation.quaternion().norm() - 1.).abs())
        })
    {
        return Err("unsupported cast interval or motion".into());
    }
    let hit = cast_shapes_nonlinear(a.0, a.1.as_ref(), b.0, b.1.as_ref(), 0., seconds, true)
        .map_err(|_| "unsupported shape pair")?;
    let Some(hit) = hit else { return Ok(None) };
    let t = hit.time_of_impact;
    if !(0.0..=seconds).contains(&t) {
        return Err("nonfinite cast".into());
    }
    let pose = a.0.position_at_time(t);
    let success = hit.status == ShapeCastStatus::Converged;
    Ok(Some(Sweep {
        time_s: t,
        normal_a: success.then(|| pose.rotation * hit.normal1.into_inner()),
        contact_a: success.then(|| pose * hit.witness1),
        contact_b: success.then(|| b.0.position_at_time(t) * hit.witness2),
    }))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn mass(center: Point, kg: f64) -> MassProperties {
        MassProperties::new(center, kg, Vec3::repeat(kg * 0.1))
    }
    fn placed(x: f64, layers: u32) -> Placed {
        Placed {
            center: Motion {
                frame: 7,
                at_us: 1,
                position_m: Point::new(x, 0., 0.),
                velocity_m_s: Vec3::zeros(),
            },
            attitude: Rotation::identity(),
            spin: Vec3::zeros(),
            shape: SharedShape::ball(0.5),
            inertia: mass(Point::origin(), 1.),
            layers,
            sensor: false,
        }
    }
    #[test]
    fn query_order_budget_layers_and_frame() {
        let mut island = Island::new(7, 1);
        for (id, x, layer) in [(2, 2., 2), (1, 5., 1), (3, 9., 1)] {
            island.insert(id, placed(x, layer)).unwrap()
        }
        let mut q = Query {
            frame: 7,
            at_us: 1,
            layer_mask: 1,
            purpose: Purpose::Physical,
            exclude: None,
            cap: 1,
        };
        let result = q.ray(&island, Point::origin(), Vec3::x(), 100.).unwrap();
        assert!(result.truncated);
        assert_eq!(result.hits[0].id, 1);
        assert!((result.hits[0].distance_m - 4.5).abs() < 1e-10);
        q.layer_mask = 3;
        q.cap = 4;
        let result = q
            .overlaps(
                &island,
                Isometry::translation(2.5, 0., 0.),
                &SharedShape::ball(0.4),
            )
            .unwrap();
        assert_eq!(result.hits[0].id, 2);
        q.at_us = 2;
        assert!(q.ray(&island, Point::origin(), Vec3::x(), 100.).is_err());
    }
    #[test]
    fn center_is_distinct_from_datum_and_survives_mass_refresh() {
        let mut island = Island::new(7, 1);
        let mut p = placed(3., 1);
        p.inertia = mass(Point::new(0.2, 0., 0.), 8.);
        p.spin = Vec3::z();
        island.insert(1, p).unwrap();
        assert!((island.datum(1).unwrap().translation.x - 2.8).abs() < 1e-12);
        assert_eq!(island.observe(1).unwrap().motion.position_m.x, 3.);
        island
            .refresh_mass(
                1,
                mass(Point::new(-0.3, 0., 0.), 12.),
                Vec3::z() * (2. / 3.),
            )
            .unwrap();
        assert!((island.mass(1).unwrap() - 12.).abs() < 1e-10);
        assert!((island.datum(1).unwrap().translation.x - 3.3).abs() < 1e-12);
        island.step(16667, &BTreeMap::new()).unwrap();
        let cut = bincode::serialize(&island).unwrap();
        let mut restored: Island = bincode::deserialize(&cut).unwrap();
        for _ in 0..100 {
            for group in [&mut island, &mut restored] {
                group.step(16666, &BTreeMap::new()).unwrap();
            }
        }
        let s = island.observe(1).unwrap();
        assert_eq!(s, restored.observe(1).unwrap());
        assert!((s.motion.position_m.x - 3.).abs() < 1e-10);
    }
    #[test]
    fn tumbling_rod_crosses_between_clear_endpoints() {
        let angular = NonlinearRigidMotion::new(
            Isometry::identity(),
            Point::origin(),
            Vec3::zeros(),
            Vec3::z() * std::f64::consts::PI,
        );
        let rod = SharedShape::cuboid(2., 0.05, 0.05);
        let target = NonlinearRigidMotion::constant_position(Isometry::translation(0., 1.5, 0.));
        let pulse = SharedShape::ball(0.2);
        let hit = sweep((&angular, &rod), (&target, &pulse), 1.)
            .unwrap()
            .unwrap();
        let ideal = (0.25f64 / 1.5).acos() / std::f64::consts::PI;
        assert!((hit.time_s - ideal).abs() < 1e-5, "{hit:?}");
        assert!(hit.normal_a.is_some());
    }
}
