//! Narrow the survey to the swept hull before making any Rapier shapes.
//! The detailed central port uses the same primitives for altitude queries
//! and collision. Upper and lower elevations are in metres above the datum.
use super::{Block, District, Site, Theme, port_contact, viaduct_bottom};
use gravity_contact::strike::{Isometry, Obstacle, SharedShape};
use gravity_spatial::{Point, Rotation, Vec3};

const EARTH: f64 = f64::NEG_INFINITY;
pub(super) const EAST: [f64; 2] = [1., 0.];
pub(super) const SOUTH: [f64; 2] = [0., -1.];

pub(super) struct Survey<'a> {
    pub area: [f64; 4],
    pub low: f64,
    pub top: f64,
    pub roof: f64,
    datum: f64,
    obstacles: Option<&'a mut Vec<Obstacle>>,
}

impl<'a> Survey<'a> {
    pub fn casting(&self) -> bool {
        self.obstacles.is_some()
    }

    pub fn profile(area: [f64; 4], top: f64) -> Self {
        Self {
            area,
            low: EARTH,
            top,
            roof: EARTH,
            datum: 0.,
            obstacles: None,
        }
    }

    fn cast(low: Vec3, high: Vec3, out: &'a mut Vec<Obstacle>) -> Self {
        let mid = (low + high) * 0.5;
        let half = (high - low) * 0.5;
        Self {
            area: [mid.x, mid.z, half.x, half.z],
            low: low.y,
            top: high.y,
            roof: EARTH,
            datum: 0.,
            obstacles: Some(out),
        }
    }

    pub fn meets(&self, [x, z, w, d]: [f64; 4], [floor, roof]: [f64; 2]) -> bool {
        let [a, b, u, v] = self.area;
        roof >= self.low
            && roof > self.roof
            && floor <= self.top
            && (x - a).abs() <= w + u
            && (z - b).abs() <= d + v
    }

    fn put(&mut self, [x, y, z]: [f64; 3], [c, s]: [f64; 2], shape: SharedShape) {
        let turn = Rotation::from_axis_angle(&Vec3::y_axis(), s.atan2(c));
        let pose = Isometry::from_parts(Vec3::new(x, y + self.datum, z).into(), turn);
        if let Some(out) = &mut self.obstacles {
            out.push(Obstacle::new(pose, shape));
        }
    }

    /// Grounded plots have no underside. Cap them below the *whole* sweep
    /// to keep the convex query finite without opening up a tunnel.
    fn floor(&self, y: f64, roof: f64) -> f64 {
        y.max(self.low - 64.).min(roof - 0.0001)
    }

    pub fn slab(&mut self, footprint: [f64; 4], interval: [f64; 2]) {
        self.rotated(footprint, interval, EAST);
    }

    pub fn rotated(&mut self, [x, z, w, d]: [f64; 4], [floor, roof]: [f64; 2], yaw: [f64; 2]) {
        let [c, s] = yaw;
        let [a, b, u, v] = self.area;
        let [m, n] = [c.abs(), s.abs()];
        if !self.meets([x, z, w * m + d * n, d * m + w * n], [floor, roof])
            || (c * (a - x) - s * (b - z)).abs() > w + m * u + n * v
            || (s * (a - x) + c * (b - z)).abs() > d + n * u + m * v
        {
            return;
        }
        if self.obstacles.is_none() {
            self.roof = roof;
            return;
        }
        let floor = self.floor(floor, roof);
        self.put(
            [x, (floor + roof) * 0.5, z],
            yaw,
            SharedShape::cuboid(w.max(0.0001), (roof - floor) * 0.5, d.max(0.0001)),
        );
    }

