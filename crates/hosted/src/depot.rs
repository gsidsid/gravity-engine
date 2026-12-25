//! The example plugin of `gravity-hosted`. Any pilot can take units from a stock. Only
//! its keeper sees the level and can order more, which arrive after a delay.
use bevy_ecs::prelude::*;
use gravity_composition::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

const OWNER: &str = "depot";
const MAX_WAIT_US: u32 = 600_000_000;

#[derive(Component, Clone, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Stock {
    pub units: u32,
    pub capacity: u32,
    #[schemars(with = "String")]
    pub keeper: Id,
}
impl Contract for Stock {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.stock";
    fn validate(&self) -> Result<(), String> {
        let fits = self.units <= self.capacity;
        fits.then_some(()).ok_or_else(|| "over capacity".into())
    }
}
impl Stored for Stock {
    fn check_links(&self, _: Id, world: &World) -> Result<(), String> {
        entity(world, self.keeper).map(|_| ())
    }
}
/// What a pilot carries.
#[derive(Component, Clone, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Hold {
    pub units: u32,
}
impl Contract for Hold {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.hold";
}
impl Stored for Hold {}

/// `sender` is the pilot that the server signed in. No client can set it.
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Take {
    #[schemars(with = "String")]
    pub sender: Id,
    pub units: u32,
}
impl Contract for Take {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.take";
    fn validate(&self) -> Result<(), String> {
        (self.units > 0)
            .then_some(())
            .ok_or_else(|| "no units".into())
    }
}
impl Operation for Take {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let pilot = entity(world, self.sender)?;
        let held = world.get::<Hold>(pilot).ok_or("the sender has no hold")?;
        let Some(held) = held.units.checked_add(self.units) else {
            return Ok(Outcome::new("FULL"));
        };
        let row = entity(world, edge.target)?;
        let mut stock = world.get_mut::<Stock>(row).ok_or("not a stock")?;
        let Some(left) = stock.units.checked_sub(self.units) else {
            return Ok(Outcome::new("SHORT"));
        };
        stock.units = left;
        world.entity_mut(pilot).insert(Hold { units: held });
        Ok(Outcome::new("TAKEN"))
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Restock {
    #[schemars(with = "String")]
    pub sender: Id,
    pub units: u32,
    pub after_us: u32,
}
impl Contract for Restock {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.restock";
    fn validate(&self) -> Result<(), String> {
        let fits = self.units > 0 && (1..=MAX_WAIT_US).contains(&self.after_us);
        fits.then_some(())
            .ok_or_else(|| "no units or a bad delay".into())
    }
}
impl Operation for Restock {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let row = entity(world, edge.target)?;
        let stock = world.get::<Stock>(row).ok_or("not a stock")?;
        if stock.keeper != self.sender {
            return Ok(Outcome::new("DENIED"));
        }
        let at = edge.at + i64::from(self.after_us);
        let units = self.units;
        let delivery = Input::new(at, edge.target, Deliver { units })?;
        Ok(Outcome::new("ORDERED").then(delivery))
    }
}
/// It has no `sender`, so no pilot can send it. Only [`Restock`] causes one.
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Deliver {
    pub units: u32,
}
impl Contract for Deliver {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.deliver";
}
impl Operation for Deliver {
    const PHASE: Phase = Phase::Finish;
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String> {
        let row = entity(world, edge.target)?;
        let mut stock = world.get_mut::<Stock>(row).ok_or("not a stock")?;
        stock.units = stock.units.saturating_add(self.units).min(stock.capacity);
        Ok(Outcome::new("DELIVERED"))
    }
}

/// The level of a stock, for its keeper only.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Level {
    pub units: u32,
}
impl Contract for Level {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.level";
}
impl Observation for Level {
    fn read(world: &World, observer: Id, subject: Id) -> Result<Option<Self>, String> {
        let row = entity(world, subject).ok();
        let stock = row.and_then(|row| world.get::<Stock>(row));
        let visible = stock.filter(|stock| stock.keeper == observer);
        Ok(visible.map(|stock| Self { units: stock.units }))
    }
}
/// What a pilot carries, for that pilot only.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Carried {
    pub units: u32,
}
impl Contract for Carried {
    const OWNER: &'static str = OWNER;
    const NAME: &'static str = "depot.carried";
}
impl Observation for Carried {
    fn read(world: &World, observer: Id, subject: Id) -> Result<Option<Self>, String> {
        let row = entity(world, subject).ok().filter(|_| observer == subject);
        let hold = row.and_then(|row| world.get::<Hold>(row));
        Ok(hold.map(|hold| Self { units: hold.units }))
    }
}

pub struct Install;
impl Plugin for Install {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: OWNER,
            version: 1,
            requires: &[],
            writes: &[Stock::NAME, Hold::NAME],
            fields: &[],
        })
        .stored::<Stock>()
        .stored::<Hold>()
        .operation::<Take>()
        .operation::<Restock>()
        .operation::<Deliver>()
        .observation::<Level>()
        .observation::<Carried>();
    }
}
