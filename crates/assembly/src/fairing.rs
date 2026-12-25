//! Editable pressure profiles in a local assembly frame. A spine defines one
//! continuous field, even where its panels leave the skin open. Meshes are
//! derived, never stored on a part or used as substitutes for its collider.
use crate::{Cluster, Port, Pose};
use gravity_spatial::{Point, Vec3};
use rapier3d_f64::parry::{query::PointQuery, shape::Triangle};
use serde::{Deserialize, Serialize};
use std::{
    f64::consts::{PI, TAU},
    ops::Range,
};

/// Full dimensions in metres. Angle zero is dorsal (+Y), increasing toward +Z.
/// Roll is continuous (unwrap it before interpolating across ±π).
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Section {
    pub x: f64,
    pub center_y: f64,
    pub center_z: f64,
    pub width: f64,
    pub height: f64,
    /// 2 = ellipse. Larger powers give broader shoulders.
    pub curvature: f64,
    pub roll_rad: f64,
}

impl Section {
    /// Start with an upright section on the local symmetry plane.
    pub fn new(x: f64, center_y: f64, width: f64, height: f64, curvature: f64) -> Self {
        Self {
            x,
            center_y,
            center_z: 0.,
            width,
            height,
            curvature,
            roll_rad: 0.,
        }
    }

    fn fields(self) -> [f64; 6] {
        [
            self.center_y,
            self.center_z,
            self.width,
            self.height,
            self.curvature,
            self.roll_rad,
        ]
    }
}

/// Adjacent panels share their section and normals. Omit a length to leave a gap.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Panel {
    pub owner: u64,
    pub material: u32,
    pub x: [f64; 2],
}

/// Rectangular in the surface chart. May straddle the dorsal UV seam.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Opening {
    pub x: [f64; 2],
    pub center_rad: f64,
    pub half_angle_rad: f64,
}

/// Each spine has an independent local +X axis, placement, section and panel list.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Spine {
    pub id: u64,
    /// Local chart to common assembly datum. Can be copied from a part pose.
    pub pose: Pose,
    pub sections: Vec<Section>,
    pub panels: Vec<Panel>,
    pub openings: Vec<Opening>,
}

/// A protected sphere in assembly coordinates. All spines respect it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Clearance {
    pub center_m: Point,
    pub radius_m: f64,
}

/// Budgets apply to the complete grid including cut boundaries, before trimming.
/// A request may tighten the hard limits, never raise them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Resolution {
    pub sides: usize,
    pub steps_per_interval: usize,
    pub max_vertices: usize,
    pub max_triangles: usize,
}

