//! Immutable rolling horizon. Rebuild before publishing any changed input or changed frontier.
//! We retain the stable candidate pairs, not tree nodes or authority state, after a sweep.
use super::{Candidate, Track, guard, reduce};
use rstar::{
    RTree, RTreeObject,
    primitives::{GeomWithData, Rectangle},
};
use std::collections::BTreeSet;

type Entry = GeomWithData<Rectangle<[f64; 3]>, usize>;

pub struct SweepIndex {
    seconds: f64,
    tracks: Vec<Track>,
    pairs: BTreeSet<(usize, usize)>,
}

impl SweepIndex {
    pub fn build(tracks: &[Track], seconds: f64, buckets: usize) -> Result<Self, String> {
        if !(0.0..=604800.).contains(&seconds)
            || !(1..=64).contains(&buckets)
            || tracks.len() > 10000
            || tracks.len() * buckets > 65536
        {
            return Err("invalid sweep horizon or work limit".into());
        }
        let mut tracks = tracks.to_vec();
        tracks.sort_by_key(|t| t.id);
        if tracks.windows(2).any(|w| w[0].id == w[1].id) {
            return Err("duplicate trajectory".into());
        }
        let accelerations: Vec<_> = tracks
            .iter()
            .map(Track::acceleration_bound)
            .collect::<Result<_, _>>()?;
        let mut start: Vec<_> = tracks.iter().map(|t| t.start.r_m).collect();
        let mut pairs = BTreeSet::new();
        let mut visits = 0;
        let mut from = 0.;
        for k in 1..=buckets {
            let to = seconds * (k as f64 / buckets as f64);
            let mut boxes = Vec::<Entry>::with_capacity(tracks.len());
            for (i, track) in tracks.iter().enumerate() {
                let a = start[i];
                let b = track.at(to)?.r_m;
                let roundoff = 128. * f64::EPSILON * (a.norm() + b.norm() + track.extent_m);
                let pad = track.extent_m
                    + track.error_m
                    + accelerations[i] * (to - from).powi(2) / 8.
                    + roundoff;
                if !(a.norm() + b.norm() + pad).is_finite() {
                    return Err("unbounded sweep".into());
                }
                let lo = a.inf(&b).add_scalar(-pad);
                let hi = a.sup(&b).add_scalar(pad);
                boxes.push(GeomWithData::new(
                    Rectangle::from_corners(lo.into(), hi.into()),
                    i,
                ));
                start[i] = b;
            }
            let tree = RTree::bulk_load(boxes);
            for item in &tree {
                for other in tree.locate_in_envelope_intersecting(&item.envelope()) {
                    visits += 1;
                    if visits > 524288 {
                        return Err("sweep density budget exceeded".into());
                    }
                    if item.data < other.data {
                        pairs.insert((item.data, other.data));
                    }
                }
            }
            from = to;
        }
        Ok(Self {
            seconds,
            tracks,
            pairs,
        })
    }

    pub fn pair_count(&self) -> usize {
        self.pairs.len()
    }

    /// Validate the complete population. Merely checking overlapping pairs misses new entrants.
    pub fn earliest(&self, current: &[Track], mut budget: usize) -> Result<Vec<Candidate>, String> {
        if current.len() != self.tracks.len() {
            return Err("stale sweep population".into());
        }
        let mut ordered = current.to_vec();
        ordered.sort_by_key(|t| t.id);
        if ordered != self.tracks {
            return Err("stale sweep dependencies".into());
        }
        let mut hits = Vec::new();
        for &(a, b) in &self.pairs {
            if budget == 0 {
                return Err("sweep refinement budget exhausted".into());
            }
            if let Some(hit) = guard(&self.tracks[a], &self.tracks[b], self.seconds, &mut budget)? {
                hits.push(hit);
            }
        }
        Ok(reduce(hits))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        Body, Vec3,
        encounters::{Path, earliest},
    };
    fn track(id: u64, r_m: Vec3, v_m_s: Vec3) -> Track {
        Track {
            id,
            revision: 1,
            start: Body {
                r_m,
                v_m_s,
                mass_kg: 1.,
            },
            extent_m: 0.5,
            error_m: 0.0001,
            path: Path::Line,
        }
    }

    #[test]
    fn indexed_sweeps_equal_exhaustive() {
        let mut seed = 0x5eed_u64;
        let mut random = || {
            seed = seed * 16807 % 2147483647;
            seed as f64 / 2147483647.
        };
        for k in 0..24 {
            let mut world = Vec::new();
            for id in 0..16 {
                let a = random() * std::f64::consts::TAU;
                let v = Vec3::new(a.cos(), a.sin(), 0.) * (random() * 20000. + 50.);
                let r = -v * (0.2 + random() * 0.6) + Vec3::y() * random() * 300.;
                world.push(track(id, r, v));
            }
            // Guarantee two real encounters, one with an interior fast conic and one linear pair.
            let radius = 200000.;
            let theta = 0.25_f64;
            let speed = 1000.;
            let mu = radius * speed * speed;
            for (id, sign) in [(16, 1.), (17, -1.)] {
                let r = Vec3::new(theta.cos(), theta.sin() * sign, 0.) * radius;
                let v = Vec3::new(-theta.sin(), theta.cos() * sign, 0.) * (-speed);
                world.push(Track {
                    path: Path::Conic { mu, rate: 100. },
                    ..track(id, r, v)
                });
            }
            for (id, sign) in [(18, 1.), (19, -1.)] {
                world.push(track(
                    id,
                    Vec3::new(sign * 50., 0., 2000.),
                    Vec3::x() * (-sign * 100.),
                ));
            }
            let arcs = &world[16..18];
            let conic = SweepIndex::build(arcs, 1., 1 + k % 16).unwrap();
            let predicted = conic.earliest(arcs, 100000).unwrap();
            assert_eq!(predicted.len(), 1);
            assert_eq!(predicted, earliest(arcs, 1., 100000).unwrap());
            let expected = earliest(&world, 1., 100000).unwrap();
            assert!(!expected.is_empty());
            let sweep = SweepIndex::build(&world, 1., 1 + k % 16).unwrap();
            assert!(sweep.pair_count() < world.len() * (world.len() - 1) / 2);
            world.reverse();
            assert_eq!(sweep.earliest(&world, 100000).unwrap(), expected);
            world[3].revision += 1;
            assert!(sweep.earliest(&world, 100000).is_err());
            assert!(sweep.earliest(&world[1..], 100000).is_err());
        }
    }

    #[test]
    fn sparse_and_saturated_work_bounds() {
        let population: Vec<_> = (0..2000)
            .map(|i| track(i, Vec3::x() * i as f64 * 10., Vec3::y()))
            .collect();
        let index = SweepIndex::build(&population, 600., 8).unwrap();
        assert_eq!(index.pair_count(), 0);
        let dense: Vec<_> = (0..800)
            .map(|i| track(i, Vec3::zeros(), Vec3::zeros()))
            .collect();
        assert!(SweepIndex::build(&dense, 1., 1).is_err());
        let pair = &dense[..2];
        let index = SweepIndex::build(pair, 1., 4).unwrap();
        assert!(index.earliest(pair, 0).is_err());
        assert_eq!(index.pair_count(), 1);
    }
}
