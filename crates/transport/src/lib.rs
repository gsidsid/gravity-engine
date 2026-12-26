//! Generated, versioned session messages. No flight or gameplay dependencies.
pub mod wire {
    include!(concat!(env!("OUT_DIR"), "/gravity.session.v1.rs"));
}

use anyhow::{Result, ensure};
use gravity_authority::{Actor, Domain, Model, Slot};
use prost::Message;
use serde::{Serialize, de::DeserializeOwned};
use std::{collections::BTreeMap, time::Duration};
#[cfg(feature = "client")]
pub mod client;
pub mod foresight;
pub mod replication;
#[cfg(feature = "server")]
pub mod server;

pub const VERSION: u32 = 1;
pub const FRAME_LIMIT: usize = 65_536;
/// Sections in the view of one recipient.
pub const SECTION_LIMIT: usize = 2048;
pub const ORIGIN: &str = "http://127.0.0.1:5173";
/// A client that names this stays connected when its pilot enters a region with another
/// clock. It gets a second welcome, and starts again from the frames that follow.
pub const REGIONS: &str = "regions.1";
pub type Sections = BTreeMap<String, wire::Payload>;
/// The latest state of one region of a world, or its outline.
pub struct Seen<'a, T> {
    pub state: &'a T,
    /// The time of the universe when this state was due.
    pub universe_us: i64,
    /// How fast the clock of the region runs, where 1 is as fast as the universe. It is 0
    /// for entities between two regions, which nobody computes.
    pub rate: f64,
    /// The region whose clock is that of the universe.
    pub sky: bool,
    /// How long this state may be continued for want of a newer one.
    pub ahead_us: i64,
    /// Show only these entities. They have left this region and have not been seen in
    /// another one yet, so this is the last state with them.
    pub only: Option<&'a [u64]>,
}
/// One region as a planner sees it.
pub struct Place<'a, M> {
    pub domain: &'a str,
    pub seen: Seen<'a, Domain<M>>,
    /// The mean time that a tick takes lately, its commit included.
    pub load: Duration,
}
/// A change of regions that a planner asks for. One that can't happen now, for example
/// because contact came first, changes nothing.
#[derive(Clone, Debug, PartialEq)]
pub enum Move {
    /// These entities leave the sky for this open region, or for a new one.
    Split { ids: Vec<u64>, into: Option<String> },
    /// These entities of a region return to the sky.
    Merge { region: String, ids: Vec<u64> },
}
/// Decides which entities need a clock of their own. It runs on a thread of its own, on
/// states that the regions have already published, and may keep what it learns.
pub trait Planner<M>: Send {
    /// The first place is the sky. `ahead` is how long an order can take to have effect.
    fn plan(&mut self, places: &[Place<M>], ahead: Duration) -> Result<Vec<Move>>;
}
/// All wire translation is in the application root. The host cannot serialize
/// a world into a client stream by accident. This is the only projection API.
pub trait Adapter: Clone + Send + Sync + 'static {
    type Simulation: Model + Send + Sync;
    /// What the other regions of a world have to know about one to show it. It goes to
    /// other machines too, so it should be small.
    type Outline: Serialize + DeserializeOwned + Send + Sync + 'static;
    fn features(&self) -> &[&str];
    fn rules(&self) -> &str;
    fn content(&self) -> &str;
    fn action(&self, payload: &wire::Payload) -> Result<<Self::Simulation as Model>::Action>;
    fn control(&self, payload: &wire::Payload) -> Result<<Self::Simulation as Model>::Control>;
    fn project(&self, world: &Domain<Self::Simulation>, actor: Actor) -> Result<Sections>;
    /// How clients predict these sections. A client that names the same rules when it
    /// joins gets a section only when its own prediction is noticeably wrong.
    fn foresight(&self) -> &'static dyn foresight::Foresight {
        &foresight::Still
    }
    /// The view of a client that predicts. It may hold more than [`Self::project`],
    /// because what the client foresees is not sent again.
    fn survey(&self, world: &Domain<Self::Simulation>, actor: Actor) -> Result<Sections> {
        self.project(world, actor)
    }
    /// Whether this is the region with the pilot's own entity. The pilot follows it.
    fn home(&self, _world: &Domain<Self::Simulation>, _actor: Actor) -> bool {
        false
    }
    /// Only [`Self::look`] reads it. A pilot must never get one, because it also holds
    /// what they can't see.
    fn outline(&self, _world: &Domain<Self::Simulation>) -> Result<Self::Outline> {
        anyhow::bail!("this world has only one region")
    }
    /// The outline of entities on their way to the region `guide`, whose motion carries
    /// them from their own time to that of the universe.
    fn guided(&self, outline: Self::Outline, _guide: &Self::Outline) -> Self::Outline {
        outline
    }
    /// The view of a pilot in `own` who can also see into the other regions. If an entity
    /// is in more than one of `others`, the last one counts. `ahead` is
    /// set for a client that predicts.
    fn look(
        &self,
        own: Seen<Domain<Self::Simulation>>,
        _others: &[Seen<Self::Outline>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        if ahead {
            self.survey(own.state, actor)
        } else {
            self.project(own.state, actor)
        }
    }
    /// Without one, nothing leaves the sky unless a [`server::Control`] says so.
    fn planner(&self) -> Option<Box<dyn Planner<Self::Simulation>>> {
        None
    }
    fn query(&self, _view: &Sections, _payload: &wire::Payload) -> Result<wire::Payload> {
        anyhow::bail!("unsupported query")
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
        Ok(wire::Event {
            seq: e.seq,
            at_us: e.at_us,
            subject: e.subject,
            kind: e.kind.clone(),
            cause: e.cause.clone(),
            detail: e.detail.clone(),
        })
    }
}
pub fn packet(
    universe: &str,
    domain: &str,
    session: &str,
    seq: u64,
    body: wire::packet::Body,
) -> wire::Packet {
    wire::Packet {
        major: VERSION,
        minor: 0,
        universe: universe.into(),
        domain: domain.into(),
        session: session.into(),
        sequence: seq,
        body: Some(body),
    }
}
impl From<Slot> for wire::Slot {
    fn from(slot: Slot) -> Self {
        Self {
            entity: slot.entity,
            channel: slot.channel,
        }
    }
}
impl From<wire::Slot> for Slot {
    fn from(slot: wire::Slot) -> Self {
        Self {
            entity: slot.entity,
            channel: slot.channel,
        }
    }
}
pub fn valid_id(s: &str) -> bool {
    (1..=64).contains(&s.len())
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_.-".contains(&c))
}
pub fn payload(name: &str, value: &impl Message) -> wire::Payload {
    wire::Payload {
        feature: name.into(),
        data: value.encode_to_vec(),
    }
}
pub fn parse_order<A: Adapter>(
    adapter: &A,
    c: wire::Command,
) -> Result<gravity_authority::Order<<A::Simulation as Model>::Action>> {
    use gravity_authority::{Op, Order};
    ensure!(valid_id(&c.id) && c.lease.len() <= 64, "invalid identity");
    let slot = c.slot.ok_or_else(|| anyhow::anyhow!("slot required"))?;
    ensure!(slot.entity > 0 && slot.channel > 0, "invalid control scope");
    let op = match c.op {
        Some(wire::command::Op::Claim(true)) if c.lease.is_empty() => Op::Claim,
        Some(wire::command::Op::Release(true)) => Op::Release,
        Some(wire::command::Op::Invoke(p)) if adapter.features().contains(&p.feature.as_str()) => {
            Op::Invoke(adapter.action(&p)?)
        }
        _ => anyhow::bail!("invalid operation"),
    };
    let (Some(epoch), Some(config), Some(expires_us)) = (c.owner_epoch, c.config, c.expires_us)
    else {
        anyhow::bail!("missing preconditions")
    };
    Ok(Order {
        id: c.id,
        slot: slot.into(),
        epoch,
        config,
        expires_us,
        lease: c.lease,
        op,
    })
}
