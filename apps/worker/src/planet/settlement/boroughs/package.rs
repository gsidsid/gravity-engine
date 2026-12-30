//! Bake the costly leases and street survey once per release. Rebuild the
//! spatial index from the same ordered contact records on the flight worker.
//! These assets are fetched only for the port being approached.
use super::{Key, Point, Rect, Site, Town, WorldKey};
use std::cell::RefCell;

type Pads = Vec<[f64; 3]>;
type Decks = Vec<Vec<Point>>;
type Archive = (u8, WorldKey, Pads, Decks, Town);
// Regional transfers and the expanded berth reservations change the
// street indices, clearances and arrival points in a cached survey.
const FORMAT: u8 = 2;
const ROW: usize = 7 * 8;

struct Ready {
    key: WorldKey,
    pads: Pads,
    town: Town,
}

thread_local! {
    static READY: RefCell<Option<Ready>> = const { RefCell::new(None) };
}

impl Site {
    pub(super) fn restore_boroughs(&mut self, key: WorldKey) -> bool {
        if let Some(chart) = READY.take().filter(|c| c.key == key) {
            self.town = chart.town;
            self.pads = chart.pads;
            return true;
        }
        false
    }

    fn package(&self, key: WorldKey) -> Result<Vec<u8>, String> {
        let rows = &self.town.bins.records;
        let mut out = Vec::with_capacity(4 + rows.len() * ROW);
        out.extend(0_u32.to_le_bytes());
        let header = (FORMAT, key, &self.pads, &self.town.decks, &self.town);
        serde_json::to_writer(&mut out, &header).map_err(|e| e.to_string())?;
        let start = out.len();
        out[..4].copy_from_slice(&(start as u32).to_le_bytes());
        // Group byte planes for gzip, with no quantisation of collision data.
        out.resize(start + rows.len() * ROW, 0);
        for (i, &(r, y)) in rows.iter().enumerate() {
            for (column, value) in [r.x, r.z, r.u, r.v, r.c, r.s, y].into_iter().enumerate() {
                for (byte, b) in value.to_le_bytes().into_iter().enumerate() {
                    out[start + (column * 8 + byte) * rows.len() + i] = b;
                }
            }
        }
        Ok(out)
    }
}

/// A release already knows the entire survey. Assign a contiguous slice to
/// each 128 m cell instead of allocating a separate vector and hashing the
/// coordinates for every insertion. Records stay in their original order.
pub(super) struct Contacts {
    left: i32,
    top: i32,
    width: usize,
    height: usize,
    starts: Vec<u32>,
    rows: Vec<usize>,
}

impl Contacts {
    fn new(records: &[(Rect, f64)]) -> Option<Self> {
        let ((mut left, mut top), (mut right, mut bottom)) = records.first()?.0.bounds();
        let mut entries = 0_u64;
        for &(r, _) in records {
            let ((a, b), (x, z)) = r.bounds();
            left = left.min(a);
            top = top.min(b);
            right = right.max(x);
            bottom = bottom.max(z);
            entries += ((x - a + 1) * (z - b + 1)) as u64;
        }
        let width = (right - left + 1) as usize;
        let height = (bottom - top + 1) as usize;
        // Avoid a dense directory across an entire continent. This also
        // bounds the prefix sum well within a u32 on both native and WASM.
        if width * height > 4_194_304 || entries > 16_777_216 {
            return None;
        }
        let mut starts = vec![0u32; width * height + 1];
        let cell = |(x, z): Key| (x - left) as usize * height + (z - top) as usize;
        for &(r, _) in records {
            for p in r.cells() {
                starts[cell(p)] += 1;
            }
        }
        // Cumulative ends become starts as we fill each slice backwards.
        let mut count = 0;
        for end in &mut starts {
            count += *end;
            *end = count;
        }
        let mut rows = vec![0; count as usize];
        for (i, &(r, _)) in records.iter().enumerate().rev() {
            for p in r.cells() {
                let start = &mut starts[cell(p)];
                *start -= 1;
                rows[*start as usize] = i;
            }
        }
        Some(Self {
            left,
            top,
            width,
            height,
            starts,
            rows,
        })
    }

    pub(super) fn at(&self, (x, z): Key) -> Option<&[usize]> {
        let a = x.wrapping_sub(self.left) as usize;
        let b = z.wrapping_sub(self.top) as usize;
        if a >= self.width || b >= self.height {
            return None;
        }
        let slot = a * self.height + b;
        let range = self.starts[slot] as usize..self.starts[slot + 1] as usize;
        (!range.is_empty()).then(|| &self.rows[range])
    }
}

