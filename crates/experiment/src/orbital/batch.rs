use super::*;

#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum RequestKind {
    RunScenario,
    Sweep,
    Snapshot,
    Restore,
    ReplayDiff,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Variation {
    id: String,
    #[serde(default)]
    edits: Patch,
    #[serde(default)]
    hardware: Patch,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Batch {
    base: Case,
    variations: Vec<Value>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct File {
    format: u32,
    case: Case,
    readings: Readings,
    signature: Signature,
    digest: Hash,
    image: String,
}

/// Two flights to compare. Each side is a case to run, or a saved report.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Pair {
    left: Value,
    right: Value,
}

/// The part of a report that a comparison reads.
#[derive(Deserialize)]
struct Flight {
    id: String,
    observer: Actor,
    signature: Value,
    stop: String,
    proof: Mark,
    readings: Readings,
    #[serde(rename = "final")]
    end: Value,
    /// Known only for a side that ran here. A saved report has no trace.
    #[serde(skip)]
    trace: Option<Vec<Proof>>,
}
#[derive(Deserialize)]
struct Mark {
    tick: u64,
    state: String,
}
impl Flight {
    /// Refuse a damaged report. A row that cannot be compared must not pass as equal.
    fn intact(&self) -> Result<(), String> {
        let r = &self.readings;
        for (name, rows) in [
            ("samples", &r.samples),
            ("events", &r.events),
            ("receipts", &r.receipts),
        ] {
            let mut last = None;
            for (i, row) in rows.iter().enumerate() {
                let tick = row
                    .get("tick")
                    .and_then(Value::as_u64)
                    .filter(|t| *t <= self.proof.tick)
                    .ok_or_else(|| {
                        format!("damaged report: {name}[{i}] has no tick within the flight")
                    })?;
                if last.is_some_and(|l| tick < l || (name == "samples" && tick == l)) {
                    return Err(format!("damaged report: {name}[{i}] is out of order"));
                }
                last = Some(tick);
            }
        }
        Ok(())
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Job {
    pub operation: RequestKind,
    pub input: Value,
    pub rules: String,
    pub stop_us: Option<String>,
    pub cut_us: Option<String>,
    pub driver: Option<Driver>,
    pub seed: Option<Id>,
}

fn parse<T: DeserializeOwned>(v: &Value) -> Result<T, String> {
    gravity_content::parse(&gravity_content::bytes(v)?)
}
fn failure(input: &Value, e: String) -> Value {
    // Look at the end only: a parser error can list `budget` among the known fields.
    let spent = [" budget", " budget exceeded", " budget exhausted"];
    let status = if spent.iter().any(|s| e.ends_with(s)) && !e.ends_with("invalid run budget") {
        "inconclusive"
    } else {
        "invalid"
    };
    json!({"status":status,"error":e,"input":input})
}

impl Job {
    fn prepare(&self, mut case: Case, blueprint: &Blueprint) -> Result<Prepared, String> {
        if let Some(seed) = self.seed {
            case.seed = seed
        }
        if let Some(driver) = self.driver {
            case.driver = driver
        }
        let mut p = case.prepare(blueprint, &self.rules)?;
        if let Some(stop) = &self.stop_us {
            let stop = p.tick(stop)?;
            p.case.stop_tick = stop;
            p.case.samples.retain(|t| *t <= stop);
            p.case.commands.retain(|c| c.tick <= stop);
            p.script.retain(|&t, _| t <= stop);
        }
        Ok(p)
    }
    fn snapshot(&self, mut p: Prepared) -> Result<Value, String> {
        let tick = match &self.cut_us {
            Some(t) => p.tick(t)?,
            None => p.case.stop_tick,
        };
        let run = p.drive(tick, &BTreeSet::from([tick]), Readings::default())?;
        let mut row = run.report(&p, false)?;
        if run.run.reason != Stop::Target {
            return Ok(row);
        }
        let cut = run
            .run
            .checkpoints
            .get(&tick)
            .ok_or("snapshot checkpoint budget")?;
        let file = File {
            format: 1,
            case: p.case,
            readings: run.readings,
            signature: p.branch.signature().clone(),
            digest: cut.fingerprint(),
            image: STANDARD.encode(cut.as_bytes()),
        };
        let digest = fingerprint(&file)?;
        row["cut"] = json!({"sha256":digest,"data":file});
        if gravity_content::bytes(&row["cut"])?.len() > 4 * 1024 * 1024 {
            return Err("snapshot output budget".into());
        }
        Ok(row)
    }
    fn restore(&self, value: &Value, blueprint: &Blueprint) -> Result<Value, String> {
        if self.seed.is_some() || self.stop_us.is_some() {
            return Err("a restore must retain its seed and horizon".into());
        }
        let file: File = parse(&value["data"])?;
        if file.format != 1 || fingerprint(&file)? != value["sha256"] {
            return Err("altered or unknown snapshot".into());
        }
        let mut p = self.prepare(file.case, blueprint)?;
        if p.branch.signature() != &file.signature {
            return Err("rules, seed or blueprint changed since this cut".into());
        }
        let bytes = STANDARD.decode(file.image).map_err(|e| e.to_string())?;
        let cut = Cut::from_bytes(&bytes, file.digest)?;
        p.branch = p.branch.restore(&cut)?;
        let result = p.drive(p.case.stop_tick, &BTreeSet::new(), file.readings)?;
        result.report(&p, true)
    }
    fn replay(&self, mut p: Prepared) -> Result<Value, String> {
        let tick = match &self.cut_us {
            Some(t) => p.tick(t)?,
            None => p.case.stop_tick / 2,
        };
        let mut ctrl = p.branch.fork()?;
        let base = p.drive(
            p.case.stop_tick,
            &BTreeSet::from([tick]),
            Readings::default(),
        )?;
        if base.run.reason != Stop::Target {
            return base.report(&p, false);
        }
        let cut = base
            .run
            .checkpoints
            .get(&tick)
            .ok_or("replay checkpoint budget")?;
        ctrl = ctrl.restore(cut)?;
        p.branch = ctrl;
        let rerun = p.drive(
            p.case.stop_tick,
            &BTreeSet::new(),
            base.readings.through(tick),
        )?;
        let mut row = rerun.report(&p, true)?;
        row["cut_tick"] = json!(tick);
        row["baseline"] = compact(&base.end);
        if rerun.run.reason == Stop::Target {
            row["first_difference"] = diff(&base, &rerun);
            if !row["first_difference"].is_null()
                || fingerprint(&rerun.readings)? != fingerprint(&base.readings)?
                || rerun.final_sample != base.final_sample
            {
                row["status"] = json!("divergent");
                row["input"] = json!(p.case);
                if row["first_difference"].is_null() {
                    row["first_difference"] = json!({"reason":"observation","from":tick})
                }
            }
        }
        Ok(row)
    }
    fn flight(&self, v: &Value, bp: &Blueprint) -> Result<Flight, String> {
        let saved = match v.get("results").and_then(Value::as_array) {
            Some(rows) if rows.len() == 1 => &rows[0],
            Some(rows) => {
                return Err(format!(
                    "this report holds {} results, pass one of them",
                    rows.len()
                ));
            }
            None => v,
        };
        if saved.get("status").is_some() {
            if saved.get("readings").is_none() {
                return Err(format!("this result has no flight: {}", saved["error"]));
            }
            if self.seed.is_some() || self.stop_us.is_some() || self.driver.is_some() {
                return Err("a saved report keeps its seed, horizon and driver".into());
            }
            let flight: Flight = parse(saved)?;
            flight.intact()?;
            return Ok(flight);
        }
        let mut p = self.prepare(parse(v)?, bp)?;
        let out = p.drive(p.case.stop_tick, &BTreeSet::new(), Readings::default())?;
        // Read it back from JSON, so that both kinds of side are alike.
        let mut flight: Flight = parse(&out.report(&p, false)?)?;
        flight.trace = Some(out.trace);
        Ok(flight)
    }
    fn pair(&self, v: &Value, bp: &Blueprint) -> Result<Value, String> {
        if self.cut_us.is_some() {
            return Err("cut applies to the replay of one flight".into());
        }
        let pair: Pair = parse(v)?;
        let side = |name: &str, v| self.flight(v, bp).map_err(|e| format!("{name}: {e}"));
        let (left, right) = (side("left", &pair.left)?, side("right", &pair.right)?);
        if left.observer != right.observer {
            return Err("both sides need the same observer".into());
        }
        let (basis, found) = match (&left.trace, &right.trace) {
            (Some(a), Some(b)) => ("every_tick", stepwise(a, b, &left, &right)),
            _ => ("readings", readings(&left, &right)),
        };
        let complete = left.stop == "target" && right.stop == "target";
        let status = if !complete && (found.is_null() || found["reason"] == "missing") {
            "inconclusive"
        } else if found.is_null() {
            "ok"
        } else {
            "divergent"
        };
        let about = |f: &Flight| {
            json!({"id":f.id,"signature":f.signature,"stop":f.stop,
                "tick":f.proof.tick,"state":f.proof.state,"final":f.end})
        };
        Ok(
            json!({"status":status,"scope":"operator","observer":left.observer,"basis":basis,
            "same_rules":left.signature["rules"]==right.signature["rules"],
            "same_design":left.signature["content"]==right.signature["content"],
            "first_difference":found,"left":about(&left),"right":about(&right)}),
        )
    }
    fn single(&self, v: &Value, bp: &Blueprint) -> Result<Value, String> {
        match self.operation {
            RequestKind::RunScenario => self.prepare(parse(v)?, bp)?.run(),
            RequestKind::ReplayDiff if v.get("left").is_some() || v.get("right").is_some() => {
                self.pair(v, bp)
            }
            RequestKind::ReplayDiff => self.replay(self.prepare(parse(v)?, bp)?),
            RequestKind::Snapshot => self.snapshot(self.prepare(parse(v)?, bp)?),
            RequestKind::Restore => self.restore(v, bp),
            RequestKind::Sweep => Err("expected a paired batch".into()),
        }
    }
    fn sweep(&self, bp: &Blueprint) -> Result<Vec<Value>, String> {
        let batch: Batch = parse(&self.input)?;
        if !(1..=128).contains(&batch.variations.len()) {
            return Err("expected 1..128 named variations".into());
        }
        let mut baseline = self.prepare(batch.base.clone(), bp)?;
        let mut save = BTreeSet::new();
        let mut ids = BTreeSet::from([batch.base.id.clone()]);
        let variations = batch
            .variations
            .iter()
            .map(|v| {
                let variant: Variation = parse(v)?;
                if !ids.insert(variant.id.clone()) {
                    return Err("duplicate variation ID".into());
                }
                let case = batch.base.edit(&variant.id, &variant.edits)?;
                let def = if variant.hardware.0.is_empty() {
                    None
                } else {
                    Some(bp.revise(&variant.hardware)?)
                };
                let p = self.prepare(case, def.as_ref().unwrap_or(bp))?;
                let same = p.branch.id() == baseline.branch.id()
                    && p.case.samples == baseline.case.samples
                    && p.case.observer == baseline.case.observer
                    && p.case.driver == Driver::Virtual;
                let last = if same {
                    common_through::<Physical>(
                        &baseline.script,
                        &p.script,
                        p.case.stop_tick.min(baseline.case.stop_tick),
                    )?
                } else {
                    0
                };
                if last > 0 {
                    save.insert(last);
                }
                // Do not hold one solver per variation in memory.
                Ok(last)
            })
            .collect::<Vec<Result<u64, String>>>();
        let base = baseline.drive(baseline.case.stop_tick, &save, Readings::default())?;
        let mut rows = vec![base.report(&baseline, true)?];
        let mut bytes = gravity_content::bytes(&rows[0])?.len();
        for (v, r) in batch.variations.iter().zip(variations) {
            let trial = (|| -> Result<Value, String> {
                let reuse = r?;
                let variant: Variation = parse(v)?;
                let case = batch.base.edit(&variant.id, &variant.edits)?;
                let def = if variant.hardware.0.is_empty() {
                    None
                } else {
                    Some(bp.revise(&variant.hardware)?)
                };
                let mut p = self.prepare(case, def.as_ref().unwrap_or(bp))?;
                let mut prior = Readings::default();
                if let Some(cut) = base.run.checkpoints.get(&reuse) {
                    p.branch = p.branch.restore(cut)?;
                    prior = base.readings.through(reuse);
                }
                let out = p.drive(p.case.stop_tick, &BTreeSet::new(), prior)?;
                let mut row = out.report(&p, true)?;
                row["variation"] = v.clone();
                row["baseline_id"] = json!(batch.base.id);
                row["first_difference"] = diff(&base, &out);
                row["paired_complete"] =
                    json!(base.run.reason == Stop::Target && out.run.reason == Stop::Target);
                Ok(row)
            })();
            let row = trial.unwrap_or_else(|e| failure(v, e));
            bytes += gravity_content::bytes(&row)?.len();
            if bytes > 16 * 1024 * 1024 {
                return Err("batch output budget".into());
            }
            rows.push(row);
        }
        Ok(rows)
    }
}

fn diff(base: &Outcome, right: &Outcome) -> Value {
    let off = right.from.saturating_sub(base.from) as usize;
    let Some(d) = compare(base.trace.get(off..).unwrap_or_default(), &right.trace) else {
        return Value::Null;
    };
    let describe = |p: Option<Proof>, src: &Outcome| {
        p.map(|p|json!({"proof":compact(&p),
        "receipts":src.readings.receipts.iter().filter(|v|v["tick"]==d.tick).collect::<Vec<_>>(),
        "events":src.readings.events.iter().filter(|v|v["tick"]==d.tick).collect::<Vec<_>>(),
        "reading":src.readings.samples.iter().find(|v|v["tick"]==d.tick)
    }))
    };
    json!({"tick":d.tick,"reason":format!("{:?}",d.reason).to_lowercase(),
        "left":describe(d.left,base),"right":describe(d.right,right)})
}

/// Equal by value. Other programs write 55.0 as 55.
fn same(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => {
            x == y || ((x.is_f64() || y.is_f64()) && x.as_f64() == y.as_f64())
        }
        (Value::Array(x), Value::Array(y)) => {
            x.len() == y.len() && x.iter().zip(y).all(|(x, y)| same(x, y))
        }
        (Value::Object(x), Value::Object(y)) => {
            x.len() == y.len() && x.iter().all(|(k, v)| y.get(k).is_some_and(|w| same(v, w)))
        }
        _ => a == b,
    }
}

fn at(f: &Flight, tick: u64) -> Value {
    let pick = |list: &[Value]| {
        list.iter()
            .filter(|v| v["tick"] == tick)
            .cloned()
            .collect::<Vec<_>>()
    };
    json!({"events":pick(&f.readings.events),"receipts":pick(&f.readings.receipts),
        "reading":pick(&f.readings.samples).first()})
}

/// Two runs, tick by tick. The seed, the rules and the case ID are part of the
/// history hash from tick zero, so compare what happened and not that hash.
fn stepwise(a: &[Proof], b: &[Proof], left: &Flight, right: &Flight) -> Value {
    for i in 0..a.len().max(b.len()) {
        let (reason, tick) = match (a.get(i), b.get(i)) {
            (Some(x), Some(y)) if x.at_us != y.at_us => ("time", x.tick),
            (Some(x), Some(y)) if x.tick == 0 && x.state != y.state => ("initial", 0),
            (Some(x), Some(_)) if x.tick == 0 => continue,
            (Some(x), Some(y)) if x.input != y.input => ("input", x.tick),
            (Some(x), Some(y)) if x.effects != y.effects => ("effects", x.tick),
            (Some(x), Some(y)) if x.state != y.state => ("state", x.tick),
            (Some(_), Some(_)) => continue,
            (Some(p), None) | (None, Some(p)) => ("missing", p.tick),
            (None, None) => break,
        };
        return json!({"tick":tick,"reason":reason,"left":at(left,tick),"right":at(right,tick)});
    }
    Value::Null
}

/// A saved report has no trace, so compare what the observer saw. The flights can
/// part before the tick found here, but `last_equal_sample` still matched.
fn readings(left: &Flight, right: &Flight) -> Value {
    let end = left.proof.tick.min(right.proof.tick);
    let ticks: BTreeSet<u64> = [&left.readings, &right.readings]
        .into_iter()
        .flat_map(|r| r.samples.iter().chain(&r.events).chain(&r.receipts))
        .filter_map(|v| v["tick"].as_u64())
        .filter(|t| *t <= end)
        .collect();
    let mut equal = Value::Null;
    let found = |tick: u64, reason: &str, equal: &Value| {
        json!({"tick":tick,"reason":reason,"last_equal_sample":equal,
            "left":at(left,tick),"right":at(right,tick)})
    };
    for tick in ticks {
        let (a, b) = (at(left, tick), at(right, tick));
        for key in ["events", "receipts"] {
            if !same(&a[key], &b[key]) {
                return found(tick, key, &equal);
            }
        }
        // Each case picks its own sample ticks. Only shared ones can be compared.
        if !a["reading"].is_null() && !b["reading"].is_null() {
            if !same(&a["reading"], &b["reading"]) {
                return found(tick, "reading", &equal);
            }
            equal = json!(tick);
        }
    }
    if left.proof.tick != right.proof.tick {
        return found(end + 1, "missing", &equal);
    }
    if left.proof.state != right.proof.state || !same(&left.end, &right.end) {
        return found(end, "state", &equal);
    }
    Value::Null
}

pub fn execute(raw: &[u8], blueprint: &Blueprint) -> Result<Value, String> {
    let job: Job = gravity_content::parse(raw)?;
    if job.cut_us.is_some()
        && !matches!(
            job.operation,
            RequestKind::Snapshot | RequestKind::ReplayDiff
        )
    {
        return Err("cut applies only to snapshot and replay-diff".into());
    }
    let rows = if matches!(job.operation, RequestKind::Sweep) {
        job.sweep(blueprint)?
    } else {
        let items = match &job.input {
            Value::Array(inputs) => inputs.as_slice(),
            v => std::slice::from_ref(v),
        };
        if !(1..=128).contains(&items.len()) {
            return Err("expected 1..128 cases".into());
        }
        let mut rows = vec![];
        let mut bytes = 0;
        for v in items {
            let mut row = job.single(v, blueprint).unwrap_or_else(|e| failure(v, e));
            if row["status"] != "ok" {
                row["input"] = v.clone();
            }
            bytes += gravity_content::bytes(&row)?.len();
            if bytes > 16 * 1024 * 1024 {
                return Err("batch output budget".into());
            }
            rows.push(row);
        }
        rows
    };
    let failures = rows.iter().filter(|r| r["status"] != "ok").count();
    Ok(
        json!({"version":VERSION,"status":if failures>0{"failed"}else{"ok"},"count":rows.len(),"failures":failures,
        "scope":"trusted-local","backend":"native","results":rows}),
    )
}
