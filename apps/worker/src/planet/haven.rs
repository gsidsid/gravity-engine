//! The nearest ground that can hold a ship, read from the contact ground.
use super::{CELL_M, HALF, World};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

/// Between the places that the search tries: never closer than this, and a
/// fixed share of the distance further out, so that a long search stays short.
const STEP_M: f64 = 4.;
const SPREAD: f64 = 0.06;
/// Steepest ground around a place, in degrees. A ship tips over at 15, and it
/// neither stands exactly upright nor lands exactly on the mark.
const LEVEL_DEG: f64 = 11.;
/// Rings around a place that must be level too: the feet, and a margin.
const FOOTING_M: [f64; 2] = [1.5, 4.];
/// A ship crosses to the place at least this high above the ground, then
/// descends from at least `GATE_M` above the place.
const CLEAR_M: f64 = 10.;
const GATE_M: f64 = 16.;
/// Between the points of a crossing where its height is checked.
const GRAIN_M: f64 = 2.;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Search {
    pub world: super::WorldKey,
    /// East and south in the landing chart.
    pub offset_m: [f64; 2],
    pub altitude_m: f64,
    pub reach_m: f64,
}

#[derive(Debug, PartialEq, Serialize)]
pub(super) struct Haven {
    pub offset_m: [f64; 2],
    pub ground_m: f64,
    pub water: bool,
    /// Altitude above the place to cross to before the descent. Without it the
    /// place is straight below.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gate_m: Option<f64>,
}

struct Spot {
    height: f64,
    tilt_deg: f64,
    water: bool,
    obstruction: bool,
}

impl World {
    fn spot(&self, [east, south]: [f64; 2]) -> Option<Spot> {
        if east.abs().max(south.abs()) >= CELL_M * f64::from(HALF) {
            return None;
        }
        let up = self.on_planet(Vec3::new(self.planet.definition().radius_m, east, -south));
        let ground = self.support(up, 0.).ok()?;
        Some(Spot {
            height: ground.height,
            tilt_deg: ground.normal.angle(&up).to_degrees(),
            water: ground.water,
            obstruction: ground.obstruction,
        })
    }

    /// Whether a ship can stand here, with everything around it level and dry.
    fn footing(&self, [east, south]: [f64; 2]) -> Option<Spot> {
        let level = |at| {
            self.spot(at)
                .filter(|s| !s.water && !s.obstruction && s.tilt_deg <= LEVEL_DEG)
        };
        let spot = level([east, south])?;
        FOOTING_M
            .iter()
            .flat_map(|r| (0..8).map(move |k| (r, f64::from(k) * std::f64::consts::FRAC_PI_4)))
            .all(|(r, a)| level([east + r * a.cos(), south + r * a.sin()]).is_some())
            .then_some(spot)
    }

    /// Lowest gate over `to` that a straight flight from `from` reaches clear
    /// of the ground, if there is one.
    fn gate(&self, from: [f64; 2], altitude: f64, to: [f64; 2], ground: f64) -> Option<f64> {
        let low = ground + GATE_M;
        let length = (to[0] - from[0]).hypot(to[1] - from[1]);
        let n = (length / GRAIN_M).ceil().max(1.);
        // A ship that is already lower than the margin only has to keep to it.
        let clear = (altitude - self.spot(from)?.height).clamp(0., CLEAR_M);
        // Do not climb over a ridge for a place that is just behind it.
        let most = low.max(altitude) + length / 2.;
        let mut gate = low;
        for i in 1..=n as u32 {
            let t = f64::from(i) / n;
            let at = [0, 1].map(|k| from[k] + (to[k] - from[k]) * t);
            let margin = clear + (CLEAR_M - clear) * t;
            let over = |height: f64| altitude + (height + margin - altitude) / t;
            // A wall also needs room to the side. Most of the places that are
            // out of reach end here, before the ground is read.
            gate = gate.max(over(self.facilities.roof(at[0], at[1], CLEAR_M, CLEAR_M)));
            if gate > most {
                return None;
            }
            gate = gate.max(over(self.spot(at)?.height));
            if gate > most {
                return None;
            }
        }
        Some(gate)
    }

