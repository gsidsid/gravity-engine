//! The nearest ground that can hold a ship, read from the contact ground.
use super::{CELL_M, HALF, World};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Between the places that the search tries: never closer than this, and a
/// fixed share of the distance further out, so that a long search stays short.
const STEP_M: f64 = 4.;
const SPREAD: f64 = 0.06;
/// The share once only covered ground was found, to find small clearings.
const FINE: f64 = 0.02;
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

/// Half the length of the largest ship, with a margin.
const ROOM_M: f64 = 12.;
/// Rocks at least this wide do not fit under a hull, so all of it stays clear
/// of them. The feet stay clear of the smaller ones.
const BLOCK_M: f64 = 1.5;
const STONE_M: f64 = 0.5;
/// Side of the squares that trees are looked up by.
const PLOT_M: f64 = 32.;

/// Trees around the ship: east, south, radius of the crown and height of the
/// top above sea level.
#[derive(Default)]
pub(super) struct Trees {
    plots: HashMap<[i32; 2], Vec<[f64; 4]>>,
    widest: f64,
}
impl Trees {
    pub fn new(list: &[f32]) -> Self {
        let mut out = Self::default();
        for tree in list.as_chunks::<4>().0 {
            let tree = tree.map(f64::from);
            out.widest = out.widest.max(tree[2]);
            out.plots
                .entry(Self::plot(tree[0], tree[1]))
                .or_default()
                .push(tree);
        }
        out
    }
    fn plot(x: f64, z: f64) -> [i32; 2] {
        [x, z].map(|v| (v / PLOT_M).floor() as i32)
    }
    /// The trees whose crowns are within `gap` of a place, each with its own gap.
    fn near(&self, [x, z]: [f64; 2], gap: f64) -> impl Iterator<Item = (f64, &[f64; 4])> {
        let far = self.widest + gap;
        let [a, b] = Self::plot(x - far, z - far);
        let [c, d] = Self::plot(x + far, z + far);
        (b..=d)
            .flat_map(move |j| (a..=c).map(move |i| [i, j]))
            .filter_map(|plot| self.plots.get(&plot))
            .flatten()
            .map(move |t| ((t[0] - x).hypot(t[1] - z) - t[2], t))
            .filter(move |(away, _)| *away < gap)
    }
    /// Top of the highest tree whose crown is within `gap` of a place.
    fn top(&self, at: [f64; 2], gap: f64) -> f64 {
        let tops = self.near(at, gap).map(|(_, t)| t[3]);
        tops.fold(f64::NEG_INFINITY, f64::max)
    }
    /// Free ground around a place, up to the room that a ship wants.
    fn room(&self, at: [f64; 2]) -> f64 {
        let gaps = self.near(at, ROOM_M).map(|(away, _)| away);
        gaps.fold(ROOM_M, f64::min).max(0.)
    }
}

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

    /// Free ground between loose rocks, up to the room that a ship wants. Feet
    /// need less of it than the hull, and small rocks only bother the feet.
    fn between(&self, at: [f64; 2]) -> f64 {
        let free = |reach, least| {
            let rocks = super::stones::boulders(self, at, reach, least).unwrap_or_default();
            let gaps = rocks
                .iter()
                .map(|r| (r[0] - at[0]).hypot(r[1] - at[1]) - r[2]);
            ROOM_M / reach * gaps.fold(reach, f64::min).max(0.)
        };
        free(FOOTING_M[1], STONE_M).min(free(ROOM_M, BLOCK_M))
    }

    /// Lowest gate over `to` that a straight flight from `from` reaches clear
    /// of the ground, if there is one.
    fn gate(
        &self,
        from: [f64; 2],
        altitude: f64,
        to: [f64; 2],
        ground: f64,
        trees: &Trees,
    ) -> Option<f64> {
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
            // Trees around the start are beside the ship already.
            if t * length > ROOM_M {
                gate = gate.max(over(trees.top(at, ROOM_M / 2.)));
            }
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
    /// in reach is too steep. Without an open place, the one with the most room
    /// between trees and rocks has to do. Water is second to any dry place.
    pub(super) fn haven(
        &self,
        from: [f64; 2],
        altitude: f64,
        reach: f64,
        trees: &Trees,
    ) -> Option<Haven> {
        let below = self.spot(from)?;
        let mut second: Option<(f64, Haven)> = None;
        for spread in [SPREAD, FINE] {
            // The finer search only looks for a clearing, where there is level
            // ground at all.
            if self.land.is_none() || spread == FINE && second.is_none() {
                break;
            }
            let mut r = 0.;
            while r <= reach {
                let step = STEP_M.max(spread * r);
                let count = (std::f64::consts::TAU * r / step).ceil().max(1.);
                for k in 0..count as u32 {
                    let a = std::f64::consts::TAU * f64::from(k) / count;
                    let offset_m = [from[0] + r * a.cos(), from[1] + r * a.sin()];
                    // The least costly question first.
                    let least = second.as_ref().map_or(-1., |s| s.0);
                    let room = trees.room(offset_m);
                    if room <= least {
                        continue;
                    }
                    let Some(spot) = self.footing(offset_m) else {
                        continue;
                    };
                    let room = room.min(self.between(offset_m));
                    if room <= least {
                        continue;
                    }
                    let clear = room >= ROOM_M;
                    let none = Trees::default();
                    let above = if clear { trees } else { &none };
                    let gate_m = self.gate(from, altitude, offset_m, spot.height, above);
                    if r > 0. && gate_m.is_none() {
                        continue;
                    }
                    let found = Haven {
                        offset_m,
                        ground_m: spot.height,
                        water: false,
                        gate_m: gate_m.filter(|_| r > 0.),
                    };
                    if clear {
                        return Some(found);
                    }
                    second = Some((room, found));
                }
                r += step;
            }
        }
        if let Some((_, found)) = second {
            return Some(found);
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
                town: false,
                place: None,
            }
            .resolve()
            .unwrap();
            for k in 0..12 {
                let a = f64::from(k) * 2.4;
                let r = 700. + 230. * f64::from(k);
                let from = [r * a.cos(), r * a.sin()];
                let start = world.spot(from).unwrap().height + 40.;
                let Some(haven) = world.haven(from, start, 400., &Trees::default()) else {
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
    fn a_landing_place_is_clear_of_trees_and_rocks() {
        let world = WorldKey {
            theme: Theme::Alpine,
            seed: 7,
            port: true,
            town: false,
            place: None,
        }
        .resolve()
        .unwrap();
        let bare = Trees::default();
        let (mut moved, mut open) = (0, 0);
        for k in 0..12 {
            let a = f64::from(k) * 2.4;
            let r = 700. + 230. * f64::from(k);
            let from = [r * a.cos(), r * a.sin()];
            let start = world.spot(from).unwrap().height + 60.;
            let Some(first) = world.haven(from, start, 400., &bare) else {
                continue;
            };
            open += u32::from(world.between(first.offset_m) >= ROOM_M);
            // One tree at that place, and a high one on the way to it.
            let [x, z] = first.offset_m;
            let top = first.ground_m + 15.;
            let list = [x as f32 + 5., z as f32, 3., top as f32];
            let trees = Trees::new(&list);
            let next = world.haven(from, start, 400., &trees).unwrap();
            let gap = (next.offset_m[0] - x - 5.).hypot(next.offset_m[1] - z) - 3.;
            assert!(gap >= ROOM_M - 1e-3, "{gap}");
            assert!(world.spot(next.offset_m).unwrap().tilt_deg <= LEVEL_DEG);
            moved += 1;
            // A forest without a clearing still has a place to land.
            let list: Vec<f32> = (0..10_000)
                .flat_map(|i| {
                    let at = |i: i32| f64::from(i - 50) * 10.;
                    let [x, z] = [from[0] + at(i % 100), from[1] + at(i / 100)];
                    [x as f32, z as f32, 3., 5000.]
                })
                .collect();
            let dense = world.haven(from, start, 400., &Trees::new(&list));
            assert!(dense.is_some());
        }
        assert!(moved > 6 && open == moved, "{open} of {moved}");
    }

    #[test]
    fn the_sea_is_a_landing_place_only_without_dry_ground() {
        let key = |theme, seed| WorldKey {
            theme,
            seed,
            port: false,
            town: false,
            place: None,
        };
        let sea = key(Theme::Ocean, 1).resolve().unwrap();
        let haven = sea
            .haven([30., -20.], 200., 400., &Trees::default())
            .unwrap();
        assert!(haven.water && haven.gate_m.is_none());
        assert_eq!(haven.offset_m, [30., -20.]);
    }
}