    /// A slab with a linearly varying lower or upper edge along its
    /// local X axis. Used for the diagonal braces and inclined piers.
    pub fn slope(
        &mut self,
        [x, z, w, d]: [f64; 4],
        yaw: [f64; 2],
        floor: [f64; 2],
        roof: [f64; 2],
    ) {
        let [c, s] = yaw;
        let [a, b, u, v] = self.area;
        let [m, n] = [c.abs(), s.abs()];
        let along = c * (a - x) - s * (b - z);
        let half = m * u + n * v;
        if along.abs() > w + half || (s * (a - x) + c * (b - z)).abs() > d + n * u + m * v {
            return;
        }
        let at = |edge: [f64; 2], t: f64| {
            let f = (0.5 + 0.5 * t / w).clamp(0., 1.);
            edge[0] * (1. - f) + edge[1] * f
        };
        let bottom = at(floor, along - half).min(at(floor, along + half));
        let highest = at(roof, along - half).max(at(roof, along + half));
        if !self.meets([x, z, w * m + d * n, d * m + w * n], [bottom, highest]) {
            return;
        }
        if self.obstacles.is_none() {
            self.roof = highest;
            return;
        }
        let points: [Point; 8] = std::array::from_fn(|i| {
            let j = i & 1;
            Point::new(
                if j == 0 { -w } else { w },
                if i & 2 == 0 { floor[j] } else { roof[j] },
                if i & 4 == 0 { -d } else { d },
            )
        });
        if let Some(shape) = SharedShape::convex_hull(&points) {
            self.put([x, 0., z], yaw, shape);
        }
    }

    pub fn cylinder(&mut self, [x, z, r]: [f64; 3], roof: f64) {
        let [a, b, u, v] = self.area;
        if roof <= self.roof
            || roof < self.low
            || ((x - a).abs() - u).max(0.).powi(2) + ((z - b).abs() - v).max(0.).powi(2) > r * r
        {
            return;
        }
        if self.obstacles.is_none() {
            self.roof = roof;
            return;
        }
        let floor = self.floor(EARTH, roof);
        self.put(
            [x, (floor + roof) * 0.5, z],
            EAST,
            SharedShape::cylinder((roof - floor) * 0.5, r),
        );
    }

    /// Clipped touchdown decks have vertical sides. Preserve the bevel
    /// instead of filling the missing corners with a rectangular collider.
    pub fn platform(&mut self, [x, z]: [f64; 2], outline: &[[f64; 2]], roof: f64) {
        let floor = self.floor(EARTH, roof);
        let points: Vec<_> = outline
            .iter()
            .flat_map(|&[u, v]| [floor, roof].map(|y| Point::new(u - x, y, v - z)))
            .collect();
        if let Some(shape) = SharedShape::convex_hull(&points) {
            self.put([x, 0., z], EAST, shape);
        }
    }
}

impl District {
    /// Roadside ground supply in districts/tender. taxi_pad chooses a
    /// cardinal normal, including when the loading court is turned.
    pub(super) fn tender(&self) -> Option<Block> {
        let (true, Some(r), Some([tx, tz])) = (self.open_ground, self.pad, self.stop) else {
            return None;
        };
        let [a, b] = self.hub;
        let (s, c) = ((tx - a) / (r + 20.), (tz - b) / (r + 20.));
        let (w, d) = if s.abs() > 0.5 {
            (0.98, 1.98)
        } else {
            (1.98, 0.98)
        };
        Some([
            a + c * 5.71 + s * (r + 1.648),
            b - s * 5.71 + c * (r + 1.648),
            w,
            d,
            self.base - 3. + 1.772,
        ])
    }

    fn cast(&self, theme: Theme, q: &mut Survey) {
        if !q.meets(
            [self.x, self.z, self.half_x, self.half_z],
            [EARTH, f64::INFINITY],
        ) {
            return;
        }
        for &[x, z, w, d, h] in &self.blocks {
            q.slab([x, z, w, d], [EARTH, self.base + h]);
        }
        if let Some([x, z, w, d, h]) = self.tender() {
            q.slab([x, z, w, d], [self.base - 3., h]);
        }
        for (&[x, z, w, d, h], &(i, j, _, _)) in self.spans.iter().zip(&self.bridge) {
            let roof = self.base + h;
            let bearing = self.base - 3.42;
            if !q.meets([x, z, w, d], [bearing, roof]) {
                continue;
            }
            let (u, p) = (self.blocks[i], self.blocks[j]);
            let (yaw, scale, depth) = if (u[1] - p[1]).abs() >= u[3] + p[3] {
                (SOUTH, d / 10., w / 10.)
            } else {
                (EAST, w / 10., d / 10.)
            };
            // The same piecewise arch as viaduct_bottom. Separate strips
            // preserve the narrow braces and bearing feet at each end.
            let y = |s| bearing + (h + 3.42) * s / 20.;
            for sign in [-1., 1.] {
                let axis = yaw.map(|v| v * sign);
                let span = |a: f64, b: f64, r: f64| {
                    let mid = (a + b) * 0.5 * scale;
                    [
                        x + axis[0] * mid,
                        z - axis[1] * mid,
                        (b - a) * 0.5 * scale,
                        r * depth,
                    ]
                };
                for [a, b] in [[0., 4.6], [4.6, 6.8], [6.8, 10.]] {
                    let bottom = [a, b].map(|s| y(viaduct_bottom(theme, s, 10.)));
                    q.slope(span(a, b, 10.), axis, bottom, [roof; 2]);
                }
                let bottom = [6.45, 8.215].map(|s| y(12.26 - (s - 6.45) * 9. / 2.32));
                q.slope(span(6.45, 8.215, 0.66), axis, bottom, [roof; 2]);
                q.rotated(span(8.215, 10., 6.055), [bearing, roof], axis);
            }
        }
    }
}

