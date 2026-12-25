//! Integer stocks and time-dependent work. No simulation driver, prices,
//! authentication, transport or database. A caller seals the actor and instant.
//! Commit returned effects with the candidate, or discard both.
pub use gravity_runtime::Id;
use gravity_runtime::instant;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

mod inventory;
pub use inventory::Parcel;
pub mod objectives;
mod time;
pub type Actor = u32;
pub type UnitId = u32;
pub type Quantities = BTreeMap<UnitId, u64>;
pub type Versions = BTreeMap<Id, u64>;
pub type Result<T> = std::result::Result<T, Error>;

pub const SCHEMA: u32 = 1;
const MAX_AMOUNT: u64 = i64::MAX as u64;
const MAX_ACCOUNTS: usize = 512;
const MAX_UNITS: usize = 32;
const MAX_LEGS: usize = 32;
const MAX_DEPTH: usize = 16;
const MAX_ACTIVE: usize = 128;
const MAX_CLAIMS: usize = 4096;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Error {
    Schema,
    Invalid,
    Unknown,
    NotAllowed,
    Version,
    Unit,
    Ancestry,
    Overspent,
    NoSpace,
    Reserved,
    Limit,
    Clock,
    Conflict,
    State,
    Overflow,
}
impl Error {
    pub const fn code(self) -> &'static str {
        match self {
            Self::Schema => "UNSUPPORTED_BOOK",
            Self::Invalid => "INVALID_OPERATION",
            Self::Unknown => "MISSING_ASSET",
            Self::NotAllowed => "FORBIDDEN",
            Self::Version => "STALE_VERSION",
            Self::Unit => "WRONG_UNIT",
            Self::Ancestry => "CONTAINMENT",
            Self::Overspent => "INSUFFICIENT_STOCK",
            Self::NoSpace => "CAPACITY",
            Self::Reserved => "RESERVED",
            Self::Limit => "BUDGET",
            Self::Clock => "INVALID_TIME",
            Self::Conflict => "ID_CONFLICT",
            Self::State => "INVALID_TRANSITION",
            Self::Overflow => "QUANTITY_OVERFLOW",
        }
    }
}
impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.code())
    }
}
impl std::error::Error for Error {}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Unit {
    pub symbol: String,
    pub quanta_per_unit: u64,
    pub max: u64,
    /// Zero for nonphysical stock. Physical quantities must have integral mg per quantum.
    pub mass_mg: u64,
}
/// Exact floor conversion with a carried numerator. Use the same denominator for
/// every contribution to a stream. Residuals belong in the caller's save state.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Scale {
    pub numerator: u64,
    pub denominator: u64,
    pub residual: u64,
}
impl Scale {
    pub fn convert(&mut self, amount: u64) -> Result<u64> {
        if self.denominator == 0 || self.numerator == 0 || self.residual >= self.denominator {
            return Err(Error::Invalid);
        }
        let n = u128::from(amount) * u128::from(self.numerator) + u128::from(self.residual);
        let d = u128::from(self.denominator);
        let q = u64::try_from(n / d).map_err(|_| Error::Overflow)?;
        self.residual = (n % d) as u64;
        Ok(q)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Kind {
    Storage,
    /// Finite named reserves and waste accounts enforce directionality.
    Source,
    Sink,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Account {
    pub version: u64,
    pub owner: Actor,
    pub custodian: Actor,
    pub parent: Option<Id>,
    pub kind: Kind,
    /// Containers declare every accepted dimension. A parent's capacity
    /// includes contents at *all* depths. Its own stock excludes descendants.
    pub capacity: Quantities,
    pub stock: Quantities,
}
impl Account {
    pub fn balance(&self, unit: UnitId) -> u64 {
        self.stock.get(&unit).copied().unwrap_or(0)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Leg<T = Id> {
    pub from: T,
    pub to: T,
    pub unit: UnitId,
    pub amount: u64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Assignment {
    pub account: Id,
    pub owner: Actor,
    pub custodian: Actor,
    pub parent: Option<Id>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Batch {
    pub legs: Vec<Leg>,
    pub assignments: Vec<Assignment>,
    pub versions: Versions,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Loss {
    Pause,
    Cancel,
    Independent,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Recipe {
    pub version: u64,
    pub lots_per_second: u64,
    pub on_loss: Loss,
    /// Zero-based port ordinals, bound to actual accounts when starting work.
    pub legs: Vec<Leg<u8>>,
}
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Catalog {
    pub units: BTreeMap<UnitId, Unit>,
    pub recipes: BTreeMap<Id, Recipe>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Job {
    pub recipe: Id,
    pub version: u64,
    pub ports: Vec<Id>,
    pub versions: Versions,
    pub lots: u64,
    pub allow_partial: bool,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub enum Action {
    Exchange(Batch),
    Reserve {
        id: Id,
        batch: Batch,
        lots: u64,
        exclusive: bool,
        #[serde(with = "instant")]
        expires_us: i64,
    },
    Take {
        id: Id,
        version: u64,
        lots: u64,
    },
    Start {
        id: Id,
        job: Job,
        #[serde(with = "instant")]
        expires_us: i64,
    },
    Pause {
        id: Id,
        version: u64,
    },
    Resume {
        id: Id,
        version: u64,
    },
    Cancel {
        id: Id,
        version: u64,
    },
    /// Signatures are collected before locking anything. At due_us the
    /// agreement either settles in full or expires. Last acceptance is exclusive.
    Offer {
        id: Id,
        batch: Batch,
        #[serde(with = "instant")]
        due_us: i64,
    },
    Accept {
        id: Id,
        version: u64,
    },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Cause {
    pub actor: Actor,
    pub command: String,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Acceptance {
    pub command: String,
    #[serde(with = "instant")]
    pub at_us: i64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Purpose {
    Hold,
    Agreement {
        required: BTreeSet<Actor>,
        signatures: BTreeMap<Actor, Acceptance>,
    },
    Work {
        recipe: Id,
        version: u64,
        ports: Vec<Id>,
        rate: Scale,
        on_loss: Loss,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Status {
    Offered,
    Held,
    Accepted,
    Working,
    Paused,
    Completed,
    Limited,
    Released,
    Interrupted,
    Expired,
}
impl Status {
    pub fn active(self) -> bool {
        matches!(
            self,
            Self::Offered | Self::Held | Self::Accepted | Self::Working | Self::Paused
        )
    }
    pub fn locked(self) -> bool {
        self.active() && self != Self::Offered
    }
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Claim {
    pub issuer: Cause,
    pub version: u64,
    #[serde(with = "instant")]
    pub opened_us: i64,
    #[serde(with = "instant")]
    pub changed_us: i64,
    #[serde(with = "instant")]
    pub expires_us: i64,
    pub purpose: Purpose,
    pub status: Status,
    pub exclusive: bool,
    pub batch: Batch,
    pub requested: u64,
    pub admitted: u64,
    /// Unsettled lots. On release the same field records how many were returned.
    pub remaining: u64,
}
impl Claim {
    pub fn delivered(&self) -> u64 {
        self.admitted - self.remaining
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Address {
    pub site: Id,
    pub account: Id,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Posting {
    pub debit: Address,
    pub credit: Address,
    pub unit: UnitId,
    pub amount: u64,
}
/// Stable identities are (site, serial), preserved across custody moves.
/// Only one posting exists per external leg, on the sending book.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Entry {
    pub site: Id,
    pub serial: u64,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub cause: Cause,
    pub participants: BTreeSet<Actor>,
    pub claim: Option<Id>,
    pub status: Status,
    pub lots: u64,
    pub postings: Vec<Posting>,
    pub versions: Versions,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Book {
    schema: u32,
    site: Id,
    #[serde(with = "instant")]
    now: i64,
    serial: u64,
    catalog: Catalog,
    accounts: BTreeMap<Id, Account>,
    claims: BTreeMap<Id, Claim>,
    /// Initial plus externally received minus externally sent quantities.
    endowment: Quantities,
}
impl Book {
    pub fn new(
        site: Id,
        now: i64,
        catalog: Catalog,
        accounts: BTreeMap<Id, Account>,
    ) -> Result<Self> {
        let mut book = Self {
            schema: SCHEMA,
            site,
            now,
            serial: 0,
            catalog,
            accounts,
            claims: BTreeMap::new(),
            endowment: BTreeMap::new(),
        };
        book.endowment = book.totals()?;
        book.validate()?;
        Ok(book)
    }
    pub fn now(&self) -> i64 {
        self.now
    }
    pub fn site(&self) -> Id {
        self.site
    }
    pub fn serial(&self) -> u64 {
        self.serial
    }
    pub fn accounts(&self) -> &BTreeMap<Id, Account> {
        &self.accounts
    }
    pub fn claims(&self) -> &BTreeMap<Id, Claim> {
        &self.claims
    }
    pub fn catalog(&self) -> &Catalog {
        &self.catalog
    }
    pub fn account(&self, id: Id) -> Result<&Account> {
        self.accounts.get(&id).ok_or(Error::Unknown)
    }
    pub fn claim(&self, id: Id) -> Result<&Claim> {
        self.claims.get(&id).ok_or(Error::Unknown)
    }
    pub fn totals(&self) -> Result<Quantities> {
        let mut total = Quantities::new();
        for account in self.accounts.values() {
            for (&unit, &q) in &account.stock {
                let n = total.entry(unit).or_default();
                *n = n.checked_add(q).ok_or(Error::Overflow)?;
            }
        }
        total.retain(|_, n| *n != 0);
        Ok(total)
    }
    /// Physical stock is counted once, including nested contents. Named
    /// external source and sink balances are outside the moving body.
    pub fn mass_mg(&self) -> Result<u64> {
        let mut total = 0u64;
        for a in self.accounts.values().filter(|a| a.kind == Kind::Storage) {
            for (&unit, &qty) in &a.stock {
                let mg = self.catalog.units.get(&unit).ok_or(Error::Unit)?.mass_mg;
                total = total
                    .checked_add(qty.checked_mul(mg).ok_or(Error::Overflow)?)
                    .ok_or(Error::Overflow)?;
            }
        }
        Ok(total)
    }
}

/// Recipient projection. Private command IDs and the book-wide serial never leave
/// the authority. Only named parties can inspect an agreement and its terms.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct View {
    pub site: Id,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub accounts: BTreeMap<Id, Account>,
    pub concealed_parents: BTreeSet<Id>,
    pub claims: BTreeMap<Id, ClaimView>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ClaimView {
    pub status: Status,
    pub version: u64,
    pub remaining: u64,
    pub delivered: u64,
    #[serde(with = "instant")]
    pub expires_us: i64,
    pub required: BTreeSet<Actor>,
    pub signed: BTreeSet<Actor>,
    pub transfers: Vec<Leg>,
    pub assignments: Vec<Assignment>,
}
impl Claim {
    fn participants(&self) -> BTreeSet<Actor> {
        if let Purpose::Agreement { required, .. } = &self.purpose {
            required.clone()
        } else {
            [self.issuer.actor].into()
        }
    }
}
impl Book {
    pub fn view(&self, actor: Actor) -> Option<View> {
        let mut accounts: BTreeMap<_, _> = self
            .accounts
            .iter()
            .filter(|(_, a)| a.owner == actor || a.custodian == actor)
            .map(|(&k, a)| (k, a.clone()))
            .collect();
        let mut concealed_parents = BTreeSet::new();
        let allowed = accounts.keys().copied().collect::<BTreeSet<_>>();
        for (&id, a) in &mut accounts {
            if a.parent.is_some_and(|p| !allowed.contains(&p)) {
                a.parent = None;
                concealed_parents.insert(id);
            }
        }
        let mut claims = BTreeMap::new();
        for (&key, c) in &self.claims {
            let required = c.participants();
            if !required.contains(&actor) {
                continue;
            }
            let signed = match &c.purpose {
                Purpose::Agreement { signatures, .. } => signatures.keys().copied().collect(),
                _ => required.clone(),
            };
            claims.insert(
                key,
                ClaimView {
                    status: c.status,
                    version: c.version,
                    remaining: c.remaining,
                    delivered: c.delivered(),
                    expires_us: c.expires_us,
                    required,
                    signed,
                    transfers: c.batch.legs.clone(),
                    assignments: c.batch.assignments.clone(),
                },
            );
        }
        (!accounts.is_empty() || !claims.is_empty()).then_some(View {
            site: self.site,
            at_us: self.now,
            accounts,
            concealed_parents,
            claims,
        })
    }
}
