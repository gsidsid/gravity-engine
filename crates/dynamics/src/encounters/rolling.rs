//! Staggered swept R-tree. The tree is a rebuildable cache. Motion anchors,
//! conservative validity, deadlines and pair brackets are continuation state.
//! On uncertainty, refuse to release the next frontier.
use super::{Reason, Track, guard};
use rstar::{
    RTree, RTreeObject,
    primitives::{GeomWithData, Rectangle},
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

type Entry = GeomWithData<Rectangle<[f64; 3]>, u64>;
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
struct Segment {
    track: Track,
    from: i64,
    until: i64,
}
impl Segment {
    fn at(&self, at: i64) -> Result<Track, String> {
        if !(self.from..=self.until).contains(&at) {
            return Err("unprotected sample".into());
        }
        if at == self.from {
            return Ok(self.track);
        }
        Ok(Track {
            start: self.track.at((at - self.from) as f64 / 1e6)?,
            ..self.track
        })
    }
    fn envelope(&self) -> Result<Entry, String> {
        let dt = (self.until - self.from) as f64 / 1e6;
        let a = self.track.start.r_m;
        let b = self.track.at(dt)?.r_m;
        let radius = self.track.extent_m
            + self.track.error_m
            + self.track.acceleration_bound()? * dt * dt / 8.
            + 128. * f64::EPSILON * (a.norm() + b.norm() + self.track.extent_m);
        if !(a.norm() + b.norm() + radius).is_finite() {
            return Err("invalid swept volume".into());
        }
        Ok(GeomWithData::new(
            Rectangle::from_corners(
                a.inf(&b).add_scalar(-radius).into(),
                a.sup(&b).add_scalar(radius).into(),
            ),
            self.track.id,
        ))
    }
}
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug, Serialize, Deserialize)]
pub struct Wake {
    pub from_us: i64,
    pub until_us: i64,
    pub sources: [(u64, u64); 2],
}
#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Work {
    pub renewed: usize,
    pub comparisons: usize,
    pub refinements: usize,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct RollingIndex {
    now: i64,
    lead_us: i64,
    refresh_us: i64,
    valid: bool,
    segments: BTreeMap<u64, Segment>,
    deadlines: BTreeSet<(i64, u64)>,
    wakes: BTreeSet<Wake>,
    #[serde(skip)]
    tree: Option<RTree<Entry>>,
}
impl RollingIndex {
    pub fn new(
        at: i64,
        lead_us: i64,
        refresh_us: i64,
        tracks: &[Track],
        budget: usize,
    ) -> Result<Self, String> {
        if !(1..=30_000_000).contains(&lead_us)
            || !(1..=60_000_000).contains(&refresh_us)
            || tracks.len() > 10_000
        {
            return Err("invalid lead, refresh or population".into());
        }
        let mut index = Self {
            now: at,
            lead_us,
            refresh_us,
            valid: false,
            segments: Default::default(),
            deadlines: Default::default(),
            wakes: Default::default(),
            tree: Some(RTree::new()),
        };
        let mut sorted = tracks.to_vec();
        sorted.sort_by_key(|t| t.id);
        let mut work = Work::default();
        let mut budget = budget;
        for (i, track) in sorted.into_iter().enumerate() {
            let refresh = (i as i64 * refresh_us / tracks.len() as i64) + 1;
            index.insert(track, refresh, &mut work, &mut budget)?;
        }
        index.valid = true;
        Ok(index)
    }
    pub fn population(&self) -> usize {
        self.segments.len()
    }
    pub fn anchor_us(&self) -> i64 {
        self.now
    }
    pub fn track(&self, id: u64, at: i64) -> Result<Track, String> {
        self.check()?;
        self.segments.get(&id).ok_or("unknown track")?.at(at)
    }
    fn check(&self) -> Result<(), String> {
        if !self.valid {
            return Err("discard incomplete sweep".into());
        }
        Ok(())
    }
    /// Earliest refresh or possible contact. An order may always stop earlier.
    pub fn limit(&self, upper: i64) -> Result<i64, String> {
        self.check()?;
        if upper < self.now {
            return Err("retroactive protection".into());
        }
        Ok(self
            .deadlines
            .first()
            .map_or(upper, |(t, _)| upper.min(*t))
            .min(self.wakes.first().map_or(upper, |w| w.from_us)))
    }
    /// Return the connected simultaneous groups. These are activation candidates,
    /// never evidence for awarding a collision impulse.
    pub fn groups(&self, at: i64) -> Result<Vec<Vec<u64>>, String> {
        self.check()?;
        let mut graph = petgraph::graphmap::UnGraphMap::<u64, ()>::new();
        for w in self.wakes.iter().take_while(|w| w.from_us <= at) {
            graph.add_edge(w.sources[0].0, w.sources[1].0, ());
        }
        let mut groups = petgraph::algo::kosaraju_scc(&graph);
        for ids in &mut groups {
            ids.sort_unstable()
        }
        groups.sort_unstable();
        Ok(groups)
    }
    pub fn first(&self) -> Result<Option<Wake>, String> {
        self.check()?;
        Ok(self.wakes.first().copied())
    }
    fn cache(&mut self) -> Result<&mut RTree<Entry>, String> {
        if self.tree.is_none() {
            let entries = self
                .segments
                .values()
                .map(Segment::envelope)
                .collect::<Result<Vec<_>, _>>()?;
            self.tree = Some(RTree::bulk_load(entries));
        }
        Ok(self.tree.as_mut().unwrap())
    }
    fn insert(
        &mut self,
        track: Track,
        refresh: i64,
        work: &mut Work,
        budget: &mut usize,
    ) -> Result<(), String> {
        if self.segments.contains_key(&track.id) || self.segments.len() >= 10_000 {
            return Err("duplicate or excess track".into());
        }
        let deadline = self.now.checked_add(refresh).ok_or("deadline overflow")?;
        let until = deadline
            .checked_add(self.lead_us)
            .ok_or("horizon overflow")?;
        let s = Segment {
            track,
            from: self.now,
            until,
        };
        let entry = s.envelope()?;
        let mut ids = vec![];
        for other in self
            .cache()?
            .locate_in_envelope_intersecting(&entry.envelope())
        {
            *budget = budget.checked_sub(1).ok_or("sweep density budget")?;
            ids.push(other.data);
        }
        ids.sort_unstable();
        work.comparisons += ids.len();
        for id in ids {
            let other = self.segments[&id];
            let horizon = until.min(other.until);
            let seconds = (horizon - self.now) as f64 / 1e6;
            let earlier = other.at(self.now)?;
            let before = *budget;
            if let Some(hit) = guard(&track, &earlier, seconds, budget)? {
                if hit.reason == Reason::Budget {
                    return Err("sweep refinement budget".into());
                }
                let lo = (hit.from_s * 1e6).floor() as i64;
                let hi = (hit.until_s * 1e6).ceil() as i64;
                self.wakes.insert(Wake {
                    from_us: self.now + lo,
                    until_us: self.now + hi,
                    sources: hit.sources,
                });
            }
            work.refinements += before - *budget;
        }
        self.cache()?.insert(entry);
        self.segments.insert(track.id, s);
        self.deadlines.insert((deadline, track.id));
        work.renewed += 1;
        Ok(())
    }

