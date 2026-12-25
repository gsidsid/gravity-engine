use super::*;

type Bucket = (Id, UnitId);
type Counts = BTreeMap<Bucket, u64>;
fn add(table: &mut Counts, bucket: Bucket, q: u64) -> Result<()> {
    let total = table.entry(bucket).or_default();
    *total = total.checked_add(q).ok_or(Error::Overflow)?;
    Ok(())
}
fn scaled(leg: &Leg, lots: u64) -> Result<u64> {
    leg.amount
        .checked_mul(lots)
        .filter(|n| *n <= MAX_AMOUNT)
        .ok_or(Error::Overflow)
}
#[derive(Default)]
struct Locks {
    shared: BTreeSet<Id>,
    exclusive: BTreeSet<Id>,
    debit: Counts,
    capacity: Counts,
}
impl Locks {
    fn claim(&mut self, book: &Book, batch: &Batch, lots: u64, exclusive: bool) -> Result<()> {
        let scope = book.scope(batch)?;
        let exclusive = exclusive || !batch.assignments.is_empty();
        if !scope.is_disjoint(&self.exclusive) || exclusive && !scope.is_disjoint(&self.shared) {
            return Err(Error::Reserved);
        }
        if exclusive {
            self.exclusive.extend(scope);
        } else {
            self.shared.extend(scope);
        }
        // Debits are gross, so an incoming leg cannot finance a simultaneous
        // outgoing leg. Storage only needs the positive *net* increase of the
        // atomic batch. An unrelated future withdrawal never frees space now.
        let mut net = BTreeMap::<Bucket, i128>::new();
        for leg in &batch.legs {
            let amount = scaled(leg, lots)?;
            add(&mut self.debit, (leg.from, leg.unit), amount)?;
            for (id, delta) in [
                (leg.from, -i128::from(amount)),
                (leg.to, i128::from(amount)),
            ] {
                for key in book.path(id)? {
                    *net.entry((key, leg.unit)).or_default() += delta;
                }
            }
        }
        for (key, amount) in net {
            if amount > 0 {
                add(
                    &mut self.capacity,
                    key,
                    amount.try_into().map_err(|_| Error::Overflow)?,
                )?
            }
        }
        Ok(())
    }
    fn check(&self, book: &Book) -> Result<()> {
        for (&(id, unit), &amount) in &self.debit {
            if amount > book.account(id)?.balance(unit) {
                return Err(Error::Overspent);
            }
        }
        let mut occupied = self.capacity.clone();
        for (&id, a) in &book.accounts {
            let path = book.path(id)?;
            for (&unit, &amount) in &a.stock {
                for &ancestor in &path {
                    add(&mut occupied, (ancestor, unit), amount)?
                }
            }
        }
        for ((id, unit), amount) in occupied {
            let maximum = *book.account(id)?.capacity.get(&unit).ok_or(Error::Unit)?;
            if amount > maximum {
                return Err(Error::NoSpace);
            }
        }
        Ok(())
    }
}

