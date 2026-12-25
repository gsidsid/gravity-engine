//! Bounded private counterfactuals. This crate has no live-world, database,
//! renderer or network capability. An adapter owns only an authorized projection.
//! Clones must be isolated, and serialized data must cover every dependency.
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};

#[cfg(feature = "flight")]
pub mod flight;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Source {
    pub scope: String,
    pub generation: Id,
    pub subject: Id,
    pub owner_epoch: Id,
    pub config: Id,
    pub revision: Id,
    pub rules: String,
    pub content: String,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub valid_until_us: i64,
}
impl Source {
    fn check(&self) -> Result<(), String> {
        if [&self.scope, &self.rules, &self.content]
            .iter()
            .any(|s| s.is_empty() || s.len() > 256 || s.chars().any(char::is_control))
            || self.valid_until_us < self.at_us
        {
            return Err("invalid observation provenance".into());
        }
        Ok(())
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Stage<E> {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub edit: Option<E>,
}
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Limits {
    pub work: u32,
    pub stages: u32,
    pub horizon_us: u64,
    pub cache_bytes: u32,
    pub output_bytes: u32,
}
impl Default for Limits {
    fn default() -> Self {
        Self {
            work: 120_000,
            stages: 256,
            horizon_us: 604_800_000_000,
            cache_bytes: 2 * 1024 * 1024,
            output_bytes: 2 * 1024 * 1024,
        }
    }
}
impl Limits {
    fn check(&self) -> Result<(), String> {
        if !(1..=2_000_000).contains(&self.work)
            || !(1..=4096).contains(&self.stages)
            || self.horizon_us > 365 * 86_400_000_000
            || self.cache_bytes > 16 * 1024 * 1024
            || !(1..=16 * 1024 * 1024).contains(&self.output_bytes)
        {
            return Err("invalid forecast limits".into());
        }
        Ok(())
    }
}
pub struct Meter<'a> {
    left: u32,
    cancel: &'a mut dyn FnMut() -> bool,
}
impl Meter<'_> {
    pub fn charge(&mut self, units: u32) -> Result<(), String> {
        if (self.cancel)() {
            return Err("CANCELLED".into());
        }
        self.left = self.left.checked_sub(units).ok_or("WORK_LIMIT")?;
        Ok(())
    }
}
/// A step advances work to its instant and applies one optional edit in the
/// model’s normal causal order, including same-time internal events. Output may include assumptions
/// and attributed diagnostics. Never pass the privileged authority as the model.
pub trait Predictor: Clone + Serialize {
    type Edit: Serialize;
    type Reading: Clone + Serialize;
    fn validate(&self, source: &Source) -> Result<(), String>;
    fn step(
        &mut self,
        stage: &Stage<Self::Edit>,
        meter: &mut Meter<'_>,
    ) -> Result<Self::Reading, String>;
}
#[derive(Clone, Debug, Serialize)]
pub struct Trace<R> {
    pub source: Source,
    pub readings: Vec<R>,
    pub reused: usize,
    pub work: u32,
    pub retained_bytes: usize,
    pub cached_stages: usize,
}
struct Prefix<P: Predictor> {
    input: Vec<u8>,
    state: P,
    reading: P::Reading,
    bytes: usize,
    output: usize,
}
pub struct Cache<P: Predictor> {
    key: Vec<u8>,
    prefix: Vec<Prefix<P>>,
}
impl<P: Predictor> Default for Cache<P> {
    fn default() -> Self {
        Self {
            key: vec![],
            prefix: vec![],
        }
    }
}
fn size(value: &impl Serialize) -> Result<usize, String> {
    bincode::serialized_size(value)
        .map_err(|e| e.to_string())?
        .try_into()
        .map_err(|_| "oversize forecast".into())
}
fn key(value: &impl Serialize) -> Result<Vec<u8>, String> {
    if size(value)? > 1_048_576 {
        return Err("oversize branch input".into());
    }
    bincode::serialize(value).map_err(|e| e.to_string())
}
impl<P: Predictor> Cache<P> {
    pub fn clear(&mut self) {
        self.key.clear();
        self.prefix.clear();
    }
    pub fn run(
        &mut self,
        source: &Source,
        initial: &P,
        stages: &[Stage<P::Edit>],
        limits: Limits,
    ) -> Result<Trace<P::Reading>, String> {
        self.run_if(source, initial, stages, limits, || false)
    }
    /// Only the most recent successful path is retained. Reuse halts at the first
    /// changed cause, including a different root with the same revision label.
    /// Failed or cancelled runs never replace a known-good cache.
    pub fn run_if(
        &mut self,
        source: &Source,
        initial: &P,
        stages: &[Stage<P::Edit>],
        limits: Limits,
        mut cancelled: impl FnMut() -> bool,
    ) -> Result<Trace<P::Reading>, String> {
        source.check()?;
        limits.check()?;
        initial.validate(source)?;
        if stages.is_empty() || stages.len() > limits.stages as usize {
            return Err("STAGE_LIMIT".into());
        }
        let mut previous = source.at_us;
        for (index, step) in stages.iter().enumerate() {
            if (index > 0 && step.at_us == previous)
                || step.at_us < previous
                || step.at_us.abs_diff(source.at_us) > limits.horizon_us
            {
                return Err("invalid stage time or horizon".into());
            }
            previous = step.at_us;
        }
        let root = key(&(source, initial))?;
        let mut meter = Meter {
            left: limits.work,
            cancel: &mut cancelled,
        };
        let mut readings = Vec::with_capacity(stages.len());
        let mut state = initial.clone();
        let mut reuse = self.key == root;
        let mut reused = 0;
        let mut stored = root.len();
        let mut keep = stored <= limits.cache_bytes as usize;
        let mut output = size(source)?;
        let mut suffix = vec![];
        for (index, stage) in stages.iter().enumerate() {
            meter.charge(1)?;
            let input = key(stage)?;
            if reuse
                && keep
                && let Some(h) = self.prefix.get(index).filter(|v| v.input == input)
                && stored + h.bytes <= limits.cache_bytes as usize
            {
                stored += h.bytes;
                output += h.output;
                state = h.state.clone();
                readings.push(h.reading.clone());
                reused += 1;
            } else {
                reuse = false;
                let reading = state
                    .step(stage, &mut meter)
                    .map_err(|e| format!("stage {index} at {}: {e}", stage.at_us))?;
                let length = size(&reading)?;
                output += length;
                if keep {
                    let bytes = input.len() + size(&state)? + length;
                    if stored + bytes <= limits.cache_bytes as usize {
                        stored += bytes;
                        suffix.push(Prefix {
                            input,
                            state: state.clone(),
                            reading: reading.clone(),
                            bytes,
                            output: length,
                        });
                    } else {
                        keep = false;
                    }
                }
                readings.push(reading);
            }
            if output > limits.output_bytes as usize {
                return Err("OUTPUT_LIMIT".into());
            }
        }
        meter.charge(0)?;
        if root.len() <= limits.cache_bytes as usize {
            self.key = root;
            self.prefix.truncate(reused);
            self.prefix.append(&mut suffix);
        } else {
            self.clear();
            stored = 0;
        }
        Ok(Trace {
            source: source.clone(),
            readings,
            reused,
            work: limits.work - meter.left,
            retained_bytes: stored,
            cached_stages: self.prefix.len(),
        })
    }
}
