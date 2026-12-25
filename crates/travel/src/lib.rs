//! Optional fixed-primary clock mapping. Trajectory parameter s may run faster
//! than shared time T. The ordinary body velocity is the only physical velocity.
//! Quantities use nJ internally because 1 mW × 1 µs = 1 nJ exactly.
use gravity_dynamics::{
    Body, basis,
    encounters::{Path, Track},
};
use gravity_regions::Signal;
use gravity_runtime::Id;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
mod sweep;

const NJ_PER_MJ: u128 = 1_000_000;
const MAX_INTERVAL: i64 = 3_600_000_000;
const MAX_SUBJECTS: usize = 128;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub enum Law {
    FixedPrimary { mu: f64 },
    MovingPrimaries,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Profile {
    pub version: u16,
    pub law: Law,
    pub solid_m: f64,
    pub excluded_m: f64,
    pub spool_us: i64,
    pub cooldown_us: i64,
    pub aggression_us: i64,
    pub spool_mw: u64,
    pub mw_per_kg_extra: u32,
    pub max_mw: u64,
    pub heat_ppm: u32,
    pub cooling_mw: u64,
    pub heat_limit_mj: u64,
    pub signature_w: f64,
    pub stress_100: bool,
}
impl Profile {
    pub fn validate(&self) -> Result<(), String> {
        if !matches!(self.law,Law::FixedPrimary{mu} if (1.0..=1e27).contains(&mu)) {
            return Err("unsupported rate mapping for this gravity law".into());
        }
        if self.version != 1
            || !(1.0..=1e13).contains(&self.solid_m)
            || !(self.solid_m..=1e13).contains(&self.excluded_m)
            || ![self.spool_us, self.cooldown_us, self.aggression_us]
                .iter()
                .all(|t| (1..=MAX_INTERVAL).contains(t))
            || !(1..=self.max_mw).contains(&self.spool_mw)
            || self.mw_per_kg_extra == 0
            || self.heat_ppm > 1_000_000
            || self.heat_limit_mj == 0
            || !(0.001..=1e20).contains(&self.signature_w)
        {
            return Err("invalid drive profile".into());
        }
        Ok(())
    }
    fn mu(self) -> Result<f64, String> {
        match self.law {
            Law::FixedPrimary { mu } => Ok(mu),
            Law::MovingPrimaries => Err("unsupported primary".into()),
        }
    }
    fn traversal(self, rate: u16, mass: f64) -> Result<u64, String> {
        if !(matches!(rate, 4 | 16 | 64) || self.stress_100 && rate == 100) {
            return Err("unsupported rate".into());
        }
        // Quote conservatively at a one-gram granularity.
        let grams = (mass * 1000.).ceil() as u128;
        let mw = ((self.mw_per_kg_extra as u128) * grams * u128::from(rate - 1)).div_ceil(1000);
        if mw == 0 || mw > self.max_mw as u128 {
            return Err("drive power unavailable".into());
        }
        Ok(mw as u64)
    }
    fn net_heat(self, power: u64) -> i128 {
        (power as i128 * self.heat_ppm as i128 + 999_999) / 1_000_000 - self.cooling_mw as i128
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Request {
    pub rate: u16,
    pub duration_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Mode {
    Ready,
    Spooling { until_us: i64, request: Request },
    Traversing { until_us: i64, rate: u16 },
    Cooldown { until_us: i64 },
}
impl Mode {
    fn powered(self) -> bool {
        matches!(self, Self::Spooling { .. } | Self::Traversing { .. })
    }
    fn deadline(self) -> Option<i64> {
        match self {
            Self::Ready => None,
            Self::Spooling { until_us, .. }
            | Self::Traversing { until_us, .. }
            | Self::Cooldown { until_us } => Some(until_us),
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Interaction {
    Thrust,
    Stage,
    Dock,
    Weapon,
    Transfer,
    Jump,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Interrupt {
    Cancel,
    Thrust,
    Damage,
    Aggression,
    MassChange,
    SupplyLoss,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Cause {
    Planned,
    Energy,
    Thermal,
    Safety,
    External(Interrupt),
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Transition {
    Spooling,
    Traversing,
    Dropped(Cause),
    Ready,
}
/// Scoped event. A safety stop reveals no partner identity or private field data.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub at_us: i64,
    pub subject: u64,
    pub revision: u64,
    pub transition: Transition,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Sample {
    pub at_us: i64,
    pub valid_until_us: i64,
    pub ordinary: Body,
    pub rate: u16,
    pub derivative_m_s: Vec3,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Craft {
    id: u64,
    revision: u64,
    mode: Mode,
    state: Body,
    radius_m: f64,
    energy_nj: u128,
    heat_nj: u128,
    lock_until_us: Option<i64>,
    elapsed_arc_us: u128,
}
impl Craft {
    pub fn new(id: u64, state: Body, radius_m: f64, charge_mj: u64, heat_mj: u64) -> Self {
        Self {
            id,
            revision: 1,
            state,
            radius_m,
            mode: Mode::Ready,
            energy_nj: charge_mj as u128 * NJ_PER_MJ,
            heat_nj: heat_mj as u128 * NJ_PER_MJ,
            lock_until_us: None,
            elapsed_arc_us: 0,
        }
    }
    pub fn mode(&self) -> Mode {
        self.mode
    }
    pub fn rate(&self) -> u16 {
        if let Mode::Traversing { rate, .. } = self.mode {
            rate
        } else {
            1
        }
    }
    pub fn state(&self) -> Body {
        self.state
    }
    pub fn revision(&self) -> u64 {
        self.revision
    }
    pub fn energy_nj(&self) -> u128 {
        self.energy_nj
    }
    pub fn heat_nj(&self) -> u128 {
        self.heat_nj
    }
    pub fn elapsed_arc_us(&self) -> u128 {
        self.elapsed_arc_us
    }
    pub fn permits(&self, action: Interaction) -> bool {
        match self.mode {
            Mode::Traversing { .. } => false,
            Mode::Spooling { .. } => matches!(action, Interaction::Thrust | Interaction::Weapon),
            _ => true,
        }
    }
    /// A beacon still goes through the regular scoped sensor and occlusion path.
    pub fn signature(&self, profile: &Profile, channel: u16) -> Option<Signal> {
        self.mode.powered().then_some(Signal {
            entity: Id(self.id),
            position_m: self.state.r_m,
            watts: profile.signature_w,
            channel,
        })
    }
    fn track(&self, profile: &Profile) -> Result<Track, String> {
        Ok(Track {
            id: self.id,
            revision: self.revision,
            start: self.state,
            path: Path::Conic {
                mu: profile.mu()?,
                rate: self.rate().into(),
            },
            extent_m: self.radius_m,
            error_m: 0.0005,
        })
    }
    fn power(&self, p: &Profile) -> Result<u64, String> {
        match self.mode {
            Mode::Traversing { rate, .. } => p.traversal(rate, self.state.mass_kg),
            Mode::Spooling { .. } => Ok(p.spool_mw),
            _ => Ok(0),
        }
    }
    fn limit(&self, p: &Profile) -> Result<Option<(u128, Cause)>, String> {
        let draw = self.power(p)?;
        if draw == 0 {
            return Ok(None);
        }
        let available = self.energy_nj / draw as u128;
        let net = p.net_heat(draw);
        if net > 0 {
            let margin = (p.heat_limit_mj as u128 * NJ_PER_MJ).saturating_sub(self.heat_nj);
            let thermal = margin / net as u128;
            if thermal <= available {
                return Ok(Some((thermal, Cause::Thermal)));
            }
        }
        Ok(Some((available, Cause::Energy)))
    }
    fn emit(&mut self, at_us: i64, transition: Transition) -> Result<Event, String> {
        self.revision = self
            .revision
            .checked_add(1)
            .ok_or("trajectory revision exhausted")?;
        Ok(Event {
            at_us,
            subject: self.id,
            revision: self.revision,
            transition,
        })
    }
    fn drop_at(&mut self, now: i64, p: &Profile, cause: Cause) -> Result<Event, String> {
        self.mode = Mode::Cooldown {
            until_us: now.checked_add(p.cooldown_us).ok_or("cooldown overflow")?,
        };
        self.emit(now, Transition::Dropped(cause))
    }
    fn advance(&mut self, p: &Profile, dt: i64) -> Result<(), String> {
        if dt == 0 {
            return Ok(());
        }
        let power = self.power(p)?;
        let n = dt as u128;
        self.energy_nj = self
            .energy_nj
            .checked_sub(n * power as u128)
            .ok_or("unresolved depletion")?;
        let heat = p.net_heat(power) * i128::from(dt);
        self.heat_nj = if heat >= 0 {
            self.heat_nj
                .checked_add(heat as u128)
                .ok_or("heat overflow")?
        } else {
            self.heat_nj.saturating_sub(heat.unsigned_abs())
        };
        self.elapsed_arc_us = self
            .elapsed_arc_us
            .checked_add(n * u128::from(self.rate()))
            .ok_or("arc time overflow")?;
        self.state = self.track(p)?.at(dt as f64 / 1e6)?;
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub enum Region {
    /// Inert objects have physical extent only.
    Solid,
    /// A declared hard operating exclusion, e.g. a moving port.
    Forbidden,
    /// An independently funded emitter with an ordinary physical core. Its
    /// extended reach ends when the supplied charge can no longer pay a µs.
    Powered {
        reach_m: f64,
        draw_mw: u64,
        energy_nj: u128,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Obstacle {
    pub track: Track,
    pub region: Region,
}
impl Obstacle {
    fn powered_us(self) -> Option<u128> {
        if let Region::Powered {
            draw_mw, energy_nj, ..
        } = self.region
        {
            return energy_nj.checked_div(draw_mw as u128).filter(|t| *t > 0);
        }
        None
    }
    fn advance(&mut self, dt: i64) -> Result<(), String> {
        if dt == 0 {
            return Ok(());
        }
        self.track.start = self.track.at(dt as f64 / 1e6)?;
        if let Region::Powered {
            draw_mw,
            ref mut energy_nj,
            ..
        } = self.region
            && *energy_nj >= u128::from(draw_mw)
        {
            *energy_nj = energy_nj
                .checked_sub(u128::from(draw_mw) * dt as u128)
                .ok_or("unresolved field depletion")?;
        }
        Ok(())
    }
}

/// A small group of arcs already authorized for this fixed-primary model. Every
/// mutation is speculative until the enclosing authority commits its new cut.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Traffic {
    profile: Profile,
    now: i64,
    craft: BTreeMap<u64, Craft>,
    obstacles: BTreeMap<u64, Obstacle>,
}
#[derive(Debug, Clone, PartialEq)]
pub struct Advance {
    pub traffic: Traffic,
    pub events: Vec<Event>,
    /// Physical approach in ordinary motion. Hand these IDs to the contact
    /// adapter at traffic.now() before advancing the remainder. Authority only.
    pub pending: Vec<[u64; 2]>,
    pub work: usize,
}
impl Traffic {
    pub fn new(
        profile: Profile,
        now: i64,
        craft: Vec<Craft>,
        obstacles: Vec<Obstacle>,
    ) -> Result<Self, String> {
        let n = craft.len() + obstacles.len();
        let traffic = Self {
            profile,
            now,
            craft: craft.into_iter().map(|c| (c.id, c)).collect(),
            obstacles: obstacles.into_iter().map(|o| (o.track.id, o)).collect(),
        };
        if n != traffic.craft.len() + traffic.obstacles.len() {
            return Err("duplicate trajectory".into());
        }
        traffic.validate()?;
        Ok(traffic)
    }
    pub fn now(&self) -> i64 {
        self.now
    }
    pub fn craft(&self, id: u64) -> Option<&Craft> {
        self.craft.get(&id)
    }
    pub fn obstacle(&self, id: u64) -> Option<&Obstacle> {
        self.obstacles.get(&id)
    }
    pub fn validate(&self) -> Result<(), String> {
        let p = &self.profile;
        p.validate()?;
        if self.craft.is_empty() || self.craft.len() + self.obstacles.len() > MAX_SUBJECTS {
            return Err("invalid protected group size".into());
        }
        let valid = |t: Track| {
            (0.001..=1e10).contains(&t.extent_m)
                && (0.0..=1e9).contains(&t.error_m)
                && (1e-6..=1e12).contains(&t.start.mass_kg)
                && (0.0..=1e14).contains(&t.start.r_m.norm())
                && (0.0..=1e7).contains(&t.start.v_m_s.norm())
                && t.id != 0
                && t.revision > 0
        };
        for (&id, c) in &self.craft {
            if id != c.id
                || !valid(c.track(p)?)
                || basis(&c.state, p.mu()?).is_none()
                || c.heat_nj > p.heat_limit_mj as u128 * NJ_PER_MJ
                || c.mode.deadline().is_some_and(|end| {
                    end <= self.now || end.abs_diff(self.now) > MAX_INTERVAL as u64
                })
                || c.energy_nj > u64::MAX as u128 * NJ_PER_MJ
            {
                return Err("invalid protected coast".into());
            }
            if let Mode::Spooling { request, until_us } = c.mode {
                p.traversal(request.rate, c.state.mass_kg)?;
                if !(1..=MAX_INTERVAL).contains(&request.duration_us)
                    || until_us.checked_add(request.duration_us).is_none()
                {
                    return Err("invalid stored traversal".into());
                }
            }
            c.power(p)?;
        }
        for (&id, o) in &self.obstacles {
            let t = o.track;
            if t.id != id
                || !valid(t)
                || self.craft.contains_key(&id)
                || matches!(t.path,Path::Conic{mu,rate} if rate!=1.||mu!=p.mu()?||basis(&t.start,mu).is_none())
                || matches!(o.region,Region::Powered{reach_m,draw_mw,..} if !(t.extent_m..=1e10).contains(&reach_m) || draw_mw==0)
            {
                return Err("invalid obstacle or field".into());
            }
        }
        Ok(())
    }
    /// Rate eligibility uses only the craft and public physical profile. A
    /// hidden neighbor cannot be discovered with a rejected permission query.
    pub fn request(&mut self, id: u64, request: Request) -> Result<Event, String> {
        let p = &self.profile;
        let mut c = self.craft.get(&id).ok_or("unavailable")?.clone();
        let run = p.traversal(request.rate, c.state.mass_kg)?;
        let until_us = self.now.checked_add(p.spool_us).ok_or("spool overflow")?;
        if c.mode != Mode::Ready
            || c.lock_until_us.is_some_and(|t| self.now < t)
            || !(1..=MAX_INTERVAL).contains(&request.duration_us)
            || until_us
                .checked_add(request.duration_us)
                .and_then(|t| t.checked_add(p.cooldown_us))
                .is_none()
            || c.state.r_m.norm() <= p.excluded_m + c.radius_m
            || c.energy_nj < p.spool_mw as u128 * p.spool_us as u128 + run as u128
        {
            return Err("drive unavailable".into());
        }
        c.mode = Mode::Spooling { until_us, request };
        let event = c.emit(self.now, Transition::Spooling)?;
        self.craft.insert(id, c);
        Ok(event)
    }
    /// A forced mass discontinuity drops the old trajectory first. The caller
    /// installs momentum and resource changes in the same authority boundary.
    pub fn interrupt(&mut self, id: u64, cause: Interrupt) -> Result<Option<Event>, String> {
        let mut c = self.craft.get(&id).ok_or("unavailable")?.clone();
        if cause == Interrupt::Thrust && !c.permits(Interaction::Thrust) {
            return Err("thrust locked".into());
        }
        if cause == Interrupt::Aggression {
            c.lock_until_us = Some(
                self.now
                    .checked_add(self.profile.aggression_us)
                    .ok_or("lock overflow")?,
            );
        }
        let event = if c.mode.powered() {
            Some(c.drop_at(self.now, &self.profile, Cause::External(cause))?)
        } else {
            None
        };
        self.craft.insert(id, c);
        Ok(event)
    }
    pub fn replace_ordinary(&mut self, id: u64, state: Body) -> Result<(), String> {
        let mut next = self.clone();
        let c = next.craft.get_mut(&id).ok_or("unavailable")?;
        if c.mode.powered() {
            return Err("motion locked".into());
        }
        c.state = state;
        c.revision = c
            .revision
            .checked_add(1)
            .ok_or("trajectory revision exhausted")?;
        next.validate()?;
        *self = next;
        Ok(())
    }
    /// Only the instant of the current cut is certified without a swept query.
    pub fn sample(&self, id: u64) -> Option<Sample> {
        let c = self.craft.get(&id)?;
        Some(Sample {
            at_us: self.now,
            valid_until_us: self.now,
            ordinary: c.state,
            rate: c.rate(),
            derivative_m_s: c.state.v_m_s * f64::from(c.rate()),
        })
    }
}