impl Catalog {
    pub fn validate(&self) -> Result<()> {
        if self.units.len() > MAX_UNITS || self.recipes.len() > MAX_ACCOUNTS {
            return Err(Error::Limit);
        }
        for (&id, unit) in &self.units {
            if id == 0
                || unit.symbol.is_empty()
                || unit.symbol.len() > 48
                || unit.symbol.chars().any(char::is_control)
                || unit.quanta_per_unit == 0
                || !(1..=MAX_AMOUNT).contains(&unit.max)
            {
                return Err(Error::Unit);
            }
        }
        for (&id, recipe) in &self.recipes {
            if id.0 == 0
                || recipe.version == 0
                || recipe.lots_per_second == 0
                || recipe.lots_per_second > MAX_AMOUNT
                || !(1..=MAX_LEGS).contains(&recipe.legs.len())
            {
                return Err(Error::Invalid);
            }
            let mut ports = BTreeSet::new();
            for leg in &recipe.legs {
                if leg.from == leg.to
                    || leg.amount == 0
                    || self.units.get(&leg.unit).is_none_or(|u| leg.amount > u.max)
                {
                    return Err(Error::Unit);
                }
                ports.extend([leg.from, leg.to]);
            }
            if ports
                .iter()
                .enumerate()
                .any(|(i, &port)| i != port as usize)
            {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
}
impl Book {
    fn path(&self, id: Id) -> Result<BTreeSet<Id>> {
        let mut path = BTreeSet::new();
        let mut cursor = Some(id);
        while let Some(next) = cursor {
            if path.len() >= MAX_DEPTH || !path.insert(next) {
                return Err(Error::Ancestry);
            }
            let a = self.account(next)?;
            if let Some(parent) = a.parent
                && (a.kind != Kind::Storage || self.account(parent)?.kind != Kind::Storage)
            {
                return Err(Error::Ancestry);
            }
            cursor = a.parent;
        }
        Ok(path)
    }
    /// Every quantity endpoint and its enclosing containers participate in
    /// capacity checks. Moving a container also names every contained asset.
    fn scope(&self, batch: &Batch) -> Result<BTreeSet<Id>> {
        if !(1..=MAX_LEGS).contains(&(batch.legs.len() + batch.assignments.len())) {
            return Err(Error::Limit);
        }
        let mut scope = BTreeSet::new();
        for leg in &batch.legs {
            if leg.from == leg.to
                || leg.amount == 0
                || self
                    .catalog
                    .units
                    .get(&leg.unit)
                    .is_none_or(|u| leg.amount > u.max)
                || self.account(leg.from)?.kind == Kind::Sink
                || self.account(leg.to)?.kind == Kind::Source
            {
                return Err(Error::Invalid);
            }
            for id in [leg.from, leg.to] {
                for key in self.path(id)? {
                    if !self.account(key)?.capacity.contains_key(&leg.unit) {
                        return Err(Error::Unit);
                    }
                    scope.insert(key);
                }
            }
        }
        let mut moved = BTreeSet::new();
        for a in &batch.assignments {
            if !moved.insert(a.account)
                || a.owner == 0
                || a.custodian == 0
                || self.account(a.account)?.kind != Kind::Storage
            {
                return Err(Error::Invalid);
            }
        }
        for a in &batch.assignments {
            let path = self.path(a.account)?;
            if path.intersection(&moved).count() != 1 {
                return Err(Error::Ancestry);
            }
            scope.extend(path);
            if let Some(p) = a.parent {
                let target = self.path(p)?;
                if !target.is_disjoint(&moved) {
                    return Err(Error::Ancestry);
                }
                scope.extend(target);
            }
        }
        if !moved.is_empty() {
            for &key in self.accounts.keys() {
                if !self.path(key)?.is_disjoint(&moved) {
                    scope.insert(key);
                }
            }
        }
        Ok(scope)
    }
    pub fn versions(&self, ids: impl IntoIterator<Item = Id>) -> Result<Versions> {
        ids.into_iter()
            .map(|id| Ok((id, self.account(id)?.version)))
            .collect()
    }
    pub fn quote(&self, legs: Vec<Leg>, assignments: Vec<Assignment>) -> Result<Batch> {
        let mut batch = Batch {
            legs,
            assignments,
            versions: BTreeMap::new(),
        };
        batch.versions = self.versions(self.scope(&batch)?)?;
        Ok(batch)
    }
    pub fn recipe_batch(&self, recipe: Id, ports: &[Id]) -> Result<Batch> {
        let def = self.catalog.recipes.get(&recipe).ok_or(Error::Unknown)?;
        let count = def
            .legs
            .iter()
            .map(|leg| leg.from.max(leg.to) as usize + 1)
            .max()
            .ok_or(Error::Invalid)?;
        if count != ports.len() || ports.iter().copied().collect::<BTreeSet<_>>().len() != count {
            return Err(Error::Invalid);
        }
        let legs = def
            .legs
            .iter()
            .map(|l| Leg {
                from: ports[l.from as usize],
                to: ports[l.to as usize],
                unit: l.unit,
                amount: l.amount,
            })
            .collect();
        self.quote(legs, vec![])
    }
    pub(super) fn participants(&self, batch: &Batch) -> Result<BTreeSet<Actor>> {
        if batch.versions != self.versions(self.scope(batch)?)? {
            return Err(Error::Version);
        }
        let mut signers = BTreeSet::new();
        for l in &batch.legs {
            signers.extend([
                self.account(l.from)?.custodian,
                self.account(l.to)?.custodian,
            ]);
        }
        for change in &batch.assignments {
            let old = self.account(change.account)?;
            if (old.owner, old.custodian, old.parent)
                == (change.owner, change.custodian, change.parent)
            {
                return Err(Error::Invalid);
            }
            signers.extend([old.owner, change.owner, old.custodian, change.custodian]);
            if old.parent != change.parent {
                for parent in [old.parent, change.parent].into_iter().flatten() {
                    signers.insert(self.account(parent)?.custodian);
                }
                for &id in self.accounts.keys() {
                    if self.path(id)?.contains(&change.account) {
                        signers.insert(self.account(id)?.custodian);
                    }
                }
            }
        }
        Ok(signers)
    }
    fn locks(&self) -> Result<Locks> {
        let mut locks = Locks::default();
        for claim in self.claims.values().filter(|c| c.status.locked()) {
            locks.claim(self, &claim.batch, claim.remaining, claim.exclusive)?;
        }
        Ok(locks)
    }
    pub(super) fn available(&self, batch: &Batch, lots: u64, exclusive: bool) -> Result<()> {
        if !(1..=MAX_AMOUNT).contains(&lots) || (!batch.assignments.is_empty() && lots != 1) {
            return Err(Error::Invalid);
        }
        let mut locks = self.locks()?;
        locks.claim(self, batch, lots, exclusive)?;
        locks.check(self)?;
        if !batch.assignments.is_empty() {
            // Test the final shape at reservation time. All affected paths
            // become exclusive, so settlement cannot later strand the parcel.
            let mut candidate = self.clone();
            candidate.post(batch, lots)?;
            candidate.locks()?.check(&candidate)?;
        }
        Ok(())
    }
    /// Maximal integral prefix, including repeated endpoints and nested capacity.
    pub(super) fn prefix(&self, batch: &Batch, goal: u64) -> Result<u64> {
        self.available(batch, 1, false)?;
        let (mut lo, mut hi) = (1, goal);
        while lo < hi {
            let mid = lo + (hi - lo).div_ceil(2);
            match self.available(batch, mid, false) {
                Ok(()) => lo = mid,
                Err(Error::NoSpace | Error::Overspent | Error::Overflow) => hi = mid - 1,
                Err(e) => return Err(e),
            }
        }
        Ok(lo)
    }
    pub(super) fn bump(&mut self, ids: &Versions) -> Result<Versions> {
        let mut updated = Versions::new();
        for &id in ids.keys() {
            let a = self.accounts.get_mut(&id).ok_or(Error::Unknown)?;
            a.version = a.version.checked_add(1).ok_or(Error::Overflow)?;
            updated.insert(id, a.version);
        }
        Ok(updated)
    }
    fn change(&mut self, id: Id, unit: UnitId, delta: i128) -> Result<()> {
        let a = self.accounts.get_mut(&id).ok_or(Error::Unknown)?;
        let n = i128::from(a.balance(unit)) + delta;
        if n < 0 {
            return Err(Error::Overspent);
        }
        if n > i128::from(*a.capacity.get(&unit).ok_or(Error::Unit)?) {
            return Err(Error::NoSpace);
        }
        if n == 0 {
            a.stock.remove(&unit);
        } else {
            a.stock.insert(unit, n as u64);
        }
        Ok(())
    }
    pub(super) fn post(&mut self, batch: &Batch, lots: u64) -> Result<Vec<Posting>> {
        let mut postings = Vec::with_capacity(batch.legs.len());
        let mut net = BTreeMap::<Bucket, i128>::new();
        for leg in &batch.legs {
            let amount = scaled(leg, lots)?;
            *net.entry((leg.from, leg.unit)).or_default() -= i128::from(amount);
            *net.entry((leg.to, leg.unit)).or_default() += i128::from(amount);
            postings.push(Posting {
                debit: Address {
                    site: self.site,
                    account: leg.from,
                },
                credit: Address {
                    site: self.site,
                    account: leg.to,
                },
                unit: leg.unit,
                amount,
            });
        }
        for ((id, unit), amount) in net {
            self.change(id, unit, amount)?;
        }
        for t in &batch.assignments {
            let a = self.accounts.get_mut(&t.account).ok_or(Error::Unknown)?;
            a.owner = t.owner;
            a.custodian = t.custodian;
            a.parent = t.parent;
        }
        Ok(postings)
    }
    pub fn validate(&self) -> Result<()> {
        if self.schema != SCHEMA {
            return Err(Error::Schema);
        }
        if self.site.0 == 0 || self.accounts.len() > MAX_ACCOUNTS || self.claims.len() > MAX_CLAIMS
        {
            return Err(Error::Limit);
        }
        self.catalog.validate()?;
        for (&key, a) in &self.accounts {
            if key.0 == 0
                || a.version == 0
                || a.owner == 0
                || a.custodian == 0
                || a.stock.values().any(|q| *q == 0)
            {
                return Err(Error::Invalid);
            }
            self.path(key)?;
            for (&unit, &capacity) in &a.capacity {
                if self
                    .catalog
                    .units
                    .get(&unit)
                    .is_none_or(|u| capacity > u.max)
                {
                    return Err(Error::Unit);
                }
            }
        }
        self.validate_claims()?;
        self.locks()?.check(self)?;
        if self.totals()? != self.endowment {
            return Err(Error::Invalid);
        }
        self.mass_mg()?;
        Ok(())
    }
}

/// A direct inter-site exchange. Physical authority checks reachability, motion
/// and epochs and commits the returned candidate in the same journal transaction.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Parcel {
    pub leg: Leg,
    pub source: Versions,
    pub destination: Versions,
}
impl Book {
    pub fn parcel_to(&self, other: &Self, leg: Leg) -> Result<Parcel> {
        Ok(Parcel {
            source: self.versions(self.path(leg.from)?)?,
            destination: other.versions(other.path(leg.to)?)?,
            leg,
        })
    }
    pub fn deliver(
        &mut self,
        other: &mut Self,
        cause: &Cause,
        parcel: &Parcel,
    ) -> Result<[Entry; 2]> {
        cause.validate()?;
        if self.now != other.now || self.site == other.site {
            return Err(Error::Invalid);
        }
        let leg = parcel.leg;
        if leg.amount == 0
            || leg.amount > MAX_AMOUNT
            || !self.catalog.units.contains_key(&leg.unit)
            || self.catalog.units.get(&leg.unit) != other.catalog.units.get(&leg.unit)
        {
            return Err(Error::Unit);
        }
        if self.parcel_to(other, leg)? != *parcel {
            return Err(Error::Version);
        }
        let (mut a, mut b) = (self.clone(), other.clone());
        for (book, id, versions, delta) in [
            (&mut a, leg.from, &parcel.source, -i128::from(leg.amount)),
            (&mut b, leg.to, &parcel.destination, i128::from(leg.amount)),
        ] {
            let account = book.account(id)?;
            if account.kind != Kind::Storage || account.custodian != cause.actor {
                return Err(Error::NotAllowed);
            }
            let locked = book.locks()?.exclusive;
            if versions.keys().any(|k| locked.contains(k)) {
                return Err(Error::Reserved);
            }
            book.change(id, leg.unit, delta)?;
            let current = book.endowment.get(&leg.unit).copied().unwrap_or(0);
            let total = u64::try_from(i128::from(current) + delta).map_err(|_| Error::Overflow)?;
            if total == 0 {
                book.endowment.remove(&leg.unit);
            } else {
                book.endowment.insert(leg.unit, total);
            }
            book.validate()?;
        }
        let post = Posting {
            debit: Address {
                site: a.site,
                account: leg.from,
            },
            credit: Address {
                site: b.site,
                account: leg.to,
            },
            unit: leg.unit,
            amount: leg.amount,
        };
        let va = a.bump(&parcel.source)?;
        let vb = b.bump(&parcel.destination)?;
        let debit = a.record(cause, None, Status::Completed, 1, vec![post], va)?;
        let credit = b.record(cause, None, Status::Completed, 1, vec![], vb)?;
        *self = a;
        *other = b;
        Ok([debit, credit])
    }
}
