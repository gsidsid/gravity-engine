use gravity_experiment::orbital::{Case, execute};
use gravity_workshop::Blueprint;
use serde_json::{Value, json};
const YARD: &[u8] = include_bytes!("../../../examples/workshop/shipyard.json");
const VOYAGE: &[u8] = include_bytes!("../../../examples/experiment/voyage.json");
const MATRIX: &[u8] = include_bytes!("../../../examples/experiment/matrix.json");
fn case() -> Value {
    serde_json::from_slice(VOYAGE).unwrap()
}
fn job(op: &str, v: &Value) -> Value {
    json!({"operation":op,"input":v,"rules":"test@1"})
}
fn run(job: Value) -> Value {
    let bp = Blueprint::parse(YARD).unwrap();
    execute(&serde_json::to_vec(&job).unwrap(), &bp).unwrap()
}
#[test]
fn replay_both_sides_of_every_input_and_non_grid_burn() {
    let control = run(job("run-scenario", &case()));
    assert_eq!(control["status"], "ok");
    let base = &control["results"][0];
    assert_eq!(base["final"]["spent_mg"], 1_620_000);
    assert_eq!(base["readings"]["samples"][0]["at_us"], "9007199254740993");
    for tick in [0, 1, 2, 3, 29, 30, 31, 47, 48, 49, 59, 60, 61, 84, 85, 120] {
        let mut request = job("replay-diff", &case());
        request["cut_us"] = json!((tick * 1_000_000 / 60).to_string());
        let r = run(request);
        let row = &r["results"][0];
        assert_eq!(row["status"], "ok", "tick {tick} {}", row["error"]);
        assert_eq!(row["first_difference"], Value::Null);
        assert_eq!(row["metrics"]["from_tick"], tick);
        assert_eq!(row["readings"], base["readings"]);
        assert_eq!(row["proof"], base["proof"]);
    }
}
#[test]
fn restore_is_private_fresh_and_fail_closed() {
    let mut request = job("snapshot", &case());
    request["cut_us"] = json!("800000");
    let file = run(request);
    let cut = &file["results"][0]["cut"];
    assert!(cut["data"]["image"].is_string());
    let mut operation = job("restore", cut);
    let restored = run(operation.clone());
    let uninterrupted = run(job("run-scenario", &case()));
    let r = &restored["results"][0];
    assert_eq!(r["status"], "ok", "{}", r["error"]);
    assert_eq!(r["proof"], uninterrupted["results"][0]["proof"]);
    assert_eq!(r["readings"], uninterrupted["results"][0]["readings"]);
    operation["rules"] = json!("test@2");
    assert_eq!(run(operation)["results"][0]["status"], "invalid");
    let mut broken = job("restore", cut);
    broken["input"]["data"]["case"]["commands"][1]["actor"] = json!(2);
    assert_eq!(run(broken)["results"][0]["status"], "invalid");
}
#[test]
fn variants_preserve_evidence_and_share_only_proven_prefixes() {
    let matrix: Value = serde_json::from_slice(MATRIX).unwrap();
    let r = run(job("sweep", &matrix));
    for row in r["results"].as_array().unwrap() {
        assert_eq!(row["status"], "ok", "{} {}", row["error"], row["checks"]);
    }
    let out = &r["results"];
    let input = &out[1]["first_difference"];
    assert_eq!(out[1]["metrics"]["from_tick"], 47);
    assert_eq!(input["tick"], 48);
    assert_eq!(input["reason"], "input");
    assert_eq!(out[2]["final"]["spent_mg"], 0);
    assert_eq!(out[2]["metrics"]["from_tick"], 2);
    assert_eq!(out[3]["metrics"]["from_tick"], 0);
    assert_eq!(out[3]["first_difference"]["reason"], "initial");
    assert_eq!(out[4]["metrics"]["executed"], 0);
    assert_eq!(out[4]["proof"], out[0]["proof"]);
    // An independent uncached execution must be identical.
    let mut cold = case();
    cold["commands"][2] = matrix["variations"][0]["edits"][0]["value"].clone();
    cold["expect"] = json!([]);
    let independent = run(job("run-scenario", &cold));
    assert_eq!(independent["results"][0]["proof"], out[1]["proof"]);
    assert_eq!(independent["results"][0]["readings"], out[1]["readings"]);
}
#[test]
fn script_limits_scope_errors_and_failed_checks_survive_a_batch() {
    let mut private = case();
    private["observer"] = json!(2);
    private["expect"] = json!([]);
    let mut stale = case();
    stale["commands"][1]["config"] = json!(66);
    let mut limited = case();
    limited["budget"]["steps"] = json!(4);
    let mut malformed = case();
    malformed["commands"][2]["action"]["kind"] = json!("teleport");
    let result = run(job(
        "run-scenario",
        &json!([private, stale, limited, malformed, case()]),
    ));
    let rows = &result["results"];
    assert_eq!(result["failures"], 3);
    assert_eq!(rows[0]["readings"]["events"], json!([]));
    assert_eq!(rows[0]["readings"]["receipts"], json!([]));
    assert_eq!(rows[0]["final"]["contacts"][0]["handle"], "19");
    assert!(!rows[0]["readings"].to_string().contains("9007199254741003"));
    assert_eq!(rows[1]["status"], "failed");
    assert_eq!(rows[1]["final"]["spent_mg"], 0);
    assert_eq!(rows[1]["input"], stale);
    assert_eq!(rows[2]["stop"], "steps");
    assert_eq!(rows[2]["status"], "inconclusive");
    assert_eq!(rows[2]["metrics"]["executed"], 4);
    assert_eq!(rows[3]["status"], "invalid");
    assert_eq!(rows[4]["status"], "ok");
}
#[test]
fn no_rounding_an_off_grid_cut_or_correcting_bad_edits() {
    let mut req = job("snapshot", &case());
    req["cut_us"] = json!("500123");
    let r = run(req);
    assert_eq!(r["results"][0]["status"], "invalid");
    let mut matrix: Value = serde_json::from_slice(MATRIX).unwrap();
    matrix["variations"] = json!([{"id":"illegal","edits":[{"op":"replace","path":"/observer","value":2}]},{"id":"probe","edits":[]}]);
    let r = run(job("sweep", &matrix));
    assert_eq!(r["results"][1]["status"], "invalid");
    assert_eq!(r["results"][2]["status"], "ok");
    let native: Case = serde_json::from_slice(VOYAGE).unwrap();
    let executable = native
        .prepare(&Blueprint::parse(YARD).unwrap(), "test@1")
        .unwrap();
    assert_eq!(executable.branch.state().tick, 0);
}