fn read_chart(bytes: &[u8], key: WorldKey) -> Result<Ready, String> {
    let bad = || "incompatible port package".to_string();
    let Some((size, _)) = bytes.split_first_chunk::<4>() else {
        return Err(bad());
    };
    let start = u32::from_le_bytes(*size) as usize;
    let Some(header) = bytes.get(4..start) else {
        return Err(bad());
    };
    let (version, at, pads, decks, mut town): Archive =
        serde_json::from_slice(header).map_err(|e| e.to_string())?;
    let data = &bytes[start..];
    let count = data.len() / ROW;
    // Roads and leases are static. A globe flight on a later day has a
    // different weather key, but still uses its own live terrain chart.
    let matches = at == key || (key.globe && at == WorldKey { day: 0, ..key });
    if !matches
        || version != FORMAT
        || decks.len() != town.landings.len()
        || !data.len().is_multiple_of(ROW)
        || count == 0
        || count > 2_000_000
    {
        return Err(bad());
    }
    town.decks = decks;
    town.bins.records.reserve(count);
    for i in 0..count {
        let values: [f64; 7] = std::array::from_fn(|column| {
            f64::from_le_bytes(std::array::from_fn(|byte| {
                data[(column * 8 + byte) * count + i]
            }))
        });
        let [x, z, u, v, c, s, h] = values;
        if !values.iter().all(|n| n.is_finite())
            || x.abs().max(z.abs()) > 1_000_000.
            || !(0.0..=16_384.).contains(&u)
            || !(0.0..=16_384.).contains(&v)
            || (c * c + s * s - 1.).abs() > 1e-5
        {
            return Err(bad());
        }
        town.highest = town.highest.max(h);
        town.bins.records.push((Rect { x, z, u, v, c, s }, h));
    }
    town.bins.ready = Contacts::new(&town.bins.records);
    if town.bins.ready.is_none() {
        town.bins.scatter();
    }
    Ok(Ready { key, pads, town })
}

#[wasm_bindgen::prelude::wasm_bindgen]
pub fn planned_city(input: &str) -> Result<Vec<u8>, String> {
    let world = crate::planet::read(input)?;
    if !world.key.port {
        return Err("no port to package".to_string());
    }
    world.facilities.package(world.key)
}

