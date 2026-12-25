//! Runs any set of `gravity-composition` plugins as one persistent multiplayer world,
//! with the same journal, sessions and operator endpoints as the flight world.
//! `docs/hosted-worlds.md` shows the few lines a host needs.
use gravity_composition::{App, Composition, Kind, Manifest, Snapshot};
use serde_json::Value;
use std::collections::BTreeSet;

mod adapter;
pub mod depot;
mod program;
mod world;
pub use adapter::Hosted;
pub use program::{main, serve, start};
pub use world::{Order, World};

/// The plugins of one host. They are chosen when the program is built.
pub trait Plugins: Send + Sync + 'static {
    fn install(app: &mut App);
}

/// The feature name of every payload. Orders and views are JSON inside it.
pub const FEATURE: &str = "plugins.v1";
pub const CONTENT: &str = "plugins.1";
pub const DOMAIN: &str = "main";
/// Orders address the entity in the slot, always on this channel.
pub const CHANNEL: u32 = 1;
/// The owner epoch and configuration that every order names.
pub const EPOCH: u64 = 1;
pub const CONFIG: u64 = 1;
/// The field that makes an operation available to pilots. The server fills it in.
pub const SENDER: &str = "sender";
/// The most bytes in one order.
pub const MAX_ORDER: usize = 8192;

/// Identifies the exact plugins. Changing a version or a saved type changes it, so a
/// server cannot open a world that was made with other plugins.
pub fn rules(plugins: &Composition) -> String {
    let d = plugins.describe();
    let text = serde_json::to_vec(&(d.manifest, d.fingerprints)).expect("versions are JSON");
    let digest = gravity_store::digest(&text);
    let hex: String = digest.iter().map(|b| format!("{b:02x}")).collect();
    format!("gravity.hosted.1.{hex}")
}

/// The operations a pilot may send. One without a `sender` field cannot know who
/// asked, so only other plugins can use it.
pub fn orders(plugins: &Composition) -> BTreeSet<&'static str> {
    let types = plugins.describe().types.into_iter();
    types
        .filter(|t| matches!(t.kind, Kind::Operation(_)))
        .filter(|t| t.schema["properties"].get(SENDER).is_some())
        .map(|t| t.name)
        .collect()
}
fn observations(plugins: &Composition) -> Vec<&'static str> {
    let types = plugins.describe().types.into_iter();
    types
        .filter(|t| t.kind == Kind::Observation)
        .map(|t| t.name)
        .collect()
}

/// Every difference between the installed plugins and the ones that saved a world.
pub fn differences(plugins: &Composition, saved: &Snapshot) -> Vec<String> {
    let now = plugins.describe();
    let mut found = vec![];
    let old: &Manifest = &saved.manifest;
    for (name, version) in old {
        match now.manifest.get(name) {
            None => found.push(format!("plugin {name} is missing")),
            Some(new) if new != version => found.push(format!(
                "plugin {name} is version {new}, the world has version {version}"
            )),
            _ => {}
        }
    }
    for name in now.manifest.keys().filter(|name| !old.contains_key(*name)) {
        found.push(format!("plugin {name} is new to this world"));
    }
    // A version change explains the types of that plugin. Name only the others.
    let same = |name: &str| old.get(name) == now.manifest.get(name);
    for t in now.types.iter().filter(|t| same(t.owner)) {
        if saved.state.bindings.get(t.name) != now.fingerprints.get(t.name) {
            found.push(format!(
                "plugin {} changed {} but not its own version",
                t.owner, t.name
            ));
        }
    }
    if found.is_empty() && saved.state.bindings != *now.fingerprints {
        found.push("a plugin no longer has a type that this world uses".into());
    }
    found
}

/// Reads an order's data and refuses the field that only the server may fill in.
fn fields(data: Value) -> Result<serde_json::Map<String, Value>, String> {
    match data {
        Value::Object(map) if !map.contains_key(SENDER) => Ok(map),
        Value::Object(_) => Err(format!("{SENDER} is filled in by the server")),
        _ => Err("order data must be an object".into()),
    }
}
/// A plugin that panics must not take the world or a connection down with it.
fn guard<T>(work: impl FnOnce() -> Result<T, String>) -> Result<T, String> {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(work))
        .unwrap_or_else(|_| Err("a plugin panicked".into()))
}
