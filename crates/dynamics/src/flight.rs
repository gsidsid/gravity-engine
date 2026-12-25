//! Optional isolated adapter for the Nacre v1 decoded conformance profile.
//! Never part of authority or core initialization. Authentication and lease issuance are external.
use super::{Body, PointMass, Thrust, coast, integrate};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeSet;

const BAD: &str = "MALFORMED";
type Check<T> = Result<T, &'static str>;

fn decimal(s: &str) -> Check<u64> {
    if s.is_empty() || (s.len() > 1 && s.starts_with('0')) || !s.bytes().all(|b| b.is_ascii_digit())
    {
        return Err(BAD);
    }
    s.parse().map_err(|_| BAD)
}
fn instant(s: &str) -> Check<i64> {
    i64::try_from(decimal(s)?).map_err(|_| BAD)
}
fn identifier(s: &str) -> Check<()> {
    if (1..=96).contains(&s.len())
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._:-".contains(&b))
    {
        Ok(())
    } else {
        Err(BAD)
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    id: String,
    scenario: Scenario,
    envelope: Envelope,
    loss: Option<Loss>,
    save_us: Option<String>,
    /// Integration steps per second during a burn, 1 to 1000. Default 60.
    burn_hz: Option<u32>,
}

#[derive(Deserialize)]
struct Scenario {
    admission_us: String,
    release_us: String,
    stop_us: String,
    frame_id: String,
    rtt_us: String,
    propellant_mg: String,
    r_m: Vec3,
    v_m_s: Vec3,
    hull_kg: f64,
    drum_count: u32,
    drum_mass_kg: f64,
    #[serde(rename = "thrust_N")]
    thrust_n: f64,
    exhaust_m_s: f64,
    mu_m3_s2: f64,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Loss {
    at_us: String,
    loss_mg: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    protocol_major: u32,
    protocol_minor: u32,
    universe_id: String,
    system_id: String,
    arm_plan: Plan,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Plan {
    command_id: String,
    ship_id: String,
    owner_epoch: String,
    config_rev: String,
    lease_id: String,
    plan_id: String,
    snapshot_id: String,
    expires_us: String,
    burns: Vec<Command>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Command {
    burn_id: String,
    start_us: Value,
    duration_us: String,
    engine_group_id: String,
    thrust_axis: Axis,
    frame_id: String,
    throttle_ppm: u32,
    reserve_mg: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Axis {
    x: f64,
    y: f64,
    z: f64,
}

#[derive(Clone, Serialize, Deserialize)]
struct Burn {
    id: String,
    at: i64,
    end: i64,
    supply: u64,
    axis: Vec3,
}

fn admit(s: &Scenario, e: &Envelope) -> Check<Vec<Burn>> {
    if (
        e.protocol_major,
        e.protocol_minor,
        e.universe_id.as_str(),
        e.system_id.as_str(),
    ) != (1, 0, "lab", "nacre")
    {
        return Err("WRONG_CONTEXT");
    }
    let p = &e.arm_plan;
    for id in [
        &p.command_id,
        &p.ship_id,
        &p.lease_id,
        &p.snapshot_id,
        &p.plan_id,
    ] {
        identifier(id)?;
    }
    if p.ship_id != "kestrel-04" || p.lease_id != "helm-5" {
        return Err("NO_LEASE");
    }
    if decimal(&p.owner_epoch)? != 7 {
        return Err("STALE_OWNER");
    }
    if decimal(&p.config_rev)? != 3 {
        return Err("STALE_CONFIG");
    }
    let now = instant(&s.admission_us)?;
    if now >= instant(&p.expires_us)? {
        return Err("EXPIRED");
    }
    let lead = instant(&s.rtt_us)?
        .checked_mul(2)
        .and_then(|x| x.checked_add(50000))
        .ok_or(BAD)?
        .max(250000);
    let mut earliest = now.checked_add(lead).ok_or(BAD)?;
    if !(1..=64).contains(&p.burns.len()) {
        return Err(BAD);
    }
    let mut ids = BTreeSet::new();
    let mut burns = vec![];
    for b in &p.burns {
        identifier(&b.burn_id)?;
        if !ids.insert(&b.burn_id) {
            return Err(BAD);
        }
        let at = instant(b.start_us.as_str().ok_or(BAD)?)?;
        let duration = instant(&b.duration_us)?;
        if !(1..=3600000000).contains(&duration) {
            return Err(BAD);
        }
        let end = at.checked_add(duration).ok_or(BAD)?;
        if at < earliest {
            return Err(if burns.is_empty() {
                "TOO_LATE"
            } else {
                "OVERLAP"
            });
        }
        if at < instant(&s.release_us)? || end > instant(&s.stop_us)? || end - now > 604800000000 {
            return Err("FIXTURE_WINDOW");
        }
        if b.engine_group_id != "main" || b.frame_id != s.frame_id {
            return Err("BAD_FRAME_OR_GROUP");
        }
        let axis = Vec3::new(b.thrust_axis.x, b.thrust_axis.y, b.thrust_axis.z);
        if !axis.norm().is_finite() || (axis.norm() - 1.).abs() > 1e-9 {
            return Err("BAD_AXIS");
        }
        if b.throttle_ppm != 1_000_000 {
            return Err("FIXTURE_FULL_THROTTLE_ONLY");
        }
        let supply = (duration as u64 * 10)
            .checked_add(decimal(&b.reserve_mg)?)
            .ok_or(BAD)?;
        burns.push(Burn {
            id: b.burn_id.clone(),
            at,
            end,
            supply,
            axis: axis.normalize(),
        });
        earliest = end;
    }
    Ok(burns)
}

#[derive(Serialize, Deserialize)]
enum Edge {
    Finish(String),
    Loss(u64),
    Start(Burn),
    Save,
    Stop,
}

#[derive(Serialize, Deserialize)]
struct Cut {
    at: i64,
    body: Body,
    fuel_mg: u64,
    active: Option<Burn>,
    events: Vec<(String, String, String)>,
    pending: Vec<(i64, u8, Edge)>,
}

impl Cut {
    fn event(&mut self, id: &str, reason: &str) {
        self.events
            .push((id.into(), reason.into(), self.at.to_string()));
    }
    fn arrive(&mut self, to: i64, s: &Scenario, hz: u32) -> Result<(), String> {
        let us = to
            .checked_sub(self.at)
            .filter(|v| (0..=3_600_000_000).contains(v))
            .ok_or("out-of-range event")?;
        if us == 0 {
            return Ok(());
        }
        let mut coast_s = us as f64 * 1e-6;
        if let Some(burn) = self.active.as_ref() {
            let need = us as u64 * 10;
            let take = need.min(self.fuel_mg);
            let live_s = take as f64 / 1e7;
            let load = Thrust {
                force_n: burn.axis * s.thrust_n,
                exhaust_m_s: s.exhaust_m_s,
            };
            self.body = integrate(self.body, &PointMass(s.mu_m3_s2), live_s, Some(load), hz)?;
            self.fuel_mg -= take;
            coast_s = (need - take) as f64 / 1e7;
            if take < need {
                self.at += (take / 10) as i64;
                self.event(&burn.id.clone(), "INTERRUPTED");
                self.active = None;
            }
        }
        if coast_s > 0. {
            let (r, v) = coast(
                s.mu_m3_s2,
                self.body.r_m.into(),
                self.body.v_m_s.into(),
                coast_s,
            )?;
            self.body.r_m = r.into();
            self.body.v_m_s = v.into();
        }
        self.at = to;
        Ok(())
    }
}

fn run(input: Input) -> Result<Value, String> {
    let s = input.scenario;
    let hz = input.burn_hz.unwrap_or(60);
    let burns = match admit(&s, &input.envelope) {
        Err(status) => return Ok(json!({"id":input.id,"status":status})),
        Ok(b) => b,
    };
    let at = instant(&s.release_us)?;
    let stop = instant(&s.stop_us)?;
    let fuel_mg = decimal(&s.propellant_mg)?;
    let dry = s.hull_kg + s.drum_mass_kg * s.drum_count as f64;
    if !(s.mu_m3_s2 > 0.
        && s.exhaust_m_s > 0.
        && s.thrust_n / s.exhaust_m_s == 10.
        && s.hull_kg > 0.
        && s.drum_mass_kg >= 0.
        && dry.is_finite()
        && fuel_mg <= 9007199254740991)
    {
        return Err("unsupported fixture parameters".into());
    }
    let body = Body {
        r_m: s.r_m,
        v_m_s: s.v_m_s,
        mass_kg: dry + fuel_mg as f64 * 1e-6,
    };
    let mut pending = vec![(stop, 4, Edge::Stop)];
    for b in burns {
        pending.push((b.end, 0, Edge::Finish(b.id.clone())));
        pending.push((b.at, 2, Edge::Start(b)));
    }
    if let Some(loss) = input.loss {
        pending.push((
            instant(&loss.at_us)?,
            1,
            Edge::Loss(decimal(&loss.loss_mg)?),
        ));
    }
    if let Some(save) = input.save_us {
        pending.push((instant(&save)?, 3, Edge::Save));
    }
    if pending.iter().any(|(t, _, _)| *t < at || *t > stop) {
        return Err("edge outside fixture window".into());
    }
    pending.sort_by_key(|(t, p, _)| std::cmp::Reverse((*t, *p)));
    let mut w = Cut {
        at,
        body,
        fuel_mg,
        active: None,
        events: vec![],
        pending,
    };
    while let Some((to, _, edge)) = w.pending.pop() {
        w.arrive(to, &s, hz)?;
        match edge {
            Edge::Start(b) if w.fuel_mg >= b.supply => {
                w.event(&b.id, "IGNITED");
                w.active = Some(b);
            }
            Edge::Start(b) => w.event(&b.id, "SKIPPED_FUEL"),
            Edge::Loss(mg) => {
                w.fuel_mg = w.fuel_mg.saturating_sub(mg);
                w.event("leak", "LOSS");
            }
            Edge::Finish(id) if w.active.as_ref().is_some_and(|b| b.id == id) => {
                w.event(&id, "FINISHED");
                w.active = None;
            }
            Edge::Save => {
                let bytes = bincode::serialize(&w).map_err(|e| e.to_string())?;
                w = bincode::deserialize(&bytes).map_err(|e| e.to_string())?;
            }
            Edge::Finish(_) | Edge::Stop => {}
        }
        w.body.mass_kg = dry + w.fuel_mg as f64 * 1e-6;
    }
    Ok(
        json!({"id":input.id,"status":"SCHEDULED","propellant_mg":w.fuel_mg.to_string(),
        "r_m":w.body.r_m,"v_m_s":w.body.v_m_s,"events":w.events}),
    )
}

/// Typed decoding rejects duplicate named command fields before admission.
pub fn batch(bytes: &[u8]) -> Result<Vec<Value>, String> {
    if bytes.len() > 4194304 {
        return Err("batch exceeds 4 MiB".into());
    }
    let cases: Vec<Input> = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    if !(1..=128).contains(&cases.len()) {
        return Err("empty or oversized batch".into());
    }
    cases.into_iter().map(run).collect()
}

pub fn flight(raw: &Value) -> Result<Value, String> {
    match serde_json::from_value(raw.clone()) {
        Ok(input) => run(input),
        Err(_) => Ok(json!({"id":raw["id"],"status":BAD})),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn example() -> Value {
        let scenario: Value = serde_json::from_str(include_str!(
            "../../../examples/orbital/contracts/nacre-kite.json"
        ))
        .unwrap();
        let envelope: Value = serde_json::from_str(include_str!(
            "../../../examples/orbital/contracts/arm-plan.json"
        ))
        .unwrap();
        json!({"id":"flight-test","scenario":scenario,"envelope":envelope})
    }

    #[test]
    fn malformed_actions_are_rejected_before_execution() {
        let mut request = example();
        request["envelope"]["arm_plan"]["burns"][0]["duration_us"] = json!("00");
        assert_eq!(flight(&request).unwrap()["status"], "MALFORMED");
        let mut request = example();
        request["envelope"]["arm_plan"]["burns"][0]["thrust_axis"]["y"] = json!(1.01);
        assert_eq!(flight(&request).unwrap()["status"], "BAD_AXIS");
        let mut request = example();
        request["envelope"]["arm_plan"]["burns"][0]["reserve_mg"] = json!("18446744073709551615");
        assert_eq!(flight(&request).unwrap()["status"], "MALFORMED");
        let duplicate = json!([example()]).to_string().replace(
            "\"command_id\":",
            "\"command_id\":\"other\",\"command_id\":",
        );
        assert!(
            batch(duplicate.as_bytes())
                .unwrap_err()
                .contains("duplicate field")
        );
    }

    #[test]
    fn resumed_burn_is_charged_only_once() {
        let mut request = example();
        request["loss"] = json!({"at_us":"9007199879370265","loss_mg":"12000000"});
        let original = flight(&request).unwrap();
        assert_eq!(original["propellant_mg"], "0");
        assert_eq!(original["events"][4][1], "INTERRUPTED");
        for cut in [
            "9007199255740993",
            "9007199259658096",
            "9007199879470265",
            "9007199882109754",
        ] {
            request["save_us"] = json!(cut);
            let resumed = flight(&request).unwrap();
            assert_eq!(resumed["events"], original["events"]);
            assert_eq!(resumed["propellant_mg"], original["propellant_mg"]);
            for (key, tolerance) in [("r_m", 1e-5), ("v_m_s", 1e-7)] {
                let v = |x: &Value| serde_json::from_value::<Vec3>(x[key].clone()).unwrap();
                assert!((v(&original) - v(&resumed)).norm() < tolerance);
            }
        }
    }
}
