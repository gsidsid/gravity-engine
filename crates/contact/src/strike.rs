//! A moving body of convex parts against obstacles or another moving body.
//! Callers integrate the motion and ask what is hit and with which blow.
use super::*;
use rapier3d_f64::parry::{
    bounding_volume::{BoundingSphere, BoundingVolume},
    query::{NonlinearRigidMotion, contact},
};
pub use rapier3d_f64::prelude::{Isometry, MassProperties, SharedShape};

/// Longest way of any point of the body between two looks, in metres. Nothing
/// thinner than this may be an obstacle.
const LOOK_M: f64 = 0.12;
const LOOKS: f64 = 512.;

/// A convex part in the axes of the body, about its centre of mass.
#[derive(Clone)]
pub struct Part {
    pub id: usize,
    pub shape: SharedShape,
    ball: BoundingSphere,
}
impl Part {
    pub fn convex(id: usize, points: &[Point]) -> Result<Self, String> {
        let shape = SharedShape::convex_hull(points).ok_or("a flat part cannot touch")?;
        Ok(Self {
            id,
            ball: shape.compute_local_bounding_sphere(),
            shape,
        })
    }
    fn reach(&self) -> f64 {
        self.ball.center().coords.norm() + self.ball.radius()
    }
    /// Along the short rotation in `Path::at` each point has second
    /// derivative bounded by reach times angle squared. Its chord is
    /// therefore within one eighth of this bound on the unit interval.
    pub fn swept_bounds(&self, path: &Path) -> (Point, Point) {
        let turn = path.from.rotation.angle_to(&path.to.rotation);
        let pad = self.reach() * turn * turn / 8. + 1e-6;
        let mut bounds = self.shape.compute_aabb(&path.from);
        bounds.merge(&self.shape.compute_aabb(&path.to));
        bounds.loosen(pad);
        (bounds.mins, bounds.maxs)
    }
}

/// Something that stands still.
#[derive(Clone)]
pub struct Obstacle {
    pub place: Isometry<f64>,
    pub shape: SharedShape,
    ball: BoundingSphere,
}
impl Obstacle {
    pub fn new(place: Isometry<f64>, shape: SharedShape) -> Self {
        Self {
            ball: shape.compute_bounding_sphere(&place),
            place,
            shape,
        }
    }
}

