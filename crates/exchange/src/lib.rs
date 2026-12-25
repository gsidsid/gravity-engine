//! Optional game policy over gravity-processes. A trusted clearing agent
//! holds finite warehouse, parcel, payment and escrow accounts. Players issue
//! typed intents. The same Market runs in a headless test or authority domain.
pub use gravity_authority::{Actor, Slot};
use gravity_processes::{Action as Stock, Book, Cause, Entry, Job, Leg, Status};
pub use gravity_processes::{Id, Quantities, UnitId};
use gravity_runtime::instant;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

mod accounts;
mod audit;
mod contracts;
mod dispatch;
pub mod example;
mod host;
mod orders;
mod pilot;
mod quotes;
pub use audit::Audit;
use pilot::Reading;
pub use pilot::{Decant, Dispatch, Manifest, Meter};
pub use quotes::{HaulQuote, HaulRequest, Level, Trade};
mod view;
pub use host::exchange_slot;
pub use view::{Depth, Progress, ShipView, View};

pub const RULES: &str = "gravity.exchange/1.processes/1";
/// One credit contains one million microcredits. Goods start at unit 2.
pub const MONEY: UnitId = 1;
const CLEARING: Actor = u32::MAX;
const MAX: u64 = 9_007_199_254_740_991;
const MAX_RECORDS: usize = 8192;
const MAX_ENTRIES: usize = 32_768;
const MAX_ORDERS: usize = 256;
const MAX_DURATION: i64 = 30 * 24 * 60 * 60 * 1_000_000;
fn ceil_rate(qty: u64, price: u64, scale: u64) -> Result<u64> {
    let wide = (u128::from(qty) * u128::from(price)).div_ceil(u128::from(scale));
    if wide > u128::from(MAX) {
        Err(Error::Overflow)
    } else {
        Ok(wide as u64)
    }
}
fn multiply(a: u64, b: u64) -> Result<u64> {
    ceil_rate(a, b, 1)
}
fn plus(a: u64, b: u64) -> Result<u64> {
    a.checked_add(b)
        .filter(|n| *n <= MAX)
        .ok_or(Error::Overflow)
}
fn due(now: i64, until: i64) -> bool {
    until
        .checked_sub(now)
        .is_some_and(|dt| (1..=MAX_DURATION).contains(&dt))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Error {
    Invalid,
    Access,
    Unavailable,
    Funds,
    Capacity,
    Volume,
    Fuel,
    Deadline,
    Overflow,
    Stale,
    Conflict,
    SelfTrade,
    Busy,
    Ineligible,
    Corrupt,
    Limit,
}
impl Error {
    pub fn code(self) -> &'static str {
        match self {
            Self::Invalid => "INVALID",
            Self::Access => "FORBIDDEN",
            Self::Unavailable => "UNAVAILABLE",
            Self::Funds => "INSUFFICIENT_UNRESERVED_STOCK",
            Self::Capacity => "MASS_LIMIT",
            Self::Volume => "VOLUME_LIMIT",
            Self::Fuel => "FUEL_LIMIT",
            Self::Deadline => "DEADLINE",
            Self::Overflow => "OVERFLOW",
            Self::Stale => "STALE",
            Self::Conflict => "ID_CONFLICT",
            Self::SelfTrade => "SELF_TRADE",
            Self::Busy => "BUSY",
            Self::Ineligible => "INELIGIBLE",
            Self::Corrupt => "INVARIANT",
            Self::Limit => "BUDGET",
        }
    }
}
impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.code())
    }
}
impl std::error::Error for Error {}
impl From<gravity_processes::Error> for Error {
    fn from(e: gravity_processes::Error) -> Self {
        use gravity_processes::Error as E;
        match e {
            E::Overspent => Self::Funds,
            E::NoSpace => Self::Capacity,
            E::Reserved => Self::Busy,
            E::Overflow => Self::Overflow,
            E::Limit => Self::Limit,
            E::Clock => Self::Deadline,
            _ => Self::Invalid,
        }
    }
}
pub type Result<T> = std::result::Result<T, Error>;
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Good {
    pub name: String,
    pub mass_mg: u64,
    pub volume_ml: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Port {
    pub name: String,
    pub operator: Actor,
    pub fuel_price_micro: u64,
    pub fuel_lots_per_second: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Participant {
    pub credit_micro: u64,
    /// Initial per-port warehouse lots.
    pub stock: BTreeMap<Id, Quantities>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Vehicle {
    pub owner: Actor,
    pub at: Id,
    pub dry_mg: u64,
    pub max_cargo_mg: u64,
    pub hold_ml: u64,
    pub tank_lots: u64,
    pub fuel_lots: u64,
    pub cargo: Quantities,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lane {
    pub from: Id,
    pub to: Id,
    #[serde(with = "instant")]
    pub duration_us: i64,
    pub max_wet_mg: u64,
    pub base_price_micro: u64,
    pub price_micro_per_kg: u64,
    pub fuel_base_lots: u64,
    pub fuel_lots_per_tonne: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Wreck {
    pub at: Id,
    pub contents: Quantities,
    #[serde(with = "instant")]
    pub claim_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Sponsor {
    pub issuer: Actor,
    pub customers: BTreeSet<Actor>,
    pub from: Id,
    pub to: Id,
    pub threshold: u32,
    pub budget_micro: u64,
    pub per_carrier_micro: u64,
    #[serde(with = "instant")]
    pub expires_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    pub goods: BTreeMap<UnitId, Good>,
    pub propellant: UnitId,
    pub ports: BTreeMap<Id, Port>,
    pub participants: BTreeMap<Actor, Participant>,
    pub vehicles: BTreeMap<Id, Vehicle>,
    pub lanes: Vec<Lane>,
    #[serde(default)]
    pub wrecks: BTreeMap<Id, Wreck>,
    #[serde(default)]
    pub sponsors: BTreeMap<Id, Sponsor>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Side {
    Buy,
    Sell,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LimitOrder {
    pub site: Id,
    pub good: UnitId,
    pub side: Side,
    pub lots: u64,
    pub limit_micro: u64,
    #[serde(with = "instant")]
    pub expires_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub enum Kind {
    Freight { origin: Id },
    Procurement,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Terms {
    pub kind: Kind,
    pub destination: Id,
    pub good: UnitId,
    pub lots: u64,
    pub reward_micro: u64,
    pub collateral_micro: u64,
    #[serde(with = "instant")]
    pub accept_by_us: i64,
    #[serde(with = "instant")]
    pub deliver_by_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub enum Action {
    Place(LimitOrder),
    CancelOrder {
        order: Id,
    },
    Load {
        ship: Id,
        good: UnitId,
        lots: u64,
    },
    Unload {
        ship: Id,
        good: UnitId,
        lots: u64,
    },
    Refuel {
        ship: Id,
        lots: u64,
        max_price_micro: u64,
    },
    StopService {
        ship: Id,
    },
    Launch {
        ship: Id,
        to: Id,
        max_price_micro: u64,
        sponsor: Option<Id>,
    },
    Offer(Terms),
    CancelOffer {
        contract: Id,
    },
    Accept {
        contract: Id,
        ship: Id,
    },
    Deliver {
        contract: Id,
    },
    Forfeit {
        contract: Id,
    },
    Claim {
        wreck: Id,
        ship: Id,
    },
    Recover {
        wreck: Id,
        claim: Id,
        good: UnitId,
        lots: u64,
    },
    Release {
        wreck: Id,
        claim: Id,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum OrderState {
    Open,
    Filled,
    Cancelled,
    Expired,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Order {
    #[serde(with = "instant")]
    pub submitted_us: i64,
    pub actor: Actor,
    pub terms: LimitOrder,
    pub remaining: u64,
    pub state: OrderState,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Fill {
    pub maker: Id,
    pub taker: Id,
    pub site: Id,
    pub good: UnitId,
    pub lots: u64,
    pub lot_price_micro: u64,
    #[serde(with = "instant")]
    pub at_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ContractState {
    Open,
    Accepted { carrier: Actor, ship: Id },
    Completed,
    Cancelled,
    Expired,
    Defaulted,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Acceptance {
    pub carrier: Actor,
    pub ship: Id,
    #[serde(with = "instant")]
    pub at_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Contract {
    #[serde(with = "instant")]
    pub submitted_us: i64,
    pub acceptance: Option<Acceptance>,
    pub issuer: Actor,
    pub terms: Terms,
    pub state: ContractState,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Proof {
    pub contract: Id,
    pub customer: Actor,
    pub carrier: Actor,
    pub ship: Id,
    pub voyage: Option<Id>,
    pub lots: u64,
    pub good: UnitId,
    #[serde(with = "instant")]
    pub delivered_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Subsidy {
    pub sponsor: Id,
    pub deliveries: Vec<Id>,
    pub paid_micro: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Quote {
    pub ship: Id,
    pub from: Id,
    pub to: Id,
    pub wet_mg: u64,
    pub fuel_lots: u64,
    pub gross_micro: u64,
    pub subsidy: Option<Subsidy>,
    pub charged_micro: u64,
    #[serde(with = "instant")]
    /// Planned ETA only in piloted mode. A trusted dock authorizes arrival.
    pub arrival_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Voyage {
    pub meter: Option<Meter>,
    pub quote: Quote,
    pub contract: Option<Id>,
    #[serde(with = "instant")]
    pub departed_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Location {
    Docked(Id),
    EnRoute(Id),
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Service {
    pub id: Id,
    pub site: Id,
    pub ship: Id,
    #[serde(with = "instant")]
    pub complete_us: i64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Salvage {
    Available,
    Reserved {
        claim: Id,
        ship: Id,
        #[serde(with = "instant")]
        until_us: i64,
    },
    Exhausted,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Outcome {
    Order {
        order: Id,
        remaining: u64,
        fills: Vec<Fill>,
    },
    Contract(Id),
    Delivered(Proof),
    Refueling(Service),
    Launched {
        voyage: Id,
        quote: Quote,
    },
    Decanted {
        request: Decant,
        transferred_mg: u64,
    },
    Metered {
        voyage: Id,
        meter: Meter,
    },
    Salvage(Salvage),
    Applied,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum EventKind {
    OrderExpired,
    OfferExpired,
    Default,
    Arrived,
    ServiceComplete,
    ClaimExpired,
    SponsorExpired,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub actor: Actor,
    pub kind: EventKind,
    pub reference: Id,
    #[serde(with = "instant")]
    pub at_us: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
enum Key {
    Wallet(Actor),
    Deposit(Actor),
    Store(Actor, Id),
    Escrow(Actor, Id),
    Cargo(Id),
    Tank(Id),
    Parcel(Actor, Id),
    Derelict(Id),
    Grant(Id),
    Burned,
}
use Key::*;
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct State {
    piloted: bool,
    remainders: BTreeMap<Id, u64>,
    profile: Profile,
    book: Book,
    accounts: BTreeMap<Key, Id>,
    next_id: u64,
    orders: BTreeMap<Id, Order>,
    fills: Vec<Fill>,
    contracts: BTreeMap<Id, Contract>,
    deliveries: BTreeMap<Id, Proof>,
    ships: BTreeMap<Id, Location>,
    voyages: BTreeMap<Id, Voyage>,
    services: BTreeMap<Id, Service>,
    salvage: BTreeMap<Id, Salvage>,
    expired_sponsors: BTreeSet<Id>,
    entries: Vec<Entry>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
enum Intent {
    Player(Action),
    Depart(Dispatch, Reading),
    Decant(Decant),
    Observe {
        voyage: Id,
        reading: Reading,
        docked: Option<Id>,
    },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Receipt {
    ordinal: u32,
    request: Intent,
    result: Result<Outcome>,
    #[serde(with = "instant")]
    at_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Market {
    schema: u32,
    epoch_us: i64,
    state: State,
    receipts: BTreeMap<(Actor, String), Receipt>,
}
impl Market {
    pub fn new(profile: Profile, epoch_us: i64) -> Result<Self> {
        let state = State::init(profile, epoch_us)?;
        let market = Self {
            schema: 1,
            epoch_us,
            state,
            receipts: BTreeMap::new(),
        };
        market.validate()?;
        Ok(market)
    }
    pub fn now(&self) -> i64 {
        self.state.book.now()
    }
    /// Actor and command are supplied by the host. Admission decisions, including
    /// business refusals, survive reconnect, expiry and ownership changes.
    pub fn execute(&mut self, actor: Actor, command: &str, action: &Action) -> Result<Outcome> {
        self.admit(actor, command, &Intent::Player(action.clone()))
    }
    fn admit(&mut self, actor: Actor, command: &str, action: &Intent) -> Result<Outcome> {
        let trusted = matches!(action, Intent::Observe { .. });
        if trusted && actor != CLEARING
            || !trusted && !self.state.profile.participants.contains_key(&actor)
        {
            return Err(Error::Access);
        }
        if !(1..=80).contains(&command.len())
            || !command
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        {
            return Err(Error::Invalid);
        }
        let key = (actor, command.to_owned());
        if let Some(old) = self.receipts.get(&key) {
            return if &old.request == action {
                old.result.clone()
            } else {
                Err(Error::Conflict)
            };
        }
        if self.receipts.len() >= MAX_RECORDS {
            return Err(Error::Limit);
        }
        let mut trial = self.state.clone();
        let result = match *action {
            Intent::Player(ref request) => trial.apply(actor, request),
            Intent::Decant(request) => trial.decant(actor, request),
            Intent::Observe {
                voyage,
                reading,
                docked,
            } => trial.observe(voyage, reading, docked),
            Intent::Depart(request, reading) => trial.launch(actor, request, Some(reading)),
        }
        .and_then(|outcome| {
            trial.validate()?;
            Ok(outcome)
        });
        // Preserve one final observation slot per airborne pilot.
        let candidate = if result.is_ok() { &trial } else { &self.state };
        if candidate.piloted
            && self.receipts.len()
                + 1
                + candidate
                    .ships
                    .values()
                    .filter(|l| matches!(l, Location::EnRoute(_)))
                    .count()
                > MAX_RECORDS
        {
            return Err(Error::Limit);
        }
        if result.is_ok() {
            self.state = trial;
        }
        let ordinal = self.receipts.len() as u32;
        self.receipts.insert(
            key,
            Receipt {
                ordinal,
                request: action.clone(),
                result: result.clone(),
                at_us: self.now(),
            },
        );
        result
    }
    pub fn advance(&mut self, to_us: i64) -> Result<Vec<Event>> {
        if to_us < self.now() {
            return Err(Error::Deadline);
        }
        if to_us == self.now() {
            return Ok(vec![]);
        }
        let mut trial = self.state.clone();
        let mut events = vec![];
        while trial.book.now() < to_us {
            let at = trial.next_edge(to_us)?;
            trial.arrive(at, &mut events)?;
            if events.len() > MAX_RECORDS {
                return Err(Error::Limit);
            }
        }
        trial.validate()?;
        self.state = trial;
        Ok(events)
    }
    pub fn quote(&self, actor: Actor, ship: Id, to: Id, sponsor: Option<Id>) -> Result<Quote> {
        self.state.quote(actor, ship, to, sponsor)
    }
    pub fn validate(&self) -> Result<()> {
        if self.schema != 1 || self.epoch_us > self.now() || self.receipts.len() > MAX_RECORDS {
            return Err(Error::Corrupt);
        }
        self.state.profile.validate(self.epoch_us)?;
        self.state.validate()
    }
}
impl State {
    fn next(&mut self) -> Result<Id> {
        self.next_id = self.next_id.checked_add(1).ok_or(Error::Overflow)?;
        if self.next_id > MAX_RECORDS as u64 {
            return Err(Error::Limit);
        }
        Ok(Id(self.next_id))
    }
    fn apply(&mut self, actor: Actor, action: &Action) -> Result<Outcome> {
        match *action {
            Action::Place(ref terms) => self.place(actor, terms.clone()),
            Action::CancelOrder { order } => self.cancel(actor, order, false),
            Action::Load { ship, good, lots } => self.transfer(actor, ship, good, lots, true),
            Action::Unload { ship, good, lots } => self.transfer(actor, ship, good, lots, false),
            Action::Refuel {
                ship,
                lots,
                max_price_micro,
            } => self.refuel(actor, ship, lots, max_price_micro),
            Action::StopService { ship } => self.stop_service(actor, ship),
            Action::Launch {
                ship,
                to,
                max_price_micro,
                sponsor,
            } => self.launch(
                actor,
                Dispatch {
                    ship,
                    to,
                    max_price_micro,
                    sponsor,
                },
                None,
            ),
            Action::Offer(ref terms) => self.offer(actor, terms.clone()),
            Action::CancelOffer { contract } => self.cancel_offer(actor, contract, false),
            Action::Accept { contract, ship } => self.accept(actor, contract, ship),
            Action::Deliver { contract } => self.deliver(actor, contract),
            Action::Forfeit { contract } => self.forfeit(actor, contract),
            Action::Claim { wreck, ship } => self.claim(actor, wreck, ship),
            Action::Recover {
                wreck,
                claim,
                good,
                lots,
            } => self.recover(actor, wreck, claim, good, lots),
            Action::Release { wreck, claim } => self.release(actor, wreck, claim),
        }
    }
}
