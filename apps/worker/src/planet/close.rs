//! The moving contact survey uses a fixed physical lattice with nested steps.
//! Reuse only the exact same lattice points. A change of spacing on either
//! axis can make an adjacent point miss even in the middle of the overlap.
use super::{Patch, RELIEF_M, SPACING_M, World, detail_offsets, put_surface, survey_packet};
use std::{
    cell::RefCell,
    rc::{Rc, Weak},
};

struct Packet {
    owner: Weak<World>,
    east: Vec<f64>,
    south: Vec<f64>,
    bytes: Vec<u8>,
    #[cfg(test)]
    hits: usize,
}

thread_local! {
    // One encoded patch (~4 MB) in the worker producing detail. Never hold
    // a chart alive or look up by seed. Re-grading may replace the entire
    // world under the very same key.
    static LAST: RefCell<Option<Packet>> = const { RefCell::new(None) };
}

const MISS: usize = usize::MAX;

fn matches(old: &[f64], new: &[f64]) -> Vec<usize> {
    let mut i = 0;
    new.iter()
        .map(|&x| {
            while i < old.len() && old[i] < x {
                i += 1;
            }
            if i < old.len() && old[i].to_bits() == x.to_bits() {
                i
            } else {
                MISS
            }
        })
        .collect()
}

impl Packet {
    fn copy(&mut self, from: &Self, src: usize, dst: usize) {
        // Only the three per-vertex planes from put_surface. Always write a
        // fresh header, weather, wave fields and both axes for this packet.
        let count = self.east.len() * self.south.len();
        let a = from.bytes.len() - 60 * count;
        let b = self.bytes.len() - 60 * count;
        for (plane, stride) in [(0, 16), (16, 32), (48, 12)] {
            let read = a + plane * count + src * stride;
            let write = b + plane * count + dst * stride;
            self.bytes[write..write + stride].copy_from_slice(&from.bytes[read..read + stride]);
        }
        #[cfg(test)]
        {
            self.hits += 1;
        }
    }
}

pub(super) fn draw(w: &Rc<World>, land: &Patch, center: [f64; 2]) -> Result<Vec<u8>, String> {
    let owner = Rc::downgrade(w);
    let offsets = detail_offsets();
    let n = offsets.len();
    let previous = LAST
        .take()
        .filter(|p| p.owner.ptr_eq(&owner) && p.east.len() == n && p.south.len() == n);
    let (current, _, _) = land.relief(SPACING_M, RELIEF_M)?.write_window_reusing(
        center.map(|x| (x / 4.).round() * 4.),
        &offsets,
        |east, south| {
            let packet = Packet {
                owner,
                east: east.to_vec(),
                south: south.to_vec(),
                bytes: survey_packet(w, east, south, n * n),
                #[cfg(test)]
                hits: 0,
            };
            let xs = previous
                .as_ref()
                .map_or_else(Vec::new, |p| matches(&p.east, east));
            let zs = previous
                .as_ref()
                .map_or_else(Vec::new, |p| matches(&p.south, south));
            (packet, xs, zs)
        },
        |(out, xs, zs), i, j| {
            let Some(old) = &previous else { return false };
            if xs[i] == MISS || zs[j] == MISS {
                return false;
            }
            out.copy(old, zs[j] * n + xs[i], j * n + i);
            true
        },
        |(out, _, _), k, sample| put_surface(&mut out.bytes, n * n, k, &sample),
    )?;
    // The caller owns its result. Never keep a borrowed view into wasm memory.
    let mut result = previous.map_or_else(Vec::new, |p| p.bytes);
    result.clone_from(&current.bytes);
    LAST.set(Some(current));
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::planet::{SURVEY, WorldKey, drawing, encode, landscape, lay_terrain};

    fn check(key: &str, x: f64, z: f64) -> usize {
        let w = drawing(key).unwrap();
        let mut actual = landscape(key, true, x, z).unwrap();
        let relief = w
            .land
            .as_ref()
            .unwrap()
            .relief(SPACING_M, RELIEF_M)
            .unwrap();
        let center = [x, z].map(|v| (v / 4.).round() * 4.);
        let grid = relief.window_at(center, &detail_offsets()).unwrap();
        let expected = encode(&w, &grid.east_m, &grid.south_m, &grid.samples);
        assert!(actual == expected, "contact mismatch at {x}, {z}");
        // A caller may immediately transfer, overwrite or drop its packet.
        actual.fill(0);
        LAST.with_borrow(|p| p.as_ref().unwrap().hits)
    }

    #[test]
    fn exact_packet_on_snap_reversal_diagonal_and_jump() {
        LAST.take();
        let key = r#"{"theme":"dune","seed":39}"#;
        let n = detail_offsets().len().pow(2);
        assert_eq!(check(key, 0., 0.), 0);
        assert_eq!(check(key, 1.99, -1.99), n);
        let forward = check(key, 8., 0.);
        assert!((n / 2..n).contains(&forward));
        assert_eq!(check(key, 0., 0.), forward);
        assert!((1..n).contains(&check(key, -22., 42.)));
        assert_eq!(check(key, 400., 0.), 0);
        assert!(landscape(key, true, 1e9, 0.).is_err());
        LAST.take();
    }

    #[test]
    fn replacing_the_same_chart_rejects_every_cached_vertex() {
        LAST.take();
        let key = r#"{"theme":"badlands","seed":39,"port":true}"#;
        let port: WorldKey = serde_json::from_str(key).unwrap();
        let mut recipe = port.recipe().unwrap();
        recipe.grades.clear();
        recipe.landform = None;
        for level in [1730, 2710] {
            let cuts = [[0, 0, 800, 800, 0, level, level]];
            let plan = serde_json::to_string(&(port, &recipe, cuts)).unwrap();
            lay_terrain(key, &plan).unwrap();
            assert_eq!(check(key, 0., 0.), 0);
        }
        SURVEY.take();
        LAST.take();
    }
}
