//! Rendering, simulation activity and durable existence have different lifetimes.
use crate::{Address, Definition};
use gravity_regions::Region;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Tile {
    pub address: Address,
    pub world: u16,
    pub x: i32,
    pub y: i32,
}
/// A disposable visual cache. Applying a requested working set is all or nothing.
/// The committed definition and independently advancing ledger stay immutable.
pub struct Stream {
    capacity: usize,
    tiles: BTreeMap<Tile, (u64, Region)>,
}
impl Stream {
    pub fn new(capacity: usize) -> Result<Self, String> {
        if !(1..=4096).contains(&capacity) {
            return Err("render capacity".into());
        }
        Ok(Self {
            capacity,
            tiles: BTreeMap::new(),
        })
    }
    pub fn resident(&self) -> usize {
        self.tiles.len()
    }
    pub fn get(&self, key: Tile) -> Option<&Region> {
        self.tiles.get(&key).map(|v| &v.1)
    }
    pub fn select(&mut self, requested: &[(&Definition, Tile)]) -> Result<usize, String> {
        if requested.len() > self.capacity {
            return Err("render tile budget".into());
        }
        let mut next = BTreeMap::new();
        let mut loads = 0;
        for &(def, key) in requested {
            if def.address != key.address || next.contains_key(&key) {
                return Err("invalid or duplicate tile".into());
            }
            let world = def.body(key.world).ok_or("unknown tile body")?;
            let region = if let Some((prior, region)) = self
                .tiles
                .get(&key)
                .filter(|(prior, _)| *prior == world.surface_key)
            {
                (*prior, region.clone())
            } else {
                loads += 1;
                (world.surface_key, world.surface(key.x, key.y)?)
            };
            next.insert(key, region);
        }
        self.tiles = next;
        Ok(loads)
    }
}

/// A finite dormant production process. Its source, output, and withdrawals
/// account for the original deposit, with a micro-unit remainder in flight.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Ledger {
    pub schema: u16,
    pub revision: u64,
    pub active: bool,
    pub retired: bool,
    pub at_us: i64,
    pub reserve: u64,
    pub produced: u64,
    pub taken: u64,
    pub rate_per_s: u32,
    pub remainder: u32,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Change {
    SetActive(bool),
    Advance,
    SetRate(u32),
    Withdraw(u64),
    Retire,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Effects {
    pub revision: u64,
    pub exhausted_us: Option<i64>,
    pub produced: u64,
    pub withdrawn: u64,
}
fn total(def: &Definition) -> Result<u64, String> {
    def.worlds.iter().try_fold(0u64, |n, b| {
        n.checked_add(b.reserve_units)
            .ok_or("reserve overflow".into())
    })
}
impl Ledger {
    pub fn new(def: &Definition) -> Result<Self, String> {
        def.validate()?;
        Ok(Self {
            schema: 1,
            revision: 0,
            active: false,
            retired: false,
            at_us: def.epoch_us,
            reserve: total(def)?,
            produced: 0,
            taken: 0,
            rate_per_s: 0,
            remainder: 0,
        })
    }
    pub fn validate(&self, def: &Definition) -> Result<(), String> {
        if self.schema != 1
            || !(def.epoch_us..=def.valid_until_us).contains(&self.at_us)
            || self.remainder >= 1_000_000
            || (self.reserve == 0 && self.remainder != 0)
            || self.rate_per_s > 1_000_000
            || (self.retired && (self.active || self.rate_per_s != 0))
            || self
                .reserve
                .checked_add(self.produced)
                .and_then(|n| n.checked_add(self.taken))
                != Some(total(def)?)
        {
            return Err("invalid process or conservation failure".into());
        }
        Ok(())
    }
    fn exhaustion(&self) -> Option<i64> {
        if self.rate_per_s == 0 || self.reserve == 0 {
            return None;
        }
        let remaining = self.reserve as u128 * 1_000_000 - self.remainder as u128;
        let delta = remaining.div_ceil(self.rate_per_s.into());
        (self.at_us as i128 + delta as i128).try_into().ok()
    }
    pub fn next_boundary(&self, def: &Definition) -> Result<i64, String> {
        self.validate(def)?;
        if self.retired {
            return Err("retired".into());
        }
        Ok(self
            .exhaustion()
            .map_or(def.valid_until_us, |at| at.min(def.valid_until_us)))
    }
    /// Passive sampling never resolves a previously unhandled transition.
    pub fn sample(&self, def: &Definition, at_us: i64) -> Result<Self, String> {
        if at_us > self.next_boundary(def)? {
            return Err("unresolved dormant boundary".into());
        }
        let mut state = self.clone();
        state.evolve(def, at_us)?;
        Ok(state)
    }
    fn evolve(&mut self, def: &Definition, at_us: i64) -> Result<Option<i64>, String> {
        if self.retired || !(self.at_us..=def.valid_until_us).contains(&at_us) {
            return Err("inactive definition or invalid chronology".into());
        }
        let exhausted = self.exhaustion().filter(|t| *t <= at_us);
        let dt = exhausted.unwrap_or(at_us) - self.at_us;
        let raw = self.remainder as u128 + dt as u128 * self.rate_per_s as u128;
        let amount = (raw / 1_000_000).min(self.reserve.into()) as u64;
        self.produced += amount;
        self.reserve -= amount;
        self.remainder = if self.reserve == 0 {
            0
        } else {
            (raw % 1_000_000) as u32
        };
        self.at_us = at_us;
        Ok(exhausted)
    }
    /// A writer can cross exhaustion in one step because the post-threshold law
    /// is a stopped process. The exact crossing is preserved in the emitted facts.
    pub fn apply(
        &self,
        def: &Definition,
        at_us: i64,
        change: Change,
    ) -> Result<(Self, Effects), String> {
        self.validate(def)?;
        let mut next = self.clone();
        let exhausted_us = next.evolve(def, at_us)?;
        next.revision = next
            .revision
            .checked_add(1)
            .ok_or("process revision exhausted")?;
        let mut effects = Effects {
            revision: next.revision,
            exhausted_us,
            produced: next.produced - self.produced,
            withdrawn: 0,
        };
        match change {
            Change::SetActive(value) => next.active = value,
            Change::SetRate(rate) => next.rate_per_s = rate,
            Change::Advance => {}
            Change::Withdraw(amount) => {
                if !next.active || amount == 0 || amount > next.produced {
                    return Err("stock unavailable".into());
                }
                next.produced -= amount;
                next.taken += amount;
                effects.withdrawn = amount;
            }
            Change::Retire => {
                next.active = false;
                next.retired = true;
                next.rate_per_s = 0;
            }
        }
        next.validate(def)?;
        Ok((next, effects))
    }
}
