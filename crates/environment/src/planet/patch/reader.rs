//! Many questions about one small piece of ground. Every answer has the same
//! bits as `Patch::contact` and `Relief::stand`. The reader keeps the corners
//! it has read, so stones that lie centimetres apart do not ask for them again.
use super::{Patch, Relief, Surface, facet};
use std::cell::RefCell;

type Kept<T> = RefCell<Vec<Option<([i32; 2], T)>>>;

fn keep<T: Clone, E>(
    kept: &Kept<T>,
    key: [i32; 2],
    read: impl FnOnce() -> Result<T, E>,
) -> Result<T, E> {
    let side = kept.borrow().len().isqrt();
    let [i, j] = key.map(|v| v.rem_euclid(side as i32) as usize);
    if let Some((of, value)) = &kept.borrow()[j * side + i]
        && *of == key
    {
        return Ok(value.clone());
    }
    let value = read()?;
    kept.borrow_mut()[j * side + i] = Some((key, value.clone()));
    Ok(value)
}

pub struct Reader<'a> {
    patch: &'a Patch,
    relief: Relief<'a>,
    /// Heights at the corners of a cell of the contact mesh.
    cells: Kept<([f64; 2], [f64; 2], [f64; 4])>,
    /// Vertices of the finer relief.
    fine: Kept<Surface>,
    /// Their heights alone, for the many questions that need no more.
    heights: Kept<f64>,
}

impl<'a> Relief<'a> {
    /// Keeps the last `side` x `side` corners. A small one is quick to make.
    pub fn reader(self, side: usize) -> Reader<'a> {
        let n = side.max(1).pow(2);
        Reader {
            patch: self.patch,
            relief: self,
            cells: RefCell::new(vec![None; n]),
            fine: RefCell::new(vec![None; n]),
            heights: RefCell::new(vec![None; n]),
        }
    }
}

impl Reader<'_> {
    /// Height of the contact mesh, as `Patch::contact` gives it.
    pub fn broad(&self, x: f64, z: f64) -> Result<f64, String> {
        let point = self.patch.direction(x, z)?;
        let [x, z] = self
            .patch
            .offset(point)
            .ok_or("point behind terrain chart")?;
        let key = [self.patch.index(x)?, self.patch.index(z)?];
        let (low, size, h) = keep(&self.cells, key, || {
            let cell = self.patch.cell(x, z)?;
            Ok::<_, String>((cell.low, cell.size, cell.corners.map(|s| s.height_m)))
        })?;
        Ok(facet([x, z], low, size, h))
    }
    fn vertex(&self, i: i32, j: i32) -> Result<Surface, String> {
        let d = self.relief.spacing;
        keep(&self.fine, [i, j], || {
            self.relief.vertex(f64::from(i) * d, f64::from(j) * d)
        })
    }
    fn rise(&self, i: i32, j: i32) -> Result<f64, String> {
        keep(&self.heights, [i, j], || Ok(self.vertex(i, j)?.height_m))
    }
    /// Height of the relief, as `Relief::contact` gives it.
    pub fn height(&self, x: f64, z: f64) -> Result<f64, String> {
        let point = self.patch.direction(x, z)?;
        let [x, z] = self
            .patch
            .offset(point)
            .ok_or("point behind detail chart")?;
        let d = self.relief.spacing;
        let [i, j] = [x, z].map(|u| (u / d).floor() as i32);
        let h = [
            self.rise(i, j)?,
            self.rise(i + 1, j)?,
            self.rise(i, j + 1)?,
            self.rise(i + 1, j + 1)?,
        ];
        let low = [f64::from(i) * d, f64::from(j) * d];
        Ok(facet([x, z], low, [d, d], h))
    }
    /// `Relief::stand`.
    pub fn stand(&self, x: f64, z: f64) -> Result<Surface, String> {
        let d = self.relief.spacing;
        let near = self.vertex((x / d).round() as i32, (z / d).round() as i32)?;
        Ok(Surface {
            height_m: self.height(x, z)?,
            ..near
        })
    }
}
