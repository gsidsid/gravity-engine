use super::*;
use gravity_processes::{Account, Catalog, Kind as AccountKind, Loss, Recipe, Unit};

fn single(unit: u32, n: u64) -> Quantities {
    if n == 0 {
        Quantities::new()
    } else {
        [(unit, n)].into()
    }
}
impl Profile {
    pub fn validate(&self, epoch_us: i64) -> Result<()> {
        if !self.goods.contains_key(&self.propellant)
            || self.goods.len() > 24
            || self.ports.is_empty()
            || self.ports.len() > 8
            || self.participants.is_empty()
            || self.participants.len() > 12
            || self.vehicles.len() > 12
            || self.wrecks.len() > 64
            || self.sponsors.len() > 16
            || self.lanes.len() > 64
        {
            return Err(Error::Invalid);
        }
        for (&id, g) in &self.goods {
            if id <= MONEY
                || !(1..=1_000_000_000_000).contains(&g.mass_mg)
                || !(1..=MAX).contains(&g.volume_ml)
                || !(1..=48).contains(&g.name.len())
            {
                return Err(Error::Invalid);
            }
        }
        let valid = |qty: &Quantities| {
            qty.iter()
                .all(|(id, n)| self.goods.contains_key(id) && (1..=MAX).contains(n))
        };
        for (&actor, a) in &self.participants {
            if actor == 0
                || actor == CLEARING
                || a.credit_micro > MAX
                || a.stock
                    .iter()
                    .any(|(site, qty)| !self.ports.contains_key(site) || !valid(qty))
            {
                return Err(Error::Invalid);
            }
        }
        for (&id, p) in &self.ports {
            if id.0 == 0
                || !(1..=80).contains(&p.name.len())
                || !self.participants.contains_key(&p.operator)
                || !(1..=MAX).contains(&p.fuel_price_micro)
                || !(1..=1_000_000).contains(&p.fuel_lots_per_second)
            {
                return Err(Error::Invalid);
            }
        }
        for (&id, v) in &self.vehicles {
            if id.0 == 0
                || !self.participants.contains_key(&v.owner)
                || !self.ports.contains_key(&v.at)
                || !valid(&v.cargo)
                || v.fuel_lots > v.tank_lots
                || [v.dry_mg, v.max_cargo_mg, v.hold_ml, v.tank_lots]
                    .iter()
                    .any(|q| !(1..=MAX).contains(q))
            {
                return Err(Error::Invalid);
            }
        }
        let mut lanes = BTreeSet::new();
        for l in &self.lanes {
            if l.from == l.to
                || !lanes.insert((l.from, l.to))
                || !self.ports.contains_key(&l.from)
                || !self.ports.contains_key(&l.to)
                || !(1..=MAX_DURATION).contains(&l.duration_us)
                || !(1..=MAX).contains(&l.max_wet_mg)
                || plus(l.base_price_micro, l.price_micro_per_kg)? == 0
                || plus(l.fuel_base_lots, l.fuel_lots_per_tonne)? == 0
            {
                return Err(Error::Invalid);
            }
        }
        for (&id, w) in &self.wrecks {
            if id.0 == 0
                || !self.ports.contains_key(&w.at)
                || w.contents.is_empty()
                || !valid(&w.contents)
                || !(1..=MAX_DURATION).contains(&w.claim_us)
            {
                return Err(Error::Invalid);
            }
        }
        for (&id, s) in &self.sponsors {
            if id.0 == 0
                || s.customers.is_empty()
                || s.customers
                    .iter()
                    .any(|a| !self.participants.contains_key(a))
                || !self.participants.contains_key(&s.issuer)
                || !lanes.contains(&(s.from, s.to))
                || !(1..=64).contains(&s.threshold)
                || s.budget_micro > MAX
                || s.per_carrier_micro == 0
                || s.per_carrier_micro > s.budget_micro
                || !due(epoch_us, s.expires_us)
            {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
    fn catalog(&self) -> Catalog {
        let mut units: BTreeMap<_, _> = self
            .goods
            .iter()
            .map(|(&id, g)| {
                (
                    id,
                    Unit {
                        symbol: g.name.clone(),
                        quanta_per_unit: 1,
                        max: MAX,
                        mass_mg: g.mass_mg,
                    },
                )
            })
            .collect();
        units.insert(
            MONEY,
            Unit {
                symbol: "credit".into(),
                quanta_per_unit: 1_000_000,
                max: MAX,
                mass_mg: 0,
            },
        );
        let recipes = self
            .ports
            .iter()
            .map(|(&id, port)| {
                (
                    id,
                    Recipe {
                        version: 1,
                        lots_per_second: port.fuel_lots_per_second,
                        on_loss: Loss::Cancel,
                        legs: vec![
                            Leg {
                                from: 0,
                                to: 1,
                                unit: self.propellant,
                                amount: 1,
                            },
                            Leg {
                                from: 2,
                                to: 3,
                                unit: MONEY,
                                amount: port.fuel_price_micro,
                            },
                        ],
                    },
                )
            })
            .collect();
        Catalog { units, recipes }
    }
    pub(super) fn build(&self, epoch_us: i64) -> Result<(BTreeMap<Key, Id>, Book)> {
        self.validate(epoch_us)?;
        let mut ids = BTreeMap::new();
        let mut accounts = BTreeMap::new();
        let goods: Quantities = self.goods.keys().map(|&id| (id, MAX)).collect();
        let wallet = single(MONEY, MAX);
        let mut add = |key: Key, owner: Actor, stock: Quantities, capacity: &Quantities| {
            let id = Id(ids.len() as u64 + 1);
            ids.insert(key, id);
            let kind = if key == Burned {
                AccountKind::Sink
            } else {
                AccountKind::Storage
            };
            accounts.insert(
                id,
                Account {
                    version: 1,
                    custodian: CLEARING,
                    owner,
                    parent: None,
                    kind,
                    capacity: capacity.clone(),
                    stock,
                },
            );
        };
        for (&actor, p) in &self.participants {
            add(Wallet(actor), actor, single(MONEY, p.credit_micro), &wallet);
            add(Deposit(actor), actor, Quantities::new(), &wallet);
            for &port in self.ports.keys() {
                add(
                    Store(actor, port),
                    actor,
                    p.stock.get(&port).cloned().unwrap_or_default(),
                    &goods,
                );
                add(Escrow(actor, port), actor, Quantities::new(), &goods);
            }
        }
        for (&id, v) in &self.vehicles {
            add(Cargo(id), v.owner, v.cargo.clone(), &goods);
            add(
                Tank(id),
                v.owner,
                single(self.propellant, v.fuel_lots),
                &single(self.propellant, v.tank_lots),
            );
            for &actor in self.participants.keys() {
                add(Parcel(actor, id), actor, Quantities::new(), &goods);
            }
        }
        for (&id, w) in &self.wrecks {
            add(Derelict(id), CLEARING, w.contents.clone(), &goods);
        }
        for (&id, s) in &self.sponsors {
            add(Grant(id), s.issuer, Quantities::new(), &wallet);
        }
        add(
            Burned,
            CLEARING,
            Quantities::new(),
            &single(self.propellant, MAX),
        );
        let book = Book::new(Id(1), epoch_us, self.catalog(), accounts)?;
        if book.totals()?.values().any(|&q| q > MAX) {
            return Err(Error::Overflow);
        }
        multiply(
            *book.totals()?.get(&self.propellant).unwrap_or(&0),
            self.goods[&self.propellant].mass_mg,
        )?;
        Ok((ids, book))
    }
}
impl State {
    pub(super) fn init(profile: Profile, epoch_us: i64) -> Result<Self> {
        let (accounts, book) = profile.build(epoch_us)?;
        let ships = profile
            .vehicles
            .iter()
            .map(|(&id, v)| (id, Location::Docked(v.at)))
            .collect();
        let salvage = profile
            .wrecks
            .keys()
            .map(|&id| (id, Salvage::Available))
            .collect();
        let mut s = Self {
            piloted: false,
            remainders: BTreeMap::new(),
            profile,
            book,
            accounts,
            next_id: 0,
            orders: BTreeMap::new(),
            fills: vec![],
            contracts: BTreeMap::new(),
            deliveries: BTreeMap::new(),
            ships,
            voyages: BTreeMap::new(),
            services: BTreeMap::new(),
            salvage,
            expired_sponsors: BTreeSet::new(),
            entries: vec![],
        };
        for (id, sponsor) in s.profile.sponsors.clone() {
            s.post(
                "fund",
                &[(
                    Wallet(sponsor.issuer),
                    Grant(id),
                    MONEY,
                    sponsor.budget_micro,
                )],
            )?;
        }
        Ok(s)
    }
    pub(super) fn id(&self, key: Key) -> Result<Id> {
        self.accounts.get(&key).copied().ok_or(Error::Unavailable)
    }
    pub(super) fn qty(&self, key: Key) -> Result<&Quantities> {
        Ok(&self.book.account(self.id(key)?)?.stock)
    }
    pub(super) fn balance(&self, key: Key, unit: UnitId) -> Result<u64> {
        Ok(self.book.account(self.id(key)?)?.balance(unit))
    }
    pub(super) fn operation(&mut self, label: &str, action: Stock) -> Result<()> {
        if self.entries.len() >= MAX_ENTRIES {
            return Err(Error::Limit);
        }
        let cause = Cause {
            actor: CLEARING,
            command: format!("{label}-{}", self.entries.len() + 1),
        };
        self.entries.push(self.book.execute(&cause, &action)?);
        Ok(())
    }
    pub(super) fn post(&mut self, label: &str, moves: &[(Key, Key, UnitId, u64)]) -> Result<()> {
        let mut legs = Vec::new();
        for &(src, dst, unit, amount) in moves {
            if amount == 0 {
                continue;
            }
            legs.push(Leg {
                from: self.id(src)?,
                to: self.id(dst)?,
                unit,
                amount,
            });
        }
        if legs.is_empty() {
            return Err(Error::Invalid);
        }
        let batch = self.book.quote(legs, vec![])?;
        self.operation(label, Stock::Exchange(batch))
    }
    pub(super) fn good(&self, unit: UnitId) -> Result<&Good> {
        self.profile.goods.get(&unit).ok_or(Error::Invalid)
    }
    pub(super) fn actor(&self, ship: Id) -> Result<Actor> {
        self.profile
            .vehicles
            .get(&ship)
            .map(|v| v.owner)
            .ok_or(Error::Access)
    }
    pub(super) fn dock(&self, actor: Actor, ship: Id) -> Result<Id> {
        if self.actor(ship)? != actor {
            return Err(Error::Access);
        }
        match self.ships.get(&ship) {
            Some(Location::Docked(id)) => Ok(*id),
            _ => Err(Error::Busy),
        }
    }
    pub(super) fn transfer(
        &mut self,
        actor: Actor,
        ship: Id,
        unit: UnitId,
        lots: u64,
        load: bool,
    ) -> Result<Outcome> {
        let site = self.dock(actor, ship)?;
        self.good(unit)?;
        let (src, dst) = if load {
            (Store(actor, site), Cargo(ship))
        } else {
            (Cargo(ship), Store(actor, site))
        };
        self.post("cargo", &[(src, dst, unit, lots)])?;
        self.capacity(ship)?;
        Ok(Outcome::Applied)
    }
    /// Count every sealed parcel as well as the carrier's own hold. Fuel lives
    /// in the separately limited tank and contributes to launch wet mass.
    pub(super) fn capacity(&self, ship: Id) -> Result<(u64, u64)> {
        let vehicle = self.profile.vehicles.get(&ship).ok_or(Error::Unavailable)?;
        let (mut mass, mut volume) = (0, 0);
        for key in std::iter::once(Cargo(ship))
            .chain(self.profile.participants.keys().map(|&a| Parcel(a, ship)))
        {
            for (&unit, &qty) in self.qty(key)? {
                let good = self.good(unit)?;
                mass = plus(mass, multiply(qty, good.mass_mg)?)?;
                volume = plus(volume, multiply(qty, good.volume_ml)?)?;
            }
        }
        if mass > vehicle.max_cargo_mg {
            return Err(Error::Capacity);
        }
        if volume > vehicle.hold_ml {
            return Err(Error::Volume);
        }
        Ok((mass, volume))
    }
}