    /// Run on a candidate. Revisions must increase on replacement. A newly
    /// introduced entrant participates immediately, even between regular refreshes.
    /// Renew a little early to batch deadlines at the caller's outer cadence.
    pub fn refresh(
        &mut self,
        at: i64,
        prefetch_us: i64,
        replacements: &[Track],
        retired: &[u64],
        mut budget: usize,
    ) -> Result<Work, String> {
        self.check()?;
        if at < self.now
            || !(0..self.refresh_us).contains(&prefetch_us)
            || self
                .deadlines
                .first()
                .is_some_and(|(t, _)| at > *t + self.lead_us)
            || self.wakes.first().is_some_and(|w| at > w.from_us)
        {
            return Err("unprotected interval or skipped interaction".into());
        }
        let mut dirty = BTreeSet::new();
        let mut add = BTreeMap::new();
        for track in replacements {
            if !dirty.insert(track.id)
                || self
                    .segments
                    .get(&track.id)
                    .is_some_and(|s| s.track.revision >= track.revision)
            {
                return Err("stale or duplicate replacement".into());
            }
            add.insert(track.id, *track);
        }
        for &id in retired {
            if !dirty.insert(id) || !self.segments.contains_key(&id) {
                return Err("unknown or duplicate retirement".into());
            }
        }
        if self
            .wakes
            .iter()
            .take_while(|w| w.from_us <= at)
            .any(|w| w.sources.iter().all(|(id, _)| !dirty.contains(id)))
        {
            return Err("unresolved encounter".into());
        }
        let through = at.checked_add(prefetch_us).ok_or("refresh overflow")?;
        for &(_, id) in self.deadlines.range(..=(through, u64::MAX)) {
            if dirty.insert(id) {
                add.insert(id, self.segments[&id].at(at)?);
            }
        }
        if dirty.len() > budget {
            return Err("replacement budget".into());
        }
        self.valid = false;
        self.now = at;
        budget -= dirty.len();
        if !dirty.is_empty() {
            self.cache()?;
            for id in &dirty {
                if let Some(old) = self.segments.remove(id) {
                    self.cache()?
                        .remove(&old.envelope()?)
                        .ok_or("stale spatial tree")?;
                    self.deadlines.remove(&(old.until - self.lead_us, *id));
                }
            }
            self.wakes
                .retain(|w| w.sources.iter().all(|(id, _)| !dirty.contains(id)));
        }
        let mut work = Work::default();
        for (_, track) in add {
            self.insert(track, self.refresh_us, &mut work, &mut budget)?;
        }
        self.valid = true;
        Ok(work)
    }
    /// Query transient sweeps against all protected trajectories, without
    /// inserting the transient in this persistent population.
    pub fn probe(
        &mut self,
        track: Track,
        until: i64,
        mut budget: usize,
    ) -> Result<Vec<Wake>, String> {
        self.check()?;
        if until < self.now
            || self
                .deadlines
                .first()
                .is_some_and(|(t, _)| until > *t + self.lead_us)
            || self.segments.contains_key(&track.id)
        {
            return Err("unprotected query".into());
        }
        let s = Segment {
            track,
            from: self.now,
            until,
        };
        let envelope = s.envelope()?.envelope();
        let mut ids = vec![];
        for e in self.cache()?.locate_in_envelope_intersecting(&envelope) {
            budget = budget.checked_sub(1).ok_or("transient budget")?;
            ids.push(e.data);
        }
        ids.sort_unstable();
        let mut hits = vec![];
        for id in ids {
            let target = self.segments[&id].at(self.now)?;
            if let Some(hit) = guard(
                &track,
                &target,
                (until - self.now) as f64 / 1e6,
                &mut budget,
            )? {
                if hit.reason == Reason::Budget {
                    return Err("transient refinement budget".into());
                }
                hits.push(Wake {
                    from_us: self.now + (hit.from_s * 1e6).floor() as i64,
                    until_us: self.now + (hit.until_s * 1e6).ceil() as i64,
                    sources: hit.sources,
                });
            }
        }
        hits.sort_unstable();
        Ok(hits)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        Body, Vec3,
        encounters::{Path, earliest},
    };
    const T: i64 = 9_007_199_254_740_993;
    fn line(id: u64, p: Vec3, v: Vec3) -> Track {
        Track {
            id,
            revision: 1,
            start: Body {
                mass_kg: 1.,
                r_m: p,
                v_m_s: v,
            },
            path: Path::Line,
            extent_m: 1.,
            error_m: 0.,
        }
    }
    #[test]
    fn simultaneous_group_recomputes_every_changed_neighbor() {
        let a = line(1, -Vec3::x() * 12., Vec3::x() * 100.);
        let b = line(2, Vec3::zeros(), Vec3::zeros());
        let c = line(3, Vec3::x() * 12., -Vec3::x() * 100.);
        let mut ix = RollingIndex::new(T, 500_000, 500_000, &[c, a, b], 1000).unwrap();
        let first = ix.first().unwrap().unwrap();
        assert!((first.from_us - T - 100_000).abs() <= 2);
        assert_eq!(ix.groups(T + 100_000).unwrap(), [vec![1, 2, 3]]);
        assert!(ix.refresh(T + 110_000, 0, &[], &[], 2000).is_err());
        assert!(ix.refresh(T + 2_000, 0, &[b], &[], 2000).is_err());
        let mut altered = b;
        altered.revision += 1;
        altered.start.v_m_s = Vec3::y() * 1_000.;
        ix.refresh(T + 20_000, 0, &[altered], &[], 2000).unwrap();
        assert_eq!(ix.first().unwrap().unwrap().sources, [(1, 1), (3, 1)]);
        let encoded = bincode::serialize(&ix).unwrap();
        let mut restored: RollingIndex = bincode::deserialize(&encoded).unwrap();
        for index in [&mut ix, &mut restored] {
            index.refresh(T + 30_000, 0, &[], &[1], 2000).unwrap();
            assert!(index.first().unwrap().is_none());
            assert!(
                index
                    .probe(line(5, Vec3::zeros(), Vec3::zeros()), T + 250_000, 1000)
                    .unwrap()
                    .len()
                    == 1
            );
        }
        assert_eq!(
            bincode::serialize(&ix).unwrap(),
            bincode::serialize(&restored).unwrap()
        );
    }
    #[test]
    fn compare_after_every_insertion_with_all_pairs() {
        let mut seed = 17u64;
        let mut random = || {
            seed = (seed * 48271) % 2147483647;
            seed as f64 / 2147483647.
        };
        for trial in 0..64 {
            let mut tracks = vec![];
            for id in 1..=16 {
                let speed = Vec3::new(random() - 0.5, random() - 0.5, random() - 0.5) * 50_000.;
                let p = -speed * (0.01 + 0.18 * random()) + Vec3::x() * random() * 100.;
                tracks.push(line(id, p, speed))
            }
            let mut ix = RollingIndex::new(T, 250_000, 1_000_000, &tracks, 100_000).unwrap();
            for i in 0..6 {
                let moving = Vec3::x() * 10_000.;
                let new = line(100 + i, Vec3::new(-1500., i as f64 * 10., 200.), moving);
                let target = line(
                    200 + i,
                    Vec3::new(
                        0.,
                        i as f64 * 10. + if trial % 2 == 0 { 2. } else { 1. },
                        200.,
                    ),
                    Vec3::zeros(),
                );
                ix.refresh(T, 0, &[new, target], &[], 100_000).unwrap();
                tracks.extend([new, target]);
                let exact = earliest(&tracks, 0.25, 100_000).unwrap();
                let first = ix.first().unwrap().unwrap();
                assert!(
                    (first.from_us - T - (exact[0].from_s * 1e6) as i64).abs() <= 2,
                    "trial {trial}"
                );
            }
        }
    }
    #[test]
    fn rolling_protection_stays_bounded_and_halts_on_exhaustion() {
        let tracks: Vec<_> = (0..120)
            .map(|i| line(i, Vec3::x() * i as f64 * 10., Vec3::y() * 100.))
            .collect();
        let mut index = RollingIndex::new(T, 100_000, 1_000_000, &tracks, 2000).unwrap();
        let mut count = 0;
        for i in 1..=600 {
            let t = T + i * 1_000_000 / 60;
            let w = index.refresh(t, 16667, &[], &[], 2000).unwrap();
            count += w.renewed;
            assert!(w.renewed <= 5);
            assert!(index.limit(t + 100_000).unwrap() >= t);
            assert_eq!(index.population(), 120);
            let p = index.track(5, t).unwrap().start.r_m;
            assert!((p.y - 100. * (t - T) as f64 / 1e6).abs() < 1e-8);
        }
        assert!((1200..=1230).contains(&count));
        let replacement = Track {
            revision: 2,
            ..line(2, Vec3::new(-1., 1000., 0.), Vec3::x() * 5000.)
        };
        assert!(
            index
                .refresh(T + 10_000_000, 0, &[replacement], &[], 1)
                .is_err()
        );
        assert!(index.limit(T + 10_000_001).is_err());
    }
}
