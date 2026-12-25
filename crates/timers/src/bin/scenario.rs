//! Local-only driver. No access to a live host, accounts, browser or fixtures with expected results.
use gravity_runtime::{Id, Phase, Profile};
use gravity_timers::*;
use serde::Deserialize;
use serde_json::{Value, json};
use std::io::{self, Read};
use std::time::{Duration, Instant};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Trial {
    request: Request,
    seed: Id,
    max_events: usize,
    wall_ms: u64,
    at_us: String,
    cancel_us: Option<String>,
    stop_on: Option<String>,
    driver: String,
    restore: Option<Value>,
    snapshot: bool,
}
fn run(x: Trial) -> Result<Value, String> {
    let start = Instant::now();
    if !(1..=10000).contains(&x.max_events) || !(1..=30000).contains(&x.wall_ms) {
        return Err("invalid event or wall budget".into());
    }
    let r = x.request;
    let mut w = if let Some(c) = x.restore {
        if x.cancel_us.is_some() {
            return Err("cannot add an intent during restore".into());
        }
        restore(&serde_json::to_vec(&c).map_err(|e| e.to_string())?)?
    } else {
        let mut w = r.build(x.seed)?;
        if let Some(cancel) = x.cancel_us {
            w.admit(r.instant(&cancel)?, Phase::Cancel, Id(1), "cancel")?;
        }
        w
    };
    let setup = start.elapsed().as_secs_f64() * 1000.;
    let target = w
        .time()
        .epoch
        .checked_add(gravity_runtime::decimal(&x.at_us)?)
        .ok_or("time overflow")?;
    let deadline = Duration::from_millis(x.wall_ms);
    let initial = w.time().now();
    let mut left = x.max_events;
    let mut reason = "offset";
    if !matches!(x.driver.as_str(), "virtual" | "paced") {
        return Err("expected virtual or paced".into());
    }
    if target < initial {
        return Err("backward commit".into());
    }
    while w.time().now() < target {
        let at = w.time().next_boundary(target);
        let cost = w.time().pending().take_while(|e| e.at == at).count().max(1);
        left = left.checked_sub(cost).ok_or("step budget exhausted")?;
        if x.driver == "paced" {
            let elapsed = Duration::from_micros((at - initial) as u64);
            if elapsed > deadline {
                return Err("timeout".into());
            }
            std::thread::sleep(elapsed.saturating_sub(start.elapsed()));
        }
        let before = w.time().facts().len();
        w.advance(at, cost)?;
        if x.stop_on
            .as_ref()
            .is_some_and(|kind| w.time().facts()[before..].iter().any(|f| f.kind == *kind))
        {
            reason = "event";
            break;
        }
    }
    if start.elapsed() > deadline {
        return Err("timeout".into());
    }
    let mut answer = json!({"result":row(&r.id,&w),"facts":w.time().facts(),"cursor":w.time().facts().len(),
        "setup_ms":setup,"elapsed_ms":start.elapsed().as_secs_f64()*1000.,"reason":reason,
        "seed":w.cut().seed,"versions":w.cut().manifest});
    if x.snapshot {
        answer["cut"] = json!(w.cut())
    }
    Ok(answer)
}
fn main() -> Result<(), String> {
    if std::env::args().nth(1).as_deref() == Some("describe") {
        println!(
            "{}",
            json!({"profile":"timers","modules":Timers.modules(),"targets":["native","wasm32-unknown-unknown"],"example":"./gravity run-scenario scenarios/loss-during.json"})
        );
        return Ok(());
    }
    let mut buf = String::new();
    io::stdin()
        .take(4194305)
        .read_to_string(&mut buf)
        .map_err(|e| e.to_string())?;
    if buf.len() > 4194304 {
        return Err("batch too large".into());
    }
    let batch: Vec<Trial> = serde_json::from_str(&buf).map_err(|e| e.to_string())?;
    if !(1..=4096).contains(&batch.len()) {
        return Err("expected 1..4096 trials".into());
    }
    let started = Instant::now();
    let mut results = vec![];
    for x in batch {
        let id = x.request.id.clone();
        if started.elapsed().as_secs() > 30 {
            return Err("batch timeout".into());
        }
        results.push(run(x).unwrap_or_else(|e| json!({"id":id,"error":e})))
    }
    println!("{}", Value::Array(results));
    Ok(())
}
