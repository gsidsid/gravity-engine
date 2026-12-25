//! Private, in-memory laboratory for any gravity_authority::Model. Each cut
//! captures one sealed state and the command identities that led to it. Only
//! the owner-provided observer can turn it into a public reading. There is no
//! live authority handle or grant endpoint in this crate.
use bincode::Options as _;
use gravity_authority::{Actor, Domain, Effects, Input, Model, Sealed};
use gravity_runtime::Id;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    sync::Arc,
    time::{Duration, Instant},
};

#[cfg(feature = "orbital")]
pub mod orbital;

pub type Script<M> = BTreeMap<u64, Vec<Sealed<M>>>;
pub type Hash = [u8; 32];

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Signature {
    pub profile: String,
    pub rules: String,
    pub content: String,
    pub seed: Id,
}
impl Signature {
    fn check(&self) -> Result<(), String> {
        if [&self.profile, &self.rules, &self.content]
            .iter()
            .any(|s| s.is_empty() || s.len() > 256 || s.chars().any(char::is_control))
        {
            return Err("missing or invalid branch identity".into());
        }
        Ok(())
    }
}

const CUT_LIMIT: u64 = 64 * 1024 * 1024;
fn encode<T: Serialize + ?Sized>(value: &T) -> Result<Vec<u8>, String> {
    bincode::DefaultOptions::new()
        .with_fixint_encoding()
        .with_limit(CUT_LIMIT)
        .serialize(value)
        .map_err(|e| e.to_string())
}
fn decode<T: DeserializeOwned>(value: &[u8]) -> Result<T, String> {
    if value.len() > CUT_LIMIT as usize {
        return Err("snapshot limit".into());
    }
    bincode::DefaultOptions::new()
        .with_fixint_encoding()
        .with_limit(CUT_LIMIT)
        .reject_trailing_bytes()
        .deserialize(value)
        .map_err(|e| e.to_string())
}
pub fn hash<T: Serialize + ?Sized>(value: &T) -> Result<Hash, String> {
    Ok(Sha256::digest(encode(value)?).into())
}
pub fn hex(h: &Hash) -> String {
    let mut dst = String::with_capacity(64);
    const DIGITS: &[u8] = b"0123456789abcdef";
    for n in h {
        dst.push(DIGITS[usize::from(n >> 4)] as char);
        dst.push(DIGITS[usize::from(n & 15)] as char)
    }
    dst
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Proof {
    pub tick: u64,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub input: Hash,
    pub effects: Hash,
    pub state: Hash,
    pub history: Hash,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Reason {
    Initial,
    Input,
    Effects,
    State,
    Time,
    History,
    Missing,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Difference {
    pub tick: u64,
    pub reason: Reason,
    pub left: Option<Proof>,
    pub right: Option<Proof>,
}
/// Compare known, contiguous histories of the same profile family. The first
/// mismatched input is distinguished from a divergent result on equal input.
pub fn compare(left: &[Proof], right: &[Proof]) -> Option<Difference> {
    for i in 0..left.len().max(right.len()) {
        let a = left.get(i).copied();
        let b = right.get(i).copied();
        if a == b {
            continue;
        }
        let reason = match (a, b) {
            (Some(x), Some(y)) if x.tick != y.tick || x.at_us != y.at_us => Reason::Time,
            (Some(x), Some(_)) if x.tick == 0 => Reason::Initial,
            (Some(x), Some(y)) if x.input != y.input => Reason::Input,
            (Some(x), Some(y)) if x.effects != y.effects => Reason::Effects,
            (Some(x), Some(y)) if x.state != y.state => Reason::State,
            (Some(_), Some(_)) => Reason::History,
            _ => Reason::Missing,
        };
        let tick = a.iter().chain(&b).map(|p| p.tick).min().unwrap();
        return Some(Difference {
            tick,
            reason,
            left: a,
            right: b,
        });
    }
    None
}

#[derive(Serialize, Deserialize)]
struct Image<M> {
    format: u32,
    signature: Signature,
    genesis: Hash,
    proof: Proof,
    world: Domain<M>,
    commands: BTreeSet<(Actor, String)>,
}
/// Shares the immutable encoded bytes cheaply. Forks reconstruct all model
/// state including solver memory. Use only with a trusted local checkpoint.
#[derive(Clone)]
pub struct Cut {
    bytes: Arc<[u8]>,
    fingerprint: Hash,
}
impl Cut {
    pub fn as_bytes(&self) -> &[u8] {
        &self.bytes
    }
    pub fn fingerprint(&self) -> Hash {
        self.fingerprint
    }
    pub fn from_bytes(raw: &[u8], expected: Hash) -> Result<Self, String> {
        if raw.len() > CUT_LIMIT as usize || Hash::from(Sha256::digest(raw)) != expected {
            return Err("cut fingerprint or size mismatch".into());
        }
        Ok(Cut {
            bytes: raw.into(),
            fingerprint: expected,
        })
    }
}
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "orbital", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Driver {
    #[default]
    Virtual,
    Paced,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[cfg_attr(feature = "orbital", derive(schemars::JsonSchema))]
#[serde(default, deny_unknown_fields)]
pub struct Budget {
    pub steps: u64,
    pub wall_ms: u64,
    pub trace_bytes: usize,
    pub checkpoint_bytes: usize,
}
impl Default for Budget {
    fn default() -> Self {
        Self {
            steps: 120000,
            wall_ms: 30000,
            trace_bytes: 32 * 1024 * 1024,
            checkpoint_bytes: 32 * 1024 * 1024,
        }
    }
}
impl Budget {
    fn check(&self) -> Result<(), String> {
        if self.steps == 0
            || self.steps > 5_000_000
            || !(1..=3_600_000).contains(&self.wall_ms)
            || self.trace_bytes > 256 * 1024 * 1024
            || self.checkpoint_bytes > 256 * 1024 * 1024
        {
            return Err("invalid run budget".into());
        }
        Ok(())
    }
}

pub struct Frame<'a, M: Model> {
    pub state: &'a Domain<M>,
    pub effects: &'a Effects,
    pub proof: &'a Proof,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Stop {
    Target,
    Predicate,
    Steps,
    Wall,
    Cancelled,
    Trace,
}
pub struct Run {
    pub reason: Stop,
    pub trace: Vec<Proof>,
    pub checkpoints: BTreeMap<u64, Cut>,
    pub checkpoint_bytes: usize,
    pub elapsed: Duration,
}
/// Run configuration is parent-owned and can be freely varied on a fork.
pub struct Options<'a> {
    pub through: u64,
    pub driver: Driver,
    pub budget: Budget,
    pub save: &'a BTreeSet<u64>,
}

pub struct Branch<M: Model>(Image<M>);
impl<M: Model> Branch<M> {
    pub fn genesis(signature: Signature, world: Domain<M>) -> Result<Self, String> {
        signature.check()?;
        world.validate()?;
        if world.tick != 0 {
            return Err("genesis must be at tick zero".into());
        }
        let state = hash(&world)?;
        let history = hash(&(1u32, &signature, state))?;
        let proof = Proof {
            tick: 0,
            at_us: world.now,
            input: hash(&signature)?,
            effects: hash(&Effects::default())?,
            state,
            history,
        };
        Ok(Self(Image {
            format: 1,
            signature,
            genesis: history,
            proof,
            world,
            commands: Default::default(),
        }))
    }
    pub fn id(&self) -> Hash {
        self.0.genesis
    }
    pub fn signature(&self) -> &Signature {
        &self.0.signature
    }
    pub fn proof(&self) -> Proof {
        self.0.proof
    }
    pub fn state(&self) -> &Domain<M> {
        &self.0.world
    }
    pub fn cut(&self) -> Result<Cut, String> {
        let bytes = encode(&self.0)?;
        let fingerprint = Sha256::digest(&bytes).into();
        Ok(Cut {
            bytes: bytes.into(),
            fingerprint,
        })
    }
    pub fn fork(&self) -> Result<Self, String> {
        self.restore(&self.cut()?)
    }
    pub fn restore(&self, cut: &Cut) -> Result<Self, String> {
        let image: Image<M> = decode(&cut.bytes)?;
        if image.format != 1
            || image.signature != self.0.signature
            || image.genesis != self.id()
            || image.proof.tick != image.world.tick
            || image.proof.at_us != image.world.now
            || image.proof.state != hash(&image.world)?
        {
            return Err("incompatible or corrupt laboratory cut".into());
        }
        image.world.validate()?;
        Ok(Self(image))
    }
    /// The tape contains sealed input, after retry resolution. Reused IDs
    /// never reach the model a second time. An invalid step leaves no mark.
    pub fn step(&mut self, input: &[Sealed<M>]) -> Result<Effects, String> {
        if input.len() > gravity_authority::MAX_INPUTS {
            return Err("batch too large".into());
        }
        let mut added = BTreeSet::new();
        for cmd in input {
            if let Input::Command(c) = cmd {
                let id = (c.session.actor, c.order.id.clone());
                if id.1.is_empty()
                    || id.1.len() > 64
                    || self.0.commands.contains(&id)
                    || !added.insert(id)
                {
                    return Err("duplicate or invalid command in sealed input".into());
                }
            }
        }
        if self.0.commands.len() + added.len() > 100_000 {
            return Err("command history budget".into());
        }
        let (next, effects) = self.0.world.propose(input)?;
        let input = hash(input)?;
        let state = hash(&next)?;
        let emitted = hash(&effects)?;
        let history = hash(&(
            self.0.proof.history,
            next.tick,
            next.now,
            input,
            emitted,
            state,
        ))?;
        self.0.proof = Proof {
            tick: next.tick,
            at_us: next.now,
            input,
            effects: emitted,
            state,
            history,
        };
        self.0.world = next;
        self.0.commands.extend(added);
        Ok(effects)
    }

    /// Exact cadence, never skip a simulation step to catch up with wall
    /// time. All budgets and cancellation are checked at every sealed cut.
    /// Runtime callbacks are local, trusted and must be bounded themselves.
    pub fn run(
        &mut self,
        script: &Script<M>,
        options: Options<'_>,
        mut cancelled: impl FnMut() -> bool,
        mut visit: impl FnMut(Frame<'_, M>) -> Result<bool, String>,
    ) -> Result<Run, String> {
        let Options {
            through,
            driver,
            budget,
            save,
        } = options;
        budget.check()?;
        let start = Instant::now();
        let wall = Duration::from_millis(budget.wall_ms);
        let mut trace = vec![];
        let mut checkpoints = BTreeMap::new();
        let mut used = 0;
        let origin = self.state().now;
        let initial = self.state().tick;
        if through < initial || script.contains_key(&0) {
            return Err("invalid tick range".into());
        }
        self.state().boundary(through)?;
        let reason = 'drive: loop {
            if save.contains(&self.state().tick) && used < budget.checkpoint_bytes {
                let cut = self.cut()?;
                let size = cut.as_bytes().len();
                if size <= budget.checkpoint_bytes - used {
                    used += size;
                    checkpoints.insert(self.state().tick, cut);
                }
            }
            if self.state().tick == through {
                break Stop::Target;
            }
            if cancelled() {
                break Stop::Cancelled;
            }
            if self.state().tick - initial >= budget.steps {
                break Stop::Steps;
            }
            if (trace.len() + 1) * std::mem::size_of::<Proof>() > budget.trace_bytes {
                break Stop::Trace;
            }
            let tick = self.state().tick + 1;
            if driver == Driver::Paced {
                let edge = self.state().boundary(tick)?;
                let wait = Duration::from_micros(edge.abs_diff(origin));
                while let Some(left) = wait.checked_sub(start.elapsed()) {
                    if start.elapsed() >= wall {
                        break 'drive Stop::Wall;
                    }
                    if cancelled() {
                        break 'drive Stop::Cancelled;
                    }
                    std::thread::sleep(left.min(Duration::from_millis(5)))
                }
            }
            if start.elapsed() >= wall {
                break Stop::Wall;
            }
            let effects = self
                .step(script.get(&tick).map(Vec::as_slice).unwrap_or_default())
                .map_err(|cause| format!("tick {tick}: {cause}"))?;
            trace.push(self.proof());
            let stop = visit(Frame {
                state: self.state(),
                effects: &effects,
                proof: &self.0.proof,
            })?;
            if start.elapsed() > wall {
                break Stop::Wall;
            }
            if stop {
                break Stop::Predicate;
            }
        };
        Ok(Run {
            reason,
            trace,
            elapsed: start.elapsed(),
            checkpoints,
            checkpoint_bytes: used,
        })
    }
}
/// Find the last possible shared boundary by exact serialized inputs. Only
/// use after the two genesis IDs match. Cadence is part of that identity.
pub fn common_through<M: Model>(a: &Script<M>, b: &Script<M>, through: u64) -> Result<u64, String> {
    let ticks = a
        .range(..=through)
        .chain(b.range(..=through))
        .map(|(&t, _)| t)
        .collect::<BTreeSet<_>>();
    for tick in ticks {
        if tick == 0 {
            return Err("input cannot target genesis".into());
        }
        let x = a.get(&tick).map(Vec::as_slice).unwrap_or_default();
        let y = b.get(&tick).map(Vec::as_slice).unwrap_or_default();
        if encode(x)? != encode(y)? {
            return Ok(tick - 1);
        }
    }
    Ok(through)
}
