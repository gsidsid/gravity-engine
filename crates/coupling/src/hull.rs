//! What is left of a hull. A design is prepared once. A ship or a wreck that lost
//! parts gets its mass and size from the parts it still has.
use crate::rig::{Hardware, joined};
use gravity_assembly::Pose;
use gravity_spatial::{Point, Rotation, Vec3};
use nalgebra::Matrix3;
use rapier3d_f64::prelude::{MassProperties, SharedShape};

/// One part of a design, in the frame of the design.
struct Member {
    pose: Pose,
    shape: SharedShape,
    mass_kg: f64,
    center_m: Point,
    inertia: Matrix3<f64>,
    ball: (Point, f64),
    /// Parts joined to this one, ascending.
    joined: Vec<u16>,
}

/// Mass and extent of a hull without its load.
#[derive(Clone, Copy)]
pub(crate) struct Hull {
    pub dry: MassProperties,
    /// Radius around the center of mass, with any load aboard.
    pub bound_m: f64,
    /// Center of the tank. The model keeps all load there.
    pub tank_m: Point,
}

/// A design made ready for contact and for breaking up.
pub(crate) struct Compiled {
    pub shape: SharedShape,
    pub hull: Hull,
    members: Vec<Member>,
    /// The part that holds the tank.
    pub tank: u16,
    pub mass_kg: f64,
}

/// Mass, center and inertia about that center, as sums that can be added again.
#[derive(Clone, Copy)]
pub(crate) struct Lump {
    pub mass_kg: f64,
    pub center_m: Point,
    pub inertia: Matrix3<f64>,
}
impl Lump {
    pub fn sum(items: &[Lump]) -> Option<Self> {
        let mass_kg = items.iter().map(|l| l.mass_kg).sum::<f64>();
        let first = items.first()?;
        // Relative to one of them, so a hull far from its datum loses no digits.
        let base = first.center_m;
        let moment = items
            .iter()
            .map(|l| (l.center_m - base) * l.mass_kg)
            .sum::<Vec3>();
        let center_m = base + moment / mass_kg;
        let mut inertia = Matrix3::zeros();
        for l in items {
            let d = l.center_m - center_m;
            inertia += l.inertia
                + (Matrix3::identity() * d.norm_squared() - d * d.transpose()) * l.mass_kg;
        }
        Some(Self {
            mass_kg,
            center_m,
            inertia,
        })
    }
    pub fn ball(center_m: Point, mass_kg: f64, radius_m: f64) -> Self {
        Self {
            mass_kg,
            center_m,
            inertia: Matrix3::identity() * (0.4 * mass_kg * radius_m.powi(2)),
        }
    }
    pub fn properties(&self) -> MassProperties {
        let (moments, frame) = principal(self.inertia);
        MassProperties::with_principal_inertia_frame(self.center_m, self.mass_kg, moments, frame)
    }
}
impl From<&MassProperties> for Lump {
    fn from(p: &MassProperties) -> Self {
        Self {
            mass_kg: p.mass(),
            center_m: p.local_com,
            inertia: p.reconstruct_inertia_matrix(),
        }
    }
}

/// Principal moments by Jacobi rotations. The eigenvalue routine of nalgebra can be
/// far off for matrices that are almost diagonal, which most hulls have.
fn principal(mut m: Matrix3<f64>) -> (Vec3, Rotation) {
    let mut axes = Matrix3::identity();
    for _ in 0..16 {
        let mut turned = false;
        for (p, q) in [(0, 1), (0, 2), (1, 2)] {
            let off = 0.5 * (m[(p, q)] + m[(q, p)]);
            if off.abs() <= 1e-15 * (m[(p, p)].abs() + m[(q, q)].abs()) {
                m[(p, q)] = 0.;
                m[(q, p)] = 0.;
                continue;
            }
            turned = true;
            let theta = (m[(q, q)] - m[(p, p)]) / (2. * off);
            let t = theta.signum() / (theta.abs() + (theta * theta + 1.).sqrt());
            let c = 1. / (t * t + 1.).sqrt();
            let mut turn = Matrix3::identity();
            turn[(p, p)] = c;
            turn[(q, q)] = c;
            turn[(p, q)] = t * c;
            turn[(q, p)] = -t * c;
            m = turn.transpose() * m * turn;
            axes *= turn;
        }
        if !turned {
            break;
        }
    }
    let frame = nalgebra::Rotation3::from_matrix_unchecked(axes);
    let mut frame = Rotation::from_rotation_matrix(&frame);
    frame.renormalize();
    (m.diagonal(), frame)
}

