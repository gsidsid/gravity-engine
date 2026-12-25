//! The exact same forecast entry point is called by wasm-bindgen and
//! gravity-predict. Its only state is a bounded, private prefix cache.
use gravity_forecast::{
    Cache, Limits, Source, Stage,
    flight::{Edit, Flight, Pursuit, Target},
};
use gravity_runtime::Id;
use serde::Deserialize;
use serde_json::json;
use wasm_bindgen::prelude::*;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Job {
    job: Id,
    source: Source,
    #[serde(default)]
    deadline_us: Option<String>,
    #[serde(default)]
    target: Option<Target>,
    stages: Vec<Stage<Edit>>,
    #[serde(default)]
    limits: Limits,
}
#[wasm_bindgen]
#[derive(Default)]
pub struct Planner {
    cache: Cache<Pursuit>,
}
#[wasm_bindgen]
impl Planner {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn clear(&mut self) {
        self.cache.clear()
    }
    pub fn evaluate(&mut self, cut: &[u8], request: &str) -> Result<String, String> {
        if request.len() > 512 * 1024 {
            return Err("oversize request".into());
        }
        let q: Job = gravity_content::parse(request.as_bytes())?;
        let deadline = q
            .deadline_us
            .as_deref()
            .map(gravity_runtime::decimal)
            .transpose()?;
        let flight = Flight::from_cut(cut, deadline)?;
        let model = Pursuit {
            flight,
            target: q.target,
        };
        let trace = self.cache.run(&q.source, &model, &q.stages, q.limits)?;
        // JSON integer quantities, event revisions and instants may all exceed
        // 2^53. Keep their decimal spelling to the JS boundary.
        let mut result = json!({"job":q.job,"model":"gravity.free-flight.1",
            "assumptions":["single spherical primary","no contact or unobserved inputs",
            "passive target","working thermal and electrical systems"],"trace":trace});
        for (view, original) in result["trace"]["readings"]
            .as_array_mut()
            .ok_or("invalid observation")?
            .iter_mut()
            .zip(&trace.readings)
        {
            let own = &mut view["own"];
            own["fuel_mg"] = original.own.fuel_mg.to_string().into();
            own["spent_mg"] = original.own.spent_mg.to_string().into();
            for (record, event) in own["records"]
                .as_array_mut()
                .ok_or("invalid record")?
                .iter_mut()
                .zip(&original.own.records)
            {
                record["spent_mg"] = event.spent_mg.to_string().into();
                record["revision"] = event.revision.to_string().into();
            }
        }
        let raw = serde_json::to_string(&result).map_err(|e| e.to_string())?;
        if raw.len() > 8 * 1024 * 1024 {
            return Err("JSON output exceeds 8 MiB".into());
        }
        Ok(raw)
    }
}
