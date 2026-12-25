//! Orders and views by name. This is the only way plugin state reaches a pilot.
use crate::*;
use anyhow::{Result, bail, ensure};
use gravity_authority::{Actor, Domain};
use gravity_composition::{Id, Input, Row, subjects};
use gravity_transport::{Adapter, Sections, valid_id, wire};
use serde::Deserialize;
use std::{collections::BTreeMap, marker::PhantomData, sync::Arc};

/// What one pilot is sent at most: sections, bytes in one of them, and bytes in all.
/// They stay below the limits at which the transport would end the connection.
const SECTIONS: usize = 2000;
const SECTION: usize = 32 * 1024;
const VIEW: usize = 256 * 1024;

pub struct Hosted<P> {
    shared: Arc<Shared>,
    installed: PhantomData<fn() -> P>,
}
struct Shared {
    plugins: Composition,
    rules: String,
    orders: BTreeSet<&'static str>,
    observations: Vec<&'static str>,
}
impl<P> Clone for Hosted<P> {
    fn clone(&self) -> Self {
        Self {
            shared: self.shared.clone(),
            installed: PhantomData,
        }
    }
}
impl<P: Plugins> Hosted<P> {
    pub fn new() -> Result<Self> {
        let plugins = Composition::new(P::install).map_err(anyhow::Error::msg)?;
        let observations = observations(&plugins);
        for name in &observations {
            // The key also holds the entity, and the transport allows 64 characters.
            ensure!(
                name.len() <= 43,
                "the observation name {name} is longer than 43 characters"
            );
        }
        Ok(Self {
            shared: Arc::new(Shared {
                rules: rules(&plugins),
                orders: orders(&plugins),
                observations,
                plugins,
            }),
            installed: PhantomData,
        })
    }
    pub fn plugins(&self) -> &Composition {
        &self.shared.plugins
    }
    /// The join message of a client that knows these plugins.
    pub fn hello(&self, grant: String, last_event: u64) -> wire::Join {
        wire::Join {
            grant,
            min_major: 1,
            max_major: 1,
            features: vec![FEATURE.into()],
            rules: self.shared.rules.clone(),
            content: CONTENT.into(),
            last_event,
        }
    }
    /// Checks an order against its schema in an empty world, before it is recorded.
    fn check(&self, operation: &str, data: &serde_json::Map<String, Value>) -> Result<(), String> {
        let mut data = data.clone();
        data.insert(SENDER.into(), "1".into());
        let input = Input {
            at_us: 1,
            target: Id(1),
            operation: operation.into(),
            data: data.into(),
        };
        guard(|| {
            let nowhere = BTreeMap::from([(Id(1), Row::default())]);
            let mut empty = self.shared.plugins.start(Id(1), 0, nowhere)?;
            empty.submit_all(vec![input]).map(|_| ())
        })
    }
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Sent {
    operation: String,
    data: Value,
}
impl<P: Plugins> Adapter for Hosted<P> {
    type Simulation = World<P>;
    type Outline = ();
    fn features(&self) -> &[&str] {
        &[FEATURE]
    }
    fn rules(&self) -> &str {
        &self.shared.rules
    }
    fn content(&self) -> &str {
        CONTENT
    }
    fn action(&self, p: &wire::Payload) -> Result<Order> {
        ensure!(
            p.feature == FEATURE && p.data.len() <= MAX_ORDER,
            "unsupported order"
        );
        let Sent { operation, data } = serde_json::from_slice(&p.data)?;
        ensure!(
            self.shared.orders.contains(&*operation),
            "unknown operation"
        );
        let data = fields(data).map_err(anyhow::Error::msg)?;
        self.check(&operation, &data).map_err(anyhow::Error::msg)?;
        Ok(Order {
            operation,
            data: Value::from(data).to_string(),
        })
    }
    fn control(&self, _: &wire::Payload) -> Result<()> {
        bail!("plugins have no manual controls")
    }
    /// One section for each observation and entity that the plugin shows this pilot,
    /// keyed `observation.entity`. `omitted` counts what did not fit.
    fn project(&self, world: &Domain<World<P>>, actor: Actor) -> Result<Sections> {
        let observer = Id(actor.into());
        let sections = world.model.read(|machine| {
            let mut view = Sections::new();
            let (mut bytes, mut omitted) = (0, 0u64);
            for name in &self.shared.observations {
                for subject in subjects(machine.trusted()) {
                    // A read that fails hides that one subject and nothing else.
                    let Ok(Some(value)) = guard(|| machine.project(name, observer, subject)) else {
                        continue;
                    };
                    let data = value.to_string().into_bytes();
                    let key = format!("{name}.{}", subject.0);
                    debug_assert!(valid_id(&key));
                    let size = key.len() + data.len() + 32;
                    if data.len() > SECTION || view.len() >= SECTIONS || bytes + size > VIEW {
                        omitted += 1;
                        continue;
                    }
                    bytes += size;
                    view.insert(key, section(data));
                }
            }
            if omitted > 0 {
                view.insert("omitted".into(), section(omitted.to_string().into_bytes()));
            }
            Ok(view)
        });
        sections.map_err(anyhow::Error::msg)
    }
}
fn section(data: Vec<u8>) -> wire::Payload {
    wire::Payload {
        feature: FEATURE.into(),
        data,
    }
}