impl Compiled {
    pub fn new(def: &Hardware) -> Result<Self, String> {
        def.validate()?;
        let parts = def.dry.parts();
        let index = |id: u64| parts.keys().position(|&k| k == id);
        let mut members = Vec::with_capacity(parts.len());
        for p in parts.values() {
            let shape = def.dry.shape(p)?;
            let unit = shape.mass_properties(1.);
            let props = shape.mass_properties(p.mass_kg / unit.mass());
            let turn = p.pose.rotation.to_rotation_matrix();
            let ball = shape.compute_local_bounding_sphere();
            members.push(Member {
                pose: p.pose,
                mass_kg: p.mass_kg,
                center_m: p.pose * props.local_com,
                inertia: turn * props.reconstruct_inertia_matrix() * turn.transpose(),
                ball: (p.pose * ball.center, ball.radius),
                shape,
                joined: vec![],
            });
        }
        for [a, b] in def.dry.links() {
            if let (Some(a), Some(b)) = (index(a.0), index(b.0)) {
                members[a].joined.push(b as u16);
                members[b].joined.push(a as u16);
            }
        }
        for m in &mut members {
            m.joined.sort_unstable();
        }
        // The bound comes from the members, so joining them cannot change which craft wake.
        let bounds = def.dry.compound()?.compute_local_bounding_sphere();
        let shape = joined(members.iter().map(|m| (m.pose, m.shape.clone())).collect());
        let dry = def.dry.mass_properties()?;
        Ok(Self {
            shape,
            hull: Hull {
                dry,
                bound_m: bounds.radius + (bounds.center - dry.local_com).norm(),
                tank_m: dry.local_com,
            },
            tank: crate::damage::nearest(def, &dry.local_com, |_| true) as u16,
            mass_kg: members.iter().map(|m| m.mass_kg).sum(),
            members,
        })
    }
    pub fn len(&self) -> usize {
        self.members.len()
    }
    pub fn mass_of(&self, parts: &[u16]) -> f64 {
        parts
            .iter()
            .map(|&i| self.members[i as usize].mass_kg)
            .sum()
    }
    pub fn lump(&self, parts: &[u16]) -> Option<Lump> {
        let lumps = parts.iter().map(|&i| {
            let m = &self.members[i as usize];
            Lump {
                mass_kg: m.mass_kg,
                center_m: m.center_m,
                inertia: m.inertia,
            }
        });
        Lump::sum(&lumps.collect::<Vec<_>>())
    }
    /// The hull of some of the parts. The tank stays where it was in the design. If
    /// its part is gone, there is no load, and any later one sits in the middle.
    pub fn hull(&self, parts: &[u16]) -> Result<Hull, String> {
        let lump = self.lump(parts).ok_or("a hull without parts")?;
        let tank_m = if parts.binary_search(&self.tank).is_ok() {
            self.hull.tank_m
        } else {
            lump.center_m
        };
        // The center of mass moves between these two as the load changes.
        let reach = |from: Point| {
            parts
                .iter()
                .map(|&i| self.members[i as usize].ball)
                .map(|(center, radius)| (center - from).norm() + radius)
                .fold(0., f64::max)
        };
        Ok(Hull {
            dry: lump.properties(),
            bound_m: reach(lump.center_m).max(reach(tank_m)),
            tank_m,
        })
    }
    pub fn shape_of(&self, parts: &[u16]) -> SharedShape {
        let members = parts.iter().map(|&i| &self.members[i as usize]);
        joined(members.map(|m| (m.pose, m.shape.clone())).collect())
    }
    /// Groups of parts still joined to each other. Each group is ascending, and
    /// the groups are ordered by their lowest part.
    pub fn groups(&self, holds: impl Fn(u16) -> bool) -> Vec<Vec<u16>> {
        let mut free = (0..self.len() as u16).map(holds).collect::<Vec<_>>();
        let mut groups = vec![];
        for first in 0..self.len() as u16 {
            if !std::mem::take(&mut free[first as usize]) {
                continue;
            }
            let mut group = vec![first];
            let mut next = 0;
            while let Some(&part) = group.get(next) {
                next += 1;
                for &other in &self.members[part as usize].joined {
                    if std::mem::take(&mut free[other as usize]) {
                        group.push(other);
                    }
                }
            }
            group.sort_unstable();
            groups.push(group);
        }
        groups
    }
}

impl Hardware {
    /// Mass properties of a hull with its load, a ball of fluid around the tank's center.
    pub(crate) fn wet(&self, hull: &Hull, total: f64) -> Result<MassProperties, String> {
        let dry = hull.dry;
        let load = total - dry.mass();
        if load < -1e-8 {
            return Err("wet mass smaller than dry assembly".into());
        }
        if load <= 1e-10 {
            return Ok(dry);
        }
        if hull.tank_m == dry.local_com {
            return self.inertia(dry, total);
        }
        let fluid = Lump::ball(hull.tank_m, load, self.tank_radius_m);
        Lump::sum(&[Lump::from(&dry), fluid])
            .map(|l| l.properties())
            .ok_or_else(|| "empty hull".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rig::beam;

    #[test]
    fn nearly_diagonal_inertia_keeps_its_moments() {
        // The library routine is 26% off for this one.
        let mut m = Matrix3::from_diagonal(&Vec3::new(17.94, 74.99, 91.55));
        m[(0, 1)] = 1.1e-13;
        m[(1, 0)] = 1.1e-13;
        for m in [
            m,
            Matrix3::new(5., 1., -0.5, 1., 6., 0.3, -0.5, 0.3, 4.),
            Matrix3::identity(),
        ] {
            let (d, r) = principal(m);
            let r = r.to_rotation_matrix();
            let back = r * Matrix3::from_diagonal(&d) * r.transpose();
            assert!((back - m).norm() < 1e-12 * m.norm(), "{back} {m}");
        }
    }
    #[test]
    fn all_parts_together_are_the_design() {
        let def = beam(32, 960.).unwrap();
        let c = Compiled::new(&def).unwrap();
        let all = (0..32).collect::<Vec<_>>();
        let hull = c.hull(&all).unwrap();
        assert!((hull.dry.mass() - c.hull.dry.mass()).abs() < 1e-9);
        assert!((hull.dry.local_com - c.hull.dry.local_com).norm() < 1e-12);
        let of = |h: &Hull| h.dry.reconstruct_inertia_matrix();
        assert!((of(&hull) - of(&c.hull)).norm() < 1e-9 * of(&hull).norm());
        // Half the length and the half width in both directions.
        let corner = Vec3::new(2., 0.25, 0.25).norm();
        assert!((corner..1.2 * corner).contains(&hull.bound_m));
        assert_eq!(c.groups(|_| true), [all]);
        let apart = c.groups(|i| i != 3 && i != 20);
        assert_eq!(apart.iter().map(Vec::len).collect::<Vec<_>>(), [3, 16, 11]);
    }
}
