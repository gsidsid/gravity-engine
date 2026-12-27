//! A surveyed terrace has a ceiling under the occupied floor and a lower
//! bearing level under its retaining walls. Preserve every fold of natural
//! ground between those limits. Store the cuts with the caller's construction
//! plan so the field can be rebuilt on a drawing worker without that planner.
use super::{Chart, Planet};
use gravity_spatial::Vec3;
use std::{collections::HashMap, sync::Arc};

/// Rectangular construction envelope in one local tangent chart. Heading
/// turns the long axis from east towards local south. Levels are metres
/// above the datum, in ascending order.
#[derive(Debug, Clone, Copy)]
pub struct Bench {
    pub centre_m: [f64; 2],
    pub half_extent_m: [f64; 2],
    pub yaw_rad: f64,
    pub levels_m: [f64; 2],
}

const CELL: f64 = 480.;
const SHOULDER: f64 = 46.;
const BED: f64 = 12.; // a diagonal of the eight metre contact lattice
const MAX: usize = 131_072;
#[derive(Debug)]
struct Face {
    x: f64,
    z: f64,
    c: f64,
    s: f64,
    u: f64,
    v: f64,
    lo: f64,
    hi: f64,
}

pub(super) struct Works {
    chart: Chart,
    faces: Vec<Face>,
    cells: HashMap<[i32; 2], Vec<u32>>,
}

impl Works {
    fn build(
        chart: Chart,
        relief: f64,
        faces: impl IntoIterator<Item = Bench>,
    ) -> Result<Self, String> {
        let mut works = Self {
            chart,
            faces: Vec::new(),
            cells: HashMap::new(),
        };
        let bound = chart.radius * 0.25;
        for Bench {
            centre_m: [x, z],
            half_extent_m: [u, v],
            yaw_rad,
            levels_m: [lo, hi],
        } in faces
        {
            if works.faces.len() >= MAX
                || !(-bound..=bound).contains(&x)
                || !(-bound..=bound).contains(&z)
                || !yaw_rad.is_finite()
                || !(1. ..=384.).contains(&u)
                || !(1. ..=384.).contains(&v)
                || !(0. ..=relief).contains(&lo)
                || !(lo..=relief).contains(&hi)
            {
                return Err("invalid earthwork dimensions or count".into());
            }
            let (s, c) = yaw_rad.sin_cos();
            let span = |p: f64, reach: f64| {
                let r = reach + BED + SHOULDER;
                ((p - r) / CELL).floor() as i32..=((p + r) / CELL).floor() as i32
            };
            let i = works.faces.len() as u32;
            for a in span(x, c.abs() * u + s.abs() * v) {
                for b in span(z, s.abs() * u + c.abs() * v) {
                    works.cells.entry([a, b]).or_default().push(i);
                }
            }
            works.faces.push(Face {
                x,
                z,
                c,
                s,
                u,
                v,
                lo,
                hi,
            });
        }
        Ok(works)
    }
    /// Always take the lowest cutting before raising a bank. Adjacent
    /// terraces therefore produce the same ground in either assembly order.
    pub(super) fn level(&self, n: Vec3, raw: f64) -> Option<f64> {
        let [x, z] = self.chart.offset(n)?;
        let list = self
            .cells
            .get(&[(x / CELL).floor() as i32, (z / CELL).floor() as i32])?;
        let (mut cut, mut fill) = (f64::INFINITY, raw);
        for &key in list {
            let f = &self.faces[key as usize];
            let (dx, dz) = (x - f.x, z - f.z);
            let a = ((dx * f.c + dz * f.s).abs() - f.u).max(0.);
            let b = ((dz * f.c - dx * f.s).abs() - f.v).max(0.);
            let d = a * a + b * b;
            if d >= (BED + SHOULDER) * (BED + SHOULDER) {
                continue;
            }
            // A retaining slope meets the original terrain wherever
            // possible. Release both limits at the outer shoulder. Even
            // when the raw surface fits, constrain fill from a neighbour.
            let side = (d.sqrt() - BED).max(0.);
            let rise = 1.65 * side / (1. - (side / SHOULDER).powi(2)).max(1e-10);
            cut = cut.min(f.hi + rise);
            fill = fill.max(f.lo - rise);
        }
        let y = fill.min(cut);
        (y != raw).then_some(y)
    }
}

impl Planet {
    /// Install an indexed, local cut-and-fill survey on the resolved surface.
    /// All subsequent ground queries, including contact patches, use the
    /// same earthworks. These are separate from the geological definition.
    pub fn with_benches(
        mut self,
        direction: Vec3,
        rows: impl IntoIterator<Item = Bench>,
    ) -> Result<Self, String> {
        let chart = Chart::new(direction, self.spec.radius_m)?;
        let built = Works::build(chart, self.spec.relief_m, rows)?;
        self.benches = (!built.faces.is_empty()).then(|| Arc::new(built));
        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const BEARING: Bench = Bench {
        centre_m: [-968., 16.],
        half_extent_m: [138., 44.],
        yaw_rad: std::f64::consts::FRAC_PI_2,
        levels_m: [66., 131.],
    };
    fn chart() -> Chart {
        Chart::new(Vec3::x(), 6_000_000.).unwrap()
    }
    #[test]
    fn excavation_and_backfill_respect_the_shoulder_and_keep_the_old_slope() {
        let field = Works::build(chart(), 2000., [BEARING]).unwrap();
        let here = |x, z, h| field.level(chart().direction(x, z), h).unwrap_or(h);
        assert_eq!(here(-968., 16., 100.), 100.);
        assert_eq!(here(-968., 151., 172.), 131.);
        assert_eq!(here(-968., -116., 31.), 66.);
        assert_eq!(here(-858., 16., 172.), 172.);
        let side = here(-896., 16., 172.);
        assert!(side > 131. && side < 172.);
    }
    #[test]
    fn a_cut_cannot_be_filled_in_by_a_neighbouring_bank() {
        let a = BEARING;
        let b = Bench {
            levels_m: [200., 260.],
            ..a
        };
        let eye = chart().direction(-968., 16.);
        for sequence in [[a, b], [b, a]] {
            let survey = Works::build(chart(), 2000., sequence).unwrap();
            assert_eq!(survey.level(eye, 155.), Some(131.));
            assert_eq!(survey.level(eye, 117.), Some(131.));
        }
        assert!(
            Works::build(
                chart(),
                2000.,
                [Bench {
                    yaw_rad: f64::NAN,
                    ..a
                }]
            )
            .is_err()
        );
        assert!(
            Works::build(
                chart(),
                2000.,
                [Bench {
                    levels_m: [128., 64.],
                    ..a
                }]
            )
            .is_err()
        );
    }
}
