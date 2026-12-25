//! An optional separated orbital population with short-lived survey pulses.
//! Crossing the scan envelope retires a pulse. Candidates never cause damage.
use gravity_dynamics::{
    Body,
    encounters::{Path, Track, rolling::RollingIndex},
};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

const LEAD: i64 = 150_000;
const PERIOD: i64 = 1_000_000;
const BUDGET: usize = 200_000;
const FIRST: u64 = 1_000_000;
const ID_BASE: u64 = 2_000_000;
#[derive(Clone, Serialize, Deserialize)]
pub struct Survey {
    index: RollingIndex,
    pub quiet: u32,
    pub pulses: u32,
    targets: BTreeMap<u64, u64>,
    next_id: u64,
    pub activations: u64,
    pub refreshes: u64,
    pub comparisons: u64,
    pub min_radius_m: f64,
}
impl Survey {
    pub fn new(at: i64, quiet: u32, pulses: u32, mu: f64, radius: f64) -> Result<Self, String> {
        if !(1..=4000).contains(&quiet)
            || pulses > quiet
            || pulses > 400
            || !(1e6..=1e10).contains(&radius)
        {
            return Err("invalid survey population or band".into());
        }
        let speed = (mu / radius).sqrt();
        let mut tracks = vec![];
        for i in 0..quiet {
            let phase = i as f64 * std::f64::consts::TAU / quiet as f64;
            let (s, c) = phase.sin_cos();
            tracks.push(Track {
                id: FIRST + i as u64,
                revision: 1,
                start: Body {
                    mass_kg: 1000.,
                    r_m: Vec3::new(c, s, 0.) * radius,
                    v_m_s: Vec3::new(-s, c, 0.) * speed,
                },
                path: Path::Conic { mu, rate: 1. },
                extent_m: 2.,
                error_m: 0.001,
            })
        }
        let mut targets = BTreeMap::new();
        for i in 0..pulses {
            let target = tracks[(i * quiet / pulses) as usize];
            let id = ID_BASE + i as u64;
            targets.insert(id, target.id);
            tracks.push(Self::emit(
                target,
                id,
                80. + 40. * (i as f64 / pulses as f64),
            ));
        }
        Ok(Self {
            index: RollingIndex::new(at, LEAD, PERIOD, &tracks, BUDGET)?,
            quiet,
            pulses,
            targets,
            next_id: ID_BASE + pulses as u64,
            activations: 0,
            refreshes: 0,
            comparisons: 0,
            min_radius_m: radius - 250.,
        })
    }
    fn emit(target: Track, id: u64, offset_m: f64) -> Track {
        Track {
            id,
            revision: 1,
            start: Body {
                r_m: target.start.r_m - Vec3::z() * offset_m,
                v_m_s: target.start.v_m_s + Vec3::z() * 200.,
                mass_kg: 0.01,
            },
            path: target.path,
            extent_m: 0.1,
            error_m: 0.001,
        }
    }
    pub fn validate(&self, at: i64) -> Result<(), String> {
        if self.index.population() != (self.quiet + self.pulses) as usize
            || self.index.anchor_us() != at
            || self.targets.len() != self.pulses as usize
            || self.index.first()?.is_some_and(|w| w.from_us <= at)
        {
            return Err("stale survey frontier".into());
        }
        Ok(())
    }
    pub fn advance(&mut self, until: i64) -> Result<(), String> {
        if until
            .checked_sub(self.index.anchor_us())
            .is_none_or(|dt| !(0..=16_667).contains(&dt))
        {
            return Err("survey requires bounded subintervals".into());
        }
        let mut rounds = 0;
        while let Some(w) = self.index.first()?.filter(|w| w.from_us <= until) {
            if rounds > self.pulses {
                return Err("survey interaction budget".into());
            }
            let mut removed = vec![];
            let mut add = vec![];
            for ids in self.index.groups(w.from_us)? {
                if ids.len() != 2 || self.targets.get(&ids[1]) != Some(&ids[0]) {
                    return Err("new interaction requires promotion".into());
                }
                let old = ids[1];
                let target = self.index.track(ids[0], w.from_us)?;
                let pulse = self.index.track(old, w.from_us)?;
                let distance = (pulse.start.r_m - target.start.r_m).norm();
                // The sensor has a 2.11 m physical radius, wider than the early
                // 2.102 m guard plus the one-microsecond localization distance.
                if !(0.0..=2.11).contains(&distance) {
                    return Err("unresolved survey activation".into());
                }
                self.targets.remove(&old);
                removed.push(old);
                let new = self.next_id;
                self.next_id = self.next_id.checked_add(1).ok_or("pulse ID overflow")?;
                self.targets.insert(new, target.id);
                add.push(Self::emit(target, new, 100.));
                self.activations += 1;
            }
            let work = self
                .index
                .refresh(w.from_us, 16_667, &add, &removed, BUDGET)?;
            self.comparisons += work.comparisons as u64;
            self.refreshes += work.renewed as u64;
            rounds += 1;
        }
        let work = self.index.refresh(until, 16_667, &[], &[], BUDGET)?;
        self.comparisons += work.comparisons as u64;
        self.refreshes += work.renewed as u64;
        self.validate(until)
    }
}
