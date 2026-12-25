use gravity_authority::Domain;
use gravity_coupling::{Physical, fixture, traffic::Survey};
use gravity_fleet::Access;
use serde_json::json;
use std::time::Instant;
const E: i64 = 9007199254740993;
fn main() -> Result<(), String> {
    let ticks = std::env::args().nth(1).map_or(1800, |s| s.parse().unwrap());
    let mut population = fixture(E, 32, 24, 32, Access::SharedService)?;
    population.survey = Some(Survey::new(E, 2000, 200, 1e11, 7e6)?);
    let mut d = Domain::new(E, 60, population)?;
    let mut sim = Vec::new();
    let mut encoding = Vec::new();
    for n in 1..=ticks {
        let start = Instant::now();
        let (next, _) = d.propose(&[]).map_err(|e| format!("at {n}: {e}"))?;
        d = next;
        sim.push(start.elapsed().as_micros());
        let t = Instant::now();
        let bytes = bincode::serialize(&d).unwrap();
        encoding.push(t.elapsed().as_micros());
        if n % 900 == 0 {
            let copy: Domain<Physical> = bincode::deserialize(&bytes).unwrap();
            let a = d.propose(&[])?.0;
            let b = copy.propose(&[])?.0;
            if bincode::serialize(&a).unwrap() != bincode::serialize(&b).unwrap() {
                return Err(format!("divergence after tick {n}"));
            }
            d = copy;
        }
        if n % 600 == 0 || n == ticks {
            let report = |v: &mut Vec<u128>| {
                v.sort();
                let p = |q: usize| v[(v.len() * q).div_ceil(100) - 1];
                json!({"p50":p(50),"p95":p(95),"p99":p(99),"max":p(100)})
            };
            let pop = d.model.survey.as_ref().unwrap();
            println!(
                "{}",
                json!({"tick":n,"simulation_us":report(&mut sim),"serialize_us":report(&mut encoding),
                "state_bytes":bytes.len(),"active":d.model.active_count(),"survey_events":pop.activations,"contacts":d.model.contacts,
                "energy_mj":d.model.rigs.values().map(|r|r.consumed_mj).sum::<u64>()})
            );
            sim.clear();
            encoding.clear();
        }
    }
    Ok(())
}
