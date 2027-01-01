//! The nearest ground that can hold a ship, read from the contact ground.
use super::{CELL_M, World};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, rc::Rc};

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

#[derive(Clone, Copy)]
pub(super) struct Spot {
    pub height: f64,
    tilt_deg: f64,
    water: bool,
    pool: bool,
    obstruction: bool,
}

impl World {
    pub(super) fn spot(&self, [east, south]: [f64; 2]) -> Option<Spot> {
        if east.abs().max(south.abs()) >= CELL_M * f64::from(self.key.extent()) {
            return None;
        }
        let up = self.on_planet(Vec3::new(self.planet.definition().radius_m, east, -south));
        let ground = self.support(up, 0.).ok()?;
        Some(Spot {
            height: ground.height,
            tilt_deg: ground.normal.angle(&up).to_degrees(),
            water: ground.water,
            pool: ground.pool_m.is_some(),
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
        clear: f64,
        trees: &Trees,
    ) -> Option<Approach> {
        let low = ground + GATE_M;
        let length = (to[0] - from[0]).hypot(to[1] - from[1]);
        let n = (length / GRAIN_M).ceil().max(1.);
        // Do not climb over a ridge for a place that is just behind it.
        let most = low.max(altitude) + length / 2.;
        let mut gate = low;
        let mut crowns = low;
        for i in 1..=n as u32 {
            let t = f64::from(i) / n;
            let at = [0, 1].map(|k| from[k] + (to[k] - from[k]) * t);
            let margin = clear + (CLEAR_M - clear) * t;
            let over = |height: f64| altitude + (height + margin - altitude) / t;
            // A wall also needs room to the side. Most of the places that are
            // out of reach end here, before the ground is read.
            gate = gate.max(over(self.facilities.roof(at[0], at[1], CLEAR_M, CLEAR_M)));
            // Trees around the start are beside the ship already.
            if !trees.plots.is_empty() && crowns <= most && t * length > ROOM_M {
                crowns = crowns.max(over(trees.top(at, ROOM_M / 2.)));
            }
            if gate > most {
                return None;
            }
            gate = gate.max(over(self.spot(at)?.height));
            if gate > most {
                return None;
            }
        }
        Some(Approach {
            bare: gate,
            open: (crowns <= most).then_some(gate.max(crowns)),
        })
    }
}

/// A fallback on covered ground only needs to clear terrain and walls.
/// Keep both heights so a blocked route can skip the loose rock survey.
struct Approach {
    bare: f64,
    open: Option<f64>,
}

/// A search that goes on from where it was, so that a flight can share it out
/// over its steps. The answer never depends on how it was shared out.
///
/// It finds the nearest place to land for a ship at `from`, or `None` if all
/// ground in reach is too steep. Without an open place, the one with the most
/// room between trees and rocks has to do. Water is second to any dry place.
pub(super) struct Seek {
    world: Rc<World>,
    from: [f64; 2],
    altitude: f64,
    reach: f64,
    trees: Trees,
    below: Option<Spot>,
    /// The next place to try: distance between places, ring and place on it.
    spread: f64,
    r: f64,
    k: u32,
    /// The best place so far that is not open, with its room.
    second: Option<(f64, Haven)>,
}
impl Seek {
    pub fn new(q: Search, trees: Trees) -> Result<Self, String> {
        Ok(Self {
            world: q.world.resolve()?,
            from: q.offset_m,
            altitude: q.altitude_m,
            reach: q.reach_m,
            trees,
            below: None,
            spread: SPREAD,
            r: 0.,
            k: 0,
            second: None,
        })
    }

    /// Tries up to `places` more. `None` if there are places left to try.
    pub fn advance(&mut self, places: u32) -> Option<Option<Haven>> {
        if self.below.is_none() {
            self.below = self.world.spot(self.from);
        }
        let Some(below) = self.below else {
            return Some(None);
        };
        if self.world.land.is_some() {
            for _ in 0..places {
                if self.r > self.reach {
                    // The inner rings are already as dense as the fine
                    // search. Only refine when there is level land in reach.
                    if self.spread == FINE || self.second.is_none() || self.reach <= STEP_M / SPREAD
                    {
                        return Some(self.rest(&below));
                    }
                    (self.spread, self.r, self.k) = (FINE, STEP_M / SPREAD, 0);
                }
                let (r, k) = (self.r, self.k);
                let step = STEP_M.max(self.spread * r);
                let count = (std::f64::consts::TAU * r / step).ceil().max(1.);
                self.k += 1;
                if f64::from(self.k) >= count {
                    // Always include the edge of the promised search disk.
                    self.r = if r < self.reach {
                        (r + step).min(self.reach)
                    } else {
                        r + step
                    };
                    self.k = 0;
                }
                // A half-step offset probes the gaps between coarse spokes.
                let turn = if self.spread == FINE { 0.5 } else { 0. };
                let a = std::f64::consts::TAU * (f64::from(k) + turn) / count;
                let found = self.place(
                    [self.from[0] + r * a.cos(), self.from[1] + r * a.sin()],
                    below.height,
                );
                if found.is_some() {
                    return Some(found);
                }
            }
            return None;
        }
        Some(self.rest(&below))
    }

    /// The place, if it is open. If not, it may still be the best so far.
    fn place(&mut self, offset_m: [f64; 2], below: f64) -> Option<Haven> {
        // The least costly question first.
        let least = self.second.as_ref().map_or(-1., |s| s.0);
        let room = self.trees.room(offset_m);
        if room <= least {
            return None;
        }
        let w = &self.world;
        let spot = w.footing(offset_m)?;
        // Many level sites in a city are behind the same wall. Check
        // reachability before generating rocks for each candidate.
        let route = if offset_m == self.from {
            None
        } else {
            let margin = (self.altitude - below).clamp(0., CLEAR_M);
            Some(w.gate(
                self.from,
                self.altitude,
                offset_m,
                spot.height,
                margin,
                &self.trees,
            )?)
        };
        let room = room.min(w.between(offset_m));
        if room <= least {
            return None;
        }
        let clear = room >= ROOM_M;
        let gate_m = match route {
            None => None,
            Some(path) if clear => Some(path.open?),
            Some(path) => Some(path.bare),
        };
        let found = Haven {
            offset_m,
            ground_m: spot.height,
            water: false,
            gate_m,
        };
        if clear {
            return Some(found);
        }
        self.second = Some((room, found));
        None
    }

    fn rest(&mut self, below: &Spot) -> Option<Haven> {
        if let Some((_, found)) = self.second.take() {
            return Some(found);
        }
        // The waves move on before the ship arrives, so aim at their mean.
        let sea = self.world.sea.as_ref().filter(|_| !below.pool);
        below.water.then_some(Haven {
            offset_m: self.from,
            ground_m: sea.map_or(below.height, |s| s.mean_m),
            water: true,
            gate_m: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::super::{Theme, WorldKey};
    use super::*;

    fn seek(world: &Rc<World>, from: [f64; 2], altitude: f64, list: &[f32]) -> Seek {
        let q = Search {
            world: world.key,
            offset_m: from,
            altitude_m: altitude,
            reach_m: 400.,
        };
        Seek::new(q, Trees::new(list)).unwrap()
    }
    fn haven(world: &Rc<World>, from: [f64; 2], altitude: f64, list: &[f32]) -> Option<Haven> {
        seek(world, from, altitude, list).advance(u32::MAX).unwrap()
    }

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
                globe: false,
                day: 0,
            }
            .resolve()
            .unwrap();
            for k in 0..12 {
                let a = f64::from(k) * 2.4;
                let r = 700. + 230. * f64::from(k);
                let from = [r * a.cos(), r * a.sin()];
                let start = world.spot(from).unwrap().height + 40.;
                let Some(place) = haven(&world, from, start, &[]) else {
                    continue;
                };
                found += 1;
                let spot = world.spot(place.offset_m).unwrap();
                assert_eq!(spot.height, place.ground_m);
                assert_eq!(spot.water, place.water);
                assert!(!spot.obstruction);
                if place.water {
                    continue;
                }
                assert!(spot.tilt_deg <= LEVEL_DEG);
                let Some(gate) = place.gate_m else {
                    assert_eq!(place.offset_m, from);
                    continue;
                };
                moved += 1;
                for i in 0..=200 {
                    let t = f64::from(i) / 200.;
                    let at = [0, 1].map(|k| from[k] + (place.offset_m[k] - from[k]) * t);
                    let height = start + (gate - start) * t;
                    let clear = height - world.spot(at).unwrap().height;
                    assert!(clear > CLEAR_M - 4., "{clear} at {t} of {place:?}");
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
            globe: false,
            day: 0,
        }
        .resolve()
        .unwrap();
        let (mut moved, mut open) = (0, 0);
        for k in 0..12 {
            let a = f64::from(k) * 2.4;
            let r = 700. + 230. * f64::from(k);
            let from = [r * a.cos(), r * a.sin()];
            let start = world.spot(from).unwrap().height + 60.;
            let Some(first) = haven(&world, from, start, &[]) else {
                continue;
            };
            open += u32::from(world.between(first.offset_m) >= ROOM_M);
            // One tree at that place, and a high one on the way to it.
            let [x, z] = first.offset_m;
            let top = first.ground_m + 15.;
            let list = [x as f32 + 5., z as f32, 3., top as f32];
            let next = haven(&world, from, start, &list).unwrap();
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
            let dense = haven(&world, from, start, &list);
            assert!(dense.is_some());
            // The same place comes out, however the search is shared out.
            let mut parts = seek(&world, from, start, &list);
            let shared = std::iter::repeat_with(|| parts.advance(7)).find_map(|v| v);
            assert_eq!(shared, Some(dense));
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
            globe: false,
            day: 0,
        };
        let sea = key(Theme::Ocean, 1).resolve().unwrap();
        let haven = haven(&sea, [30., -20.], 200., &[]).unwrap();
        assert!(haven.water && haven.gate_m.is_none());
        assert_eq!(haven.offset_m, [30., -20.]);
    }
}
