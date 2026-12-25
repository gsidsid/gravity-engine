//! A provider owns its physics and chooses the time between observations.
//! These samples can outlive the original compound within that interval.
//! Hardware failures turn off actuators but do not turn off their environment.
use crate::{Event, Report, Scenario, Simulation, Snapshot, VERSION};
use gravity_spatial::{Point, Vec3};
use serde::{Deserialize, Serialize};
use std::{borrow::Cow, collections::BTreeSet};

#[derive(Clone, Copy)]
pub(crate) enum FieldSource<'a> {
    Held(&'a [FieldLoad]),
    Provider(&'a dyn Fn(&Simulation) -> Result<FieldSample, String>),
}
impl<'a> FieldSource<'a> {
    pub const EMPTY: Self = Self::Held(&[]);

    pub fn held(
        sim: &Simulation,
        sample: Option<&'a FieldSample>,
        until: i64,
    ) -> Result<Self, String> {
        if let Some(sample) = sample {
            sample.check(sim)?;
            if sample.valid_until_us < until {
                return Err("field expires inside held interval".into());
            }
            Ok(Self::Held(&sample.loads))
        } else {
            Ok(Self::EMPTY)
        }
    }

    pub fn sample(self, sim: &Simulation) -> Result<(Cow<'a, [FieldLoad]>, i64), String> {
        match self {
            Self::Held(loads) => Ok((Cow::Borrowed(loads), i64::MAX)),
            Self::Provider(provider) => {
                let observation = provider(sim)?;
                observation.check(sim)?;
                Ok((Cow::Owned(observation.loads), observation.valid_until_us))
            }
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FieldLoad {
    pub member: u64,
    /// Application point in that member's material coordinates.
    #[serde(default)]
    pub point_m: Point,
    /// Fixed in the nonrotating model frame during this observation interval.
    #[serde(default)]
    pub force_n: Vec3,
    /// Pure moment in the model frame, in addition to the point force.
    #[serde(default)]
    pub torque_nm: Vec3,
    /// Incident heat, independent of the electrical network.
    #[serde(default)]
    pub heat_mw: u64,
}

fn unlimited() -> i64 {
    i64::MAX
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FieldSample {
    pub frame: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    /// Last valid right edge. A provider is sampled again at this instant.
    #[serde(default = "unlimited", with = "gravity_runtime::instant")]
    pub valid_until_us: i64,
    pub revision: u64,
    /// At most one resultant load per physical member.
    pub loads: Vec<FieldLoad>,
}
impl FieldSample {
    /// Bind new observations to the exact state the provider received.
    pub fn from_snapshot(state: &Snapshot, loads: Vec<FieldLoad>) -> Self {
        Self {
            frame: state.frame,
            at_us: state.at_us,
            valid_until_us: i64::MAX,
            revision: state.revision,
            loads,
        }
    }

    pub(crate) fn check(&self, sim: &Simulation) -> Result<(), String> {
        if self.frame != sim.spec.frame
            || self.at_us != sim.now()
            || self.valid_until_us <= self.at_us
            || self.revision != sim.revision()
            || self.loads.len() > sim.members.len()
        {
            return Err("mismatched field frame, time, revision or size".into());
        }
        let mut seen = BTreeSet::new();
        for load in &self.loads {
            if !seen.insert(load.member)
                || !sim.members.contains_key(&load.member)
                || !(0.0..=1e4).contains(&load.point_m.coords.norm())
                || !(0.0..=1e12).contains(&load.force_n.norm())
                || !(0.0..=1e12).contains(&load.torque_nm.norm())
                || load.heat_mw > 1_000_000_000_000
            {
                return Err(format!("invalid external load for member {}", load.member));
            }
        }
        Ok(())
    }
}

/// Optional companion to the original scenario format. One qualified sample
/// or null for each interval. A sample lapses precisely at the right edge.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FieldTape {
    pub version: u32,
    pub scenario: Scenario,
    pub inputs: Vec<Option<FieldSample>>,
}
impl FieldTape {
    fn check(&self) -> Result<(), String> {
        if self.version != VERSION || self.inputs.len() != self.scenario.segments.len() {
            return Err("invalid field tape version or sample count".into());
        }
        Ok(())
    }

    pub fn start(&self) -> Result<(Simulation, Vec<Event>), String> {
        self.check()?;
        self.scenario.start()
    }

    pub fn run(&self) -> Result<Report, String> {
        self.check()?;
        self.scenario.run_inner(Some(&self.inputs))
    }
}

/// Accumulated external nJ may exceed the largest exact JavaScript integer.
pub(crate) mod count {
    use serde::{Deserialize, Deserializer, Serializer};
    pub fn serialize<S: Serializer>(v: &u128, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(v)
    }
    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<u128, D::Error> {
        let v = String::deserialize(d)?;
        v.parse::<u128>()
            .ok()
            .filter(|x| x.to_string() == v)
            .ok_or_else(|| serde::de::Error::custom("invalid external heat count"))
    }
}
