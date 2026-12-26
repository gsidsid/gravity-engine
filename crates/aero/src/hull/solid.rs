//! Exact point and ray queries on convex parts, and the tiles that cover them.
use gravity_assembly::{Form, Pose};
use gravity_spatial::{Point, Vec3};
use rapier3d_f64::prelude::SharedShape;
use std::f64::consts::TAU;

/// A convex body in the frame of its part. Round bodies stand along Y.
#[derive(Clone, Debug)]
enum Body {
    /// Outward unit normals with their distance from the origin.
    Planes(Vec<(Vec3, f64)>),
    Cylinder {
        half_m: f64,
        radius_m: f64,
    },
    /// A sphere when `half_m` is zero.
    Capsule {
        half_m: f64,
        radius_m: f64,
    },
}

#[derive(Clone, Debug)]
pub(super) struct Solid {
    body: Body,
    faces: Vec<Vec<Vec3>>,
    pub pose: Pose,
    center: Vec3,
    reach_m: f64,
    /// Smallest and largest corner in the frame of the part.
    pub bounds: [Vec3; 2],
}

/// A small piece of surface in the frame of its part.
#[derive(Clone, Copy, Debug)]
pub(super) enum Tile {
    Flat {
        corners: [Vec3; 3],
        normal: Vec3,
    },
    /// Side of a cylinder between two heights and two turns.
    Side {
        y: [f64; 2],
        turn: [f64; 2],
        radius_m: f64,
    },
    /// End of a cylinder between two radii. `y` carries the sign of the end.
    End {
        r: [f64; 2],
        turn: [f64; 2],
        y: f64,
    },
    /// Zone of a sphere about `y`, between two cosines from +Y.
    Ball {
        cosine: [f64; 2],
        turn: [f64; 2],
        y: f64,
        radius_m: f64,
    },
}

pub(super) struct Spot {
    pub at: Vec3,
    pub normal: Vec3,
    pub area_m2: f64,
}

fn around(turn: [f64; 2]) -> (Vec3, f64) {
    let (sin, cos) = (0.5 * (turn[0] + turn[1])).sin_cos();
    let half = 0.5 * (turn[1] - turn[0]);
    // The mean of the directions along an arc is a little shorter than one.
    (Vec3::new(cos, 0., sin), half.sin() / half)
}

impl Tile {
    pub fn round(&self) -> bool {
        matches!(self, Tile::Side { .. } | Tile::Ball { .. })
    }
    pub fn spot(&self) -> Spot {
        match *self {
            Tile::Flat {
                corners: [a, b, c],
                normal,
            } => Spot {
                at: (a + b + c) / 3.,
                normal,
                area_m2: 0.5 * (b - a).cross(&(c - a)).norm(),
            },
            Tile::Side { y, turn, radius_m } => {
                let (out, mean) = around(turn);
                Spot {
                    at: out * radius_m + Vec3::y() * (0.5 * (y[0] + y[1])),
                    normal: out,
                    area_m2: radius_m * (turn[1] - turn[0]) * (y[1] - y[0]) * mean,
                }
            }
            Tile::End { r, turn, y } => {
                let (out, mean) = around(turn);
                let ring = r[1] * r[1] - r[0] * r[0];
                let arm = 2. / 3. * (r[1].powi(3) - r[0].powi(3)) / ring * mean;
                Spot {
                    at: out * arm + Vec3::y() * y,
                    normal: Vec3::y() * y.signum(),
                    area_m2: 0.5 * (turn[1] - turn[0]) * ring,
                }
            }
            Tile::Ball {
                cosine,
                turn,
                y,
                radius_m,
            } => {
                let (out, _) = around(turn);
                let c = 0.5 * (cosine[0] + cosine[1]);
                let normal = out * (1. - c * c).max(0.).sqrt() + Vec3::y() * c;
                Spot {
                    at: normal * radius_m + Vec3::y() * y,
                    normal,
                    area_m2: radius_m * radius_m * (turn[1] - turn[0]) * (cosine[0] - cosine[1]),
                }
            }
        }
    }
    pub fn split(&self) -> [Tile; 4] {
        let halves = |[a, b]: [f64; 2]| [[a, 0.5 * (a + b)], [0.5 * (a + b), b]];
        let pick = |i: usize| (i & 1, i >> 1);
        match *self {
            Tile::Flat {
                corners: [a, b, c],
                normal,
            } => {
                let (d, e, f) = (0.5 * (a + b), 0.5 * (b + c), 0.5 * (c + a));
                [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]
                    .map(|corners| Tile::Flat { corners, normal })
            }
            Tile::Side { y, turn, radius_m } => std::array::from_fn(|i| {
                let (j, k) = pick(i);
                Tile::Side {
                    y: halves(y)[j],
                    turn: halves(turn)[k],
                    radius_m,
                }
            }),
            Tile::End { r, turn, y } => std::array::from_fn(|i| {
                let (j, k) = pick(i);
                Tile::End {
                    r: halves(r)[j],
                    turn: halves(turn)[k],
                    y,
                }
            }),
            Tile::Ball {
                cosine,
                turn,
                y,
                radius_m,
            } => std::array::from_fn(|i| {
                let (j, k) = pick(i);
                Tile::Ball {
                    cosine: halves(cosine)[j],
                    turn: halves(turn)[k],
                    y,
                    radius_m,
                }
            }),
        }
    }
}

