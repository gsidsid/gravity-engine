//! A sparse, fixed physical lattice on top of a patch. Both collision and
//! streamed meshes evaluate the same vertices. Crossing an origin snap can
//! never reseed a stone or change the accepted height under a stationary skid.
use super::super::{Cover, Soil, marsh::DRY_M, noise};
use super::{Cell, Contact, Mesh, Patch, Surface};
use gravity_spatial::Vec3;

pub struct Detail {
    pub east_m: Vec<f64>,
    pub south_m: Vec<f64>,
    pub samples: Vec<Surface>,
}

#[derive(Clone, Copy)]
pub struct Relief<'a> {
    patch: &'a Patch,
    spacing: f64,
    height: f64,
}
impl Patch {
    pub fn relief(&self, spacing_m: f64, amplitude_m: f64) -> Result<Relief<'_>, String> {
        if !(0.05..=100.).contains(&spacing_m) || !(0.0..=spacing_m * 4.).contains(&amplitude_m) {
            return Err("invalid detail spacing or amplitude".into());
        }
        Ok(Relief {
            patch: self,
            spacing: spacing_m,
            height: amplitude_m,
        })
    }
}

impl Relief<'_> {
    /// Covers the coarser interpolation plus all allowed small deviations.
    pub fn height_bounds_m(self) -> [f64; 2] {
        let [lo, hi] = self.patch.height_bounds_m();
        [
            (lo - self.height).max(0.),
            (hi + self.height).min(self.patch.max_m),
        ]
    }
    pub fn slope_bound(self) -> f64 {
        // A chord over a coarse triangle edge can be no steeper than its
        // steepest parent. Each endpoint may move by the full amplitude.
        (self.patch.slope_bound() + 2. * self.height / self.spacing) * std::f64::consts::SQRT_2
    }
    /// `slope_bound` for the cells around a rectangle only. See
    /// `Patch::slope_near`.
    pub fn slope_near(self, low: [f64; 2], high: [f64; 2]) -> Option<f64> {
        let d = self.spacing;
        let near = self
            .patch
            .slope_near(low.map(|v| v - d), high.map(|v| v + d))?;
        Some((near + 2. * self.height / d) * std::f64::consts::SQRT_2)
    }
    fn vertex(self, x: f64, z: f64) -> Result<Surface, String> {
        Ok(self.interpolate(x, z, &self.patch.cell(x, z)?))
    }
    fn interpolate(self, x: f64, z: f64, cell: &Cell) -> Surface {
        let p = self.patch;
        let [a, b, c, d] = &cell.corners;
        let u = ((x - cell.low[0]) / cell.size[0]).clamp(0., 1.);
        let v = ((z - cell.low[1]) / cell.size[1]).clamp(0., 1.);
        let (a, u, v) = if u + v <= 1. {
            (a, u, v)
        } else {
            (d, 1. - v, 1. - u)
        };
        let mix = |a: f64, b: f64, c: f64| a + u * (b - a) + v * (c - a);
        let interpolate = |get: fn(&Surface) -> f64| mix(get(a), get(b), get(c));
        let rock = interpolate(|s| s.rock);
        let loose = interpolate(|s| s.loose);
        let pool = interpolate(|s| s.pool_m);
        // Still water is level.
        let firm = (pool / DRY_M).clamp(0., 1.);
        let site = if a.site == b.site && b.site == c.site {
            a.site
        } else {
            None
        };
        let natural = interpolate(|s| if s.site.is_some() { 0. } else { 1. });
        let coarse = interpolate(|s| s.height_m);
        let height_m = if natural <= 0. || coarse <= 0. || self.height == 0. {
            coarse
        } else {
            // Wavelengths are physical. Sample directions on the body, so
            // moving the window leaves both phases and relief unchanged.
            let at = p.chart.direction(x, z) * p.chart.radius;
            let block = noise(&p.grain, at / 7.33 + Vec3::new(0.12, 0.94, 1.25));
            let grit = noise(&p.grain, at / 2.87 + Vec3::new(15.2, -3.71, 8.96));
            // At sub-metre spacing, add fractured bedrock, coarse aggregate
            // and rounded patches of smaller clasts. Band-limit octaves above
            // the lattice Nyquist limit. Smooth the breakup on snow and silt.
            let fine = (1. - self.spacing / 0.72).clamp(0., 1.);
            let accent = if fine > 0. {
                let fissure = noise(&p.grain, at / 1.38 + Vec3::new(1.92, 12.182, -5.69));
                let clast = noise(&p.grain, at / 0.79 + Vec3::new(-6.888, 5.7, 0.48));
                let broken = ((1. - fissure.abs()).powi(3) - 0.48) * 1.65;
                0.61 * (fissure * (1. - rock) + broken * rock) + 0.39 * clast
            } else {
                0.
            };
            let grain = ((block * 0.69 + grit * 0.31) * (1. - 0.28 * fine) + 0.28 * fine * accent)
                * (0.34 + 0.66 * rock);
            (coarse + self.height * natural * (1. - loose) * firm * grain).clamp(0., p.max_m)
        };
        let [aa, bb, cc] = [a, b, c].map(|s| s.cover.layers());
        let [meadow, forest, riparian, steppe, scrub, desert, snow, stone] =
            std::array::from_fn(|i| mix(aa[i], bb[i], cc[i]));
        let cover = Cover {
            meadow,
            forest,
            riparian,
            steppe,
            scrub,
            desert,
            snow,
            stone,
        };
        let dominant = if u > v && u > 1. - u - v {
            b
        } else if v > 1. - u - v {
            c
        } else {
            a
        };
        Surface {
            height_m,
            rock,
            crest: interpolate(|s| s.crest),
            uplift: interpolate(|s| s.uplift),
            face: interpolate(|s| s.face),
            loose,
            above_m: interpolate(|s| s.above_m),
            pool_m: pool,
            moisture: interpolate(|s| s.moisture),
            temperature_k: interpolate(|s| s.temperature_k),
            cover,
            soil: Soil::mix([a.soil, b.soil, c.soil], mix),
            site,
            biome: dominant.biome,
        }
    }
    pub fn contact(self, point: Vec3) -> Result<Contact, String> {
        self.contact_with_pool(point).map(|(contact, _, _)| contact)
    }
    /// Contact, signed depth of standing water in metres and surface
    /// temperature in kelvin, interpolated on the same triangle.
    pub fn contact_with_pool(self, point: Vec3) -> Result<(Contact, f64, f64), String> {
        let [x, z] = self
            .patch
            .offset(point)
            .ok_or("point behind detail chart")?;
        let d = self.spacing;
        let [i, j] = [x, z].map(|u| (u / d).floor());
        let (x0, z0) = (i * d, j * d);
        let (x1, z1) = ((i + 1.) * d, (j + 1.) * d);
        Ok(self.patch.on_triangle(
            [x, z],
            [x0, z0],
            [d, d],
            [
                self.vertex(x0, z0)?,
                self.vertex(x1, z0)?,
                self.vertex(x0, z1)?,
                self.vertex(x1, z1)?,
            ],
        ))
    }

    /// Everything that lies on the ground stands here: the contact height at a
    /// place of the chart, with the attributes of the nearest lattice vertex.
    pub fn stand(self, x: f64, z: f64) -> Result<Surface, String> {
        let d = self.spacing;
        let near = self.vertex((x / d).round() * d, (z / d).round() * d)?;
        let hit = self.contact(self.patch.direction(x, z)?)?;
        Ok(Surface {
            height_m: hit.height_m,
            ..near
        })
    }

    /// A bounded window of the canonical lattice. Its centre is rounded to
    /// the nearest vertex before choosing either edge. No mesh is cached.
    pub fn window(self, center_m: [f64; 2], segments: u32) -> Result<Detail, String> {
        if !(2..=512).contains(&segments) || !segments.is_multiple_of(2) {
            return Err("invalid detail resolution".into());
        }
        let k = (segments / 2) as i32;
        self.window_at(center_m, &(-k..=k).collect::<Vec<_>>())
    }

    /// Sample a nested LOD directly from the same collision lattice. Offsets
    /// are integer cell counts from the snapped centre. Varying the stride
    /// changes the triangle density without changing the sampled vertices.
    pub fn window_at(self, center_m: [f64; 2], offsets: &[i32]) -> Result<Detail, String> {
        let [east_m, south_m] = self.axes(center_m, offsets)?;
        let mut samples = Vec::with_capacity(east_m.len() * south_m.len());
        // A dense close tile samples the same parent cells repeatedly.
        // Resolve their integer addresses once and share the exact four
        // corners, including the one-cell rim used to derive normals.
        if let Mesh::Even(l) = &self.patch.mesh {
            let xs = self.indices(&east_m)?;
            let zs = self.indices(&south_m)?;
            let lo = [xs[0], zs[0]];
            let hi = [xs[xs.len() - 1] + 1, zs[zs.len() - 1] + 1];
            let width = (hi[0] - lo[0] + 1) as usize;
            if width <= xs.len()
                && (hi[1] - lo[1] + 1) as usize <= zs.len()
                && let Some(grid) = l.rim(lo, hi)
            {
                for (&z, &j) in south_m.iter().zip(&zs) {
                    for (&x, &i) in east_m.iter().zip(&xs) {
                        let k = (j - lo[1]) as usize * width + (i - lo[0]) as usize;
                        let cell = Cell {
                            low: [f64::from(i) * l.cell, f64::from(j) * l.cell],
                            size: [l.cell; 2],
                            corners: [grid[k], grid[k + 1], grid[k + width], grid[k + width + 1]],
                        };
                        samples.push(self.interpolate(x, z, &cell));
                    }
                }
                return Ok(Detail {
                    east_m,
                    south_m,
                    samples,
                });
            }
        }
        for &z in &south_m {
            for &x in &east_m {
                samples.push(self.vertex(x, z)?);
            }
        }
        Ok(Detail {
            east_m,
            south_m,
            samples,
        })
    }

    /// Write the contact lattice directly into the renderer's packet. Each
    /// point is written once at its row-major index, in physical cell order.
    /// This avoids a second full window of collision and geology records.
    pub fn write_window<T>(
        self,
        center_m: [f64; 2],
        offsets: &[i32],
        prepare: impl FnOnce(&[f64], &[f64]) -> T,
        write: impl FnMut(&mut T, usize, Surface),
    ) -> Result<T, String> {
        self.write_window_reusing(center_m, offsets, prepare, |_, _, _| false, write)
    }

    /// Stream in cell order, letting a caller supply samples it already
    /// owns for the exact coordinates in this same relief. A true return
    /// from `reuse` means that column and row have already been written.
    pub fn write_window_reusing<T>(
        self,
        center_m: [f64; 2],
        offsets: &[i32],
        prepare: impl FnOnce(&[f64], &[f64]) -> T,
        mut reuse: impl FnMut(&mut T, usize, usize) -> bool,
        mut write: impl FnMut(&mut T, usize, Surface),
    ) -> Result<T, String> {
        let [east, south] = self.axes(center_m, offsets)?;
        let mut out = prepare(&east, &south);
        if let Mesh::Even(l) = &self.patch.mesh {
            let xs = self.indices(&east)?;
            let zs = self.indices(&south)?;
            // One cell supplies the identical corners for a rectangle of
            // samples. Write them directly at their row-major addresses.
            let mut top = 0;
            for rows in zs.chunk_by(|a, b| a == b) {
                let mut left = 0;
                for cols in xs.chunk_by(|a, b| a == b) {
                    let (i, j) = (cols[0], rows[0]);
                    let cell = Cell {
                        low: [f64::from(i) * l.cell, f64::from(j) * l.cell],
                        size: [l.cell; 2],
                        corners: l.quad(i, j),
                    };
                    for (r, &z) in south[top..top + rows.len()].iter().enumerate() {
                        let start = (top + r) * east.len() + left;
                        for (c, &x) in east[left..left + cols.len()].iter().enumerate() {
                            if !reuse(&mut out, left + c, top + r) {
                                write(&mut out, start + c, self.interpolate(x, z, &cell));
                            }
                        }
                    }
                    left += cols.len();
                }
                top += rows.len();
            }
        } else {
            for (j, &z) in south.iter().enumerate() {
                for (i, &x) in east.iter().enumerate() {
                    if !reuse(&mut out, i, j) {
                        write(&mut out, j * east.len() + i, self.vertex(x, z)?);
                    }
                }
            }
        }
        Ok(out)
    }

    fn axes(self, center_m: [f64; 2], offsets: &[i32]) -> Result<[Vec<f64>; 2], String> {
        if !(3..=513).contains(&offsets.len())
            || offsets.windows(2).any(|pair| pair[0] >= pair[1])
            || !offsets.contains(&0)
        {
            return Err("invalid detail lattice".into());
        }
        let axis = |u: f64| -> Result<Vec<f64>, String> {
            let k = (u / self.spacing).round();
            self.patch
                .index((k + f64::from(offsets[0])) * self.spacing)?;
            self.patch
                .index((k + f64::from(offsets[offsets.len() - 1])) * self.spacing)?;
            Ok(offsets
                .iter()
                .map(|i| (k + f64::from(*i)) * self.spacing)
                .collect())
        };
        Ok([axis(center_m[0])?, axis(center_m[1])?])
    }

    fn indices(self, axis: &[f64]) -> Result<Vec<i32>, String> {
        axis.iter().map(|&x| self.patch.index(x)).collect()
    }
}