    /// The nearest place to land for a ship at `from`, or `None` if all ground
    /// in reach is too steep. Water is second to any dry place.
    pub(super) fn haven(&self, from: [f64; 2], altitude: f64, reach: f64) -> Option<Haven> {
        let below = self.spot(from)?;
        if self.land.is_some() {
            let mut r = 0.;
            while r <= reach {
                let step = STEP_M.max(SPREAD * r);
                let count = (std::f64::consts::TAU * r / step).ceil().max(1.);
                for k in 0..count as u32 {
                    let a = std::f64::consts::TAU * f64::from(k) / count;
                    let offset_m = [from[0] + r * a.cos(), from[1] + r * a.sin()];
                    let Some(spot) = self.footing(offset_m) else {
                        continue;
                    };
                    let gate_m = self.gate(from, altitude, offset_m, spot.height);
                    if r > 0. && gate_m.is_none() {
                        continue;
                    }
                    return Some(Haven {
                        offset_m,
                        ground_m: spot.height,
                        water: false,
                        gate_m: gate_m.filter(|_| r > 0.),
                    });
                }
                r += step;
            }
        }
        // The waves move on before the ship arrives, so aim at their mean.
        below.water.then_some(Haven {
            offset_m: from,
            ground_m: self.sea.as_ref().map_or(below.height, |s| s.mean_m),
            water: true,
            gate_m: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::super::{Theme, WorldKey};
    use super::*;

    #[test]
    fn a_landing_place_is_level_dry_and_reached_above_the_ground() {
        let (mut found, mut moved) = (0, 0);
        for (theme, seed) in [
            (Theme::Alpine, 7),
            (Theme::Ice, 50),
            (Theme::Badlands, 39),
            (Theme::Marsh, 38),
        ] {
            let world = WorldKey {
                theme,
                seed,
                port: true,
                place: None,
            }
            .resolve()
            .unwrap();
            for k in 0..12 {
                let a = f64::from(k) * 2.4;
                let r = 700. + 230. * f64::from(k);
                let from = [r * a.cos(), r * a.sin()];
                let start = world.spot(from).unwrap().height + 40.;
                let Some(haven) = world.haven(from, start, 400.) else {
                    continue;
                };
                found += 1;
                let spot = world.spot(haven.offset_m).unwrap();
                assert_eq!(spot.height, haven.ground_m);
                assert_eq!(spot.water, haven.water);
                assert!(!spot.obstruction);
                if haven.water {
                    continue;
                }
                assert!(spot.tilt_deg <= LEVEL_DEG);
                let Some(gate) = haven.gate_m else {
                    assert_eq!(haven.offset_m, from);
                    continue;
                };
                moved += 1;
                for i in 0..=200 {
                    let t = f64::from(i) / 200.;
                    let at = [0, 1].map(|k| from[k] + (haven.offset_m[k] - from[k]) * t);
                    let height = start + (gate - start) * t;
                    let clear = height - world.spot(at).unwrap().height;
                    assert!(clear > CLEAR_M - 4., "{clear} at {t} of {haven:?}");
                }
            }
        }
        assert!(found > 36 && moved > 8, "{found} {moved}");
    }

    #[test]
    fn the_sea_is_a_landing_place_only_without_dry_ground() {
        let key = |theme, seed| WorldKey {
            theme,
            seed,
            port: false,
            place: None,
        };
        let sea = key(Theme::Ocean, 1).resolve().unwrap();
        let haven = sea.haven([30., -20.], 200., 400.).unwrap();
        assert!(haven.water && haven.gate_m.is_none());
        assert_eq!(haven.offset_m, [30., -20.]);
    }
}