fn steps(length: f64, size: f64, least: usize) -> usize {
    ((length / size).ceil() as usize).clamp(least, 256)
}
fn cut([a, b]: [f64; 2], n: usize) -> impl Iterator<Item = [f64; 2]> + Clone {
    let at = move |i: usize| a + (b - a) * i as f64 / n as f64;
    (0..n).map(move |i| [at(i), at(i + 1)])
}

impl Solid {
    pub fn new(half: Vec3, form: Option<&Form>, pose: Pose) -> Result<Self, String> {
        let mut faces = vec![];
        let (body, bounds) = match form {
            None => {
                if !half.iter().all(|h| (1e-5..=1e4).contains(h)) {
                    return Err("box size outside limits".into());
                }
                for axis in 0..3 {
                    for sign in [1., -1.] {
                        let (u, v) = ((axis + 1) % 3, (axis + 2) % 3);
                        let corner = |a: f64, b: f64| {
                            let mut p = Vec3::ith(axis, sign * half[axis]);
                            p[u] = a * half[u];
                            p[v] = b * half[v] * sign;
                            p
                        };
                        faces.push(vec![
                            corner(-1., -1.),
                            corner(1., -1.),
                            corner(1., 1.),
                            corner(-1., 1.),
                        ]);
                    }
                }
                let planes = (0..6).map(|i| {
                    (
                        Vec3::ith(i / 2, if i % 2 == 0 { 1. } else { -1. }),
                        half[i / 2],
                    )
                });
                (Body::Planes(planes.collect()), [-half, half])
            }
            Some(&Form::Sphere { radius_m }) => {
                let h = Vec3::repeat(radius_m);
                (
                    Body::Capsule {
                        half_m: 0.,
                        radius_m,
                    },
                    [-h, h],
                )
            }
            Some(&Form::CapsuleY {
                half_segment_m: half_m,
                radius_m,
            }) => {
                let h = Vec3::new(radius_m, half_m + radius_m, radius_m);
                (Body::Capsule { half_m, radius_m }, [-h, h])
            }
            Some(&Form::CylinderY {
                half_height_m: half_m,
                radius_m,
            }) => {
                let h = Vec3::new(radius_m, half_m, radius_m);
                (Body::Cylinder { half_m, radius_m }, [-h, h])
            }
            Some(form @ Form::Convex { .. }) => {
                let shape: SharedShape = form.shape()?;
                let hull = shape
                    .as_convex_polyhedron()
                    .ok_or("expected a convex hull")?;
                let mut planes = vec![];
                for f in hull.faces() {
                    let from = f.first_vertex_or_edge as usize;
                    let to = from + f.num_vertices_or_edges as usize;
                    let ring: Vec<Vec3> = hull.vertices_adj_to_face()[from..to]
                        .iter()
                        .map(|&i| hull.points()[i as usize].coords)
                        .collect();
                    let n = f.normal.into_inner();
                    planes.push((n, ring.iter().map(|p| n.dot(p)).fold(f64::MIN, f64::max)));
                    faces.push(ring);
                }
                let mut b = [Vec3::repeat(f64::MAX), Vec3::repeat(f64::MIN)];
                for p in hull.points() {
                    b = [b[0].inf(&p.coords), b[1].sup(&p.coords)];
                }
                (Body::Planes(planes), b)
            }
        };
        let middle = 0.5 * (bounds[0] + bounds[1]);
        Ok(Self {
            body,
            faces,
            center: (pose * Point::from(middle)).coords,
            reach_m: 0.5 * (bounds[1] - bounds[0]).norm(),
            pose,
            bounds,
        })
    }