/// The motion over one short step, straight and with a constant turn.
#[derive(Clone, Copy, Debug)]
pub struct Path {
    pub from: Isometry<f64>,
    pub to: Isometry<f64>,
    /// Velocity at both ends.
    pub velocity: [Vec3; 2],
    /// Turning rate in the axes of the scene.
    pub spin: Vec3,
}
impl Path {
    pub fn at(&self, f: f64) -> Isometry<f64> {
        if f == 0. {
            return self.from;
        }
        if f == 1. {
            return self.to;
        }
        // A contact may start another continuous cast. The short-arc
        // interpolation loses a few parts per billion on tiny turns,
        // enough to fail the next query's unit rotation invariant.
        let mut pose = self.from.lerp_slerp(&self.to, f);
        pose.rotation.renormalize();
        pose
    }
    pub fn velocity(&self, f: f64) -> Vec3 {
        self.velocity[0].lerp(&self.velocity[1], f)
    }
    fn closing(&self, f: f64, point: &Point, normal: &Vec3) -> f64 {
        let arm = point.coords - self.at(f).translation.vector;
        -(self.velocity(f) + self.spin.cross(&arm)).dot(normal)
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Touch {
    /// Share of the step until the touch.
    pub fraction: f64,
    /// The `id` of the part and the place of the obstacle in the list.
    pub part: usize,
    pub obstacle: usize,
    pub point: Point,
    /// Out of the obstacle, into the body.
    pub normal: Vec3,
    pub depth_m: f64,
    /// Closing speed along the normal, above zero.
    pub speed_m_s: f64,
}

fn motion(path: &Path) -> NonlinearRigidMotion {
    NonlinearRigidMotion::new(
        path.from,
        Point::origin(),
        path.to.translation.vector - path.from.translation.vector,
        (path.to.rotation * path.from.rotation.inverse()).scaled_axis(),
    )
}

struct Cast<'a> {
    id: usize,
    shape: &'a SharedShape,
    motion: &'a NonlinearRigidMotion,
    path: Option<&'a Path>,
}

/// Require a measured contact and closing motion, including when the
/// shapes start a step overlapping. Speeds refer to the original frame.
fn cast(a: Cast, b: Cast, first: &mut Option<Touch>) -> Result<(), String> {
    let Some(hit) = crate::query::sweep(
        (a.motion, a.shape),
        (b.motion, b.shape),
        first.map_or(1., |t| t.fraction),
    )?
    else {
        return Ok(());
    };
    let fraction = hit.time_s;
    let (normal, point, depth_m) = match (hit.normal_a, hit.contact_a, hit.contact_b) {
        (Some(n), Some(a), Some(b)) => (-n, nalgebra::center(&a, &b), 0.),
        _ => {
            // No normal for an initial overlap or a tentative time of impact.
            let Some(c) = contact(
                &a.motion.position_at_time(fraction),
                a.shape.as_ref(),
                &b.motion.position_at_time(fraction),
                b.shape.as_ref(),
                1e-5,
            )
            .map_err(|_| "unsupported swept contact")?
            else {
                return Ok(());
            };
            (
                -c.normal1.into_inner(),
                nalgebra::center(&c.point1, &c.point2),
                (-c.dist).max(0.),
            )
        }
    };
    let closing = |c: &Cast| c.path.map_or(0., |p| p.closing(fraction, &point, &normal));
    let speed_m_s = closing(&a) - closing(&b);
    if speed_m_s > 1e-6 && first.is_none_or(|t| fraction < t.fraction || depth_m > t.depth_m) {
        *first = Some(Touch {
            fraction,
            part: a.id,
            obstacle: b.id,
            point,
            normal,
            depth_m,
            speed_m_s,
        });
    }
    Ok(())
}

/// Continuous version for thin convex obstacles. Keep the broad phase
/// outside Rapier and cast each candidate along the same translation and
/// short rotation as `Path::at`. Cast time is a *fraction*, whereas the
/// closing speed and impulse still use the physical velocity at impact.
pub fn swept(parts: &[Part], path: &Path, obstacles: &[Obstacle]) -> Result<Option<Touch>, String> {
    if obstacles.is_empty() || parts.is_empty() {
        return Ok(None);
    }
    let moving = motion(path);
    let mut first = None;
    for part in parts {
        let (low, high) = part.swept_bounds(path);
        for (obstacle, other) in obstacles.iter().enumerate() {
            let bounds = other.shape.compute_aabb(&other.place);
            if (0..3).any(|k| high[k] < bounds.mins[k] || low[k] > bounds.maxs[k]) {
                continue;
            }
            cast(
                Cast {
                    id: part.id,
                    shape: &part.shape,
                    motion: &moving,
                    path: Some(path),
                },
                Cast {
                    id: obstacle,
                    shape: &other.shape,
                    motion: &NonlinearRigidMotion::constant_position(other.place),
                    path: None,
                },
                &mut first,
            )?;
        }
    }
    Ok(first)
}

/// Encounter of two moving bodies. Both turn about their respective
/// mass centres. The obstacle ID is the second body's part ID. Remove
/// common translation for precision in planetary and orbital frames.
pub fn encounter(
    (parts, a): (&[Part], &Path),
    (others, b): (&[Part], &Path),
) -> Result<Option<Touch>, String> {
    let local = |p: &Path| {
        let mut leg = *p;
        leg.from.translation.vector -= a.from.translation.vector;
        leg.to.translation.vector -= a.to.translation.vector;
        leg
    };
    let (left, right) = (local(a), local(b));
    let (ma, mb) = (motion(&left), motion(&right));
    let mut first = None;
    for other in others {
        let (min, max) = other.swept_bounds(&right);
        for part in parts {
            let (low, high) = part.swept_bounds(&left);
            if (0..3).any(|k| high[k] < min[k] || low[k] > max[k]) {
                continue;
            }
            cast(
                Cast {
                    id: part.id,
                    shape: &part.shape,
                    motion: &ma,
                    path: Some(&left),
                },
                Cast {
                    id: other.id,
                    shape: &other.shape,
                    motion: &mb,
                    path: Some(&right),
                },
                &mut first,
            )?;
        }
    }
    if let Some(t) = &mut first {
        t.point += a
            .from
            .translation
            .vector
            .lerp(&a.to.translation.vector, t.fraction);
    }
    Ok(first)
}

/// Independent charge of a contact after a joint opens. Convex hulls
/// can overlap their neighbours on an intact assembly.
pub fn separated(
    (parts, a): (&[Part], &Isometry<f64>),
    (others, b): (&[Part], &Isometry<f64>),
    gap_m: f64,
) -> Result<bool, String> {
    for other in others {
        let mut bounds = other.shape.compute_aabb(b);
        bounds.loosen(gap_m);
        for part in parts {
            if part.shape.compute_aabb(a).intersects(&bounds)
                && contact(a, part.shape.as_ref(), b, other.shape.as_ref(), gap_m)
                    .map_err(|_| "unsupported separation test")?
                    .is_some()
            {
                return Ok(false);
            }
        }
    }
    Ok(true)
}

/// The first touch on the way, of a part that moves into an obstacle. A part
/// that already leaves it does not count.
pub fn first(parts: &[Part], path: &Path, obstacles: &[Obstacle]) -> Option<Touch> {
    let reach = parts.iter().map(Part::reach).fold(0., f64::max);
    let way = path.to.translation.vector - path.from.translation.vector;
    let middle = path.from.translation.vector + way * 0.5;
    let near: Vec<_> = obstacles
        .iter()
        .enumerate()
        .filter(|(_, o)| {
            (o.ball.center().coords - middle).norm()
                < reach + o.ball.radius() + way.norm() * 0.5 + LOOK_M
        })
        .collect();
    if near.is_empty() {
        return None;
    }
    let turn = path.from.rotation.angle_to(&path.to.rotation);
    let looks = ((way.norm() + turn * reach) / LOOK_M)
        .ceil()
        .clamp(1., LOOKS);
    let look = |f: f64| {
        let pose = path.at(f);
        let mut found: Option<Touch> = None;
        for part in parts {
            let ball = part.ball.center();
            let centre = pose * ball;
            for (i, o) in &near {
                if (centre - o.ball.center()).norm() > part.ball.radius() + o.ball.radius() {
                    continue;
                }
                let Ok(Some(c)) =
                    contact(&pose, part.shape.as_ref(), &o.place, o.shape.as_ref(), 0.)
                else {
                    continue;
                };
                let normal = -c.normal1.into_inner();
                let point = nalgebra::center(&c.point1, &c.point2);
                let speed_m_s = path.closing(f, &point, &normal);
                if speed_m_s > 1e-6 && found.is_none_or(|t| -c.dist > t.depth_m) {
                    found = Some(Touch {
                        fraction: f,
                        part: part.id,
                        obstacle: *i,
                        point,
                        normal,
                        depth_m: -c.dist,
                        speed_m_s,
                    });
                }
            }
        }
        found
    };
    let mut clear = 0.;
    for k in 0..=looks as u32 {
        let f = f64::from(k) / looks;
        let Some(mut hit) = look(f) else {
            clear = f;
            continue;
        };
        // To 4 mm, which is less than what counts as sunk in.
        for _ in 0..5 {
            let middle = (clear + hit.fraction) / 2.;
            match look(middle) {
                Some(t) => hit = t,
                None => clear = middle,
            }
        }
        return Some(hit);
    }
    None
}

/// Mass and the same moment of inertia about all axes.
#[derive(Clone, Copy, Debug)]
pub struct Bulk {
    pub mass_kg: f64,
    pub inertia_kg_m2: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct Blow {
    /// Change of centre velocity and turning rate, in the axes of the scene.
    pub velocity: Vec3,
    pub spin: Vec3,
    /// Motion that is gone.
    pub energy_j: f64,
}

/// Motion and mass properties at one contact. A body can retain its
/// original collision shapes when a change in loading moves its centre.
pub struct Response {
    bulk: Bulk,
    rotation: Rotation,
    moments: Option<Vec3>,
    arm: Vec3,
    velocity: Vec3,
    spin: Vec3,
    normal: Vec3,
    speed: f64,
}

impl Bulk {
    /// Measure the velocity and lever arm at the actual time of contact.
    pub fn at(self, path: &Path, t: &Touch) -> Response {
        let pose = path.at(t.fraction);
        Response {
            bulk: self,
            rotation: pose.rotation,
            moments: None,
            arm: t.point.coords - pose.translation.vector,
            velocity: path.velocity(t.fraction),
            spin: path.spin,
            normal: t.normal,
            speed: t.speed_m_s,
        }
    }
    /// Energy of the motion into the obstacle: the most that a dead stop of the
    /// point that touches can take.
    pub fn closing_j(&self, path: &Path, t: &Touch) -> f64 {
        self.at(path, t).closing_j()
    }
    /// What the body loses to a thing that takes at most `limit_j` before it
    /// gives way. Without a limit the point that touches stops. It also drags
    /// along the surface, with a coefficient of `friction`.
    pub fn blow(&self, path: &Path, t: &Touch, limit_j: Option<f64>, friction: f64) -> Blow {
        self.at(path, t).blow(limit_j, friction)
    }
}

impl Response {
    /// Use an offset centre and positive diagonal moments about that
    /// centre. Both are specified in the axes of the moving body.
    pub fn about(mut self, center_m: Vec3, moments_kg_m2: Vec3) -> Self {
        let offset = self.rotation * center_m;
        self.arm -= offset;
        self.velocity += self.spin.cross(&offset);
        self.moments = Some(moments_kg_m2);
        self
    }

