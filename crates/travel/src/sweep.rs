use super::*;
use gravity_dynamics::encounters::{Reason, guard};
use std::collections::BTreeSet;

/// One disposable search. Candidate IDs never escape into the pilot projection.
#[derive(Default)]
struct First {
    dt: Option<i64>,
    drops: BTreeSet<u64>,
    contacts: BTreeSet<[u64; 2]>,
}
struct Search<'a> {
    world: &'a Traffic,
    horizon: i64,
    work: &'a mut usize,
    first: First,
}
impl Search<'_> {
    fn pair(&mut self, a: Track, b: Track, solid: bool) -> Result<(), String> {
        let Some(hit) = guard(&a, &b, self.horizon as f64 / 1e6, self.work)? else {
            return Ok(());
        };
        if hit.reason == Reason::Budget {
            return Err("incomplete safety sweep".into());
        }
        let dt = (hit.from_s * 1e6).floor() as i64;
        if self.first.dt.is_some_and(|first| dt > first) {
            return Ok(());
        }
        if self.first.dt != Some(dt) {
            self.first = First {
                dt: Some(dt),
                ..Default::default()
            };
        }
        let mut forced = false;
        for id in [a.id, b.id] {
            if self.world.craft.get(&id).is_some_and(|c| c.mode.powered()) {
                self.first.drops.insert(id);
                forced = true;
            }
        }
        // No physical effect is awarded here. Once accelerated paths change,
        // rebuild contact candidates using the copied ordinary velocities.
        if solid && !forced {
            let mut pair = [a.id, b.id];
            pair.sort();
            self.first.contacts.insert(pair);
        }
        Ok(())
    }
    fn earliest(mut self) -> Result<First, String> {
        let group = self.world;
        let p = &group.profile;
        let primary = Track {
            id: 0,
            revision: 1,
            start: Body {
                r_m: Vec3::zeros(),
                v_m_s: Vec3::zeros(),
                mass_kg: 1.,
            },
            path: Path::Line,
            extent_m: p.solid_m,
            error_m: 0.,
        };
        for (&id, c) in &group.craft {
            let a = c.track(p)?;
            if c.mode.powered() {
                self.pair(
                    a,
                    Track {
                        extent_m: p.excluded_m,
                        ..primary
                    },
                    false,
                )?;
            }
            self.pair(a, primary, true)?;
            for peer in group
                .craft
                .range((std::ops::Bound::Excluded(id), std::ops::Bound::Unbounded))
                .map(|(_, c)| c)
            {
                self.pair(a, peer.track(p)?, true)?;
            }
            for item in group.obstacles.values() {
                if item.region != Region::Forbidden {
                    self.pair(a, item.track, true)?;
                }
                if c.mode.powered() {
                    match item.region {
                        Region::Forbidden => self.pair(a, item.track, false)?,
                        Region::Powered { reach_m, .. } if item.powered_us().is_some() => self
                            .pair(
                                a,
                                Track {
                                    extent_m: reach_m,
                                    ..item.track
                                },
                                false,
                            )?,
                        _ => {}
                    }
                }
            }
        }
        Ok(self.first)
    }
}

impl Traffic {
    /// Stop at every intrinsic rate edge, field expiry and resource threshold.
    /// Shared work clocks consume exactly the elapsed T returned in the cut.
    pub fn advance(&self, until_us: i64, budget: usize) -> Result<Advance, String> {
        self.validate()?;
        if !(1..=2_000_000).contains(&budget)
            || until_us
                .checked_sub(self.now)
                .is_none_or(|dt| !(0..=MAX_INTERVAL).contains(&dt))
        {
            return Err("travel horizon or search allowance".into());
        }
        let mut next = self.clone();
        let mut events = Vec::new();
        let mut left = budget;
        let pending = loop {
            left = left.checked_sub(1).ok_or("travel work exhausted")?;
            next.settle(&mut events)?;
            let remaining = next.horizon(until_us)?;
            let first = Search {
                world: &next,
                horizon: remaining,
                work: &mut left,
                first: First::default(),
            }
            .earliest()?;
            let dt = first.dt.unwrap_or(remaining);
            for c in next.craft.values_mut() {
                c.advance(&next.profile, dt)?;
            }
            for item in next.obstacles.values_mut() {
                item.advance(dt)?;
            }
            next.now = next.now.checked_add(dt).ok_or("timeline overflow")?;
            for id in first.drops {
                let c = next.craft.get_mut(&id).ok_or("unknown affected arc")?;
                events.push(c.drop_at(next.now, &next.profile, Cause::Safety)?);
            }
            if !first.contacts.is_empty() {
                next.settle(&mut events)?;
                break first.contacts.into_iter().collect();
            }
            // A transition can be due exactly at the requested endpoint. One
            // zero-width sweep closes any new exclusion before exposing it.
            if remaining == 0 && first.dt.is_none() {
                break Vec::new();
            }
        };
        next.validate()?;
        Ok(Advance {
            traffic: next,
            events,
            pending,
            work: budget - left,
        })
    }
    fn settle(&mut self, events: &mut Vec<Event>) -> Result<(), String> {
        let profile = &self.profile;
        let now = self.now;
        for c in self.craft.values_mut() {
            match c.mode {
                Mode::Spooling { until_us, request } if until_us == now => {
                    c.mode = Mode::Traversing {
                        rate: request.rate,
                        until_us: now
                            .checked_add(request.duration_us)
                            .ok_or("arrival overflow")?,
                    };
                    events.push(c.emit(now, Transition::Traversing)?);
                }
                Mode::Traversing { until_us, .. } if until_us == now => {
                    events.push(c.drop_at(now, profile, Cause::Planned)?);
                }
                Mode::Cooldown { until_us } if until_us == now => {
                    c.mode = Mode::Ready;
                    events.push(c.emit(now, Transition::Ready)?);
                }
                _ => {}
            }
            if let Some((0, cause)) = c.limit(profile)? {
                events.push(c.drop_at(now, profile, cause)?);
            }
        }
        Ok(())
    }
    fn horizon(&self, target: i64) -> Result<i64, String> {
        let mut dt = target - self.now;
        for c in self.craft.values() {
            if let Some(deadline) = c.mode.deadline() {
                dt = dt.min(deadline - self.now);
            }
            if let Some((limit, _)) = c.limit(&self.profile)? {
                dt = dt.min(limit.min(MAX_INTERVAL as u128) as i64);
            }
        }
        for item in self.obstacles.values() {
            if let Some(left) = item.powered_us() {
                dt = dt.min(left.min(MAX_INTERVAL as u128) as i64);
            }
        }
        if dt < 0 || (dt == 0 && target > self.now) {
            return Err("unresolved travel discontinuity".into());
        }
        Ok(dt)
    }
}
