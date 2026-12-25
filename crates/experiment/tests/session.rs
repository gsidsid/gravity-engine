//! Drives the real program over its pipes, the way an agent does.
use gravity_experiment::orbital::execute;
use gravity_workshop::Blueprint;
use serde_json::{Value, json};
use std::{
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
};

const RULES: &str = "test@1";
const FREE: &str = "examples/session/free-flight.json";
const VOYAGE: &str = "examples/experiment/voyage.json";
const YARD: &str = "examples/workshop/shipyard.json";
fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}
fn read(path: &str) -> Value {
    serde_json::from_slice(&std::fs::read(root().join(path)).unwrap()).unwrap()
}
/// The same run through ./gravity run-scenario's entry point.
fn control(case: &Value) -> Value {
    let bp = Blueprint::load(&root().join(YARD)).unwrap();
    let job = json!({"operation":"run-scenario","input":case,"rules":RULES});
    let mut out = execute(&serde_json::to_vec(&job).unwrap(), &bp).unwrap();
    assert_eq!(out["status"], "ok", "{out}");
    out["results"][0].take()
}

struct Session {
    child: Child,
    input: Option<ChildStdin>,
    output: BufReader<ChildStdout>,
}
impl Session {
    fn open(scenario: &str) -> Self {
        let mut child = Command::new(env!("CARGO_BIN_EXE_gravity-session"))
            .current_dir(root())
            .args([YARD, scenario, RULES])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        Self {
            input: child.stdin.take(),
            output: BufReader::new(child.stdout.take().unwrap()),
            child,
        }
    }
    fn send(&mut self, raw: &[u8]) {
        let input = self.input.as_mut().unwrap();
        input.write_all(raw).unwrap();
        input.flush().unwrap();
    }
    fn reply(&mut self) -> Value {
        let mut line = String::new();
        self.output.read_line(&mut line).unwrap();
        assert!(line.ends_with('\n'), "no reply");
        let v: Value = serde_json::from_str(&line).unwrap();
        assert_eq!(v["v"], 1);
        v
    }
    fn raw(&mut self, raw: &[u8]) -> Value {
        self.send(raw);
        self.send(b"\n");
        self.reply()
    }
    fn ask(&mut self, mut request: Value) -> Value {
        request["v"] = json!(1);
        request["id"] = json!("ask");
        let v = self.raw(request.to_string().as_bytes());
        assert_eq!(v["id"], "ask");
        v
    }
    fn ok(&mut self, request: Value) -> Value {
        let mut v = self.ask(request);
        assert_eq!(v["ok"], true, "{v}");
        v["result"].take()
    }
    fn code(&mut self, request: Value) -> String {
        let v = self.ask(request);
        assert_eq!(v["ok"], false, "{v}");
        v["error"]["code"].as_str().unwrap().into()
    }
    /// End the input and return everything that was still said.
    fn end(mut self) -> String {
        self.input.take();
        let mut rest = String::new();
        std::io::Read::read_to_string(&mut self.output, &mut rest).unwrap();
        assert!(self.child.wait().unwrap().success());
        rest
    }
}
#[derive(Default)]
struct Log {
    samples: Vec<Value>,
    events: Vec<Value>,
    receipts: Vec<Value>,
}
impl Log {
    fn add(&mut self, step: &Value) {
        let copy = |k: &str| step[k].as_array().unwrap().clone();
        self.samples.extend(copy("samples"));
        self.events.extend(copy("events"));
        self.receipts.extend(copy("receipts"));
    }
    fn matches(&self, last: &Value, control: &Value) {
        let mine = json!({"samples":self.samples,"events":self.events,"receipts":self.receipts});
        assert_eq!(mine, control["readings"]);
        assert_eq!(last["observation"], control["final"]);
        assert_eq!(last["proof"], control["proof"]);
    }
}
fn claim() -> Value {
    json!({"id":"pilot","action":{"kind":"claim"}})
}
fn arm(id: &str, start_us: u64) -> Value {
    json!({"id":id,"grant":"pilot","action":{"kind":"arm","plan":id,"legs":[
        {"id":"push","offset_us":start_us.to_string(),"duration_us":"900000",
         "reserve_mg":0,"power":{"axis":[0,1,0],"throttle_ppm":800000}}]}})
}