fn pair(left: &Value, right: &Value) -> Value {
    run(job("replay-diff", &json!({"left":left,"right":right})))["results"][0].clone()
}
/// The voyage with its fuel valve closed at tick 48, during the burn.
fn cut_feed() -> Value {
    let matrix: Value = serde_json::from_slice(MATRIX).unwrap();
    let mut other = case();
    other["commands"][2] = matrix["variations"][0]["edits"][0]["value"].clone();
    other
}
#[test]
fn a_failing_sweep_input_repeats_exactly() {
    let mut matrix: Value = serde_json::from_slice(MATRIX).unwrap();
    let wrong = json!({"kind":"final","field":"spent_mg","min":1,"max":1});
    matrix["variations"] = json!([
        {"id":"right","edits":[]},
        {"id":"wrong","edits":[{"op":"replace","path":"/expect","value":[wrong]}]}
    ]);
    let r = run(job("sweep", &matrix));
    assert_eq!(r["failures"], 1);
    let kept = &r["results"][2];
    assert_eq!(kept["status"], "failed");
    let again = run(job("run-scenario", &kept["input"]));
    for key in ["status", "proof", "checks", "readings", "final", "input"] {
        assert_eq!(again["results"][0][key], kept[key], "{key}");
    }
}
#[test]
fn two_flights_are_compared_at_every_tick() {
    let mut same = case();
    same["id"] = json!("renamed");
    same["seed"] = json!("7");
    let r = pair(&case(), &same);
    assert_eq!(r["status"], "ok", "{r}");
    assert_eq!(r["basis"], "every_tick");
    assert_eq!(r["first_difference"], Value::Null);

    let r = pair(&case(), &cut_feed());
    assert_eq!(r["status"], "divergent");
    assert_eq!(r["first_difference"]["tick"], 48);
    assert_eq!(r["first_difference"]["reason"], "input");
    assert_eq!(r["first_difference"]["right"]["receipts"][0]["id"], "off");

    // A change too small for any event still shows at its own tick.
    let mut nudged = case();
    nudged["commands"][1]["action"]["legs"][0]["power"]["throttle_ppm"] = json!(800001);
    assert_eq!(pair(&case(), &nudged)["first_difference"]["tick"], 3);

    let mut short = case();
    short["stop_tick"] = json!(90);
    short["samples"] = json!([0, 85]);
    let r = pair(&case(), &short);
    assert_eq!(r["status"], "divergent");
    assert_eq!(r["first_difference"]["tick"], 91);
    assert_eq!(r["first_difference"]["reason"], "missing");
    let mut limited = case();
    limited["budget"]["steps"] = json!(90);
    assert_eq!(pair(&case(), &limited)["status"], "inconclusive");
}
#[test]
fn a_saved_report_is_compared_by_its_readings() {
    let saved = run(job("run-scenario", &case()));
    let mut request = job("replay-diff", &json!({"left":saved,"right":case()}));
    request["rules"] = json!("test@2");
    let r = &run(request)["results"][0];
    assert_eq!(r["status"], "ok", "{r}");
    assert_eq!(r["basis"], "readings");
    assert_eq!(r["same_rules"], false);
    assert_eq!(r["same_design"], true);

    // One row serves as well as the whole report, on either side.
    let other = run(job("run-scenario", &cut_feed()));
    let r = pair(&other["results"][0], &saved);
    assert_eq!(r["status"], "divergent");
    assert_eq!(r["first_difference"]["tick"], 48);
    assert_eq!(r["first_difference"]["last_equal_sample"], 31);

    let samples = saved["results"][0]["readings"]["samples"]
        .as_array()
        .unwrap();
    let at = samples.iter().position(|s| s["tick"] == 60).unwrap();
    let mut planted = saved.clone();
    let fuel = &mut planted["results"][0]["readings"]["samples"][at]["fuel_mg"];
    *fuel = json!(fuel.as_u64().unwrap() + 1);
    let r = pair(&saved, &planted);
    assert_eq!(r["first_difference"]["tick"], 60);
    assert_eq!(r["first_difference"]["reason"], "reading");
    assert_eq!(r["first_difference"]["last_equal_sample"], 48);

    // Nothing the observer saw differs, but the world ended differently.
    let mut hidden = saved.clone();
    hidden["results"][0]["proof"]["state"] = json!("00");
    let r = pair(&saved, &hidden);
    assert_eq!(r["first_difference"]["reason"], "state");
    assert_eq!(r["first_difference"]["tick"], 120);
}
#[test]
fn a_comparison_that_cannot_be_made_says_why() {
    let mut other = case();
    other["observer"] = json!(2);
    other["expect"] = json!([]);
    let two = run(job("run-scenario", &json!([case(), case()])));
    let broken = run(job("run-scenario", &json!({"id":"broken"})));
    let saved = run(job("run-scenario", &case()));
    for (right, reason) in [
        (&other, "same observer"),
        (&two, "holds 2 results"),
        (&broken, "has no flight"),
        (&json!(7), "right: "),
    ] {
        let r = pair(&case(), right);
        assert_eq!(r["status"], "invalid", "{reason}");
        assert!(r["error"].as_str().unwrap().contains(reason), "{r}");
    }
    let both = json!({"left":saved,"right":case()});
    for (key, value) in [("cut_us", "1000000"), ("stop_us", "1000000"), ("seed", "3")] {
        let mut request = job("replay-diff", &both);
        request[key] = json!(value);
        assert_eq!(run(request)["results"][0]["status"], "invalid", "{key}");
    }
    let one = run(job("replay-diff", &json!({"left":case()})));
    assert_eq!(one["results"][0]["status"], "invalid");
}

