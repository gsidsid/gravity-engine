//! Minimal numerical adapter for independent Cartesian comparisons.
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
struct Cartesian {
    r: [f64; 3],
    v: [f64; 3],
}
fn main() -> Result<(), String> {
    let batch: Vec<Cartesian> =
        serde_json::from_reader(std::io::stdin()).map_err(|e| e.to_string())?;
    let mut out = vec![];
    for s in batch {
        let (r, v) = gravity_dynamics::coast(1e11, s.r, s.v, 3600.)?;
        out.push(Cartesian { r, v });
    }
    serde_json::to_writer(std::io::stdout(), &out).map_err(|e| e.to_string())
}
