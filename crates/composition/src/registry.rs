//! Registrations are ordinary Bevy plugin calls. Typed entries carry their
//! codecs, descriptive schemas, migration steps, and execution or read hooks.
use super::*;
use bevy_ecs::{
    component::Component,
    schedule::{IntoScheduleConfigs, SystemKey},
    system::ScheduleSystem,
};
use schemars::{JsonSchema, schema_for};
use serde::de::DeserializeOwned;
use sha2::{Digest, Sha256};
use std::any::TypeId;

pub type Conversion = fn(Value) -> Result<Value, String>;

/// Each element upgrades exactly one revision, beginning at version 1. Supply a
/// rejecting conversion when an old representation cannot safely be interpreted.
pub trait Contract: JsonSchema + Serialize + DeserializeOwned + Send + Sync + 'static {
    const OWNER: &'static str;
    const NAME: &'static str;
    const MIGRATIONS: &'static [Conversion] = &[];
    fn validate(&self) -> Result<(), String> {
        Ok(())
    }
}
pub trait Stored: Contract + Component {
    /// All IDs have been resolved before this second pass begins.
    fn check_links(&self, _id: Id, _world: &World) -> Result<(), String> {
        Ok(())
    }
}
pub trait Operation: Contract {
    const PHASE: Phase;
    /// A business refusal is an ordinary outcome. Errors reject the whole advance.
    fn apply(self, world: &mut World, edge: &Edge) -> Result<Outcome, String>;
}
pub trait Observation: Contract {
    /// The returned value is the entire permitted representation. Use None for
    /// absent, concealed or inaccessible subjects alike.
    fn read(world: &World, observer: Id, subject: Id) -> Result<Option<Self>, String>;
}
#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Component,
    Operation(Phase),
    Observation,
}
#[derive(Clone, Serialize)]
pub struct Descriptor {
    pub owner: &'static str,
    pub name: &'static str,
    pub version: u32,
    pub kind: Kind,
    pub schema: Value,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Fingerprint {
    pub version: u32,
    pub digest: String,
}
impl Descriptor {
    fn fingerprint(&self) -> Fingerprint {
        Fingerprint {
            version: self.version,
            digest: format!(
                "{:x}",
                Sha256::digest(serde_json::to_vec(self).expect("schema is valid JSON"))
            ),
        }
    }
}
type Write = fn(&mut World, &Edge, Value) -> Result<Outcome, String>;
type Read = fn(&World, Id, Id) -> Result<Option<Value>, String>;
type Save = fn(&World, Entity) -> Result<Option<Value>, String>;
#[derive(Clone)]
pub(crate) enum Hook {
    Store {
        save: Save,
        insert: fn(&mut World, Entity, Value) -> Result<(), String>,
        check: fn(&World, Id, Entity) -> Result<(), String>,
    },
    Act(Write),
    Read(Read),
}
#[derive(Clone)]
pub(crate) struct Binding {
    pub descriptor: Descriptor,
    pub rust_type: TypeId,
    pub migrations: &'static [Conversion],
    pub validate: fn(&Value) -> Result<(), String>,
    pub hook: Hook,
}

#[derive(Resource, Default, Clone)]
pub(crate) struct Registry {
    pub modules: Vec<Module>,
    pub bindings: BTreeMap<&'static str, Binding>,
    pub transient: HashSet<TypeId>,
    /// The engine's own systems, and the module that added each other one.
    pub engine: HashSet<SystemKey>,
    pub systems: BTreeMap<SystemKey, &'static str>,
    errors: Vec<String>,
}

pub fn decode<T: Contract>(value: Value) -> Result<T, String> {
    let t: T = serde_path_to_error::deserialize(value)
        .map_err(|e| format!("{} at {}: {}", T::NAME, e.path(), e.inner()))?;
    t.validate().map_err(|e| format!("{}: {e}", T::NAME))?;
    Ok(t)
}
pub fn encode<T: Contract>(value: &T) -> Result<Value, String> {
    value.validate().map_err(|e| format!("{}: {e}", T::NAME))?;
    let json = serde_json::to_value(value).map_err(|e| format!("{}: {e}", T::NAME))?;
    if serde_json::to_vec(&json).map_err(|e| e.to_string())?.len() > 1_048_576 {
        return Err(format!("{} exceeds the component size limit", T::NAME));
    }
    Ok(json)
}
fn valid(name: &str) -> bool {
    (1..=128).contains(&name.len())
        && name.split('.').all(|part| {
            !part.is_empty()
                && part
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
        })
}
impl Registry {
    fn bind<T: Contract>(&mut self, kind: Kind, hook: Hook) {
        if !valid(T::NAME) || !T::NAME.contains('.') || self.bindings.contains_key(T::NAME) {
            self.errors
                .push(format!("invalid or duplicate type {}", T::NAME));
            return;
        }
        let descriptor = Descriptor {
            owner: T::OWNER,
            name: T::NAME,
            version: (T::MIGRATIONS.len() + 1) as u32,
            schema: serde_json::to_value(schema_for!(T)).expect("schema is JSON"),
            kind,
        };
        self.bindings.insert(
            T::NAME,
            Binding {
                descriptor,
                rust_type: TypeId::of::<T>(),
                migrations: T::MIGRATIONS,
                validate: |v| decode::<T>(v.clone()).map(|_| ()),
                hook,
            },
        );
    }
    pub fn seal(&self) -> Result<Manifest, String> {
        if !self.errors.is_empty() {
            return Err(self.errors.join(", "));
        }
        let manifest = gravity_runtime::compose(&self.modules)?;
        let mut types = HashSet::new();
        for b in self.bindings.values() {
            if !manifest.contains_key(b.descriptor.owner)
                || !types.insert(b.rust_type)
                || self.transient.contains(&b.rust_type)
            {
                return Err(format!(
                    "unowned, multiply bound or transient type {}",
                    b.descriptor.name
                ));
            }
        }
        for module in self.systems.values() {
            if !manifest.contains_key(*module) {
                return Err(format!("systems added for unknown module {module}"));
            }
        }
        Ok(manifest)
    }
    pub fn versions(&self) -> BTreeMap<String, Fingerprint> {
        self.bindings
            .iter()
            .map(|(name, b)| (name.to_string(), b.descriptor.fingerprint()))
            .collect()
    }
    pub fn lookup(&self, name: &str) -> Result<&Binding, String> {
        self.bindings
            .get(name)
            .ok_or_else(|| format!("unregistered type {name}"))
    }
    pub fn typed<T: Contract>(&self) -> Result<&Binding, String> {
        let binding = self.lookup(T::NAME)?;
        if binding.rust_type != TypeId::of::<T>() {
            return Err(format!("type mismatch for {}", T::NAME));
        }
        Ok(binding)
    }
}
pub trait Register {
    fn declare(&mut self, module: Module) -> &mut Self;
    fn stored<T: Stored>(&mut self) -> &mut Self;
    fn operation<T: Operation>(&mut self) -> &mut Self;
    fn observation<T: Observation>(&mut self) -> &mut Self;
    /// Add a module's systems to [`Advance`]. Each may write only the stored
    /// components that the module lists in `writes`, by contract name.
    fn systems<M>(
        &mut self,
        module: &'static str,
        systems: impl IntoScheduleConfigs<ScheduleSystem, M>,
    ) -> &mut Self;
    /// Declare only rebuildable, non-authoritative component caches here.
    /// Any system may write them.
    fn transient<T: Component>(&mut self) -> &mut Self;
    /// The same for a resource. It is never saved, so every instance must be
    /// able to rebuild it.
    fn cache<T: Resource>(&mut self) -> &mut Self;
}
impl Register for App {
    fn declare(&mut self, module: Module) -> &mut Self {
        self.world_mut()
            .resource_mut::<Registry>()
            .modules
            .push(module);
        self
    }
    fn stored<T: Stored>(&mut self) -> &mut Self {
        self.world_mut().resource_mut::<Registry>().bind::<T>(
            Kind::Component,
            Hook::Store {
                save: |w, e| w.get::<T>(e).map(encode).transpose(),
                insert: |w, e, v| {
                    w.entity_mut(e).insert(decode::<T>(v)?);
                    Ok(())
                },
                check: |w, id, e| {
                    if let Some(value) = w.get::<T>(e) {
                        value
                            .validate()
                            .and_then(|_| value.check_links(id, w))
                            .map_err(|e| format!("{} on {}: {e}", T::NAME, id.0))?;
                    }
                    Ok(())
                },
            },
        );
        self
    }
    fn operation<T: Operation>(&mut self) -> &mut Self {
        self.world_mut().resource_mut::<Registry>().bind::<T>(
            Kind::Operation(T::PHASE),
            Hook::Act(|w, edge, v| decode::<T>(v)?.apply(w, edge)),
        );
        self
    }
    fn observation<T: Observation>(&mut self) -> &mut Self {
        self.world_mut().resource_mut::<Registry>().bind::<T>(
            Kind::Observation,
            Hook::Read(|w, observer, id| {
                T::read(w, observer, id)?.as_ref().map(encode).transpose()
            }),
        );
        self
    }
    fn systems<M>(
        &mut self,
        module: &'static str,
        systems: impl IntoScheduleConfigs<ScheduleSystem, M>,
    ) -> &mut Self {
        let before = access::added(self.world());
        self.add_systems(Advance, systems);
        let new = access::added(self.world());
        self.world_mut()
            .resource_mut::<Registry>()
            .systems
            .extend(new.difference(&before).map(|&key| (key, module)));
        self
    }
    fn cache<T: Resource>(&mut self) -> &mut Self {
        self.world_mut()
            .resource_mut::<Registry>()
            .transient
            .insert(TypeId::of::<T>());
        self
    }
    fn transient<T: Component>(&mut self) -> &mut Self {
        self.world_mut()
            .resource_mut::<Registry>()
            .transient
            .insert(TypeId::of::<T>());
        self
    }
}