impl Default for Resolution {
    fn default() -> Self {
        Self {
            sides: 48,
            steps_per_interval: 4,
            max_vertices: 262_144,
            max_triangles: 524_288,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Vertex {
    pub position_m: Point,
    pub normal: Vec3,
    /// Unit +U direction. The orthogonal +V direction is tangent × normal.
    pub tangent: Vec3,
    /// Relative axial position and angle in turns. Coincident seams use V=0 and V=1.
    pub uv: [f64; 2],
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Group {
    pub spine: u64,
    pub owner: u64,
    pub material: u32,
    /// Half-open slice of Mesh::indices, always a multiple of three.
    pub indices: Range<usize>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Mesh {
    pub vertices: Vec<Vertex>,
    /// Counterclockwise triples when viewed from outside in a right-handed frame.
    pub indices: Vec<u32>,
    pub groups: Vec<Group>,
}

const MIN_GAP: f64 = 1e-7;
const MAX_SPINES: usize = 128;
const MAX_CLEARANCES: usize = 64;

impl Spine {
    fn validate(&self) -> Result<(), String> {
        if !(2..=256).contains(&self.sections.len())
            || !(1..=512).contains(&self.panels.len())
            || self.openings.len() > 64
            || !self.pose.translation.vector.iter().all(|v| v.abs() < 1e8)
            || !(0.0..=1e-9).contains(&(self.pose.rotation.quaternion().norm() - 1.).abs())
        {
            return Err(format!("invalid spine {} size or pose", self.id));
        }
        let mut previous = f64::NEG_INFINITY;
        for s in &self.sections {
            if !(s.x.abs() <= 1e5
                && s.x - previous >= 1e-4
                && s.center_y.abs() <= 1e5
                && s.center_z.abs() <= 1e5
                && (1e-4..=1e5).contains(&s.width)
                && (1e-4..=1e5).contains(&s.height)
                && (1.1..=12.).contains(&s.curvature)
                && s.roll_rad.abs() <= 32. * TAU)
            {
                return Err(format!(
                    "invalid or unordered sections on spine {}",
                    self.id
                ));
            }
            previous = s.x;
        }
        let first = self.sections[0].x;
        let last = previous;
        let within = |[a, b]: [f64; 2]| a >= first && b <= last && b - a >= MIN_GAP;
        previous = first;
        for p in &self.panels {
            if !within(p.x) || p.x[0] < previous {
                return Err(format!(
                    "invalid or overlapping panels on spine {}",
                    self.id
                ));
            }
            previous = p.x[1];
        }
        for w in &self.openings {
            if !(within(w.x)
                && w.center_rad.abs() <= TAU
                && (MIN_GAP..=PI - MIN_GAP).contains(&w.half_angle_rad))
            {
                return Err(format!("invalid opening on spine {}", self.id));
            }
        }
        Ok(())
    }

    /// Place a fitting on the underlying continuous skin, even inside an opening.
    /// The position and basis do not depend on mesh resolution.
    pub fn sample(&self, x: f64, angle_rad: f64) -> Result<Vertex, String> {
        self.validate()?;
        if !(self.sections[0].x..=self.sections[self.sections.len() - 1].x).contains(&x)
            || !angle_rad.is_finite()
        {
            return Err("sample outside spine".into());
        }
        Ok(self.ring(x).at(angle_rad.rem_euclid(TAU)))
    }

    // Limit slopes at local extrema. Use the nonuniform weighted harmonic
    // mean elsewhere, matching the editable section interpolator in the yard.
    fn slope(&self, i: usize, field: usize) -> f64 {
        let s = &self.sections;
        let span = |j: usize| s[j + 1].x - s[j].x;
        let secant = |j: usize| (s[j + 1].fields()[field] - s[j].fields()[field]) / span(j);
        if i == 0 {
            return secant(0);
        }
        if i + 1 == s.len() {
            return secant(i - 1);
        }
        let (a, b) = (secant(i - 1), secant(i));
        if a * b <= 0. {
            return 0.;
        }
        let (l, r) = (span(i - 1), span(i));
        3. * (l + r) * a * b / ((2. * l + r) * a + (l + 2. * r) * b)
    }

    fn ring(&self, x: f64) -> Ring<'_> {
        let s = &self.sections;
        let i = s.partition_point(|p| p.x < x).saturating_sub(1);
        let span = s[i + 1].x - s[i].x;
        let t = (x - s[i].x) / span;
        let (a, b) = (s[i].fields(), s[i + 1].fields());
        let mut value = [0.; 6];
        let mut rate = [0.; 6];
        for j in 0..6 {
            let (da, db) = (self.slope(i, j), self.slope(i + 1, j));
            let delta = b[j] - a[j];
            value[j] = if t == 1. {
                b[j]
            } else {
                a[j] + delta * t * t * (3. - 2. * t)
                    + span * t * (1. - t) * ((1. - t) * da - t * db)
            };
            rate[j] = 6. * t * (1. - t) * delta / span
                + (1. - t) * (1. - 3. * t) * da
                + t * (3. * t - 2.) * db;
        }
        Ring {
            pose: &self.pose,
            x,
            u: (x - s[0].x) / (s[s.len() - 1].x - s[0].x),
            value,
            rate,
        }
    }
}

struct Ring<'a> {
    pose: &'a Pose,
    x: f64,
    u: f64,
    value: [f64; 6],
    rate: [f64; 6],
}

impl Ring<'_> {
    fn at(&self, angle: f64) -> Vertex {
        let [y, z, width, height, n, roll] = self.value;
        let [dy, dz, dw, dh, dn, dr] = self.rate;
        // Polar superellipse. Factor out the radius to keep both derivatives
        // finite on the axes, including for powers strictly between 1 and 2.
        let (s, c) = if angle == 0. || angle == TAU {
            (0., 1.)
        } else if angle == 0.5 * PI {
            (1., 0.)
        } else if angle == PI {
            (0., -1.)
        } else if angle == 1.5 * PI {
            (-1., 0.)
        } else {
            angle.sin_cos()
        };
        let (ac, as_) = (c.abs(), s.abs());
        let (cn, sn) = (ac.powf(n), as_.powf(n));
        let q = cn + sn;
        let radius = q.powf(-1. / n);
        let log_term = |v: f64, p: f64| if v == 0. { 0. } else { p * v.ln() };
        let q_n = log_term(ac, cn) + log_term(as_, sn);
        let rx = radius * dn * (q.ln() / n - q_n / q) / n;
        let ra =
            radius * (s * c.signum() * ac.powf(n - 1.) - c * s.signum() * as_.powf(n - 1.)) / q;
        let (sr, cr) = roll.sin_cos();
        let turn = |a: f64, b: f64| (0.5 * (a * cr - b * sr), 0.5 * (a * sr + b * cr));
        let (ry, rz) = turn(c * height * radius, s * width * radius);
        let (ty, tz) = turn(
            c * (height * rx + dh * radius),
            s * (width * rx + dw * radius),
        );
        let (ay, az) = turn(
            height * (c * ra - s * radius),
            width * (s * ra + c * radius),
        );
        let longitudinal = Vec3::new(1., dy + ty - dr * rz, dz + tz + dr * ry);
        let angular = Vec3::new(0., ay, az);
        let normal = angular.cross(&longitudinal);
        Vertex {
            position_m: self.pose * Point::new(self.x, y + ry, z + rz),
            normal: (self.pose.rotation * normal).normalize(),
            tangent: (self.pose.rotation * longitudinal).normalize(),
            uv: [self.u, angle / TAU],
        }
    }
}

// Add authored breaks *before* tessellation. A generated sample may snap to
// a nearby cut, but never move or collapse two distinct authored boundaries.
fn grid(mut required: Vec<f64>, samples: impl Iterator<Item = f64>) -> Result<Vec<f64>, String> {
    required.sort_by(f64::total_cmp);
    required.dedup();
    if required.windows(2).any(|p| p[1] - p[0] < MIN_GAP) {
        return Err("fairing boundaries too close together".into());
    }
    let mut line = required.clone();
    for sample in samples {
        let i = required.partition_point(|r| *r < sample);
        if i > 0
            && i < required.len()
            && sample - required[i - 1] >= MIN_GAP
            && required[i] - sample >= MIN_GAP
        {
            line.push(sample);
        }
    }
    line.sort_by(f64::total_cmp);
    Ok(line)
}

impl Opening {
    fn contains(&self, x: f64, a: f64) -> bool {
        let d = (a - self.center_rad + PI).rem_euclid(TAU) - PI;
        x > self.x[0] && x < self.x[1] && d.abs() < self.half_angle_rad
    }
}

struct Layout<'a> {
    spine: &'a Spine,
    rows: Vec<f64>,
    angles: Vec<f64>,
}

impl<'a> Layout<'a> {
    fn new(spine: &'a Spine, r: Resolution) -> Result<Self, String> {
        spine.validate()?;
        let mut rows: Vec<_> = spine.sections.iter().map(|s| s.x).collect();
        rows.extend(spine.panels.iter().flat_map(|p| p.x));
        rows.extend(spine.openings.iter().flat_map(|w| w.x));
        let mut angles = vec![0., TAU];
        for w in &spine.openings {
            for d in [-w.half_angle_rad, w.half_angle_rad] {
                angles.push((w.center_rad + d).rem_euclid(TAU));
            }
        }
        let n = r.steps_per_interval;
        let rows = grid(
            rows,
            spine.sections.windows(2).flat_map(|p| {
                (1..n).map(move |j| p[0].x + (p[1].x - p[0].x) * j as f64 / n as f64)
            }),
        )?;
        let angles = grid(
            angles,
            (1..r.sides).map(|i| TAU * i as f64 / r.sides as f64),
        )?;
        Ok(Self {
            spine,
            rows,
            angles,
        })
    }