    /// Corners of a part with flat faces, in design axes.
    pub fn corners(&self) -> Vec<Vec3> {
        let points = self.faces.iter().flatten();
        points
            .map(|&p| (self.pose * Point::from(p)).coords)
            .collect()
    }
    /// Normal, in design axes, of the plane between the two flat sides where
    /// the part is thinnest.
    pub fn thinnest(&self) -> Option<Vec3> {
        let Body::Planes(planes) = &self.body else {
            return None;
        };
        let depth = |n: &Vec3, front: f64| {
            let points = self.faces.iter().flatten().map(|p| n.dot(p));
            front - points.fold(f64::MAX, f64::min)
        };
        let thin = planes
            .iter()
            .min_by(|(n, d), (m, e)| depth(n, *d).total_cmp(&depth(m, *e)))?;
        // A part with a mirror plane there, as a double wedge, is flat in it. Its
        // faces, turned to one side, are square to that plane in the mean.
        let mut mean = Vec3::zeros();
        for f in &self.faces {
            for i in 2..f.len() {
                let area = (f[i - 1] - f[0]).cross(&(f[i] - f[0]));
                let along = area.dot(&thin.0);
                if along.abs() > 0.7 * area.norm() {
                    mean += area * along.signum();
                }
            }
        }
        if let Some(n) = mean.try_normalize(1e-12)
            && self.mirrored(n)
        {
            return Some(self.pose * n);
        }
        // Halfway to the side that faces the other way, so that both count alike.
        let back = planes
            .iter()
            .min_by(|(n, _), (m, _)| n.dot(&thin.0).total_cmp(&m.dot(&thin.0)))?;
        Some(self.pose * (thin.0 - back.0).normalize())
    }
    /// If a plane with this normal divides the part into two like halves.
    fn mirrored(&self, n: Vec3) -> bool {
        let points = || self.faces.iter().flatten();
        let ends = points().fold((f64::MAX, f64::MIN), |(a, b), p| {
            (a.min(p.dot(&n)), b.max(p.dot(&n)))
        });
        let middle = 0.5 * (ends.0 + ends.1);
        let near = 0.01 * (self.bounds[1] - self.bounds[0]).norm();
        points().all(|p| {
            let other = p - n * (2. * (p.dot(&n) - middle));
            points().any(|q| (q - other).norm() < near)
        })
    }
    /// Length of the box around the part along a design direction.
    pub fn width(&self, along: Vec3) -> f64 {
        let d = self.pose.inverse_transform_vector(&along);
        d.abs().dot(&(self.bounds[1] - self.bounds[0]))
    }