#[wasm_bindgen::prelude::wasm_bindgen]
pub fn lay_city(input: &str, bytes: &[u8]) -> Result<(), String> {
    let key: WorldKey = serde_json::from_str(input).map_err(|e| e.to_string())?;
    if !key.port || bytes.len() > 192 * 1024 * 1024 {
        return Err("invalid port package".to_string());
    }
    // A recently visited port can still be in the live world cache.
    // Decoding again would leave another full copy waiting for a cache miss.
    if crate::planet::LAST.with_borrow(|worlds| worlds.iter().any(|world| world.key == key)) {
        return Ok(());
    }
    let chart = read_chart(bytes, key)?;
    READY.set(Some(chart));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::planet::Theme;

    fn example() -> (WorldKey, Site) {
        let key = WorldKey {
            theme: Theme::Ice,
            seed: 2026,
            place: Some([-71158700, -144331400]),
            port: true,
            globe: true,
            day: 0,
            town: false,
        };
        let mut site = Site::empty(key.theme);
        site.pads.push([-12., 35., 15.]);
        site.town.landings.push([-12., 35., 20., 1., 0., 0.]);
        site.town
            .decks
            .push(vec![[-24., 25.], [0., 25.], [0., 45.], [-24., 45.]]);
        site.town.add(Rect::flat(-724., 918., 55., 11.), 52.83);
        site.town.add(
            Rect {
                x: -724.1,
                z: 918.3,
                u: 6.,
                v: 28.,
                c: 0.6,
                s: -0.8,
            },
            340.7,
        );
        (key, site)
    }

    #[test]
    fn city_round_trip_keeps_pads_decks_record_order_and_contact_heights() {
        let (key, original) = example();
        let payload = original.package(key).unwrap();
        let json = serde_json::to_string(&key).unwrap();
        lay_city(&json, &payload).unwrap();
        let mut ready = Site::empty(key.theme);
        assert!(ready.restore_boroughs(key));
        assert_eq!(ready.pads, original.pads);
        assert_eq!(ready.town.decks, original.town.decks);
        assert_eq!(ready.town.peak(), 340.7);
        assert_eq!(ready.town.roof(-724., 918., 0., 0.), 340.7);
        assert_eq!(ready.town.roof(-12., 35., 0., 0.), 20.);
        assert_eq!(ready.package(key).unwrap(), payload);
        assert!(!ready.restore_boroughs(key));
    }

    #[test]
    fn packed_cells_match_order_and_contact_at_rotated_and_shared_edges() {
        let (key, mut original) = example();
        for n in -24..25 {
            let x = f64::from(n) * 128.;
            let z = f64::from(n % 7) * 92.;
            original.town.add(
                Rect {
                    x,
                    z,
                    u: 205.,
                    v: 47.,
                    c: 0.8,
                    s: 0.6,
                },
                600. + x,
            );
            original.town.add(Rect::flat(x, z, 128., 64.), 150. - x);
        }
        let bytes = original.package(key).unwrap();
        let mut loaded = read_chart(&bytes, key).unwrap().town;
        assert!(loaded.bins.ready.is_some());
        assert!(loaded.bins.cells.is_empty());
        for i in -30..=30 {
            for j in -10..=10 {
                assert_eq!(
                    loaded.bins.indices((i, j)),
                    original.town.bins.indices((i, j))
                );
                for delta in [-0.001, 0., 0.001, 64.] {
                    let x = f64::from(i) * 128. + delta;
                    let z = f64::from(j) * 128. - delta;
                    let r = Rect {
                        x,
                        z,
                        u: 12.,
                        v: 55.,
                        c: 0.6,
                        s: -0.8,
                    };
                    assert_eq!(loaded.bins.blocked(r), original.town.bins.blocked(r));
                    assert_eq!(loaded.bins.top(r), original.town.bins.top(r));
                    assert_eq!(loaded.roof(x, z, 0., 0.), original.town.roof(x, z, 0., 0.));
                }
            }
        }
        // Extending a loaded survey must keep its previous contacts.
        loaded.add(Rect::flat(0., 0., 1., 1.), 7000.);
        assert!(loaded.bins.ready.is_none());
        assert_eq!(loaded.roof(0., 0., 0., 0.), 7000.);
        assert_eq!(loaded.roof(-724., 918., 0., 0.), 340.7);
    }

    #[test]
    fn widely_separated_contacts_keep_the_sparse_map() {
        let (key, mut original) = example();
        original
            .town
            .add(Rect::flat(640_000., 640_000., 5., 8.), 100.);
        let loaded = read_chart(&original.package(key).unwrap(), key)
            .unwrap()
            .town;
        assert!(loaded.bins.ready.is_none());
        assert_eq!(loaded.roof(640_000., 640_000., 0., 0.), 100.);
        assert_eq!(loaded.roof(-724., 918., 0., 0.), 340.7);
    }

    #[test]
    fn a_static_city_adopts_the_live_flight_day_only_on_its_own_globe() {
        let (key, original) = example();
        let payload = original.package(key).unwrap();
        let later = WorldKey { day: 78, ..key };
        let chart = read_chart(&payload, later).unwrap();
        assert_eq!(chart.key, later);
        assert!(
            read_chart(
                &payload,
                WorldKey {
                    globe: false,
                    ..later
                }
            )
            .is_err()
        );
        assert!(
            read_chart(
                &payload,
                WorldKey {
                    place: None,
                    ..later
                }
            )
            .is_err()
        );
        assert!(read_chart(&payload, WorldKey { seed: 701, ..later }).is_err());
    }

    #[test]
    fn incomplete_or_different_city_does_not_replace_the_procedural_survey() {
        let (key, mut original) = example();
        let payload = original.package(key).unwrap();
        let json = serde_json::to_string(&key).unwrap();
        let other = WorldKey { seed: 7, ..key };
        for len in [0, 3, 4, payload.len() - 1] {
            assert!(lay_city(&json, &payload[..len]).is_err());
        }
        assert!(lay_city(&serde_json::to_string(&other).unwrap(), &payload).is_err());
        assert!(!original.restore_boroughs(key));
        lay_city(&json, &payload).unwrap();
        assert!(!original.restore_boroughs(other));
        assert!(!original.restore_boroughs(key));
        assert_eq!(original.package(key).unwrap(), payload);
    }
}
