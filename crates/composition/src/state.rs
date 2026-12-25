use super::*;
use bevy_ecs::entity::EntityLocation;
use std::any::TypeId;

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(transparent)]
pub struct Row(pub BTreeMap<String, Value>);
impl Row {
    pub fn with<T: Stored>(mut self, value: T) -> Result<Self, String> {
        if self.0.insert(T::NAME.into(), encode(&value)?).is_some() {
            return Err(format!("duplicate field {}", T::NAME));
        }
        Ok(self)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Image {
    pub bindings: BTreeMap<String, Fingerprint>,
    pub next: Id,
    pub entities: BTreeMap<Id, Row>,
    pub pending: BTreeMap<Id, Value>,
}
pub type Snapshot = gravity_runtime::Cut<Image>;

#[derive(Resource)]
pub(crate) struct Directory {
    next: Id,
    entities: BTreeMap<Id, Entity>,
}
#[derive(Default, Resource)]
pub(crate) struct Queue(pub BTreeMap<Id, Value>);

/// Where Bevy keeps each entity. Systems visit entities in this order, which depends on
/// everything that was ever added or removed. A restore goes by the stable IDs instead.
#[derive(Resource, PartialEq)]
struct Layout {
    places: Vec<(Entity, Option<EntityLocation>)>,
    archetypes: usize,
    /// How many handles were ever needed at once, also for entities that are gone.
    handles: usize,
}
impl Layout {
    fn of(world: &World) -> Self {
        let entities = world.resource::<Directory>().entities.values();
        Self {
            places: entities.map(|&e| (e, world.entities().get(e))).collect(),
            archetypes: world.archetypes().len(),
            handles: world.entities().total_count(),
        }
    }
}
/// True if entities or their components came or went since the last restore.
pub(crate) fn drifted(world: &World) -> bool {
    world.get_resource::<Layout>() != Some(&Layout::of(world))
}

/// Never retain the returned handle across cuts. Persist the typed Id instead.
pub fn entity(world: &World, id: Id) -> Result<Entity, String> {
    world
        .resource::<Directory>()
        .entities
        .get(&id)
        .copied()
        .ok_or_else(|| format!("missing stable link {}", id.0))
}
pub fn subjects(world: &World) -> impl Iterator<Item = Id> + '_ {
    world.resource::<Directory>().entities.keys().copied()
}
/// Allocation is monotone through retirement and restoration.
pub fn spawn(world: &mut World) -> Result<Id, String> {
    let index = world.resource::<Directory>();
    if index.entities.len() >= 65_536 {
        return Err("entity budget exhausted".into());
    }
    let id = index.next;
    let next = Id(id.0.checked_add(1).ok_or("ID exhaustion")?);
    let handle = world.spawn(id).id();
    let mut index = world.resource_mut::<Directory>();
    index.entities.insert(id, handle);
    index.next = next;
    Ok(id)
}
/// The caller must resolve all outstanding commands and links in this transaction.
pub fn retire(world: &mut World, id: Id) -> Result<(), String> {
    let key = entity(world, id)?;
    if !world.despawn(key) {
        return Err("stale handle".into());
    }
    world.resource_mut::<Directory>().entities.remove(&id);
    Ok(())
}
pub(crate) fn hydrate(world: &mut World, image: Image) -> Result<(), String> {
    if image.entities.len() > 65536
        || image.next.0 == 0
        || image.entities.keys().any(|k| k.0 == 0 || *k >= image.next)
    {
        return Err("invalid stable ID space".into());
    }
    let entities = image
        .entities
        .keys()
        .map(|&id| (id, world.spawn(id).id()))
        .collect();
    world.insert_resource(Directory {
        next: image.next,
        entities,
    });
    world.insert_resource(Queue(image.pending));
    world.init_resource::<operations::Causes>();
    for (id, row) in image.entities {
        let handle = entity(world, id)?;
        for (name, data) in row.0 {
            let Hook::Store { insert, .. } = world.resource::<Registry>().lookup(&name)?.hook
            else {
                return Err(format!("{name} is not a component"));
            };
            insert(world, handle, data).map_err(|e| format!("entity {}: {e}", id.0))?;
        }
    }
    let layout = Layout::of(world);
    world.insert_resource(layout);
    Ok(())
}
fn queue(
    registry: &Registry,
    time: &Timeline,
    pending: &BTreeMap<Id, Value>,
) -> Result<(), String> {
    let mut count = 0;
    for e in time.pending() {
        count += 1;
        let b = registry.lookup(&e.kind)?;
        if b.descriptor.kind != Kind::Operation(e.phase) {
            return Err(format!("incorrect phase for {}", e.kind));
        }
        let value = pending
            .get(&e.id)
            .ok_or_else(|| format!("missing payload for action {}", e.id.0))?;
        (b.validate)(value)?;
    }
    if count != pending.len() {
        return Err("orphaned payload".into());
    }
    Ok(())
}
pub(crate) fn check(world: &World) -> Result<(), String> {
    let index = world
        .get_resource::<Directory>()
        .ok_or("missing stable index")?;
    let r = world.get_resource::<Registry>().ok_or("missing registry")?;
    if index.entities.len() != world.entities().len() as usize {
        return Err("entity bypassed stable ID allocation".into());
    }
    let mut covered = r.transient.clone();
    covered.insert(TypeId::of::<Id>());
    covered.extend(r.bindings.values().filter_map(|binding| {
        matches!(binding.hook, Hook::Store { .. }).then_some(binding.rust_type)
    }));
    for (&id, &e) in &index.entities {
        if world.get::<Id>(e) != Some(&id) || id >= index.next {
            return Err("corrupt stable index".into());
        }
        for &component in world.entity(e).archetype().components() {
            let meta = world
                .components()
                .get_info(component)
                .ok_or("missing component info")?;
            if meta.type_id().is_none_or(|t| !covered.contains(&t)) {
                return Err(format!(
                    "unregistered component on entity {}: {}",
                    id.0,
                    meta.name()
                ));
            }
        }
        for binding in r.bindings.values() {
            if let Hook::Store { check, .. } = binding.hook {
                check(world, id, e)?;
            }
        }
    }
    let time = world
        .get_resource::<Timeline>()
        .ok_or("missing chronology")?;
    let pending = world
        .get_resource::<Queue>()
        .ok_or("missing operation payloads")?;
    if time
        .pending()
        .any(|e| !index.entities.contains_key(&e.target))
    {
        return Err("pending action lost its target".into());
    }
    queue(r, time, &pending.0)
}
pub(crate) fn snapshot(
    world: &World,
    bindings: &BTreeMap<String, Fingerprint>,
) -> Result<Image, String> {
    let index = world.resource::<Directory>();
    let r = world.resource::<Registry>();
    let mut entities = BTreeMap::new();
    for (&id, &e) in &index.entities {
        let mut row = Row::default();
        for (name, binding) in &r.bindings {
            if let Hook::Store { save, .. } = binding.hook
                && let Some(data) = save(world, e)?
            {
                row.0.insert(name.to_string(), data);
            }
        }
        entities.insert(id, row);
    }
    Ok(Image {
        bindings: bindings.clone(),
        next: index.next,
        entities,
        pending: world.resource::<Queue>().0.clone(),
    })
}
pub(crate) fn migrate(
    registry: &Registry,
    mut previous: Snapshot,
    from: &Manifest,
    to: &Manifest,
) -> Result<Snapshot, String> {
    // Addition, removal and renaming are separate application-level migrations.
    // This path only changes a known payload through its explicit upgrade chain.
    if &previous.manifest != from
        || from.keys().ne(to.keys())
        || from.iter().any(|(k, v)| to[k] < *v)
    {
        return Err("unsupported module transition".into());
    }
    let target = registry.versions();
    if previous.state.bindings.keys().ne(target.keys()) {
        return Err("unknown or missing type in save".into());
    }
    for (name, before) in &previous.state.bindings {
        let binding = registry.lookup(name)?;
        let after = &target[name];
        if before == after {
            continue;
        }
        if before.version == 0 || before.version >= after.version {
            return Err(format!("unversioned schema change {name}"));
        }
        let upgrade = |v: &mut Value| -> Result<(), String> {
            for migrate in &binding.migrations[(before.version - 1) as usize..] {
                *v = migrate(v.take()).map_err(|e| format!("migrating {name}: {e}"))?;
            }
            (binding.validate)(v)
        };
        match binding.hook {
            Hook::Store { .. } => {
                for row in previous.state.entities.values_mut() {
                    if let Some(data) = row.0.get_mut(name) {
                        upgrade(data)?;
                    }
                }
            }
            Hook::Act(_) => {
                for edge in previous.time.pending().filter(|e| &e.kind == name) {
                    upgrade(
                        previous
                            .state
                            .pending
                            .get_mut(&edge.id)
                            .ok_or("missing operation data")?,
                    )?;
                }
            }
            Hook::Read(_) => {}
        }
    }
    previous.state.bindings = target;
    previous.manifest = to.clone();
    Ok(previous)
}