    pub fn contains(&self, p: Vec3) -> bool {
        if (p - self.center).norm_squared() > self.reach_m * self.reach_m {
            return false;
        }
        let p = self.pose.inverse_transform_point(&p.into()).coords;
        match &self.body {
            Body::Planes(planes) => planes.iter().all(|(n, d)| n.dot(&p) < *d),
            Body::Cylinder { half_m, radius_m } => {
                p.y.abs() < *half_m && p.x.hypot(p.z) < *radius_m
            }
            Body::Capsule { half_m, radius_m } => {
                (p - Vec3::y() * p.y.clamp(-half_m, *half_m)).norm() < *radius_m
            }
        }
    }

    /// Whether a ray from `p` along the unit vector `ray` enters the body.
    pub fn blocks(&self, p: Vec3, ray: Vec3) -> bool {
        let to = self.center - p;
        let along = to.dot(&ray);
        let r2 = self.reach_m * self.reach_m;
        let far = to.norm_squared();
        if far - along * along > r2 || along < 0. && far > r2 {
            return false;
        }
        let p = self.pose.inverse_transform_point(&p.into()).coords;
        let d = self.pose.inverse_transform_vector(&ray);
        // Stretch of the ray inside a circle about the Y axis.
        let round = |radius: f64| {
            let (a, b) = (d.x * d.x + d.z * d.z, p.x * d.x + p.z * d.z);
            let c = p.x * p.x + p.z * p.z - radius * radius;
            if a < 1e-14 {
                return (c < 0.).then_some((f64::MIN, f64::MAX));
            }
            let q = b * b - a * c;
            (q > 0.).then(|| ((-b - q.sqrt()) / a, (-b + q.sqrt()) / a))
        };
        let slab = |half: f64| {
            if d.y.abs() < 1e-14 {
                return (p.y.abs() < half).then_some((f64::MIN, f64::MAX));
            }
            let (a, b) = ((-half - p.y) / d.y, (half - p.y) / d.y);
            Some((a.min(b), a.max(b)))
        };
        let both = |a: Option<(f64, f64)>, b: Option<(f64, f64)>| {
            a.zip(b)
                .is_some_and(|(a, b)| a.0.max(b.0).max(0.) < a.1.min(b.1))
        };
        match &self.body {
            Body::Planes(planes) => {
                let (mut near, mut out) = (0_f64, f64::MAX);
                for (n, distance) in planes {
                    let (gap, speed) = (distance - n.dot(&p), n.dot(&d));
                    if speed.abs() < 1e-14 {
                        if gap <= 0. {
                            return false;
                        }
                    } else if speed > 0. {
                        out = out.min(gap / speed);
                    } else {
                        near = near.max(gap / speed);
                    }
                    if near >= out {
                        return false;
                    }
                }
                true
            }
            Body::Cylinder { half_m, radius_m } => both(round(*radius_m), slab(*half_m)),
            Body::Capsule { half_m, radius_m } => {
                let ball = |y: f64| {
                    let to = p - Vec3::y() * y;
                    let b = to.dot(&d);
                    let q = b * b - to.norm_squared() + radius_m * radius_m;
                    q > 0. && -b + q.sqrt() > 0.
                };
                ball(*half_m) || ball(-half_m) || both(round(*radius_m), slab(*half_m))
            }
        }
    }

    /// Area of the whole surface, to share out the tiles.
    pub fn area(&self) -> f64 {
        let flat: f64 = self
            .faces
            .iter()
            .flat_map(|f| {
                (2..f.len()).map(|i| 0.5 * (f[i - 1] - f[0]).cross(&(f[i] - f[0])).norm())
            })
            .sum();
        flat + match self.body {
            Body::Planes(_) => 0.,
            Body::Cylinder {
                half_m: h,
                radius_m: r,
            } => TAU * r * (2. * h + r),
            Body::Capsule {
                half_m: h,
                radius_m: r,
            } => TAU * r * (2. * h + 2. * r),
        }
    }

