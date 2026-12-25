//! Exercise a scheduled contact probe through a microsecond checkpoint in both targets.
use bevy_ecs::prelude::*;
use gravity_runtime::{Engine, Id, Module, Phase, Profile, Timeline};
use serde_json::Value;

#[derive(Component)]
struct Measurement(Value);
#[derive(Resource)]
struct Subject(Entity);
#[derive(Clone)]
struct Sensor;
impl Profile for Sensor {
    type State = Value;
    fn modules(&self) -> Vec<Module> {
        vec![Module {
            name: "lab.contact",
            version: 1,
            requires: &[],
            writes: &["measurement"],
            fields: &[],
        }]
    }
    fn save(&self, w: &World) -> Value {
        w.get::<Measurement>(w.resource::<Subject>().0)
            .unwrap()
            .0
            .clone()
    }
    fn install(&self, w: &mut World, s: &mut Schedule, state: Value) -> Result<(), String> {
        let subject = w.spawn((Id(1), Measurement(state))).id();
        w.insert_resource(Subject(subject));
        s.add_systems(measure.in_set(Phase::External));
        Ok(())
    }
}

fn measure(mut t: ResMut<Timeline>, mut m: Single<&mut Measurement>) {
    for edge in t.due.clone() {
        match gravity_contact::probe()
            .and_then(|result| serde_json::to_value(result).map_err(|e| e.to_string()))
        {
            Ok(v) => {
                m.0 = v;
                if let Err(e) = t.record(&edge, "contact.measurement") {
                    t.fault = Some(e)
                }
            }
            Err(e) => t.fault = Some(e),
        }
    }
}
pub fn run() -> Result<String, String> {
    let mut time = Timeline::new(0);
    time.enqueue(16666, Phase::External, Id(1), "measure", None)?;
    let mut w = Engine::new(Sensor, Id(1), Value::Null, time)?;
    w.advance(16665, 1)?;
    let bytes = serde_json::to_vec(&w.cut()).map_err(|e| e.to_string())?;
    let mut restored = Engine::restore(
        Sensor,
        serde_json::from_slice(&bytes).map_err(|e| e.to_string())?,
    )?;
    restored.advance(16666, 1)?;
    if restored.time().facts().len() != 1 {
        return Err("missing contact measurement".into());
    }
    Ok(restored.sample().to_string())
}
