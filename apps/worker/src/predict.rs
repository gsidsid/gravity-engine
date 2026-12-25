//! Local batch oracle for shared cut, answer and cache differential checks.
use serde::Deserialize;
use std::io::Read;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Batch {
    cut: Vec<u8>,
    jobs: Vec<serde_json::Value>,
}
fn main() -> Result<(), String> {
    let mut raw = Vec::new();
    std::io::stdin()
        .take(8 * 1024 * 1024 + 1)
        .read_to_end(&mut raw)
        .map_err(|e| e.to_string())?;
    let b: Batch = gravity_content::parse(&raw)?;
    if !(1..=64).contains(&b.jobs.len()) {
        return Err("expected one to 64 forecasts".into());
    }
    let mut p = gravity_worker::Planner::new();
    for job in b.jobs {
        println!("{}", p.evaluate(&b.cut, &job.to_string())?);
    }
    Ok(())
}
