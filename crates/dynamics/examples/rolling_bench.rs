//! Identical initial population to encounter_bench. Intersections are non-damaging
//! sensor wakes. Retire a crossing probe at its first conservative activation.
mod common;
use common::*;
use gravity_dynamics::encounters::{Path, Track, rolling::RollingIndex};
use serde_json::json;
use std::time::Instant;
const T: i64 = 9_007_199_254_740_993;
fn main() -> Result<(), String> {
    let mut runs = vec![];
    let span = if cfg!(debug_assertions) { 180 } else { 600 };
    for trial in 0..3 {
        let tracks = population(trial, false);
        let start = Instant::now();
        let mut index = RollingIndex::new(T, 150_000, 1_000_000, &tracks, 100_000)?;
        let initial = start.elapsed().as_secs_f64() * 1000.;
        let mut times = vec![];
        let mut renewals = 0;
        let mut activations = 0;
        let mut visits = 0;
        for tick in 1..=span + 60 {
            let start = Instant::now();
            let until = T + tick * 1_000_000 / 60;
            while let Some(w) = index.first()?.filter(|w| w.from_us <= until) {
                let ids: Vec<_> = index
                    .groups(w.from_us)?
                    .into_iter()
                    .flatten()
                    .filter(|id| *id >= QUIET as u64)
                    .collect();
                if ids.is_empty() {
                    return Err("unexpected quiet encounter".into());
                }
                activations += ids.len();
                index.refresh(w.from_us, 16_667, &[], &ids, 100_000)?;
            }
            let mut entrants = vec![];
            if tick % 60 == 0 {
                for i in 0..MOVERS {
                    let mut state = index.track((i * QUIET / MOVERS) as u64, until)?.start;
                    state.r_m.z -= 100.;
                    state.v_m_s.z += 200.;
                    state.mass_kg = 0.5;
                    entrants.push(Track {
                        start: state,
                        path: Path::Line,
                        id: (QUIET + i + MOVERS * tick as usize / 60) as u64,
                        revision: 1,
                        extent_m: 0.1,
                        error_m: 0.001,
                    });
                }
            }
            let work = index.refresh(until, 16_667, &entrants, &[], 100_000)?;
            if tick > 60 {
                renewals += work.renewed;
                visits += work.comparisons;
                times.push(start.elapsed().as_secs_f64() * 1000.);
            }
        }
        if activations != (span / 60 + 1) as usize * MOVERS {
            return Err("missed sensor wakes".into());
        }
        times.sort_by(f64::total_cmp);
        let p = |n: usize| times[(times.len() * n).div_ceil(100) - 1];
        runs.push(json!({"initial_ms":initial,"p50_ms":p(50),"p95_ms":p(95),"p99_ms":p(99),"max_ms":p(100),
            "renewals":renewals,"comparisons":visits,"activations_including_warmup":activations,"remaining":index.population(),"samples_ms":times}));
    }
    println!(
        "{}",
        json!({"quiet":QUIET,"transient_pulses_per_second":MOVERS,"debug":cfg!(debug_assertions),
        "coverage":"refresh and retire crossing sensor tracks, CPU only","warmup_ticks":60,"measured_ticks":span,"runs":runs})
    );
    Ok(())
}