impl Site {
    /// Re-evaluate for every deflected path. The index belongs to the
    /// resolved world, so changing charts cannot reuse old colliders.
    pub(in crate::planet) fn obstacles(&self, low: Vec3, high: Vec3, out: &mut Vec<Obstacle>) {
        let mut q = Survey::cast(low, high, out);
        self.town.cast(&mut q);
        for &[x, z, w, d, y, h, c, s] in &self.services {
            q.rotated([x, z, w, d], [self.base + y, self.base + y + h], [c, s]);
        }
        for &[x, z, w, d, cut, h, _] in &self.terraces {
            if q.meets([x, z, w, d], [EARTH, self.base + h]) {
                let outline = [
                    [x - w + cut, z - d],
                    [x + w - cut, z - d],
                    [x + w, z - d + cut],
                    [x + w, z + d - cut],
                    [x + w - cut, z + d],
                    [x - w + cut, z + d],
                    [x - w, z + d - cut],
                    [x - w, z - d + cut],
                ];
                q.platform([x, z], &outline, self.base + h);
            }
        }
        for district in &self.districts {
            district.cast(self.theme, &mut q);
        }
        if q.meets(
            [0., 0., self.extent[0], self.extent[1]],
            [EARTH, f64::INFINITY],
        ) {
            q.datum = self.base;
            q.low -= self.base;
            q.top -= self.base;
            port_contact::visit(self.theme, &self.central, &mut q);
        }
    }
}

impl Survey<'_> {
    /// In the altitude solver the chord is analytic. For a convex cast
    /// split only the nearby skin into linear chords, each differing from
    /// the ellipse by at most 8 mm (425 * (pi/256)^2 / 8). Keeping the
    /// inner chords conservatively includes the curved face.
    pub fn arch(
        &mut self,
        [x, z, r, d]: [f64; 4],
        [c, s]: [f64; 2],
        centre: f64,
        rise: f64,
        roof: f64,
        ring: bool,
    ) {
        let [a, b, u, v] = self.area;
        let along = c * (a - x) - s * (b - z);
        let half = c.abs() * u + s.abs() * v;
        if ((ring || self.casting()) && along.abs() > r + half)
            || (s * (a - x) + c * (b - z)).abs() > d + s.abs() * u + c.abs() * v
        {
            return;
        }
        let edge = ((along.abs() + half) / r).min(1.);
        let chord = rise * (1. - edge * edge).sqrt();
        let upper = self.top >= centre + chord || (!ring && edge >= 1.);
        let lower = ring && self.low <= centre - chord;
        if self.obstacles.is_none() {
            if upper {
                self.roof = self.roof.max(roof);
            }
            if lower {
                self.roof = self.roof.max(centre - chord);
            }
            return;
        }
        if !upper && !lower {
            return;
        }
        const STEP: f64 = std::f64::consts::PI / 256.;
        for sign in [-1., 1.] {
            let extent = |xn: f64| ((sign * along + xn) / r).clamp(0., 1.).asin() / STEP;
            let knot = |i: usize| {
                let (a, b) = (i as f64 * STEP).sin_cos();
                (r * a, rise * b)
            };
            let start = (extent(-half).floor() as usize).min(127);
            let stop = (extent(half).floor() as usize + 1).min(128);
            for i in start..stop {
                let ((u, y), (v, h)) = (knot(i), knot(i + 1));
                let mid = sign * (u + v) * 0.5;
                let plot = [x + c * mid, z - s * mid, (v - u) * 0.5, d];
                let yaw = [sign * c, sign * s];
                if upper {
                    self.slope(plot, yaw, [centre + y, centre + h], [roof; 2]);
                }
                if lower {
                    self.slope(plot, yaw, [centre - rise - 1.; 2], [centre - y, centre - h]);
                }
            }
        }
    }
}
