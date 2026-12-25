//! What each system can write, compared with what its module declared.
//! Bevy works this out from a system's parameters before anything runs.
use super::*;
use crate::registry::Binding;
use bevy_ecs::{
    component::ComponentInfo,
    entity_disabling::Internal,
    observer::Observer,
    query::{Access, Allow},
    schedule::{ApplyDeferred, SystemKey},
};
use std::any::TypeId;

/// Code whose writes cannot be known before it runs. Review it by hand.
#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct Unchecked {
    /// None for a system that no module has added.
    pub module: Option<&'static str>,
    /// The operation, or the full path of the system.
    pub name: String,
    pub reason: &'static str,
}

/// Every system added to the shared schedule so far.
pub(crate) fn added(world: &World) -> HashSet<SystemKey> {
    world
        .resource::<Schedules>()
        .get(Advance)
        .into_iter()
        .flat_map(|s| s.graph().systems.iter().map(|(key, ..)| key))
        .collect()
}

/// Refuse undeclared writes and list what cannot be checked. Call this on a
/// host that will be dropped, because it prepares every system for its world.
pub(crate) fn audit(world: &mut World) -> Result<Vec<Unchecked>, String> {
    let mut schedule = world
        .resource_mut::<Schedules>()
        .remove(Advance)
        .ok_or("missing advance schedule")?;
    // Observers run outside the schedule, so nothing would order or replay them.
    let mut observers = world.query_filtered::<&Observer, Allow<Internal>>();
    let mut problems: Vec<_> = observers
        .iter(world)
        .map(|o| {
            format!(
                "observer {} would run outside the schedule, use app.systems(MODULE, ...)",
                o.system_name()
            )
        })
        .collect();
    schedule.graph_mut().initialize(world);
    let registry = world.resource::<Registry>();
    let mut unchecked: Vec<_> = registry
        .bindings
        .values()
        .filter(|b| matches!(b.hook, Hook::Act(_)))
        .map(|b| Unchecked {
            module: Some(b.descriptor.owner),
            name: b.descriptor.name.into(),
            reason: "an operation receives the whole world",
        })
        .collect();
    let systems = &schedule.graph().systems;
    for (key, system, _) in systems.iter() {
        if registry.engine.contains(&key) || system.type_id() == TypeId::of::<ApplyDeferred>() {
            continue;
        }
        let module = registry.systems.get(&key).copied();
        let access = systems[key].access.combined_access();
        let whole = system.is_exclusive() || access.has_write_all();
        if whole || system.has_deferred() {
            unchecked.push(Unchecked {
                module,
                name: system.name().to_string(),
                reason: if whole {
                    "the system receives the whole world"
                } else {
                    "the system queues commands"
                },
            });
        }
        if !whole {
            let who = match module {
                Some(module) => format!("{module}: system {}", system.name()),
                None => format!("system {}", system.name()),
            };
            for problem in undeclared(world, registry, module, access) {
                problems.push(format!("{who} {problem}"));
            }
        }
    }
    if problems.is_empty() {
        Ok(unchecked)
    } else {
        Err(problems.join("\n"))
    }
}

fn undeclared(
    world: &World,
    registry: &Registry,
    module: Option<&'static str>,
    access: &Access,
) -> Vec<String> {
    // EntityMut and similar parameters are described by what they leave out.
    if access
        .try_iter_component_access()
        .is_err_and(|e| e.writes_inverted)
    {
        return vec!["can write every component, name the ones it needs in its query".into()];
    }
    let info = |id| world.components().get_info(id);
    let components = world.components().iter_registered();
    components
        .filter(|data| access.has_component_write(data.id()))
        .filter_map(|data| component(registry, module, data))
        .chain(
            access
                .resource_writes()
                .filter_map(info)
                .filter_map(|data| resource(registry, data)),
        )
        .collect()
}

fn component(
    registry: &Registry,
    module: Option<&'static str>,
    data: &ComponentInfo,
) -> Option<String> {
    let rust_type = data.type_id()?;
    if registry.transient.contains(&rust_type) {
        return None;
    }
    let stored = |b: &&Binding| b.rust_type == rust_type && matches!(b.hook, Hook::Store { .. });
    let Some(binding) = registry.bindings.values().find(stored) else {
        return Some(format!(
            "can write {}, which is not a registered component",
            data.name()
        ));
    };
    let name = binding.descriptor.name;
    let writer = registry
        .modules
        .iter()
        .find(|m| m.writes.contains(&name))
        .map(|m| m.name);
    match (module, writer) {
        (None, _) => Some(format!(
            "can write {name}, but no module added it, use app.systems(MODULE, ...)"
        )),
        (Some(module), Some(writer)) if module == writer => None,
        (_, Some(writer)) => Some(format!("can write {name}, which only {writer} may write")),
        (_, None) => Some(format!(
            "can write {name}, which no module lists in writes, its owner is {}",
            binding.descriptor.owner
        )),
    }
}

fn resource(registry: &Registry, data: &ComponentInfo) -> Option<String> {
    let rust_type = data.type_id()?;
    // Any system may report a fault through the shared chronology.
    if rust_type == TypeId::of::<Timeline>() || registry.transient.contains(&rust_type) {
        return None;
    }
    Some(format!(
        "can write resource {}, which is not saved, use a stored component or app.cache",
        data.name()
    ))
}