    fn row(&self, x: f64) -> (Vec<Node>, f64) {
        let ring = self.spine.ring(x);
        let nodes = self
            .angles
            .iter()
            .map(|&a| Node {
                vertex: ring.at(a),
                index: None,
            })
            .collect();
        (nodes, ring.value[5])
    }

    fn append(&self, mesh: &mut Mesh, protected: &[Clearance]) -> Result<(), String> {
        // A moving pair of rings suffices, even at an owner change. Vertices
        // are published lazily so a cut never leaves unreferenced geometry.
        let (mut row, mut roll) = self.row(self.rows[0]);
        let mut panel = 0;
        let mut start = mesh.indices.len();
        for x in self.rows.windows(2) {
            let (mut next, new_roll) = self.row(x[1]);
            let p = self.spine.panels[panel];
            if x[0] >= p.x[0] {
                if (new_roll - roll).abs() > PI / 3. {
                    return Err(String::from("unresolved roll, refine axial resolution"));
                }
                for (j, angle) in self.angles.windows(2).enumerate() {
                    if self
                        .spine
                        .openings
                        .iter()
                        .any(|w| w.contains((x[0] + x[1]) * 0.5, (angle[0] + angle[1]) * 0.5))
                    {
                        continue;
                    }
                    let [a, b] = &mut row[j..j + 2] else {
                        unreachable!()
                    };
                    let [c, d] = &mut next[j..j + 2] else {
                        unreachable!()
                    };
                    mesh.face([a, b, c], protected)?;
                    mesh.face([b, d, c], protected)?;
                }
            }
            row = next;
            roll = new_roll;
            if x[1] == p.x[1] {
                let end = mesh.indices.len();
                if end == start {
                    return Err(format!(
                        "fully removed panel on spine {} member {}",
                        self.spine.id, p.owner
                    ));
                }
                mesh.groups.push(Group {
                    spine: self.spine.id,
                    owner: p.owner,
                    material: p.material,
                    indices: start..end,
                });
                start = end;
                panel += 1;
                if panel == self.spine.panels.len() {
                    break;
                }
            }
        }
        Ok(())
    }
}

struct Node {
    vertex: Vertex,
    index: Option<u32>,
}

impl Mesh {
    fn face(&mut self, nodes: [&mut Node; 3], protected: &[Clearance]) -> Result<(), String> {
        let [a, b, c] = nodes.each_ref().map(|p| p.vertex.position_m);
        let area = (b - a).cross(&(c - a));
        let normal = nodes[0].vertex.normal + nodes[1].vertex.normal + nodes[2].vertex.normal;
        if area.dot(&normal) <= 0. {
            return Err("folded fairing facet, refine axial or angular resolution".into());
        }
        if !protected.is_empty() {
            let triangle = Triangle::new(a, b, c);
            let lo = a.coords.inf(&b.coords).inf(&c.coords);
            let hi = a.coords.sup(&b.coords).sup(&c.coords);
            for guard in protected {
                let center = &guard.center_m;
                let r = guard.radius_m + MIN_GAP;
                if (0..3).all(|i| center[i] >= lo[i] - r && center[i] <= hi[i] + r) {
                    // The closest point may be in the face interior, even if
                    // no edge or vertex lies within the socket clearance.
                    let d = triangle.distance_to_local_point(center, true);
                    if !d.is_finite() {
                        return Err("invalid clearance projection".into());
                    }
                    if d <= r {
                        return Ok(());
                    }
                }
            }
        }
        for node in nodes {
            let index = node.index.get_or_insert_with(|| {
                let i = self.vertices.len() as u32;
                self.vertices.push(node.vertex);
                i
            });
            self.indices.push(*index);
        }
        Ok(())
    }
}

/// Compile independently of a welded cluster. Sort by spine ID, then traverse
/// in axial and angular order. Owner identifiers are opaque in this entry point.
pub fn tessellate(
    spines: &[Spine],
    protected: &[Clearance],
    r: Resolution,
) -> Result<Mesh, String> {
    let hard = Resolution::default();
    if !(1..=MAX_SPINES).contains(&spines.len())
        || protected.len() > MAX_CLEARANCES
        || !(8..=512).contains(&r.sides)
        || !(1..=64).contains(&r.steps_per_interval)
        || !(1..=hard.max_vertices).contains(&r.max_vertices)
        || !(1..=hard.max_triangles).contains(&r.max_triangles)
    {
        return Err("invalid fairing size, resolution or budget".into());
    }
    for g in protected {
        if !g.center_m.coords.iter().all(|x| x.abs() < 2e8) || !(1e-5..=1e5).contains(&g.radius_m) {
            return Err("invalid attachment clearance".into());
        }
    }
    let mut ordered: Vec<_> = spines.iter().collect();
    ordered.sort_by_key(|s| s.id);
    if ordered.windows(2).any(|s| s[0].id == s[1].id) {
        return Err("duplicate fairing spine".into());
    }
    let mut layouts = Vec::new();
    let (mut vertices, mut triangles) = (0, 0);
    for spine in ordered {
        let layout = Layout::new(spine, r)?;
        let (rows, cols) = (layout.rows.len(), layout.angles.len());
        // Per-spine caps bound each product even on 32-bit hosts. Check
        // the running total before constructing any of the output mesh.
        vertices += rows * cols;
        triangles += 2 * (rows - 1) * (cols - 1);
        if vertices > r.max_vertices || triangles > r.max_triangles {
            return Err(format!("fairing grid exceeds budget at spine {}", spine.id));
        }
        layouts.push(layout);
    }
    let mut mesh = Mesh::default();
    for layout in layouts {
        layout.append(&mut mesh, protected)?;
    }
    Ok(mesh)
}

impl Cluster {
    /// Resolve socket clearances at the current member poses. Reject stale
    /// owners after detachment. The input spines are in the cluster datum.
    pub fn fairing(
        &self,
        spines: &[Spine],
        sockets: &[(Port, f64)],
        r: Resolution,
    ) -> Result<Mesh, String> {
        if spines.len() > MAX_SPINES || sockets.len() > MAX_CLEARANCES {
            return Err("too many spines or protected sockets".into());
        }
        for s in spines {
            s.validate()?;
            for panel in &s.panels {
                if !self.parts.contains_key(&panel.owner) {
                    return Err(format!("missing fairing member {}", panel.owner));
                }
            }
        }
        let mut guards = Vec::new();
        for &(port, radius_m) in sockets {
            let (_, center_m, _) = self.socket(port)?;
            guards.push(Clearance { center_m, radius_m });
        }
        tessellate(spines, &guards, r)
    }
}