#[test]
fn a_loaded_scenario_matches_run_scenario_however_it_is_stepped() {
    let expected = control(&read(VOYAGE));
    for stride in [1, 7, 48, 120] {
        let mut s = Session::open(VOYAGE);
        let mut log = Log::default();
        loop {
            let tick = s.ok(json!({"op":"observe"}))["tick"].as_u64().unwrap();
            let last = s.ok(json!({"op":"step","ticks":stride.min(120 - tick)}));
            log.add(&last);
            if last["tick"] == 120 {
                log.matches(&last, &expected);
                break;
            }
        }
    }
    let mut s = Session::open(VOYAGE);
    let mut log = Log::default();
    loop {
        let last = s.ok(json!({"op":"step","event":"any"}));
        log.add(&last);
        if last["stop"] == "limit" {
            log.matches(&last, &expected);
            return;
        }
    }
}

#[test]
fn commands_given_on_the_way_match_run_scenario() {
    let case = read(VOYAGE);
    let expected = control(&case);
    let mut s = Session::open(FREE);
    let mut log = Log::default();
    for command in case["commands"].as_array().unwrap() {
        let tick = command["tick"].as_u64().unwrap();
        log.add(&s.ok(json!({"op":"step","to_tick":tick - 1,"samples":case["samples"]})));
        s.ok(json!({"op":"act","commands":[command]}));
    }
    let last = s.ok(json!({"op":"step","to_tick":120,"samples":case["samples"]}));
    log.add(&last);
    log.matches(&last, &expected);
}

#[test]
fn the_example_flight_works_and_its_main_branch_is_the_voyage() {
    let expected = control(&read(VOYAGE));
    let mut s = Session::open(FREE);
    let requests = std::fs::read(root().join("examples/session/voyage.jsonl")).unwrap();
    s.send(&requests);
    let replies: Vec<Value> = s
        .end()
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect();
    assert_eq!(replies.len(), 13);
    for (i, r) in replies.iter().enumerate() {
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["id"], i + 1);
    }
    let main = &replies[8]["result"];
    assert_eq!(main["observation"], expected["final"]);
    assert_eq!(main["proof"], expected["proof"]);
    let compare = &replies[11]["result"];
    assert_eq!(compare["first_difference"]["tick"], 32);
    assert_eq!(compare["same_state"], false);
    assert!(compare["apart"]["fuel_mg"].as_i64().unwrap() < 0);
}

#[test]
fn forks_do_not_affect_each_other() {
    let mut s = Session::open(FREE);
    s.ok(json!({"op":"act","commands":[claim()]}));
    s.ok(json!({"op":"step","ticks":10}));
    // A queued command goes with the copy.
    s.ok(json!({"op":"act","commands":[arm("burn", 1_000_000)]}));
    s.ok(json!({"op":"fork","name":"b"}));
    s.ok(json!({"op":"fork","name":"idle"}));
    s.ok(json!({"op":"act","branch":"idle","discard_pending":true}));
    let before = s.ok(json!({"op":"observe"}));
    let idle = s.ok(json!({"op":"step","branch":"idle","ticks":170}));
    assert_eq!(idle["observation"]["spent_mg"], 0);
    let b = s.ok(json!({"op":"step","branch":"b","ticks":170}));
    assert!(b["observation"]["spent_mg"].as_u64().unwrap() > 0);
    assert_eq!(s.ok(json!({"op":"observe"})), before);

    // The untouched branch still flies exactly like its twin.
    let main = s.ok(json!({"op":"step","ticks":170}));
    assert_eq!(main["proof"], b["proof"]);
    let same = s.ok(json!({"op":"compare","left":"main","right":"b"}));
    assert_eq!(same["same_state"], true);
    assert_eq!(same["first_difference"], Value::Null);
    let split = s.ok(json!({"op":"compare","left":"main","right":"idle"}));
    assert_eq!(split["common_through_tick"], 10);
    assert_eq!(split["first_difference"]["left"][0]["id"], "burn");
    assert_eq!(split["first_difference"]["right"], json!([]));
    // One branch further along is not a difference.
    s.ok(json!({"op":"step","ticks":5}));
    let ahead = s.ok(json!({"op":"compare","left":"main","right":"b"}));
    assert_eq!(ahead["first_difference"], Value::Null);
    assert_eq!(ahead["same_state"], Value::Null);
}

