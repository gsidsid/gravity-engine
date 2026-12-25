//! The authoritative world: an image of the plugins' state that one tick replaces.
//!
//! Every tick starts from the image, never from the machine of the tick before. So a
//! recovered server and a replay do exactly what the first server did, even when a
//! plugin depends on something that is not saved, such as Bevy's change detection.
use crate::*;
use gravity_authority::{Actor, Call, Emit, Model, Op, Permit, Slot};
use gravity_composition::{Id, Input, Machine, Phase};
use serde::{Deserialize, Deserializer, Serialize, Serializer, de::Error as _, ser::Error as _};
use std::{
    collections::BTreeMap,
    marker::PhantomData,
    sync::{Arc, OnceLock},
};

/// Actions that the orders of one pilot may leave waiting.
const WAITING: usize = 64;
/// Waiting actions in all, above which a pilot may only have `SHARE` of them. With the
/// most pilots a server allows, 256, that keeps the total far below `BUDGET`, so valid
/// orders cannot fill a tick, and nobody can use up what the others need.
const CROWDED: usize = 1024;
const SHARE: usize = 4;
/// The outcome of an order that would leave more than that waiting.
const TOO_MANY: &str = "TOO_MANY_WAITING";
/// How long a pilot waits after an order that broke a plugin. Finding such an order
/// repeats the tick, so this bounds what one pilot can cost the others. It doubles each
/// time, up to `LONGEST_US`, and starts again after that long without trouble.
const COOLDOWN_US: i64 = 1_000_000;
const LONGEST_US: i64 = 60_000_000;

