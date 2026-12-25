//! Bounded single-process sweep workload. Timings include protection rebuild and refinement.
//! This intentionally omits contact resolution, host I/O, database commits and rendering.
mod common;
use common::*;
use gravity_dynamics::encounters::{Reason, SweepIndex};
use serde_json::{Value, json};
use std::time::Instant;

const BUCKETS: usize = 4;
const HORIZON_S: f64 = 1.;
const REFINEMENT_NODES: usize = 32768;
const RUNS: usize = 3;
const SAMPLES: usize = 5;

fn sample(i: usize, dense: bool) -> Result<Value, String> {
    let world = population(i, dense);
    let start = Instant::now();
    let index = SweepIndex::build(&world, HORIZON_S, BUCKETS);
    let built = start.elapsed();
    let (outcome, pairs, hits) = match index {
        Err(reason) if dense && reason == "sweep density budget exceeded" => {
            ("density_limit", None, None)
        }
        Err(reason) => return Err(reason),
        Ok(_) if dense => return Err("density cap failed to stop saturated sweep".into()),
        Ok(index) => {
            let hits = index.earliest(&world, REFINEMENT_NODES)?;
            if hits.is_empty() || hits.iter().any(|h| h.reason == Reason::Budget) {
                return Err("expected bounded activation candidates".into());
            }
            ("activation", Some(index.pair_count()), Some(hits.len()))
        }
    };
    let elapsed = start.elapsed();
    Ok(
        json!({"elapsed_ms":elapsed.as_secs_f64()*1000.,"build_ms":built.as_secs_f64()*1000.,
        "outcome":outcome,"candidate_pairs":pairs,"first_candidates":hits}),
    )
}

fn summary(data: &[Value]) -> Value {
    let mut times: Vec<_> = data
        .iter()
        .map(|v| v["elapsed_ms"].as_f64().unwrap())
        .collect();
    times.sort_by(f64::total_cmp);
    let percentile = |p: usize| times[(times.len() * p).div_ceil(100) - 1];
    json!({"samples":times.len(),"p50_ms":percentile(50),"p95_ms":percentile(95),"p99_ms":percentile(99),
        "max_ms":percentile(100),"density_limits":data.iter().filter(|v|v["outcome"]=="density_limit").count(),
        "activations":data.iter().filter(|v|v["outcome"]=="activation").count()})
}

fn main() -> Result<(), String> {
    let mut runs = Vec::new();
    let mut all = [vec![], vec![]];
    let started = Instant::now();
    for run in 0..RUNS {
        let mut data = [vec![], vec![]];
        let warm_up = [sample(run, false)?, sample(run, true)?];
        for trial in 0..SAMPLES {
            for scenario in 0..2 {
                let k = (scenario + trial + run) % 2;
                if started.elapsed().as_secs() > 90 {
                    return Err("wall budget exhausted".into());
                }
                let row = sample(10 + run * SAMPLES + trial, k == 1)?;
                all[k].push(row.clone());
                data[k].push(row);
            }
        }
        runs.push(json!({"run":run+1,"warm_up_excluded":warm_up,
            "dispersed":{"summary":summary(&data[0]),"samples":data[0]},
            "coincident":{"summary":summary(&data[1]),"samples":data[1]}}));
    }
    println!(
        "{}",
        json!({"status":"ok","target":std::env::consts::ARCH,"os":std::env::consts::OS,
        "debug_assertions":cfg!(debug_assertions),"quiet":QUIET,"transients":MOVERS,"buckets":BUCKETS,
        "horizon_s":HORIZON_S,"refinement_node_budget":REFINEMENT_NODES,
        "coverage":"CPU index rebuild and earliest candidate query only",
        "quantile":"nearest rank","dispersed":summary(&all[0]),"coincident":summary(&all[1]),"runs":runs})
    );
    Ok(())
}
