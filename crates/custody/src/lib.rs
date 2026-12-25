//! A native composition joining the existing physical evaluator, authority
//! chronicle, optional stock service and exclusive cross-domain handoff.
//! Application policy selects the routes. Only Writer admits sealed input.
use gravity_authority::{Actor, Call, Domain, Emit, Event, Model, Op, Order, Permit, Slot};
use gravity_cosmos::jump::{Arrival, Exclusion, Jump};
use gravity_coupling::{
    Physical, Reference,
    rig::{Hardware, Rig},
};
use gravity_fleet::{Action as Pilot, Fleet, Manual, Ship};
use gravity_processes::{Action as Stock, Book, Cause, Entry, Id, Kind, Parcel, Status};
use gravity_runtime::{Clock, Phase};
use gravity_store::{Key, decode, digest, encode};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
mod audit;
mod district;
mod projection;
mod storage;
mod transit;
pub use audit::{Report, reconcile};
pub use storage::{Writer, disposition, install, pending};

pub const VERSION: u32 = 1;
pub const RULES: &str = "gravity.custody/1.physical/1.5.processes/1.jump/1";
const MAX_CHANGES: usize = 4096;
const MAX_TRANSFER: usize = 8 * 1024 * 1024;
const MAX_CATCHUP: u64 = 240;
type Sim<T> = std::result::Result<T, String>;
fn txt(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn bytes(value: &impl Serialize) -> Sim<Vec<u8>> {
    encode(value).map_err(txt)
}
fn checked_name(name: &str) -> bool {
    Key::new("world", name).is_ok()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Failure {
    /// Keep the actual disconnected hardware available for later recovery.
    DeliverDisabled,
    /// Archive custody and cancel outstanding obligations at the first
    /// committed cadence boundary witnessing a failed rig.
    Retire,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum Law {
    /// Isolated continuation in the same physical frame and field.
    Drift { duration_us: i64, cost_mj: u64 },
    /// No propulsive actions in this profile. Other clocks continue normally.
    Jump(Box<Jump>),
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Route {
    pub law: Law,
    pub on_failure: Failure,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum Action {
    Pilot(Pilot),
    Stock(Stock),
    Deliver {
        to: u64,
        epoch: u64,
        parcel: Parcel,
    },
    Prepare {
        destination: String,
    },
    Depart {
        destination: String,
    },
    /// Private incoming decision. Never accepted through a user submission.
    #[doc(hidden)]
    Gate(Decision),
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Decision {
    anchor: Vec<u8>,
    admit: bool,
}
pub fn stock_slot(entity: u64) -> Slot {
    Slot { entity, channel: 2 }
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Notice {
    pub id: String,
    pub destination: String,
    pub version: u32,
    pub revision: u64,
    pub digest: Vec<u8>,
    pub next_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Disposition {
    Waiting { reason: String, notice: Notice },
    Installed { at_us: i64, entity: u64, epoch: u64 },
    Retired { at_us: i64, entity: u64, epoch: u64 },
}
impl Disposition {
    pub fn terminal(&self) -> bool {
        !matches!(self, Self::Waiting { .. })
    }
}
#[derive(Clone, Serialize, Deserialize)]
struct Spool {
    destination: String,
    started_us: i64,
    revision: u64,
    epoch: u64,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct District {
    name: String,
    frame: String,
    epoch_us: i64,
    hz: u32,
    tick: u64,
    pub physical: Physical,
    books: BTreeMap<u64, Book>,
    routes: BTreeMap<String, Route>,
    preparing: BTreeMap<u64, Spool>,
    chain: Vec<u8>,
    /// Derived transaction output. The canonical digest chain above commits
    /// to the exact bytes. The first interval of each proposal resets this.
    #[serde(skip)]
    changes: std::sync::Arc<Vec<Staged>>,
}
#[derive(Clone)]
struct Staged {
    change: Change,
    payload: Vec<u8>,
    chain: Vec<u8>,
    transfer: Option<(Vec<u8>, Disposition)>,
}
#[derive(Clone, Serialize, Deserialize)]
enum Change {
    Stock(Entry),
    Departure(Box<Ticket>),
    Transition {
        prior: Notice,
        ticket: Box<Ticket>,
        disposition: Disposition,
        events: Vec<Event>,
    },
}
#[derive(Clone, Serialize, Deserialize)]
struct Ticket {
    version: u32,
    revision: u64,
    id: String,
    source: String,
    destination: String,
    root: u64,
    departing_epoch: u64,
    departed_us: i64,
    maturity_us: i64,
    spent_mj: u64,
    failure: Failure,
    /// The local identity of every welded part and every account must remain
    /// frozen. Asset ownership may evolve under previously accepted agreements.
    children: BTreeSet<(i16, u64)>,
    anchor: Domain<transit::Carrier>,
}

fn check_book(book: &Book, root: u64, ship: &Ship, at: i64) -> Sim<()> {
    book.validate().map_err(txt)?;
    if book.site() != Id(root)
        || book.now() != at
        || book.mass_mg().map_err(txt)? != ship.vehicle.cargo_mg
    {
        return Err("inventory location, clock or mass mismatch".into());
    }
    // Physical exchanges across the hull need a declared parcel velocity.
    // A recipe cannot stand in for an external momentum source.
    for account in book.accounts().values() {
        if account.kind != Kind::Storage
            && account
                .capacity
                .keys()
                .any(|unit| book.catalog().units[unit].mass_mg != 0)
        {
            return Err("use a physical transfer for massive stock".into());
        }
    }
    Ok(())
}
fn record(entry: &Entry, out: &mut Emit) -> Sim<()> {
    let code = match entry.status {
        Status::Offered => "OFFERED",
        Status::Held => "HELD",
        Status::Accepted => "ACCEPTED",
        Status::Working => "WORKING",
        Status::Paused => "PAUSED",
        Status::Completed => "COMPLETED",
        Status::Limited => "LIMITED",
        Status::Released => "RELEASED",
        Status::Interrupted => "INTERRUPTED",
        Status::Expired => "EXPIRED",
    };
    let detail = bytes(&(entry.at_us, entry.claim, entry.lots))?;
    for &actor in &entry.participants {
        let cause = if actor == entry.cause.actor {
            &entry.cause.command
        } else {
            ""
        };
        out.to(actor, entry.site.0, code, cause, &detail)?;
    }
    Ok(())
}

fn chain(previous: &[u8], tick: u64, ordinal: usize, payload: &[u8]) -> Vec<u8> {
    let mut b = Vec::with_capacity(previous.len() + 16 + payload.len());
    b.extend(previous);
    b.extend(tick.to_le_bytes());
    b.extend((ordinal as u64).to_le_bytes());
    b.extend(payload);
    digest(&b)
}