    fn weight(&self, way: &Vec3) -> f64 {
        let w = self.arm.cross(way);
        let inverse = if let Some(moments) = self.moments {
            let local = self.rotation.inverse_transform_vector(&w);
            local.dot(&local.component_div(&moments))
        } else {
            w.norm_squared() / self.bulk.inertia_kg_m2
        };
        1. / self.bulk.mass_kg + inverse
    }

    /// Kinetic energy for a centre velocity and angular velocity, in
    /// scene axes. This also measures the energy of an impulse alone.
    pub fn kinetic_j(&self, velocity: Vec3, spin: Vec3) -> f64 {
        let angular = if let Some(moments) = self.moments {
            let local = self.rotation.inverse_transform_vector(&spin);
            local.dot(&local.component_mul(&moments))
        } else {
            self.bulk.inertia_kg_m2 * spin.norm_squared()
        };
        0.5 * (self.bulk.mass_kg * velocity.norm_squared() + angular)
    }

    pub fn closing_j(&self) -> f64 {
        self.speed.powi(2) / (2. * self.weight(&self.normal))
    }

    pub fn blow(&self, limit_j: Option<f64>, friction: f64) -> Blow {
        let into = self.weight(&self.normal);
        // What is left of the speed after the thing has given way.
        let left = limit_j.map_or(0., |e| {
            self.speed * (1. - e / self.closing_j()).max(0.).sqrt()
        });
        let push = (self.speed - left) / into;
        let speed = self.velocity + self.spin.cross(&self.arm);
        let along = speed + self.normal * self.speed;
        let mut impulse = self.normal * push;
        if let Some(way) = along.try_normalize(1e-6) {
            let hold = along.norm() / self.weight(&way);
            impulse -= way * hold.min(friction * push);
        }
        let velocity = impulse / self.bulk.mass_kg;
        let torque = self.arm.cross(&impulse);
        let spin = if let Some(moments) = self.moments {
            let local = self.rotation.inverse_transform_vector(&torque);
            self.rotation * local.component_div(&moments)
        } else {
            torque / self.bulk.inertia_kg_m2
        };
        Blow {
            velocity,
            spin,
            energy_j: (self.kinetic_j(self.velocity, self.spin)
                - self.kinetic_j(self.velocity + velocity, self.spin + spin))
            .max(0.),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SHIP: Bulk = Bulk {
        mass_kg: 12_000.,
        inertia_kg_m2: 216_000.,
    };
    fn block(half: [f64; 3], at: Vec3) -> Vec<Point> {
        (0..8)
            .map(|k| {
                let side = |axis: usize| half[axis] * if k >> axis & 1 == 0 { -1. } else { 1. };
                Point::from(at + Vec3::new(side(0), side(1), side(2)))
            })
            .collect()
    }
    fn ship() -> Vec<Part> {
        vec![
            Part::convex(0, &block([9., 1.5, 2.], Vec3::zeros())).unwrap(),
            Part::convex(3, &block([1., 0.1, 4.], Vec3::new(-5., 0., 6.))).unwrap(),
        ]
    }
    fn trunk(x: f64, z: f64) -> Obstacle {
        Obstacle::new(
            Isometry::translation(x, 0., z),
            SharedShape::cylinder(20., 0.2),
        )
    }
    fn straight(velocity: Vec3, seconds: f64) -> Path {
        Path {
            from: Isometry::identity(),
            to: Isometry::from(velocity * seconds),
            velocity: [velocity; 2],
            spin: Vec3::zeros(),
        }
    }

    #[test]
    fn the_nose_meets_a_trunk_where_it_stands() {
        let path = straight(Vec3::x() * 200., 1. / 60.);
        let t = first(&ship(), &path, &[trunk(11., 0.5)]).unwrap();
        assert_eq!((t.part, t.obstacle), (0, 0));
        // 1.8 m to go at 200 m/s.
        assert!((t.fraction * 200. / 60. - 1.8).abs() < 0.01, "{t:?}");
        assert!((t.normal + Vec3::x()).norm() < 1e-6);
        assert!((t.speed_m_s - 200.).abs() < 1e-6);
        assert!(first(&ship(), &path, &[trunk(11., 2.5)]).is_none());
        // On the way out again.
        assert!(first(&ship(), &straight(-Vec3::x(), 0.1), &[trunk(9.1, 0.)]).is_none());
    }

    #[test]
    fn a_very_fast_fin_does_not_skip_a_thin_trunk() {
        let fin = [Part::convex(0, &block([0.1, 1., 1.], Vec3::zeros())).unwrap()];
        for k in 0..20 {
            let x = 41. + 0.037 * f64::from(k);
            let thin = Obstacle::new(
                Isometry::translation(x, 0., 0.),
                SharedShape::cylinder(20., 0.1),
            );
            let t = first(&fin, &straight(Vec3::x() * 600., 0.1), &[thin]).unwrap();
            assert!((t.fraction * 60. - (x - 0.2)).abs() < 0.01, "{t:?}");
        }
    }

    #[test]
    fn swept_fin_finds_the_first_panel_even_between_discrete_looks() {
        let fin = [Part::convex(2, &block([0.005, 0.1, 0.5], Vec3::zeros())).unwrap()];
        let panel = |x| {
            Obstacle::new(
                Isometry::translation(x, 0., 0.),
                SharedShape::cuboid(0.005, 4., 2.),
            )
        };
        let path = straight(Vec3::x() * 6_000., 0.05);
        for x in [0.04, 47.15, 299.97] {
            let walls = [panel(300.), panel(x)];
            let hit = swept(&fin, &path, &walls).unwrap().unwrap();
            assert_eq!((hit.part, hit.obstacle), (2, 1));
            assert!((hit.fraction * 300. - (x - 0.01)).abs() < 1e-5, "{hit:?}");
            assert!((hit.normal + Vec3::x()).norm() < 1e-4, "{hit:?}");
            assert!((hit.point.x - (x - 0.005)).abs() < 1e-5, "{hit:?}");
        }
    }

    #[test]
    fn swept_tip_rotates_into_the_wall_with_both_endpoints_clear() {
        let tip = [Part::convex(3, &block([0.1; 3], Vec3::z() * 10.)).unwrap()];
        let turn = |r| Isometry::new(Vec3::zeros(), Vec3::y() * r);
        let path = Path {
            from: turn(-0.8),
            to: turn(0.8),
            velocity: [Vec3::zeros(); 2],
            spin: Vec3::y() * 16.,
        };
        let wall = [Obstacle::new(
            Isometry::translation(0., 0., 10.),
            SharedShape::cuboid(0.5, 1., 0.3),
        )];
        let hit = swept(&tip, &path, &wall).unwrap().unwrap();
        assert_eq!(hit.part, 3);
        assert!(
            (0.45..0.5).contains(&hit.fraction) && hit.speed_m_s > 150.,
            "{hit:?}"
        );
        assert!((hit.point.x + 0.5).abs() < 1e-4, "{hit:?}");
    }

    #[test]
    fn meet_head_on_in_a_fast_moving_orbital_frame() {
        let fin = [Part::convex(8, &block([0.005, 1., 2.], Vec3::zeros())).unwrap()];
        let wing = [Part::convex(6, &block([0.005, 0.5, 3.], Vec3::zeros())).unwrap()];
        let path = |x: f64, dx: f64| {
            let mut p = straight(Vec3::new(dx, 8300., 0.), 0.01);
            let at = Vec3::new(13_050_200. + x, 4_500_000., -2_700_000.);
            p.from.translation.vector += at;
            p.to.translation.vector += at;
            p
        };
        let (a, b) = (path(0., 6000.), path(45., -3000.));
        assert!(separated((&fin, &a.from), (&wing, &b.from), 0.01).unwrap());
        let t = encounter((&fin, &a), (&wing, &b)).unwrap().unwrap();
        assert_eq!((t.part, t.obstacle), (8, 6));
        assert!((t.speed_m_s - 9_000.).abs() < 1e-4, "{t:?}");
        assert!((t.fraction * 90. - 44.99).abs() < 1e-5, "{t:?}");
        assert!((t.point.x - 13_050_200. - 60. * t.fraction - 0.005).abs() < 1e-5);
        assert!(!separated((&fin, &a.at(t.fraction)), (&wing, &b.at(t.fraction)), 0.01).unwrap());
    }

    #[test]
    fn a_rotating_target_can_strike_a_comoving_point_and_leave_again() {
        let target = [Part::convex(0, &block([0.1; 3], Vec3::z() * 10.)).unwrap()];
        let part = [Part::convex(3, &block([0.5, 1., 0.3], Vec3::z() * 10.)).unwrap()];
        let a = straight(Vec3::new(100., 200., -300.), 0.1);
        let mut b = a;
        b.from.rotation = Rotation::from_scaled_axis(-Vec3::y() * 0.8);
        b.to.rotation = Rotation::from_scaled_axis(Vec3::y() * 0.8);
        b.spin = Vec3::y() * 16.;
        let t = encounter((&part, &a), (&target, &b)).unwrap().unwrap();
        assert!(t.normal.x > 0.99 && t.speed_m_s > 150., "{t:?}");
        assert!((0.45..0.5).contains(&t.fraction));
        assert!(separated((&part, &a.to), (&target, &b.to), 0.1).unwrap());
    }

    #[test]
    fn initial_wall_overlap_only_blocks_motion_into_the_wall() {
        let wall = [Obstacle::new(
            Isometry::translation(10., 0., 0.),
            SharedShape::cuboid(1.1, 2., 2.),
        )];
        let outgoing = swept(&ship(), &straight(-Vec3::x(), 0.1), &wall).unwrap();
        assert!(outgoing.is_none(), "{outgoing:?}");
        let incoming = swept(&ship(), &straight(Vec3::x(), 0.1), &wall)
            .unwrap()
            .unwrap();
        assert_eq!(incoming.fraction, 0.);
        assert!((incoming.depth_m - 0.1).abs() < 1e-5);
    }

    #[test]
    fn a_small_turn_can_be_cast_again_from_the_contact_pose() {
        let mut path = straight(Vec3::x(), 0.1);
        path.to.rotation = Rotation::from_scaled_axis(Vec3::x() * 0.00025);
        let wall = [Obstacle::new(
            Isometry::translation(10., 0., 0.),
            SharedShape::cuboid(1.1, 2., 2.),
        )];
        for f in [0., 0.25, 0.5, 1.] {
            let remaining = Path {
                from: path.at(f),
                ..path
            };
            assert!(swept(&ship(), &remaining, &wall).unwrap().is_some());
        }
        assert_eq!(path.at(0.), path.from);
        assert_eq!(path.at(1.), path.to);
    }

    #[test]
    fn a_dead_stop_takes_all_and_a_weak_thing_only_its_own() {
        let path = straight(Vec3::x() * 10., 0.2);
        let t = first(&ship(), &path, &[trunk(10., 0.)]).unwrap();
        let stop = SHIP.blow(&path, &t, None, 0.);
        assert!((stop.velocity + Vec3::x() * 10.).norm() < 1e-6, "{stop:?}");
        assert!((stop.energy_j - 600_000.).abs() < 1.);
        let snap = SHIP.blow(&path, &t, Some(150_000.), 0.);
        assert!((snap.energy_j - 150_000.).abs() < 1., "{snap:?}");
        let left = 10. * 0.75_f64.sqrt();
        assert!((10. + snap.velocity.x - left).abs() < 1e-6);
    }

    #[test]
    fn a_wing_that_hits_turns_the_ship_and_never_adds_energy() {
        let path = straight(Vec3::x() * 40., 0.05);
        let t = first(&ship(), &path, &[trunk(-3., 9.)]).unwrap();
        assert_eq!(t.part, 3);
        for friction in [0., 0.5] {
            let blow = SHIP.blow(&path, &t, None, friction);
            // The right wing is held back, so the nose goes to the right.
            assert!(blow.spin.y < 0., "{blow:?}");
            let arm = t.point.coords - path.at(t.fraction).translation.vector;
            let speed = path.velocity(1.) + blow.velocity + blow.spin.cross(&arm);
            assert!(speed.dot(&t.normal).abs() < 1e-3 + 40. * friction);
            assert!(blow.energy_j > 0. && blow.energy_j < 0.5 * 12_000. * 1600.);
        }
    }

    #[test]
    fn offset_body_uses_the_rotated_moments_and_the_velocity_of_its_centre() {
        // Body +Y points along scene +Z. The contact is three metres
        // from the design origin but only two from the mass centre.
        let turn = Rotation::from_scaled_axis(Vec3::x() * std::f64::consts::FRAC_PI_2);
        let mut path = straight(Vec3::x() * 7., 0.02);
        path.from.rotation = turn;
        path.spin = Vec3::y();
        let t = Touch {
            fraction: 0.,
            part: 0,
            obstacle: 0,
            point: Point::new(0., 0., 3.),
            normal: -Vec3::x(),
            depth_m: 0.,
            speed_m_s: 10.,
        };
        let bulk = Bulk {
            mass_kg: 4.,
            inertia_kg_m2: 99.,
        };
        let hit = bulk.at(&path, &t).about(Vec3::y(), Vec3::new(2., 4., 8.));
        // Inverse effective mass is 1/4 + 2²/8. The contact stops, and
        // the energy removed is 1/2 * effective mass * contact speed².
        let blow = hit.blow(None, 0.);
        assert!((blow.velocity + Vec3::x() * (10. / 3.)).norm() < 1e-10);
        assert!((blow.spin + Vec3::y() * (10. / 3.)).norm() < 1e-10);
        assert!((hit.closing_j() - 200. / 3.).abs() < 1e-10);
        assert!((blow.energy_j - hit.closing_j()).abs() < 1e-10);
        assert!((hit.blow(Some(12.), 0.).energy_j - 12.).abs() < 1e-10);
    }

    #[test]
    fn a_rough_solid_of_triangles_is_met_at_its_surface() {
        let ball = SharedShape::ball(1.5);
        let (points, faces) = ball.as_ball().unwrap().to_trimesh(24, 24);
        let rock = Obstacle::new(
            Isometry::translation(0., -4., 0.),
            SharedShape::trimesh(points, faces).unwrap(),
        );
        let path = straight(Vec3::y() * -5., 0.3);
        let t = first(&ship(), &path, &[rock]).unwrap();
        // The belly is at -1.5 and the rock reaches up to -2.5.
        assert!((t.fraction * 1.5 - 1.).abs() < 0.03, "{t:?}");
        assert!(t.normal.y > 0.9, "{t:?}");
    }
}