#[test]
fn restore_and_replay_reach_the_same_state() {
    let mut s = Session::open(FREE);
    s.ok(json!({"op":"act","commands":[claim()]}));
    s.ok(json!({"op":"step","ticks":2}));
    s.ok(json!({"op":"act","commands":[arm("burn", 500_123)]}));
    // Save in the middle of the burn, with a command still waiting.
    s.ok(json!({"op":"step","event":"IGNITED"}));
    s.ok(
        json!({"op":"act","commands":[{"tick":60,"id":"stop","grant":"pilot",
        "action":{"kind":"cancel","plan":"burn"}}]}),
    );
    let at = s.ok(json!({"op":"observe"}));
    assert_eq!(at["observation"]["burning"], true);
    s.ok(json!({"op":"save","name":"lit"}));
    let first = s.ok(json!({"op":"step","ticks":90}));
    assert_eq!(first["receipts"][0]["id"], "stop");
    assert_eq!(s.ok(json!({"op":"restore","save":"lit"})), at);
    let again = s.ok(json!({"op":"step","ticks":90}));
    assert_eq!(again, first);
    let mut other = s.ok(json!({"op":"restore","save":"lit","branch":"new"}));
    other["branch"] = json!("main");
    assert_eq!(other, at);

    // The scenario in a save reaches the same state in a fresh run-scenario.
    let saved = s.ok(json!({"op":"save","name":"end"}));
    let rerun = control(&saved["scenario"]);
    assert_eq!(rerun["proof"], first["proof"]);
    assert_eq!(rerun["final"], first["observation"]);
}

#[test]
fn acting_uses_the_ships_current_configuration() {
    let mut s = Session::open(FREE);
    let valve = |id: &str, open: bool| json!({"id":id,"grant":"pilot","action":{"kind":"valve","open":open}});
    s.ok(json!({"op":"act","commands":[claim()]}));
    s.ok(json!({"op":"step","ticks":1}));
    let before = s.ok(json!({"op":"observe"}))["control"].clone();
    assert_eq!(before["lease"]["grant"], "pilot");
    for (id, open, code) in [("shut", false, "FEED_CLOSED"), ("open", true, "FEED_OPEN")] {
        s.ok(json!({"op":"act","commands":[valve(id, open)]}));
        let r = s.ok(json!({"op":"step","ticks":1}));
        assert_eq!(r["receipts"][0]["code"], code, "{r}");
    }
    let after = s.ok(json!({"op":"observe"}))["control"].clone();
    assert_ne!(after["config"], before["config"]);
    let sent = s.ok(json!({"op":"act","commands":[arm("burn", 500_000)]}));
    assert_eq!(sent["queued"][0]["config"], after["config"]);
    let r = s.ok(json!({"op":"step","ticks":1}));
    assert_eq!(r["receipts"][0]["code"], "SCHEDULED", "{r}");
    let saved = s.ok(json!({"op":"save","name":"armed"}));
    assert_eq!(control(&saved["scenario"])["proof"], r["proof"]);
}

