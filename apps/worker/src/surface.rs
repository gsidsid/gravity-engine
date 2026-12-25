//! Bounded, offline adapter for the same scenario and report as gravity-surface.
//! Durations and epochs remain decimal strings across the JS boundary.

use gravity_aero::Scenario;

pub fn run(input: &str) -> Result<String, String> {
    if input.len() > 65_536 {
        return Err("surface input exceeds 64 KiB".into());
    }
    let trial: Scenario = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let craft = &trial.model.craft;
    if trial.segments.len() > 128 || craft.members.len() > 16 || craft.cells.len() > 16 {
        return Err("surface preview assembly or schedule budget".into());
    }
    let duration = trial.segments.iter().try_fold(0_i64, |us, segment| {
        us.checked_add(segment.duration_us)
            .filter(|_| segment.duration_us > 0)
            .ok_or("invalid surface duration")
    })?;
    let ticks = (i128::from(duration) * i128::from(trial.model.cadence_hz) + 999_999) / 1_000_000;
    let spacing = i128::from(trial.trace_every_ticks);
    if ticks > 24_000 || (spacing > 0 && ticks > spacing * 1024) {
        return Err("surface preview exceeds 24000 ticks or 1024 trace samples".into());
    }
    let report = trial.run()?;
    serde_json::to_string(&report).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const ENTRY: &str = include_str!("../../../examples/surface/entry.json");

    #[test]
    fn adapter_preserves_native_fields_and_si_epoch() {
        let mut case: Scenario = serde_json::from_str(ENTRY).unwrap();
        case.segments[0].duration_us = 100_000;
        case.trace_every_ticks = 2;
        let direct = case.run().unwrap();
        let reply = run(&serde_json::to_string(&case).unwrap()).unwrap();
        assert_eq!(reply, serde_json::to_string(&direct).unwrap());
        let value: serde_json::Value = serde_json::from_str(&reply).unwrap();
        assert_eq!(value["initial"]["at_us"], "9007199254740993");
        assert_eq!(value["final_state"]["at_us"], "9007199254840993");
        assert_eq!(value["trace"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn refuses_excessive_work_before_running() {
        let mut case: Scenario = serde_json::from_str(ENTRY).unwrap();
        assert!(run(&" ".repeat(65537)).is_err());
        case.trace_every_ticks = 1;
        let call = |c: &Scenario| run(&serde_json::to_string(c).unwrap()).unwrap_err();
        assert!(call(&case).contains("trace samples"));
        case.trace_every_ticks = 0;
        case.segments[0].duration_us = 401_000_000;
        assert!(call(&case).contains("24000 ticks"));
        case.segments[0].duration_us = -1;
        assert!(call(&case).contains("invalid surface duration"));
    }
}
