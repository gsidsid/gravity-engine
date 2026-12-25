//! Receiver-side sampling with explicit coverage, signal lifetimes and temporal
//! state. Only a Report or a rekeyed SharedReading is a recipient projection.
use super::{Id, Occluder, Receiver, Signal, V};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Cone {
    pub axis: V,
    /// Half angle. PI is omnidirectional.
    pub radians: f64,
}
impl Cone {
    fn valid(self) -> bool {
        (self.axis.norm_squared() - 1.).abs() <= 1e-10
            && (0.0..=std::f64::consts::PI).contains(&self.radians)
    }
    fn sees(self, ray: V) -> bool {
        self.axis.dot(&ray) + 8. * f64::EPSILON * ray.norm() >= self.radians.cos() * ray.norm()
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Emitter {
    pub signal: Signal,
    pub lobe: Cone,
    pub hz: u32,
    pub start_us: i64,
    pub end_us: i64,
}

/// Delayed reception requires a matching immutable historical cut. This simple
/// opt-in model uses a fixed latency and occluders at emission, not ray tracing
/// through changing geometry. Never writes a fact back to an earlier time.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Propagation {
    Instant,
    DelayUs(i64),
}
impl Propagation {
    pub fn source_time(self, now: i64) -> Result<i64, String> {
        match self {
            Self::Instant => Ok(now),
            Self::DelayUs(dt) if (1..=60_000_000).contains(&dt) => now
                .checked_sub(dt)
                .ok_or("historical coverage overflow".into()),
            _ => Err("unsupported signal latency".into()),
        }
    }
}
pub struct Scene<'a> {
    pub at_us: i64,
    pub frame: Id,
    pub emitters: &'a BTreeMap<Id, Emitter>,
    pub blocking: &'a [Occluder],
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Instrument {
    pub id: Id,
    pub frame: Id,
    pub cone: Cone,
    pub min_hz: u32,
    pub max_hz: u32,
    pub cadence_us: i64,
    pub propagation: Propagation,
    /// A currently held track can persist at a fraction of the acquisition flux.
    pub release_fraction: f64,
    pub range_resolution_m: f64,
    pub cap: u16,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Reading {
    pub handle: Id,
    pub direction: V,
    pub distance_m: f64,
    pub uncertainty_m: f64,
    pub flux_w_m2: f64,
    pub hz: u32,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Report {
    pub observer: Id,
    pub revision: Id,
    pub instrument: Instrument,
    pub origin_m: V,
    pub max_m: f64,
    pub channel: u16,
    #[serde(with = "gravity_runtime::instant")]
    pub emitted_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub sampled_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub expires_us: i64,
    pub readings: Vec<Reading>,
    pub truncated: bool,
}

/// Authority-only state. Repeated polls before a due sample do no work. An
/// instrument must be advanced at each cadence rather than skipping samples.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Scanner {
    sensor: Instrument,
    observer: Id,
    next_us: i64,
    revision: u64,
    held: BTreeMap<Id, Id>,
    last: Option<Report>,
}
impl Scanner {
    pub fn new(sensor: Instrument, observer: Id, first_us: i64) -> Result<Self, String> {
        if !sensor.cone.valid()
            || sensor.min_hz > sensor.max_hz
            || !(1..=3_600_000_000).contains(&sensor.cadence_us)
            || !(0.0..=1.).contains(&sensor.release_fraction)
            || sensor.release_fraction == 0.
            || !(0.001..=1e6).contains(&sensor.range_resolution_m)
            || !(1..=1024).contains(&sensor.cap)
        {
            return Err("invalid instrument or cadence".into());
        }
        sensor.propagation.source_time(first_us)?;
        Ok(Self {
            sensor,
            observer,
            next_us: first_us,
            revision: 0,
            held: BTreeMap::new(),
            last: None,
        })
    }
    pub fn next_us(&self) -> i64 {
        self.next_us
    }
    pub fn last(&self, now: i64) -> Option<&Report> {
        self.last
            .as_ref()
            .filter(|s| (s.sampled_us..s.expires_us).contains(&now))
    }
    pub fn poll(
        &mut self,
        now: i64,
        receiver: &Receiver,
        scene: Scene<'_>,
    ) -> Result<Option<Report>, String> {
        if receiver.observer != self.observer || scene.frame != self.sensor.frame {
            return Err("incompatible sensor scope".into());
        }
        if now < self.next_us {
            return Ok(None);
        }
        if now != self.next_us {
            return Err("unresolved sensor cadence".into());
        }
        let emitted_us = self.sensor.propagation.source_time(now)?;
        if scene.at_us != emitted_us {
            return Err("missing historical signal cut".into());
        }
        let revision = self
            .revision
            .checked_add(1)
            .ok_or("scan revision exhausted")?;
        let next_us = now
            .checked_add(self.sensor.cadence_us)
            .ok_or("sensor horizon overflow")?;
        if receiver.scope.len() > 4096 {
            return Err("sensor assignment budget".into());
        }
        let mut eligible = Vec::new();
        let mut by_handle = BTreeMap::new();
        let valid = self
            .last
            .as_ref()
            .is_some_and(|s| now <= s.expires_us && s.channel == receiver.channel);
        // Resolve only assigned keys. A missing, hidden or unrelated signal
        // consumes neither a visible slot nor a cursor.
        for (id, handle) in &receiver.scope {
            let Some(e) = scene.emitters.get(id) else {
                continue;
            };
            if e.signal.channel != receiver.channel
                || !(self.sensor.min_hz..=self.sensor.max_hz).contains(&e.hz)
                || !(e.start_us..e.end_us).contains(&emitted_us)
            {
                continue;
            }
            let ray = e.signal.position_m - receiver.position_m;
            if e.signal.entity != *id
                || !e.lobe.valid()
                || !ray.iter().all(|x| x.is_finite())
                || !e.signal.watts.is_finite()
                || e.signal.watts < 0.
            {
                return Err("invalid emission".into());
            }
            if !self.sensor.cone.sees(ray) || !e.lobe.sees(-ray) {
                continue;
            }
            let release = valid && self.held.get(id) == Some(handle);
            let threshold = if release {
                receiver.threshold_w_m2 * self.sensor.release_fraction
            } else {
                receiver.threshold_w_m2
            };
            let flux = e.signal.watts / (2. * std::f64::consts::TAU * ray.norm().max(1.).powi(2));
            if flux < threshold {
                continue;
            }
            eligible.push(e.signal.clone());
            by_handle.insert(*handle, (*id, ray, e.hz));
        }
        let mut relaxed = receiver.clone();
        relaxed.threshold_w_m2 *= self.sensor.release_fraction;
        let view = relaxed.project(
            now,
            Id(revision),
            &eligible,
            scene.blocking,
            self.sensor.cap.into(),
        )?;
        let mut held = BTreeMap::new();
        let step = self.sensor.range_resolution_m;
        let readings = view
            .hits
            .into_iter()
            .map(|h| {
                let (id, ray, hz) = by_handle[&h.handle];
                held.insert(id, h.handle);
                Reading {
                    handle: h.handle,
                    direction: ray.try_normalize(1e-12).unwrap_or_else(V::zeros),
                    distance_m: (h.distance_m / step).round() * step,
                    uncertainty_m: step * 0.5 + 4. * f64::EPSILON * h.distance_m,
                    flux_w_m2: h.flux_w_m2,
                    hz,
                }
            })
            .collect();
        let report = Report {
            observer: self.observer,
            revision: Id(revision),
            instrument: self.sensor.clone(),
            origin_m: receiver.position_m,
            max_m: receiver.max_m,
            channel: receiver.channel,
            emitted_us,
            sampled_us: now,
            expires_us: view.expires,
            readings,
            truncated: view.truncated,
        };
        self.last = Some(report.clone());
        self.held = held;
        self.revision = revision;
        self.next_us = next_us;
        Ok(Some(report))
    }
    /// The caller supplies trusted, current grants. A recipient gets a *different*
    /// handle with the original age and uncertainty. It grants no action rights.
    pub fn share(&self, now: i64, request: Share, grant: &ShareGrant) -> Option<SharedReading> {
        let report = self.last(now)?;
        if request.observer != self.observer
            || grant.sender != self.observer
            || grant.recipient != request.recipient
            || request.revision != report.revision
            || now >= grant.until_us
            || grant.handles.len() > 1024
            || grant.handles.values().collect::<BTreeSet<_>>().len() != grant.handles.len()
        {
            return None;
        }
        let mut reading = report
            .readings
            .iter()
            .find(|r| r.handle == request.handle)?
            .clone();
        // The grant is keyed by private source identity, so reusing a visible
        // handle after a scope change cannot share a different object.
        let global = self.held.iter().find(|(_, v)| **v == request.handle)?.0;
        reading.handle = *grant.handles.get(global)?;
        Some(SharedReading {
            recipient: grant.recipient,
            frame: report.instrument.frame,
            origin_m: report.origin_m,
            emitted_us: report.emitted_us,
            expires_us: report.expires_us.min(grant.until_us),
            reading,
        })
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Share {
    pub observer: Id,
    pub recipient: Id,
    pub revision: Id,
    pub handle: Id,
}
pub struct ShareGrant {
    pub sender: Id,
    pub recipient: Id,
    pub until_us: i64,
    pub handles: BTreeMap<Id, Id>,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct SharedReading {
    pub recipient: Id,
    pub frame: Id,
    pub origin_m: V,
    #[serde(with = "gravity_runtime::instant")]
    pub emitted_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub expires_us: i64,
    pub reading: Reading,
}