#[test]
fn only_the_observers_view_is_shown() {
    // Actor 1 flies while actor 2 watches.
    let mut case = read(FREE);
    case["observer"] = json!(2);
    let path = std::env::temp_dir().join(format!("gravity-session-{}.json", std::process::id()));
    std::fs::write(&path, case.to_string()).unwrap();
    let mut s = Session::open(path.to_str().unwrap());
    let mut pilot = claim();
    pilot["actor"] = json!(1);
    let sent = s.ok(json!({"op":"act","commands":[pilot]}));
    // Another ship's versions are not read out in the echo.
    assert_eq!(sent["queued"][0]["config"], Value::Null);
    let r = s.ok(json!({"op":"step","event":"any","ticks":30}));
    std::fs::remove_file(path).unwrap();
    assert_eq!(r["stop"], "limit");
    assert_eq!(r["events"], json!([]));
    assert_eq!(r["receipts"], json!([]));
    assert_eq!(r["control"]["lease"], Value::Null);
    assert!(!r.to_string().contains("9007199254741003"));
}

#[test]
fn bad_requests_get_one_typed_error_and_change_nothing() {
    let mut s = Session::open(FREE);
    s.ok(json!({"op":"act","commands":[claim()]}));
    s.ok(json!({"op":"step","ticks":3}));
    // This one waits through everything below and must still run.
    let release = json!({"tick":10,"id":"done","grant":"pilot","action":{"kind":"release"}});
    s.ok(json!({"op":"act","commands":[release]}));
    s.ok(json!({"op":"save","name":"kept"}));
    let summary = |s: &mut Session| {
        let mut d = s.ok(json!({"op":"describe"}));
        d["used"].take();
        (d, s.ok(json!({"op":"observe"})))
    };
    let before = summary(&mut s);

    let huge = vec![b'x'; 3 * 1024 * 1024];
    let deep = "[".repeat(100_000);
    let raw: [(&[u8], &str); 11] = [
        (b"{", "malformed"),
        (b"[]", "malformed"),
        (b"\xff\xfe", "malformed"),
        (b"{\"v\":1,\"op\":\"observe\"} {}", "malformed"),
        (b"{\"v\":1,\"op\":7}", "malformed"),
        (b"{\"v\":1,\"id\":[1],\"op\":\"observe\"}", "malformed"),
        (b"{\"v\":1,\"op\":\"step\",\"ticks\":1e999}", "malformed"),
        (deep.as_bytes(), "malformed"),
        (&huge, "too_large"),
        (b"{\"op\":\"observe\"}", "unsupported_version"),
        (b"{\"v\":2,\"op\":\"observe\"}", "unsupported_version"),
    ];
    for (line, code) in raw {
        let r = s.raw(line);
        assert_eq!(r["error"]["code"], code, "{r}");
        assert_eq!(r["id"], Value::Null);
        assert!(r["error"]["message"].as_str().unwrap().len() < 700);
    }

    let act = |c: Value| json!({"op":"act","commands":[c]});
    let mut late = arm("late", 500_000);
    late["tick"] = json!(3);
    let mut far = arm("far", 500_000);
    far["tick"] = json!(3601);
    let requests = [
        (json!({"op":"teleport"}), "unknown_op"),
        (json!({"op":"observe","brnch":"main"}), "invalid"),
        (json!({"op":"observe","branch":"none"}), "not_found"),
        (json!({"op":"step"}), "invalid"),
        (json!({"op":"step","ticks":1,"to_tick":9}), "invalid"),
        (json!({"op":"step","ticks":-1}), "invalid"),
        (json!({"op":"step","to_tick":2}), "out_of_range"),
        (json!({"op":"step","ticks":u64::MAX}), "out_of_range"),
        (json!({"op":"step","to_us":"99999999999"}), "out_of_range"),
        (json!({"op":"step","to_us":"500123"}), "invalid"),
        (json!({"op":"step","to_us":"-1"}), "invalid"),
        (json!({"op":"step","ticks":9,"samples":[5, 5]}), "invalid"),
        (
            json!({"op":"step","ticks":9,"samples":(4..600).collect::<Vec<_>>()}),
            "invalid",
        ),
        (act(late), "out_of_range"),
        (act(far), "out_of_range"),
        (act(claim()), "invalid"),
        (
            act(json!({"id":"x","action":{"kind":"teleport"}})),
            "invalid",
        ),
        (act(json!({"id":"","action":{"kind":"claim"}})), "invalid"),
        (
            act(json!({"id":"i".repeat(65),"action":{"kind":"claim"}})),
            "invalid",
        ),
        (
            act(json!({"id":"x","actor":99,"action":{"kind":"claim"}})),
            "invalid",
        ),
        (
            json!({"op":"act","commands":[arm("a", 500_000), {"actor":0,"action":{"kind":"resume"}}]}),
            "invalid",
        ),
        // The first command is fine, but nothing is queued from a refused list.
        (
            json!({"op":"act","commands":[arm("a", 500_000), {"action":7}]}),
            "invalid",
        ),
        (
            json!({"op":"act","discard_pending":true,"commands":[claim()]}),
            "invalid",
        ),
        (json!({"op":"save","name":"kept"}), "exists"),
        (json!({"op":"save","name":"../kept"}), "invalid"),
        (json!({"op":"restore","save":"none"}), "not_found"),
        (json!({"op":"restore","save":"kept","branch":""}), "invalid"),
        (json!({"op":"fork","name":"main"}), "exists"),
        (json!({"op":"fork","branch":"none","name":"x"}), "not_found"),
        (
            json!({"op":"compare","left":"main","right":"none"}),
            "not_found",
        ),
        (
            json!({"op":"close","branch":"main","save":"none"}),
            "not_found",
        ),
    ];
    for (request, code) in requests {
        assert_eq!(s.code(request.clone()), code, "{request}");
    }
    assert_eq!(summary(&mut s), before);
    let last = s.ok(json!({"op":"step","to_tick":10}));
    assert_eq!(last["receipts"][0]["code"], "RELEASED");
    assert_eq!(s.end(), "");
}

