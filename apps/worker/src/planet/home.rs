//! The home planet and what stands on it, from worlds/home.json. The page
//! imports the same file.
use super::{Seat, Theme};
use gravity_environment::planet::Place;
use gravity_spatial::Vec3;
use serde::Deserialize;
use std::sync::LazyLock;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Home {
    /// Of new flights. The worker is always told which seed to use.
    #[serde(rename = "seed")]
    _seed: u32,
    places: Vec<Place>,
}

/// One entry for each kind of place. It checks the `data` of a place and says
/// what has to be built there.
type Kind = (&'static str, fn(&Place) -> Result<Option<Port>, String>);
const KINDS: &[Kind] = &[
    // Shaped land, a fixed climate or anything else without buildings.
    ("land", |_| Ok(None)),
    // Proposed by the generator or by a person. Nothing stands there yet.
    ("interest", |_| Ok(None)),
    ("spaceport", |p| Port::read(p).map(Some)),
];

/// A spaceport with its own chart around the landing pad.
pub(super) struct Port {
    /// Millionths of a degree, as in a `WorldKey`.
    pub at: [i32; 2],
    pub seat: Seat,
    pub layout: Theme,
    pub seed: u32,
}

impl Port {
    fn read(place: &Place) -> Result<Self, String> {
        #[derive(Deserialize)]
        #[serde(deny_unknown_fields)]
        struct Data {
            layout: Theme,
            seed: u32,
        }
        let Data { layout, seed } =
            serde_json::from_value(place.data.0.clone()).map_err(|e| e.to_string())?;
        if place.turn_deg != 0. {
            return Err("a spaceport lies along its meridian".into());
        }
        let at = place.at.map(|v| (v * 1e6).round() as i32);
        Ok(Self {
            at,
            seat: Seat::new(at)?,
            layout,
            seed,
        })
    }
}

/// How far a port levels the land and shows on it.
const SIGHT_M: f64 = 60_000.;

static HOME: LazyLock<Result<(Vec<Place>, Vec<Port>), String>> = LazyLock::new(|| {
    let home: Home = serde_json::from_str(include_str!("../../../../worlds/home.json"))
        .map_err(|e| e.to_string())?;
    let mut ports = vec![];
    for place in &home.places {
        let fault = |why: String| format!("{}: {why}", place.id);
        let (_, read) = KINDS
            .iter()
            .find(|(name, _)| *name == place.kind)
            .ok_or_else(|| fault("unknown kind of place".into()))?;
        ports.extend(read(place).map_err(fault)?);
    }
    Ok((home.places, ports))
});

pub(super) fn places() -> Result<&'static [Place], String> {
    HOME.as_ref().map(|h| &h.0[..]).map_err(Clone::clone)
}
/// The port that can be seen from a station.
pub(super) fn port_near(up: Vec3, radius_m: f64) -> Result<Option<&'static Port>, String> {
    let (_, ports) = HOME.as_ref().map_err(Clone::clone)?;
    let away = |p: &Port| (p.seat.up - up).norm() * radius_m;
    Ok(ports
        .iter()
        .filter(|p| away(p) < SIGHT_M)
        .min_by(|a, b| away(a).total_cmp(&away(b))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_home_planet_is_in_order() {
        let (places, ports) = HOME.as_ref().unwrap();
        assert!(places.len() >= 3 && ports.len() == 3);
        // Their land must not touch, because one chart levels it for one port.
        for (i, a) in ports.iter().enumerate() {
            for b in &ports[..i] {
                assert!((a.seat.up - b.seat.up).norm() * 1e6 > 2.5 * SIGHT_M);
            }
        }
    }
}
