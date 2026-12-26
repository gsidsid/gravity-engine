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

type Read = Result<(Vec<Place>, Vec<Port>), String>;
static HOME: LazyLock<Read> = LazyLock::new(|| {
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
    use super::super::WorldKey;
    use super::*;

    /// The ground of a port is the same from its own chart and from the next.
    #[test]
    fn a_port_levels_the_same_land_for_everybody() {
        let (_, ports) = HOME.as_ref().unwrap();
        let port = &ports[0];
        let own = WorldKey {
            theme: port.layout,
            seed: 2026,
            port: true,
            town: false,
            place: Some(port.at),
            globe: true,
            day: 0,
        };
        let away = WorldKey {
            theme: Theme::Meadow,
            port: false,
            place: Some([port.at[0] + 600_000, port.at[1]]),
            ..own
        };
        let (own, away) = (own.resolve().unwrap(), away.resolve().unwrap());
        let mut built = 0;
        for (x, z) in (-20..20).map(|k| (f64::from(k) * 97., f64::from(k * k) * 9. - 1700.)) {
            let n = port.seat.planet(Vec3::new(1e6, x, -z)).normalize();
            let (a, b) = [&own, &away].map(|w| w.planet.surface(n).unwrap()).into();
            assert_eq!(a, b);
            built += i32::from(a.site.is_some());
        }
        assert!(built > 5, "{built}");
        let pad = own.support(port.seat.up * 1_000_400., 0.).unwrap();
        assert!((pad.height - super::super::APRON_M).abs() < 0.1);
        // Another kind of port, or one in the wild, is refused.
        for key in [
            WorldKey {
                theme: Theme::Ice,
                ..own.key
            },
            WorldKey {
                place: Some([1_000_000, 0]),
                ..own.key
            },
        ] {
            assert!(key.resolve().is_err());
        }
    }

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

    #[test]
    fn a_later_day_changes_the_weather_and_not_the_land() {
        let on = |day| {
            let key = WorldKey {
                theme: Theme::Meadow,
                seed: 2026,
                port: false,
                town: false,
                place: Some([52_000_000, 20_000_000]),
                globe: true,
                day,
            };
            key.resolve().unwrap()
        };
        let (summer, winter) = (on(0), on(548));
        let up = summer.seat.unwrap().up;
        let r = up * 1_003_000.;
        let of = |w: &super::super::World| {
            let t = (0..20).map(|i| i * 5 * 28_800_000_000);
            t.map(|t| w.observe(r, t).unwrap().0.temperature_k)
                .sum::<f64>()
                / 20.
        };
        let (warm, cold) = (of(&summer), of(&winter));
        assert!(warm > cold + 8., "{warm} {cold}");
        assert_eq!(
            summer.planet.surface(up).unwrap(),
            winter.planet.surface(up).unwrap()
        );
        assert!(
            WorldKey {
                globe: false,
                day: 1,
                ..summer.key
            }
            .resolve()
            .is_err()
        );
    }
}