#[test]
fn budgets_are_enforced_and_can_be_freed() {
    let mut s = Session::open(FREE);
    let start = s.ok(json!({"op":"observe"}));
    for i in 1..16 {
        s.ok(json!({"op":"fork","name":format!("b{i}")}));
    }
    assert_eq!(s.code(json!({"op":"fork","name":"more"})), "over_budget");
    for i in 0..32 {
        s.ok(json!({"op":"save","name":format!("s{i}")}));
    }
    assert_eq!(s.code(json!({"op":"save","name":"more"})), "over_budget");
    assert_eq!(
        s.code(json!({"op":"restore","save":"s1","branch":"more"})),
        "over_budget"
    );
    s.ok(json!({"op":"close","branch":"b1","save":"s0"}));
    s.ok(json!({"op":"fork","name":"more"}));
    s.ok(json!({"op":"save","name":"more"}));

    // 256 inputs fit in one tick. The next is refused and the rest stay queued.
    let leave = json!({"tick":5,"action":{"kind":"leave"}});
    s.ok(json!({"op":"act","commands":vec![leave.clone(); 256]}));
    assert_eq!(
        s.code(json!({"op":"act","commands":[leave]})),
        "over_budget"
    );
    let queued = s.ok(json!({"op":"act","discard_pending":true}));
    assert_eq!(queued["pending"], 0);
    assert_eq!(s.ok(json!({"op":"observe"})), start);

    // The scenario's own step budget applies to each request.
    let mut case = read(FREE);
    case["budget"]["steps"] = json!(50);
    let path = std::env::temp_dir().join(format!("gravity-budget-{}.json", std::process::id()));
    std::fs::write(&path, case.to_string()).unwrap();
    let mut s = Session::open(path.to_str().unwrap());
    assert_eq!(s.code(json!({"op":"step","ticks":51})), "over_budget");
    assert_eq!(s.ok(json!({"op":"observe"}))["tick"], 0);
    assert_eq!(s.ok(json!({"op":"step","ticks":50}))["tick"], 50);
    let quiet = s.ok(json!({"op":"step","event":"IGNITED"}));
    assert_eq!(
        (&quiet["stop"], &quiet["tick"]),
        (&json!("limit"), &json!(100))
    );
    let used = s.ok(json!({"op":"describe"}))["used"]["ticks"].clone();
    assert_eq!(used, 150, "looking ahead is counted");
    std::fs::remove_file(path).unwrap();
}