#[test]
fn a_damaged_saved_report_is_refused() {
    let saved = run(job("run-scenario", &case()));
    type Damage = fn(&mut Value);
    let damages: [(&str, Damage); 9] = [
        ("text tick", |r| r["samples"][4]["tick"] = json!("48")),
        ("no tick", |r| {
            r["samples"][4].as_object_mut().unwrap().remove("tick");
        }),
        ("sample past the end", |r| {
            r["samples"][4]["tick"] = json!(4800)
        }),
        ("negative tick", |r| r["samples"][0]["tick"] = json!(-1)),
        ("two samples of one tick", |r| {
            let mut copy = r["samples"][4].clone();
            copy["fuel_mg"] = json!(1);
            r["samples"].as_array_mut().unwrap().insert(5, copy);
        }),
        ("not an object", |r| {
            r["samples"].as_array_mut().unwrap().insert(0, json!(7))
        }),
        ("event without a tick", |r| {
            r["events"]
                .as_array_mut()
                .unwrap()
                .push(json!({"name":"IMPACT"}))
        }),
        ("event past the end", |r| {
            r["events"]
                .as_array_mut()
                .unwrap()
                .push(json!({"name":"IMPACT","tick":500}))
        }),
        ("receipts out of order", |r| {
            r["receipts"].as_array_mut().unwrap().reverse()
        }),
    ];
    for (name, damage) in damages {
        let mut broken = saved.clone();
        damage(&mut broken["results"][0]["readings"]);
        for (left, right) in [(&broken, &case()), (&saved, &broken)] {
            let r = pair(left, right);
            assert_eq!(r["status"], "invalid", "{name}: {r}");
            assert!(r["error"].as_str().unwrap().contains("damaged report"));
        }
    }
}
#[test]
fn only_a_spent_budget_is_inconclusive() {
    // The parser names `budget` among the fields it knows.
    let mut unknown = case();
    unknown["extra"] = json!(1);
    let mut saved = run(job("run-scenario", &case()));
    saved["results"][0]
        .as_object_mut()
        .unwrap()
        .remove("status");
    let r = run(job("run-scenario", &unknown));
    assert!(
        r["results"][0]["error"]
            .as_str()
            .unwrap()
            .contains("budget")
    );
    assert_eq!(r["results"][0]["status"], "invalid", "{r}");
    for side in [&unknown, &saved] {
        assert_eq!(pair(&case(), side)["status"], "invalid");
    }
    let mut none = case();
    none["budget"]["steps"] = json!(0);
    assert_eq!(
        run(job("run-scenario", &none))["results"][0]["status"],
        "invalid"
    );
}
#[test]
fn a_report_written_by_another_program_is_equal_by_value() {
    /// JavaScript writes 55.0 as 55.
    fn whole(v: &mut Value) -> u32 {
        match v {
            Value::Number(n) if n.is_f64() => {
                let x = n.as_f64().unwrap();
                if x.fract() != 0. || x.abs() > 1e15 {
                    return 0;
                }
                *v = json!(x as i64);
                1
            }
            Value::Array(a) => a.iter_mut().map(whole).sum(),
            Value::Object(o) => o.values_mut().map(whole).sum(),
            _ => 0,
        }
    }
    let saved = run(job("run-scenario", &case()));
    let mut other = saved.clone();
    assert!(whole(&mut other) > 0);
    assert_ne!(other, saved);
    assert_eq!(pair(&other, &saved)["status"], "ok");
    assert_eq!(pair(&case(), &other)["status"], "ok");
}
