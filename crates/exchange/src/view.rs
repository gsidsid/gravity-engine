use super::*;

/// Aggregated public levels omit counterparties and individual bid sizes.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Depth {
    pub site: Id,
    pub good: UnitId,
    pub side: Side,
    pub limit_micro: u64,
    pub lots: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Progress {
    pub sponsor: Id,
    pub qualifying: Vec<Id>,
    pub threshold: u32,
    pub redeemed: bool,
    pub expired: bool,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShipView {
    pub manifest: Manifest,
    pub location: Location,
    pub crossing: Option<Quote>,
    pub cargo: Quantities,
    pub sealed: Quantities,
    pub mass_mg: u64,
    pub volume_ml: u64,
    pub fuel_lots: u64,
    pub service: Option<Service>,
    pub pending_fuel_lots: u64,
    pub contract: Option<Id>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct View {
    #[serde(with = "instant")]
    pub at_us: i64,
    pub available_micro: u64,
    pub service_held_micro: u64,
    pub escrow_micro: u64,
    pub stores: BTreeMap<Id, Quantities>,
    pub service_held_lots: BTreeMap<Id, u64>,
    pub store_escrow: BTreeMap<Id, Quantities>,
    pub ships: BTreeMap<Id, ShipView>,
    pub depth: Vec<Depth>,
    pub own_orders: BTreeMap<Id, Order>,
    pub fills: Vec<Fill>,
    pub contracts: BTreeMap<Id, Contract>,
    pub deliveries: BTreeMap<Id, Proof>,
    pub salvage: BTreeMap<Id, Salvage>,
    pub contents: BTreeMap<Id, Quantities>,
    pub sponsors: Vec<Progress>,
}
impl Market {
    /// The host supplies the authenticated actor. Never send a serialized
    /// Market or Profile to a player. Both contain private counterparties.
    pub fn view(&self, actor: Actor) -> Result<View> {
        let s = &self.state;
        if !s.profile.participants.contains_key(&actor) {
            return Err(Error::Access);
        }
        let mut ships = BTreeMap::new();
        let mut sites = BTreeSet::new();
        let mut service_held_micro = 0;
        for (&ship, &location) in &s.ships {
            if s.actor(ship)? != actor {
                continue;
            }
            let crossing = match location {
                Location::Docked(site) => {
                    sites.insert(site);
                    None
                }
                Location::EnRoute(id) => {
                    Some(s.voyages.get(&id).ok_or(Error::Corrupt)?.quote.clone())
                }
            };
            let service = s.services.get(&ship).copied();
            let mut pending_fuel_lots = 0;
            if let Some(job) = service {
                pending_fuel_lots = s.book.claim(job.id)?.remaining;
                let cost = multiply(
                    pending_fuel_lots,
                    s.profile.ports[&job.site].fuel_price_micro,
                )?;
                service_held_micro = plus(service_held_micro, cost)?;
            }
            let assigned = s.assignment(ship);
            let sealed = if let Some((_, c)) = assigned {
                s.qty(Parcel(c.issuer, ship))?.clone()
            } else {
                Quantities::new()
            };
            let (mass_mg, volume_ml) = s.capacity(ship)?;
            ships.insert(
                ship,
                ShipView {
                    manifest: s.manifest(ship)?,
                    location,
                    crossing,
                    cargo: s.qty(Cargo(ship))?.clone(),
                    sealed,
                    mass_mg,
                    volume_ml,
                    fuel_lots: s.balance(Tank(ship), s.profile.propellant)?,
                    service,
                    pending_fuel_lots,
                    contract: assigned.map(|(id, _)| id),
                },
            );
        }
        let available_micro = s
            .balance(Wallet(actor), MONEY)?
            .checked_sub(service_held_micro)
            .ok_or(Error::Corrupt)?;
        let mut stores = BTreeMap::new();
        let mut store_escrow = BTreeMap::new();
        let mut service_held_lots = BTreeMap::new();
        for (&site, port) in &s.profile.ports {
            stores.insert(site, s.qty(Store(actor, site))?.clone());
            store_escrow.insert(site, s.qty(Escrow(actor, site))?.clone());
            if actor == port.operator
                && let Some(service) = s.services.values().find(|j| j.site == site)
            {
                service_held_lots.insert(site, s.book.claim(service.id)?.remaining);
            }
        }
        let mut levels = BTreeMap::new();
        for o in s.orders.values().filter(|o| o.state == OrderState::Open) {
            let t = &o.terms;
            let n = levels
                .entry((t.site, t.good, t.side, t.limit_micro))
                .or_default();
            *n = plus(*n, o.remaining)?;
        }
        let depth = levels
            .into_iter()
            .map(|((site, good, side, limit_micro), lots)| Depth {
                site,
                good,
                side,
                limit_micro,
                lots,
            })
            .collect();
        let own_orders: BTreeMap<_, _> = s
            .orders
            .iter()
            .filter(|(_, o)| o.actor == actor)
            .map(|(&id, o)| (id, o.clone()))
            .collect();
        let fills = s
            .fills
            .iter()
            .filter(|f| own_orders.contains_key(&f.maker) || own_orders.contains_key(&f.taker))
            .cloned()
            .collect();
        let deliveries: BTreeMap<_, _> = s
            .deliveries
            .iter()
            .filter(|(_, p)| p.customer == actor || p.carrier == actor)
            .map(|(&id, p)| (id, p.clone()))
            .collect();
        let contracts = s
            .contracts
            .iter()
            .filter(|(_, c)| {
                c.state == ContractState::Open
                    || c.issuer == actor
                    || c.acceptance.as_ref().is_some_and(|a| a.carrier == actor)
            })
            .map(|(&id, c)| (id, c.clone()))
            .collect();
        let mut salvage = BTreeMap::new();
        let mut contents = BTreeMap::new();
        for (&id, w) in &s.profile.wrecks {
            if sites.contains(&w.at) {
                salvage.insert(id, s.salvage[&id]);
                contents.insert(id, s.qty(Derelict(id))?.clone());
            }
        }
        let sponsors = s
            .profile
            .sponsors
            .iter()
            .map(|(&id, policy)| {
                let qualifying = deliveries
                    .iter()
                    .filter_map(|(&id, p)| s.qualifies(actor, policy, p).then_some(id))
                    .collect();
                let redeemed = s.voyages.values().any(|v| {
                    ships.contains_key(&v.quote.ship)
                        && v.quote.subsidy.as_ref().is_some_and(|q| q.sponsor == id)
                });
                Progress {
                    sponsor: id,
                    qualifying,
                    threshold: policy.threshold,
                    redeemed,
                    expired: s.expired_sponsors.contains(&id),
                }
            })
            .collect();
        Ok(View {
            at_us: self.now(),
            available_micro,
            escrow_micro: s.balance(Deposit(actor), MONEY)?,
            service_held_micro,
            stores,
            service_held_lots,
            store_escrow,
            ships,
            depth,
            own_orders,
            fills,
            contracts,
            deliveries,
            salvage,
            contents,
            sponsors,
        })
    }
}