#[test]
fn a_step_that_runs_out_of_time_is_charged_only_for_what_it_flew() {
    let mut case = read(FREE);
    case["stop_tick"] = json!(3_000_000);
    case["budget"] = json!({"steps":3_000_000,"wall_ms":200});
    let path = std::env::temp_dir().join(format!("gravity-clock-{}.json", std::process::id()));
    std::fs::write(&path, case.to_string()).unwrap();
    let mut s = Session::open(path.to_str().unwrap());
    let before = s.ok(json!({"op":"observe"}));
    // Each asks for more than half of the session's 5,000,000 ticks.
    for _ in 0..3 {
        let r = s.ask(json!({"op":"step","to_tick":3_000_000}));
        assert_eq!(r["error"]["code"], "over_budget", "{r}");
        assert!(r["error"]["message"].as_str().unwrap().contains("wall"));
    }
    let used = s.ok(json!({"op":"describe"}))["used"]["ticks"].clone();
    let used = used.as_u64().unwrap();
    assert!((1..1_500_000).contains(&used), "{used}");
    assert_eq!(s.ok(json!({"op":"observe"})), before);
    assert_eq!(s.ok(json!({"op":"step","ticks":1}))["tick"], 1);
    std::fs::remove_file(path).unwrap();
}

#[test]
fn the_end_of_input_is_a_clean_exit() {
    assert_eq!(Session::open(FREE).end(), "");
    // Blank lines are not requests, and the last line needs no newline.
    let mut s = Session::open(FREE);
    s.send(b"\n  \r\n{\"v\":1,\"id\":5,\"op\":\"observe\"}");
    let out = s.end();
    assert_eq!(out.lines().count(), 1);
    assert_eq!(serde_json::from_str::<Value>(&out).unwrap()["id"], 5);
    // Close answers once and ignores what follows.
    let mut s = Session::open(FREE);
    s.send(b"{\"v\":1,\"op\":\"close\"}\n{\"v\":1,\"op\":\"observe\"}\n");
    assert_eq!(s.end().lines().count(), 1);
}

#[test]
fn damaged_requests_always_get_exactly_one_reply() {
    let mut seed = 0x9E37_79B9_7F4A_7C15u64;
    let mut next = |n: usize| {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        (seed % n as u64) as usize
    };
    let text = std::fs::read_to_string(root().join("examples/session/voyage.jsonl")).unwrap();
    let lines: Vec<&str> = text
        .lines()
        .filter(|l| !l.contains("\"op\":\"close\""))
        .collect();
    let bits = [
        "0",
        "-1",
        "1e308",
        "null",
        "\"\"",
        "{}",
        "[]",
        "18446744073709551616",
        "\\u0000",
        ",",
    ];
    let mut s = Session::open(FREE);
    let (mut good, mut bad) = (0, 0);
    for i in 0..3000 {
        let mut line = lines[next(lines.len())].as_bytes().to_vec();
        for _ in 0..next(4) {
            let at = next(line.len());
            match next(3) {
                0 => line[at] = b' ' + next(95) as u8,
                1 => drop(line.drain(at..(at + 1 + next(12)).min(line.len()))),
                _ => drop(line.splice(at..at, bits[next(bits.len())].bytes())),
            }
            if line.is_empty() {
                line.push(b'{');
            }
        }
        if line.iter().all(u8::is_ascii_whitespace) {
            continue;
        }
        let r = s.raw(&line);
        if r["ok"] == true {
            good += 1;
        } else {
            bad += 1;
            assert_ne!(r["error"]["code"], "internal", "{i}: {r}");
        }
    }
    assert!(good > 100 && bad > 1000, "{good} {bad}");
    s.ok(json!({"op":"observe"}));
    assert_eq!(s.end(), "");
}