    pub fn tiles(&self, size: f64) -> Vec<Tile> {
        let mut out = vec![];
        for f in &self.faces {
            let normal = (2..f.len())
                .map(|i| (f[i - 1] - f[0]).cross(&(f[i] - f[0])))
                .fold(Vec3::zeros(), |a, b| a + b)
                .try_normalize(1e-300);
            let Some(normal) = normal else { continue };
            if let [p, q, r, t] = f[..] {
                // Even grid between two pairs of edges, two triangles a cell.
                let long = |a: Vec3, b: Vec3, c: Vec3, d: Vec3| (b - a).norm().max((d - c).norm());
                let n = steps(long(p, q, t, r), size, 1);
                let m = steps(long(q, r, p, t), size, 1);
                for a in cut([0., 1.], n) {
                    for b in cut([0., 1.], m) {
                        let at =
                            |i: usize, j: usize| p.lerp(&q, a[i]).lerp(&t.lerp(&r, a[i]), b[j]);
                        // Turn the diagonal in every other cell.
                        let cell = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
                        let k =
                            ((a[0] * n as f64).round() + (b[0] * m as f64).round()) as usize % 2;
                        for corners in [[0, 1, 2], [0, 2, 3]] {
                            let corners = corners.map(|i| cell[(i + k) % 4]);
                            out.push(Tile::Flat { corners, normal });
                        }
                    }
                }
                continue;
            }
            // Other faces are fans about their middle.
            let middle = f.iter().sum::<Vec3>() / f.len() as f64;
            for i in 0..f.len() {
                let mut open = vec![if f.len() == 3 {
                    [f[0], f[1], f[2]]
                } else {
                    [middle, f[i], f[(i + 1) % f.len()]]
                }];
                // Halve the longest side until every side is short enough.
                while let Some([a, b, c]) = open.pop() {
                    let sides = [(b - a).norm(), (c - b).norm(), (a - c).norm()];
                    let most = sides.iter().copied().fold(0., f64::max);
                    if most <= 1.5 * size || out.len() + open.len() > 20_000 {
                        out.push(Tile::Flat {
                            corners: [a, b, c],
                            normal,
                        });
                        continue;
                    }
                    let [a, b, c] = if sides[0] == most {
                        [a, b, c]
                    } else if sides[1] == most {
                        [b, c, a]
                    } else {
                        [c, a, b]
                    };
                    let m = 0.5 * (a + b);
                    open.push([a, m, c]);
                    open.push([m, b, c]);
                }
                if f.len() == 3 {
                    break;
                }
            }
        }
        let (Body::Cylinder { half_m, radius_m } | Body::Capsule { half_m, radius_m }) = self.body
        else {
            return out;
        };
        // A part that is small beside the craft needs fewer tiles.
        let [least, rings] = if TAU * radius_m > 8. * size {
            [24, 5]
        } else {
            [12, 3]
        };
        let turns = cut(
            [0., TAU],
            steps(TAU * radius_m, size, least).next_multiple_of(4),
        );
        for turn in turns {
            if half_m > 0. {
                for y in cut([-half_m, half_m], steps(2. * half_m, size, 1)) {
                    out.push(Tile::Side { y, turn, radius_m });
                }
            }
            for end in [-1., 1.] {
                if let Body::Cylinder { .. } = self.body {
                    for r in cut([0., radius_m], steps(radius_m, size, rings.min(3))) {
                        out.push(Tile::End {
                            r,
                            turn,
                            y: end * half_m,
                        });
                    }
                } else {
                    for a in cut([0., TAU / 4.], steps(TAU / 4. * radius_m, size, rings)) {
                        let c = a.map(f64::cos);
                        let cosine = if end > 0. { c } else { [-c[1], -c[0]] };
                        out.push(Tile::Ball {
                            cosine,
                            turn,
                            y: end * half_m,
                            radius_m,
                        });
                    }
                }
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use gravity_spatial::Rotation;

    fn solids() -> Vec<(Vec3, Option<Form>)> {
        let corner =
            |i: usize| Point::new([1., -1.][i & 1], [2., -2.][i >> 1 & 1], [0.5, -0.5][i >> 2]);
        vec![
            (Vec3::new(1., 2., 0.5), None),
            (Vec3::repeat(1.), Some(Form::Sphere { radius_m: 1.3 })),
            (
                Vec3::repeat(1.),
                Some(Form::CylinderY {
                    half_height_m: 2.,
                    radius_m: 0.7,
                }),
            ),
            (
                Vec3::repeat(1.),
                Some(Form::CapsuleY {
                    half_segment_m: 1.5,
                    radius_m: 0.6,
                }),
            ),
            (
                Vec3::repeat(1.),
                Some(Form::Convex {
                    vertices_m: (0..8).map(corner).collect(),
                }),
            ),
        ]
    }
    fn directions() -> impl Iterator<Item = Vec3> {
        (0..200).map(|i| {
            let z = 1. - (2. * i as f64 + 1.) / 200.;
            let (s, c) = (i as f64 * 2.399963).sin_cos();
            Vec3::new(c, s, 0.) * (1. - z * z).sqrt() + Vec3::z() * z
        })
    }

    #[test]
    fn rays_and_points_agree_with_the_collision_library() {
        use rapier3d_f64::parry::query::Ray;
        let pose = Pose::from_parts(
            Vec3::new(0.4, -0.2, 0.3).into(),
            Rotation::from_scaled_axis(Vec3::new(0.3, 0.5, -0.2)),
        );
        for (half, form) in solids() {
            let solid = Solid::new(half, form.as_ref(), pose).unwrap();
            let shape = form.map_or(SharedShape::cuboid(half.x, half.y, half.z), |f| {
                f.shape().unwrap()
            });
            let mut hits = 0;
            for from in directions().step_by(7) {
                let p = from * 4.;
                assert!(!solid.contains(p));
                assert_eq!(
                    solid.contains(from * 0.9),
                    shape.contains_point(&pose, &(from * 0.9).into())
                );
                for d in directions() {
                    // Aim near the body, so that hits and misses both occur.
                    let d = (d * 1.5 - from * 2.).normalize();
                    let hit = shape.intersects_ray(&pose, &Ray::new(p.into(), d), f64::MAX);
                    assert_eq!(solid.blocks(p, d), hit);
                    hits += usize::from(hit);
                }
            }
            assert!((200..5600).contains(&hits), "{hits}");
        }
    }

    #[test]
    fn tiles_close_and_carry_the_right_area_and_volume() {
        for (half, form) in solids() {
            let solid = Solid::new(half, form.as_ref(), Pose::identity()).unwrap();
            let shape = form.map_or(SharedShape::cuboid(half.x, half.y, half.z), |f| {
                f.shape().unwrap()
            });
            let sum = |tiles: &[Tile]| {
                tiles
                    .iter()
                    .map(Tile::spot)
                    .fold((Vec3::zeros(), 0., 0.), |(v, a, m), s| {
                        (
                            v + s.normal * s.area_m2,
                            a + s.area_m2,
                            m + s.at.dot(&s.normal) * s.area_m2 / 3.,
                        )
                    })
            };
            let tiles = solid.tiles(0.2);
            let split: Vec<Tile> = tiles.iter().flat_map(Tile::split).collect();
            for list in [&tiles, &split] {
                let (closed, area, volume) = sum(list);
                assert!(closed.norm() < 1e-9);
                assert!((area / solid.area() - 1.).abs() < 0.02, "{area}");
                assert!((volume / shape.mass_properties(1.).mass() - 1.).abs() < 0.02);
            }
        }
    }
}
