//! Optional deterministic surface tiles and local, instantaneous signal observations.
//! `delay` adds light time and `link` estimates radio links. Both are opt-in.
//! Generator seeds and global entity keys stay in the authority.
use gravity_runtime::Id;
use nalgebra::Vector3;
use noise::{NoiseFn, Perlin};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

pub const SIDE: usize = 17;
pub const GENERATOR: u32 = 1;
pub mod delay;
pub mod link;
pub mod sensing;

/// Each lattice vertex belongs to exactly one tile, including negatives, shared
/// corners and the low outer edge. Meshes may sample a neighbor's boundary, but
/// border objects may only be instantiated by this owner.
pub fn vertex_owner(tile: (i32, i32), local: (usize, usize)) -> Result<(i32, i32), String> {
    if tile.0.unsigned_abs() > 1_000_000
        || tile.1.unsigned_abs() > 1_000_000
        || local.0 >= SIDE
        || local.1 >= SIDE
    {
        return Err("vertex outside datum".into());
    }
    let low = |k: i32, i: usize| if i == 0 && k > -1_000_000 { k - 1 } else { k };
    Ok((low(tile.0, local.0), low(tile.1, local.1)))
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Region {
    pub version: u32,
    pub x: i32,
    pub y: i32,
    pub heights_mm: Vec<i32>,
}
/// One metre spacing. The smaller tile key owns shared vertices on its high edge.
pub fn generate(seed: u64, x: i32, y: i32) -> Result<Region, String> {
    if x.unsigned_abs() > 1_000_000 || y.unsigned_abs() > 1_000_000 {
        return Err("region outside datum".into());
    }
    let field = Perlin::new(seed as u32 ^ ((seed >> 32) as u32).rotate_left(13));
    let mut heights_mm = Vec::with_capacity(SIDE * SIDE);
    for j in 0..SIDE {
        for i in 0..SIDE {
            let u = (x * 16 + i as i32) as f64 / 27.;
            let v = (y * 16 + j as i32) as f64 / 27.;
            heights_mm.push((field.get([u, v, 0.125]) * 3200.).round() as i32);
        }
    }
    Ok(Region {
        version: GENERATOR,
        x,
        y,
        heights_mm,
    })
}

#[derive(Default)]
pub struct Atlas {
    accepted: BTreeMap<(i32, i32), Region>,
    visible: BTreeSet<(i32, i32)>,
}
impl Atlas {
    pub fn load(&mut self, seed: u64, key: (i32, i32)) -> Result<&Region, String> {
        if let std::collections::btree_map::Entry::Vacant(e) = self.accepted.entry(key) {
            e.insert(generate(seed, key.0, key.1)?);
        }
        self.visible.insert(key);
        Ok(&self.accepted[&key])
    }
    pub fn unload(&mut self, key: (i32, i32)) {
        self.visible.remove(&key);
    }
    pub fn physical(&self, key: (i32, i32)) -> Option<&Region> {
        self.accepted.get(&key)
    }
}

/// A dormant stock may be sampled through the next declared event only.
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Dormant {
    #[serde(with = "gravity_runtime::instant")]
    pub epoch: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub valid_until: i64,
    pub units: i64,
    pub per_second: i64,
}
impl Dormant {
    pub fn sample(self, at: i64) -> Result<(i64, i64), String> {
        if !(self.epoch..=self.valid_until).contains(&at) || self.units < 0 {
            return Err("unresolved boundary".into());
        }
        let amount = (at as i128 - self.epoch as i128)
            .checked_mul(self.per_second as i128)
            .and_then(|x| x.checked_add(self.units as i128 * 1_000_000))
            .ok_or("amount overflow")?;
        if amount < 0 {
            return Err("depletion before horizon".into());
        }
        Ok((
            (amount / 1_000_000)
                .try_into()
                .map_err(|_| "amount overflow")?,
            (amount % 1_000_000) as i64,
        ))
    }
}
pub type V = Vector3<f64>;
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Signal {
    pub entity: Id,
    pub position_m: V,
    pub watts: f64,
    pub channel: u16,
}
/// A solid sphere. Any finite centre is valid, however far away. The radius is
/// limited to 0 through 1e16 m, and a value outside that fails every view.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Occluder {
    pub center_m: V,
    pub radius_m: f64,
}
impl Occluder {
    /// Whether it blocks the straight line between two points.
    pub fn hides(&self, from: V, to: V) -> bool {
        let ray = to - from;
        let delta = self.center_m - from;
        let f = if ray.norm() > 0. {
            (delta.dot(&ray) / ray.norm_squared()).clamp(0., 1.)
        } else {
            0.
        };
        // Range and radius are at most 1e16 m, so a body whose arithmetic
        // overflows is too far to block. Infinity and NaN both compare false.
        (delta - ray * f).norm() <= self.radius_m
    }
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Receiver {
    pub observer: Id,
    pub position_m: V,
    pub channel: u16,
    pub threshold_w_m2: f64,
    pub max_m: f64,
    pub scope: BTreeMap<Id, Id>,
    pub validity_us: i64,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Detection {
    pub handle: Id,
    pub distance_m: f64,
    pub flux_w_m2: f64,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct View {
    pub observer: Id,
    pub revision: Id,
    #[serde(with = "gravity_runtime::instant")]
    pub at: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub expires: i64,
    pub hits: Vec<Detection>,
    pub truncated: bool,
}
impl Receiver {
    pub fn project(
        &self,
        at: i64,
        revision: Id,
        sources: &[Signal],
        blocking: &[Occluder],
        cap: usize,
    ) -> Result<View, String> {
        if !self.position_m.iter().all(|n| n.abs() < 1e16)
            || !self.threshold_w_m2.is_finite()
            || self.threshold_w_m2 < 0.
            || !(0.0..=1e16).contains(&self.max_m)
            || self.validity_us <= 0
            || !(1..=1024).contains(&cap)
            || blocking.len() > 256
            || sources.len() > 65536
            || self.scope.len() > 65536
            || self.scope.values().collect::<BTreeSet<_>>().len() != self.scope.len()
            || blocking.iter().any(|s| {
                !s.center_m.iter().all(|n| n.is_finite()) || !(0.0..=1e16).contains(&s.radius_m)
            })
        {
            return Err("invalid observation bounds".into());
        }
        let mut hits = vec![];
        let mut seen = BTreeSet::new();
        for source in sources {
            let Some(&handle) = self.scope.get(&source.entity) else {
                continue;
            };
            if source.channel != self.channel {
                continue;
            }
            // Any finite position is valid. Distance only decides visibility, so a
            // remote source cannot fail the view and reveal that it exists.
            if !seen.insert(handle)
                || !source.position_m.iter().all(|n| n.is_finite())
                || !source.watts.is_finite()
                || source.watts < 0.
            {
                return Err("invalid source".into());
            }
            let ray = source.position_m - self.position_m;
            let distance_m = ray.norm();
            if distance_m > self.max_m {
                continue;
            }
            let flux_w_m2 =
                source.watts / (std::f64::consts::TAU * 2. * distance_m.max(1.).powi(2));
            if flux_w_m2 < self.threshold_w_m2 {
                continue;
            }
            let blocked = |b: &Occluder| b.hides(self.position_m, source.position_m);
            if blocking.iter().any(blocked) {
                continue;
            }
            hits.push(Detection {
                handle,
                distance_m,
                flux_w_m2,
            });
        }
        hits.sort_by(|a, b| {
            a.distance_m
                .total_cmp(&b.distance_m)
                .then(a.handle.cmp(&b.handle))
        });
        let truncated = hits.len() > cap;
        hits.truncate(cap);
        Ok(View {
            observer: self.observer,
            revision,
            at,
            expires: at.checked_add(self.validity_us).ok_or("expiry overflow")?,
            hits,
            truncated,
        })
    }
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Track {
    pub observer: Id,
    pub revision: Id,
    pub handle: Id,
}
impl View {
    /// Both manual and autonomous requests use the same observer-scoped handles.
    pub fn admit(&self, intent: Track, now: i64) -> bool {
        (self.at..self.expires).contains(&now)
            && self.observer == intent.observer
            && self.revision == intent.revision
            && self.hits.iter().any(|h| h.handle == intent.handle)
    }
    pub fn decide(&self, budget: usize) -> Option<Track> {
        if budget < self.hits.len() {
            return None;
        }
        let hit = self
            .hits
            .iter()
            .max_by(|a, b| a.flux_w_m2.total_cmp(&b.flux_w_m2))?;
        Some(Track {
            observer: self.observer,
            revision: self.revision,
            handle: hit.handle,
        })
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn boundaries_match_and_visibility_never_mutates_terrain() {
        let mut map = Atlas::default();
        let a = map.load(17, (-1, 3)).unwrap().clone();
        map.unload((-1, 3));
        let b = map.load(17, (0, 3)).unwrap();
        for y in 0..SIDE {
            assert_eq!(a.heights_mm[y * SIDE + 16], b.heights_mm[y * SIDE])
        }
        assert_eq!(Some(&a), map.physical((-1, 3)));
        assert_eq!(&a, map.load(18, (-1, 3)).unwrap());
        assert_ne!(a, generate(18, -1, 3).unwrap());
        let stock = Dormant {
            epoch: 0,
            valid_until: 1_500_001,
            units: 8,
            per_second: 3,
        };
        assert_eq!(stock.sample(1_500_001).unwrap(), (12, 500003));
        assert!(stock.sample(1_500_002).is_err());
    }
    #[test]
    fn hidden_changes_do_not_affect_observer_or_autonomous_actions() {
        let receiver = Receiver {
            observer: Id(8),
            scope: BTreeMap::from([(Id(10), Id(3)), (Id(20), Id(4))]),
            position_m: V::zeros(),
            channel: 1,
            threshold_w_m2: 0.001,
            max_m: 80.,
            validity_us: 50,
        };
        let emitter = |id, x| Signal {
            entity: Id(id),
            channel: 1,
            watts: 100.,
            position_m: V::new(x, 0., 0.),
        };
        let blocker = Occluder {
            center_m: V::new(20., 0., 0.),
            radius_m: 2.,
        };
        let sources = [emitter(10, 40.), emitter(20, -5.)];
        let a = receiver
            .project(0, Id(1), &sources, &[blocker], 10)
            .unwrap();
        let b = receiver
            .project(0, Id(1), &[emitter(20, -5.), emitter(30, 1.)], &[], 10)
            .unwrap();
        assert_eq!(a, b);
        assert!(
            receiver
                .project(0, Id(1), &sources, &[], 1)
                .unwrap()
                .truncated
        );
        let restored: View = serde_json::from_slice(&serde_json::to_vec(&a).unwrap()).unwrap();
        assert_eq!(a.decide(0), None);
        let intent = restored.decide(1).unwrap();
        assert_eq!(Some(intent), a.decide(1));
        assert!(a.admit(intent, 49));
        assert!(!a.admit(intent, 50));
        assert!(!a.admit(
            Track {
                handle: Id(3),
                ..intent
            },
            20
        ));
    }
}
