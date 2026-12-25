//! Buffered, conserving transducers over the directed network provider.
//!
//! Resolve all inlet commitments against one immutable cut. Each feasibility
//! query is a new Dinic solve, so an earlier customer can be rerouted without
//! losing its allocation. Products enter storage only at the end of the cut.
//! Cycles must have a starting inventory and cannot bootstrap themselves.
use gravity_networks::{Allocation, Demand, Network};
use gravity_processes::Scale;
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

const PPM: u64 = 1_000_000;
const RATE: u64 = PPM * PPM;
const MAX_CUT_US: u64 = 3_600_000_000;
/// Largest fraction of a unit a line carries, in millionths.
const MAX_RESIDUAL: u64 = PPM - 1;
pub type Amounts = BTreeMap<Id, u64>;
pub type Basis = BTreeMap<String, u64>;
type Balance = BTreeMap<String, u128>;

/// Amounts are integral quanta. The caller chooses the conserved basis. For
/// example an amp-hour may carry a declared energy equivalent, or a chemical
/// species may have more than one elemental count. An empty basis is invalid.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plant {
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub revision: Id,
    pub units: BTreeMap<String, Basis>,
    pub circuit: Network,
    pub devices: BTreeMap<Id, Device>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Device {
    pub enabled: bool,
    /// Lower values first, then ascending stable device ID.
    pub priority: u16,
    pub lots_per_second: u64,
    /// Fraction of the requested whole lots that must be committed together.
    pub minimum_ppm: u32,
    /// Time remainder, in trillionths of a lot. No idle backlog is accumulated.
    #[serde(default)]
    pub carry: u64,
    pub inputs: Amounts,
    pub outputs: BTreeMap<Id, Product>,
    /// Duty (ppm) to usable share (ppm). Interpolate between points once at
    /// the requested operating point. Shortfall reduces the number of cycles.
    /// Empty means full yield.
    #[serde(default)]
    pub yield_curve: BTreeMap<u32, u32>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Product {
    pub per_lot: u64,
    /// None is an unconditional output. Some splits this product according
    /// to the yield curve, sending all losses to this second storage port.
    pub reject: Option<Id>,
    #[serde(default)]
    pub carry: u32,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Setting {
    pub device: Id,
    pub duty_ppm: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Switch {
    Device { device: Id, enabled: bool },
    Link { link: Id, enabled: bool },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Disposition {
    Disabled,
    Idle,
    Waiting,
    Served,
    Reduced,
    Denied,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Shortfall {
    SupplyOrPath,
    OutputSpace,
}
/// A device that cannot receive even one lot in a cut. See [`Plant::blocked_lots`].
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct BlockedLot {
    pub device: Id,
    /// The shortest cut that passes a lot every time. None if one hour is too
    /// short, as when a line is off or a store cannot hold a lot.
    pub enough_us: Option<u64>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Delivery {
    pub device: Id,
    pub requested: u64,
    pub granted: u64,
    pub useful_ppm: u32,
    pub status: Disposition,
    pub limiting: Option<Shortfall>,
    pub consumed: Amounts,
    pub produced: Amounts,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Receipt {
    pub revision: Id,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub deliveries: Vec<Delivery>,
    pub withdrawals: Amounts,
    pub deposits: Amounts,
    pub through: Amounts,
    pub solves: u32,
    pub conserved: BTreeMap<String, String>,
}

fn increment(a: &mut Amounts, id: Id, n: u64) -> Result<(), String> {
    if n != 0 {
        let current = a.entry(id).or_default();
        *current = current.checked_add(n).ok_or("account overflow")?;
    }
    Ok(())
}
fn merge(a: &mut Amounts, delta: &Amounts) -> Result<(), String> {
    for (&id, &n) in delta {
        increment(a, id, n)?;
    }
    Ok(())
}
fn product(a: u64, b: u64) -> Result<u64, String> {
    a.checked_mul(b).ok_or_else(|| "quantity overflow".into())
}
fn valid_name(key: &str) -> bool {
    (1..=48).contains(&key.len()) && !key.chars().any(char::is_control) && key.trim() == key
}
impl Device {
    pub fn useful_ppm(&self, duty: u32) -> Result<u32, String> {
        if u64::from(duty) > PPM {
            return Err("duty outside 0..1000000".into());
        }
        if self.yield_curve.is_empty() {
            return Ok(PPM as u32);
        }
        let (&left, &a) = self
            .yield_curve
            .range(..=duty)
            .next_back()
            .ok_or("missing lower curve bound")?;
        let (&right, &b) = self
            .yield_curve
            .range(duty..)
            .next()
            .ok_or("missing upper curve bound")?;
        if u64::from(a.max(b)) > PPM {
            return Err("yield greater than one".into());
        }
        if left == right {
            return Ok(a);
        }
        Ok(
            ((u64::from(a) * u64::from(right - duty) + u64::from(b) * u64::from(duty - left))
                / u64::from(right - left)) as u32,
        )
    }
    fn convert(&mut self, amount: u64, ppm: u32) -> Result<(Amounts, Amounts), String> {
        let mut consume = Amounts::new();
        let mut output = Amounts::new();
        for (&port, &per_lot) in &self.inputs {
            increment(&mut consume, port, product(per_lot, amount)?)?;
        }
        for (&port, b) in &mut self.outputs {
            let total = product(b.per_lot, amount)?;
            if let Some(reject) = b.reject {
                // Using the complement avoids creating or dropping a quantum at
                // the boundary between two independently rounded streams.
                let useable = if ppm == 0 {
                    0
                } else {
                    let mut split = Scale {
                        numerator: ppm.into(),
                        denominator: PPM,
                        residual: b.carry.into(),
                    };
                    let q = split.convert(total).map_err(|_| "yield overflow")?;
                    b.carry = split.residual as u32;
                    q
                };
                increment(&mut output, port, useable)?;
                increment(&mut output, reject, total - useable)?;
            } else {
                increment(&mut output, port, total)?;
            }
        }
        Ok((consume, output))
    }
    fn due(&mut self, elapsed: u64, duty: u32) -> Result<u64, String> {
        if !self.enabled || duty == 0 {
            return Ok(0);
        }
        let mut f = Scale {
            numerator: product(self.lots_per_second, duty.into())?,
            denominator: RATE,
            residual: self.carry,
        };
        let q = f.convert(elapsed).map_err(|_| "rate overflow")?;
        self.carry = f.residual;
        Ok(q)
    }
}

impl Plant {
    fn basis(&self, id: Id) -> Result<&Basis, String> {
        let p = self
            .circuit
            .ports
            .get(&id)
            .ok_or_else(|| format!("unknown port {}", id.0))?;
        self.units
            .get(&p.dimension)
            .ok_or_else(|| format!("unregistered unit {}", p.dimension))
    }
    fn tally(&self, values: &Amounts) -> Result<Balance, String> {
        let mut out = Balance::new();
        for (&id, &count) in values {
            for (k, &scale) in self.basis(id)? {
                let t = out.entry(k.clone()).or_default();
                *t = t
                    .checked_add(u128::from(count) * u128::from(scale))
                    .ok_or("basis overflow")?;
            }
        }
        Ok(out)
    }
    fn balance(&self) -> Result<Balance, String> {
        self.tally(
            &self
                .circuit
                .ports
                .iter()
                .map(|(&k, v)| (k, v.units))
                .collect(),
        )
    }
    pub fn validate(&self) -> Result<(), String> {
        if self.revision.0 == 0
            || self.at_us < 0
            || self.units.is_empty()
            || self.units.len() > 256
            || self.devices.len() > 128
        {
            return Err("unsupported plant size, clock or revision".into());
        }
        let mut checked = self.circuit.clone();
        checked.step(1, &[])?;
        for (name, dimensions) in &self.units {
            if !valid_name(name)
                || dimensions.is_empty()
                || dimensions.len() > 16
                || dimensions.iter().any(|(k, &v)| !valid_name(k) || v == 0)
            {
                return Err(format!("invalid unit basis {name}"));
            }
        }
        self.balance()?;
        let mut inlets = BTreeSet::new();
        for (&id, d) in &self.devices {
            if id.0 == 0
                || d.inputs.is_empty()
                || d.inputs.len() > 32
                || d.outputs.is_empty()
                || d.outputs.len() > 32
                || d.lots_per_second == 0
                || d.lots_per_second > u64::MAX / PPM
                || d.carry >= RATE
                || u64::from(d.minimum_ppm) > PPM
                || d.inputs.values().any(|&v| v == 0)
            {
                return Err(format!("invalid device {}", id.0));
            }
            inlets.extend(d.inputs.keys().copied());
            let curve = &d.yield_curve;
            if !curve.is_empty()
                && (curve.len() > 64
                    || !curve.contains_key(&0)
                    || !curve.contains_key(&(PPM as u32))
                    || curve.iter().any(|(&k, &v)| u64::from(k.max(v)) > PPM)
                    || d.outputs.values().all(|p| p.reject.is_none()))
            {
                return Err(format!("invalid or unused response curve {}", id.0));
            }
            let mut outputs = Amounts::new();
            for (&port, o) in &d.outputs {
                if o.per_lot == 0
                    || u64::from(o.carry) >= PPM
                    || (o.reject.is_none() && o.carry != 0)
                {
                    return Err(format!("invalid product for device {}", id.0));
                }
                if let Some(waste) = o.reject
                    && (waste == port || self.basis(port)? != self.basis(waste)?)
                {
                    return Err("loss stream must be separate and conserve the same basis".into());
                }
                outputs.insert(port, o.per_lot);
            }
            if self.tally(&d.inputs)? != self.tally(&outputs)? {
                return Err(format!("device {} violates conservation per cycle", id.0));
            }
        }
        if inlets.len() > 32 {
            return Err("more than 32 distinct metered inlets in one network".into());
        }
        Ok(())
    }
    /// Switch a line or a whole module at one committed boundary. Inventory
    /// and fractional delivery follow the hardware through an outage.
    pub fn switch(&mut self, expected: Id, changes: &[Switch]) -> Result<Id, String> {
        if expected != self.revision || changes.is_empty() || changes.len() > 256 {
            return Err("switch revision or budget".into());
        }
        let mut next = self.clone();
        let mut touched = BTreeSet::new();
        for change in changes {
            let (key, flag, value) = match *change {
                Switch::Device { device, enabled } => (
                    (0, device),
                    &mut next
                        .devices
                        .get_mut(&device)
                        .ok_or("unknown device")?
                        .enabled,
                    enabled,
                ),
                Switch::Link { link, enabled } => (
                    (1, link),
                    &mut next
                        .circuit
                        .links
                        .get_mut(&link)
                        .ok_or("unknown link")?
                        .enabled,
                    enabled,
                ),
            };
            if !touched.insert(key) {
                return Err("conflicting operations".into());
            }
            *flag = value;
        }
        next.bump()?;
        next.validate()?;
        *self = next;
        Ok(self.revision)
    }
    /// Lists each device that is denied in every cut of this length or shorter,
    /// because its lines cannot pass the inputs of one lot. Whole units of unused
    /// line capacity do not carry over, so waiting does not help. A longer cut or
    /// a faster line does.
    ///
    /// Each device is judged alone, with full stores and the largest fraction a
    /// line can carry. A device that is not listed can still be denied.
    pub fn blocked_lots(&self, cut_us: u64) -> Result<Vec<BlockedLot>, String> {
        if !(1..=MAX_CUT_US).contains(&cut_us) {
            return Err("invalid interval".into());
        }
        self.validate()?;
        // Lines pass through a store without filling it. One that is empty, and that
        // only lines lead to, has nothing of its own to give.
        let mut filled = BTreeSet::new();
        for d in self.devices.values() {
            for (&port, product) in &d.outputs {
                filled.extend([Some(port), product.reject].into_iter().flatten());
            }
        }
        let mut stocked = self.circuit.clone();
        for (id, p) in &mut stocked.ports {
            let passage = stocked.links.values().any(|l| l.to == *id);
            if p.units > 0 || filled.contains(id) || !passage {
                p.units = p.capacity;
            }
        }
        let mut blocked = vec![];
        for (&device, d) in &self.devices {
            if one_lot_fits(&stocked, d, cut_us, MAX_RESIDUAL)? {
                continue;
            }
            // With nothing carried, more time never passes less.
            let mut enough_us = None;
            if one_lot_fits(&stocked, d, MAX_CUT_US, 0)? {
                let (mut short, mut enough) = (cut_us, MAX_CUT_US);
                while enough - short > 1 {
                    let mid = short + (enough - short) / 2;
                    if one_lot_fits(&stocked, d, mid, 0)? {
                        enough = mid;
                    } else {
                        short = mid;
                    }
                }
                enough_us = Some(enough);
            }
            blocked.push(BlockedLot { device, enough_us });
        }
        Ok(blocked)
    }
    fn bump(&mut self) -> Result<(), String> {
        self.revision = Id(self.revision.0.checked_add(1).ok_or("revision exhausted")?);
        Ok(())
    }
}

/// Whether the lines pass the inputs of one lot together, when each line already
/// carries `residual` millionths of a unit.
fn one_lot_fits(net: &Network, d: &Device, cut_us: u64, residual: u64) -> Result<bool, String> {
    let lot = d.inputs.values().try_fold(0u64, |a, &n| a.checked_add(n));
    let lot = lot.ok_or("demand overflow")?;
    let mut work = net.clone();
    for l in work.links.values_mut() {
        // State the units of this cut as a rate over one second. More than a lot
        // changes nothing, and the limit keeps a fast line in range.
        let units =
            (u128::from(l.per_sec) * u128::from(cut_us) + u128::from(residual)) / u128::from(PPM);
        l.per_sec = units.min(u128::from(lot)) as u64;
        l.residual = 0;
    }
    let request = Demand {
        id: Id(1),
        priority: 0,
        inputs: d.inputs.clone(),
    };
    Ok(work.step(PPM, &[request])?.denied.is_empty())
}

// The total number of calls to the graph backend is a deterministic work
// budget. Validation and preparation are bounded separately by graph size.
struct Budget {
    remaining: u32,
}
impl Budget {
    fn solve(
        &mut self,
        start: &Network,
        elapsed: u64,
        inputs: &Amounts,
    ) -> Result<Option<(Network, Allocation)>, String> {
        self.remaining = self
            .remaining
            .checked_sub(1)
            .ok_or("flow solve budget exhausted")?;
        let mut work = start.clone();
        let requests = if inputs.is_empty() {
            vec![]
        } else {
            vec![Demand {
                id: Id(1),
                priority: 0,
                inputs: inputs.clone(),
            }]
        };
        let allocation = work.step(elapsed, &requests)?;
        Ok(allocation.denied.is_empty().then_some((work, allocation)))
    }
}
#[derive(Default)]
struct OrderBook {
    draw: Amounts,
    fill: Amounts,
}
impl OrderBook {
    fn trial(
        &self,
        net: &Network,
        elapsed: u64,
        flow: (Amounts, Amounts),
        budget: &mut Budget,
    ) -> Result<Option<Shortfall>, String> {
        for (&port, &n) in &flow.1 {
            let p = net.ports.get(&port).ok_or("missing destination")?;
            let room = p
                .capacity
                .checked_sub(p.units)
                .and_then(|x| x.checked_sub(self.fill.get(&port).copied().unwrap_or(0)))
                .ok_or("oversubscribed buffer")?;
            if room < n {
                return Ok(Some(Shortfall::OutputSpace));
            }
        }
        let mut joint = self.draw.clone();
        merge(&mut joint, &flow.0)?;
        let ok = budget.solve(net, elapsed, &joint)?.is_some();
        Ok((!ok).then_some(Shortfall::SupplyOrPath))
    }
    fn post(
        &self,
        net: &Network,
        elapsed: u64,
        budget: &mut Budget,
    ) -> Result<(Network, Allocation), String> {
        let (mut staged, alloc) = budget
            .solve(net, elapsed, &self.draw)?
            .ok_or("inconsistent final allocation")?;
        for (&id, n) in &self.fill {
            let p = staged.ports.get_mut(&id).ok_or("missing destination")?;
            p.units = p
                .units
                .checked_add(*n)
                .filter(|&v| v <= p.capacity)
                .ok_or("buffer overrun")?;
        }
        Ok((staged, alloc))
    }
}
impl Plant {
    /// Controls apply for this interval only. Missing controls mean zero duty.
    /// Input inventory and *initial* empty buffer space bound the transaction.
    /// New goods, including recovered waste, become available on the next cut.
    /// An error (also work exhaustion) leaves time, remainders and ports intact.
    pub fn step(
        &mut self,
        expected: Id,
        until_us: i64,
        settings: &[Setting],
        max_solves: u32,
    ) -> Result<Receipt, String> {
        if expected != self.revision {
            return Err("stale plant revision".into());
        }
        let elapsed = until_us
            .checked_sub(self.at_us)
            .filter(|t| (1..=3_600_000_000).contains(t))
            .ok_or("invalid interval")? as u64;
        if settings.len() > 128 || !(1..=16384).contains(&max_solves) {
            return Err("invalid control or work limit".into());
        }
        self.validate()?;
        let before = self.balance()?;
        let mut enabled = BTreeSet::new();
        let mut ordered = vec![];
        for s in settings {
            let d = self.devices.get(&s.device).ok_or("unknown control")?;
            if !enabled.insert(s.device) || u64::from(s.duty_ppm) > PPM {
                return Err("conflicting or out of range control".into());
            }
            ordered.push((d.priority, s.device, s.duty_ppm))
        }
        ordered.sort_unstable();
        let mut next = self.clone();
        let mut book = OrderBook::default();
        let mut deliveries = Vec::new();
        let mut budget = Budget {
            remaining: max_solves,
        };
        for (_, id, duty) in ordered {
            let d = next.devices.get_mut(&id).ok_or("missing device")?;
            let requested = d.due(elapsed, duty)?;
            let useful_ppm = d.useful_ppm(duty)?;
            let mut limiting = None;
            let mut granted = requested;
            if requested != 0 {
                let feasible =
                    |candidate, budget: &mut Budget| -> Result<Option<Shortfall>, String> {
                        let flow = d.clone().convert(candidate, useful_ppm)?;
                        book.trial(&self.circuit, elapsed, flow, budget)
                    };
                limiting = feasible(requested, &mut budget)?;
                if limiting.is_some() {
                    // Given constant duty, the cumulative useful and reject
                    // quantities are both nondecreasing functions of lot count.
                    let minimum = (u128::from(requested) * u128::from(d.minimum_ppm))
                        .div_ceil(u128::from(PPM))
                        .max(1) as u64;
                    let mut lo = minimum - 1;
                    let mut hi = requested;
                    while hi - lo > 1 {
                        let mid = lo + (hi - lo) / 2;
                        if let Some(short) = feasible(mid, &mut budget)? {
                            hi = mid;
                            limiting = Some(short);
                        } else {
                            lo = mid;
                        }
                    }
                    granted = if lo >= minimum { lo } else { 0 };
                }
            }
            let status = if !d.enabled {
                Disposition::Disabled
            } else if duty == 0 {
                Disposition::Idle
            } else if requested == 0 {
                Disposition::Waiting
            } else if granted == 0 {
                Disposition::Denied
            } else if granted < requested {
                Disposition::Reduced
            } else {
                Disposition::Served
            };
            let (consumed, produced) = d.convert(granted, useful_ppm)?;
            merge(&mut book.draw, &consumed)?;
            merge(&mut book.fill, &produced)?;
            deliveries.push(Delivery {
                device: id,
                requested,
                granted,
                status,
                useful_ppm,
                limiting,
                consumed,
                produced,
            });
        }
        let (net, alloc) = book.post(&self.circuit, elapsed, &mut budget)?;
        next.circuit = net;
        next.at_us = until_us;
        next.bump()?;
        if next.balance()? != before {
            return Err("unbalanced commit".into());
        }
        let receipt = Receipt {
            revision: next.revision,
            at_us: until_us,
            deliveries,
            withdrawals: alloc.debited,
            through: alloc.through,
            deposits: book.fill,
            solves: max_solves - budget.remaining,
            conserved: before
                .into_iter()
                .map(|(k, n)| (k, n.to_string()))
                .collect(),
        };
        *self = next;
        Ok(receipt)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Segment {
    pub duration_us: String,
    #[serde(default)]
    pub switches: Vec<Switch>,
    pub settings: Vec<Setting>,
    pub work: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub version: u32,
    pub model: Plant,
    pub segments: Vec<Segment>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Report {
    pub final_state: Plant,
    pub receipts: Vec<Receipt>,
}
impl Scenario {
    pub fn run(&self) -> Result<Report, String> {
        if self.version != 1
            || !(1..=256).contains(&self.segments.len())
            || self.segments.iter().map(|s| u64::from(s.work)).sum::<u64>() > 65536
        {
            return Err("version or scenario budget".into());
        }
        let mut model = self.model.clone();
        let mut receipts = vec![];
        for (i, s) in self.segments.iter().enumerate() {
            if !s.switches.is_empty() {
                model
                    .switch(model.revision, &s.switches)
                    .map_err(|e| format!("segments[{i}].switches: {e}"))?;
            }
            let until = model
                .at_us
                .checked_add(gravity_runtime::decimal(&s.duration_us)?)
                .ok_or("clock overflow")?;
            receipts.push(
                model
                    .step(model.revision, until, &s.settings, s.work)
                    .map_err(|e| format!("segments[{i}]: {e}"))?,
            );
        }
        Ok(Report {
            final_state: model,
            receipts,
        })
    }
}