/// An order by name. The data stays text, because the journal cannot hold free JSON.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Order {
    pub operation: String,
    pub data: String,
}
#[derive(Clone)]
struct Waiting {
    actor: Actor,
    cause: String,
    input: Input,
}
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
struct Cooling {
    until: i64,
    wait: i64,
}
pub struct World<P> {
    plugins: Composition,
    open: Arc<BTreeSet<&'static str>>,
    image: Arc<Snapshot>,
    /// The pilot behind each waiting action that an order led to.
    owners: BTreeMap<Id, Actor>,
    /// Pilots who recently broke a plugin or left too much waiting.
    cooling: BTreeMap<Actor, Cooling>,
    /// Only between the start and the end of a tick.
    orders: Vec<Waiting>,
    /// The same state for readers, made when the first one asks.
    shown: Arc<OnceLock<Result<Machine, String>>>,
    installed: PhantomData<fn() -> P>,
}
impl<P> Clone for World<P> {
    fn clone(&self) -> Self {
        Self {
            plugins: self.plugins.clone(),
            open: self.open.clone(),
            image: self.image.clone(),
            owners: self.owners.clone(),
            cooling: self.cooling.clone(),
            orders: self.orders.clone(),
            shown: self.shown.clone(),
            installed: PhantomData,
        }
    }
}
#[derive(Serialize, Deserialize)]
struct Saved {
    format: u32,
    owners: BTreeMap<Id, Actor>,
    cooling: BTreeMap<Actor, Cooling>,
    /// JSON, because the journal's own format cannot read free values back.
    image: String,
}
impl<P> Serialize for World<P> {
    fn serialize<S: Serializer>(&self, to: S) -> Result<S::Ok, S::Error> {
        let saved = Saved {
            format: 1,
            owners: self.owners.clone(),
            cooling: self.cooling.clone(),
            image: serde_json::to_string(&*self.image).map_err(S::Error::custom)?,
        };
        saved.serialize(to)
    }
}
impl<'de, P: Plugins> Deserialize<'de> for World<P> {
    /// Accepts the state of other plugins. [`Model::validate`] refuses it by name.
    fn deserialize<D: Deserializer<'de>>(from: D) -> Result<Self, D::Error> {
        let saved = Saved::deserialize(from)?;
        if saved.format != 1 {
            return Err(D::Error::custom("unknown world format"));
        }
        let image = serde_json::from_str(&saved.image).map_err(D::Error::custom)?;
        let plugins = Composition::new(P::install).map_err(D::Error::custom)?;
        let mut world = Self::of(plugins, image);
        world.owners = saved.owners;
        world.cooling = saved.cooling;
        Ok(world)
    }
}
impl<P: Plugins> World<P> {
    /// The state at the first tick.
    pub fn new(image: Snapshot) -> Result<Self, String> {
        let world = Self::of(Composition::new(P::install)?, image);
        world.read(|_| Ok(()))?;
        Ok(world)
    }
    fn of(plugins: Composition, image: Snapshot) -> Self {
        Self {
            open: Arc::new(orders(&plugins)),
            plugins,
            image: Arc::new(image),
            owners: BTreeMap::new(),
            cooling: BTreeMap::new(),
            orders: vec![],
            shown: Default::default(),
            installed: PhantomData,
        }
    }
    pub fn plugins(&self) -> &Composition {
        &self.plugins
    }
    pub fn image(&self) -> &Snapshot {
        &self.image
    }
    /// Reads the committed state. Give a pilot only what `Machine::project` returns.
    pub fn read<T>(&self, look: impl FnOnce(&Machine) -> Result<T, String>) -> Result<T, String> {
        let shown = self.shown.get_or_init(|| guard(|| self.machine()));
        let machine = shown.as_ref().map_err(Clone::clone)?;
        guard(|| look(machine))
    }
    fn machine(&self) -> Result<Machine, String> {
        self.plugins.restore((*self.image).clone())
    }
    /// Refuses single orders that would leave too much waiting.
    fn limit(&mut self, orders: &BTreeSet<usize>, at: i64, refused: &mut Vec<Refused>) {
        let all = std::mem::take(&mut self.orders).into_iter().enumerate();
        let (over, good): (Vec<_>, Vec<_>) = all.partition(|(n, _)| orders.contains(n));
        self.orders = good.into_iter().map(|(_, order)| order).collect();
        let over: Vec<_> = over.into_iter().map(|(_, order)| order).collect();
        self.cool(over.iter().map(|o| o.actor), at);
        refused.extend(over.into_iter().map(|order| (order, TOO_MANY)));
    }
    fn cool(&mut self, actors: impl Iterator<Item = Actor>, at: i64) {
        for actor in actors.collect::<BTreeSet<_>>() {
            let last = self.cooling.get(&actor);
            if last.is_some_and(|c| c.until == at.saturating_add(c.wait)) {
                // Once for each tick, however many failures there were.
                continue;
            }
            let wait = last.map_or(COOLDOWN_US, |c| (c.wait * 2).min(LONGEST_US));
            let until = at.saturating_add(wait);
            self.cooling.insert(actor, Cooling { until, wait });
        }
    }
}
/// An order that did not run, and the outcome its pilot is told.
type Refused = (Waiting, &'static str);
impl<P: Plugins> Model for World<P> {
    type Action = Order;
    type Control = ();
    fn validate(&self, at: i64) -> Result<(), String> {
        let found = differences(&self.plugins, &self.image);
        if !found.is_empty() {
            return Err(found.join(", "));
        }
        if self.image.time.now() != at || !self.orders.is_empty() {
            return Err("the plugins are not at the world's time".into());
        }
        Ok(())
    }
    fn permit(&self, _: Actor, slot: Slot, op: &Op<Order>) -> Option<Permit> {
        let Op::Invoke(order) = op else { return None };
        let open = slot.channel == CHANNEL && self.open.contains(&*order.operation);
        open.then_some(Permit {
            epoch: EPOCH,
            config: CONFIG,
            lease_required: false,
        })
    }
    fn arrive(&mut self, _: i64, out: &mut Emit) -> Result<(), String> {
        let now = out.at();
        self.cooling
            .retain(|_, c| c.until.saturating_add(LONGEST_US) > now);
        Ok(())
    }
    /// Orders of one tick run together at its end, in the phases their plugins chose.
    /// Each outcome follows as an event whose cause is the order.
    fn apply(
        &mut self,
        call: Call<Order>,
        order: &Order,
        out: &mut Emit,
    ) -> Result<&'static str, String> {
        let cooling = self.cooling.get(&call.actor);
        if cooling.is_some_and(|c| c.until > out.at()) {
            return Ok("COOLDOWN");
        }
        let data = serde_json::from_str(&order.data).map_err(|e| e.to_string());
        let Ok(mut data) = data.and_then(fields) else {
            return Ok("MALFORMED");
        };
        let sender = Id(call.actor.into());
        data.insert(SENDER.into(), String::from(sender).into());
        self.orders.push(Waiting {
            actor: call.actor,
            cause: call.order.id.clone(),
            input: Input {
                at_us: out.at(),
                target: Id(call.order.slot.entity),
                operation: order.operation.clone(),
                data: data.into(),
            },
        });
        Ok("ACCEPTED")
    }
    fn neutral(_: &()) -> bool {
        true
    }
    fn control(&mut self, _: Slot, _: Option<&()>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Result<(), String> {
        if phase != Phase::Publish {
            return Ok(());
        }
        let at = out.at();
        let mut refused = vec![];
        // A missing entity is treated exactly like one that the order does not fit, so
        // a pilot cannot tell a hidden entity from none.
        let known = &self.image.state.entities;
        let lost = |o: &&Waiting| !known.contains_key(&o.input.target);
        let lost: Vec<Actor> = self.orders.iter().filter(lost).map(|o| o.actor).collect();
        self.cool(lost.iter().copied(), at);
        self.refuse(&lost, &mut refused, "missing entity");
        let (machine, ids) = self.tick(at, &mut refused)?;
        let earlier = self.image.time.facts().len();
        let kinds: BTreeMap<Id, &str> = machine.time().facts()[earlier..]
            .iter()
            .map(|f| (f.cause, f.kind.as_str()))
            .collect();
        for (order, id) in std::mem::take(&mut self.orders).iter().zip(&ids) {
            // Another plugin may cancel an order that waits for a later phase.
            let kind = kinds.get(id).copied().unwrap_or("CANCELLED");
            let end = (0..=kind.len().min(80))
                .rev()
                .find(|n| kind.is_char_boundary(*n));
            let kind = &kind[..end.unwrap_or(0)];
            out.to(order.actor, order.input.target.0, kind, &order.cause, b"")?;
        }
        for (order, kind) in &refused {
            let subject = order.input.target.0;
            out.to(order.actor, subject, kind, &order.cause, b"")?;
        }
        self.image = Arc::new(forget(guard(|| machine.cut())?)?);
        self.shown = Default::default();
        let _ = self.shown.set(Ok(machine));
        Ok(())
    }
}

/// Drops outcomes that nothing refers to any more. The journal keeps the full history,
/// and a world that runs for months must not carry it in every tick. What stays is the
/// last outcome of each living entity and the ones that waiting actions follow from.
fn forget(mut image: Snapshot) -> Result<Snapshot, String> {
    let waiting: BTreeSet<Id> = image.time.pending().filter_map(|e| e.parent).collect();
    let needed = waiting.len() + image.state.entities.len();
    if image.time.facts().len() <= 1024 + 2 * needed {
        return Ok(image);
    }
    let revisions = &image.time.revisions;
    let living = &image.state.entities;
    let mut kept = image.time.facts().to_vec();
    kept.retain(|f| {
        waiting.contains(&f.id)
            || revisions.get(&f.target) == Some(&f.id) && living.contains_key(&f.target)
    });
    let ids: BTreeSet<Id> = kept.iter().map(|f| f.id).collect();
    let mut latest = BTreeMap::new();
    for fact in &mut kept {
        fact.parent = fact.parent.filter(|id| ids.contains(id));
        latest.insert(fact.target, fact.id);
    }
    // The timeline has no way to shorten its own history, but its saved form is open.
    let json = |e: serde_json::Error| e.to_string();
    let mut time = serde_json::to_value(&image.time).map_err(json)?;
    time["facts"] = serde_json::to_value(kept).map_err(json)?;
    time["revisions"] = serde_json::to_value(latest).map_err(json)?;
    image.time = serde_json::from_value(time).map_err(json)?;
    image.time.validate()?;
    Ok(image)
}
mod blame;
#[cfg(test)]
mod tests;
