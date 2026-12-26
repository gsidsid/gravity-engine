//! A moving body of convex parts against things that stand still. For a caller
//! that integrates the motion itself and only asks what it runs into, and with
//! which blow.
use super::*;
use rapier3d_f64::parry::{bounding_volume::BoundingSphere, query::contact};
pub use rapier3d_f64::prelude::{Isometry, SharedShape};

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
        self.from.lerp_slerp(&self.to, f)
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
    /// Change of velocity and of the turning rate, in the axes of the scene.
    pub velocity: Vec3,
    pub spin: Vec3,
    /// Motion that is gone.
    pub energy_j: f64,
}
impl Bulk {
    fn weight(&self, arm: &Vec3, way: &Vec3) -> f64 {
        1. / self.mass_kg + arm.cross(way).norm_squared() / self.inertia_kg_m2
    }
    /// Energy of the motion into the obstacle: the most that a dead stop of the
    /// point that touches can take.
    pub fn closing_j(&self, path: &Path, t: &Touch) -> f64 {
        let arm = t.point.coords - path.at(t.fraction).translation.vector;
        t.speed_m_s.powi(2) / (2. * self.weight(&arm, &t.normal))
    }
    /// What the body loses to a thing that takes at most `limit_j` before it
    /// gives way. Without a limit the point that touches stops. It also drags
    /// along the surface, with a coefficient of `friction`.
    pub fn blow(&self, path: &Path, t: &Touch, limit_j: Option<f64>, friction: f64) -> Blow {
        let centre = path.at(t.fraction).translation.vector;
        let arm = t.point.coords - centre;
        let into = self.weight(&arm, &t.normal);
        let all = self.closing_j(path, t);
        // What is left of the speed after the thing has given way.
        let left = limit_j.map_or(0., |e| t.speed_m_s * (1. - e / all).max(0.).sqrt());
        let push = (t.speed_m_s - left) / into;
        let speed = path.velocity(t.fraction) + path.spin.cross(&arm);
        let along = speed + t.normal * t.speed_m_s;
        let mut impulse = t.normal * push;
        if let Some(way) = along.try_normalize(1e-6) {
            let hold = along.norm() / self.weight(&arm, &way);
            impulse -= way * hold.min(friction * push);
        }
        let velocity = impulse / self.mass_kg;
        let spin = arm.cross(&impulse) / self.inertia_kg_m2;
        let before = path.velocity(t.fraction);
        let energy = |v: Vec3, w: Vec3| {
            0.5 * (self.mass_kg * v.norm_squared() + self.inertia_kg_m2 * w.norm_squared())
        };
        Blow {
            velocity,
            spin,
            energy_j: (energy(before, path.spin) - energy(before + velocity, path.spin + spin))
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
