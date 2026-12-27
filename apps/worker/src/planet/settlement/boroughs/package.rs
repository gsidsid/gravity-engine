//! Bake the costly leases and street survey once per release. Rebuild the
//! spatial index from the same ordered contact records on the flight worker.
//! These assets are fetched only for the port being approached.
use super::{Point, Rect, Site, Town, WorldKey};
use std::cell::RefCell;

type Pads = Vec<[f64; 3]>;
type Decks = Vec<Vec<Point>>;
type Archive = (u8, WorldKey, Pads, Decks, Town);
const FORMAT: u8 = 1;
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

fn read_chart(bytes: &[u8], key: WorldKey) -> Result<Ready, String> {
    let bad = || "incompatible port package".to_string();
    let Some((size, _)) = bytes.split_first_chunk::<4>() else { return Err(bad()) };
    let start = u32::from_le_bytes(*size) as usize;
    let Some(header) = bytes.get(4..start) else { return Err(bad()) };
    let (version, at, pads, decks, mut town): Archive =
        serde_json::from_slice(header).map_err(|e| e.to_string())?;
    let data = &bytes[start..];
    let count = data.len() / ROW;
    // Roads and leases are static. A globe flight on a later day has a
    // different weather key, but still uses its own live terrain chart.
    let matches = at == key || (key.globe && at == WorldKey { day: 0, ..key });
    if !matches || version != FORMAT || decks.len() != town.landings.len()
        || data.len() % ROW != 0 || count == 0 || count > 2_000_000
    {
        return Err(bad());
    }
    town.decks = decks;
    town.bins.records.reserve(count);
    for i in 0..count {
        let values: [f64; 7] = std::array::from_fn(|column| {
            f64::from_le_bytes(std::array::from_fn(|byte| data[(column * 8 + byte) * count + i]))
        });
        let [x, z, u, v, c, s, h] = values;
        if !values.iter().all(|n| n.is_finite()) || x.abs().max(z.abs()) > 1_000_000.
            || !(0.0..=16_384.).contains(&u) || !(0.0..=16_384.).contains(&v)
            || (c * c + s * s - 1.).abs() > 1e-5
        {
            return Err(bad());
        }
        town.add(Rect { x, z, u, v, c, s }, h);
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
        site.town.decks.push(vec![[-24., 25.], [0., 25.], [0., 45.], [-24., 45.]]);
        site.town.add(Rect::flat(-724., 918., 55., 11.), 52.83);
        site.town.add(Rect { x: -724.1, z: 918.3, u: 6., v: 28., c: 0.6, s: -0.8 }, 340.7);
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
    fn a_static_city_adopts_the_live_flight_day_only_on_its_own_globe() {
        let (key, original) = example();
        let payload = original.package(key).unwrap();
        let later = WorldKey { day: 78, ..key };
        let chart = read_chart(&payload, later).unwrap();
        assert_eq!(chart.key, later);
        assert!(read_chart(&payload, WorldKey { globe: false, ..later }).is_err());
        assert!(read_chart(&payload, WorldKey { place: None, ..later }).is_err());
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
