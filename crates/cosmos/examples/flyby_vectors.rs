//! Local independent-verification vectors. Export only the public rail geometry.
#[path = "../tests/common/mod.rs"]
mod common;
use serde_json::json;
fn main() -> Result<(), String> {
    for key in 0..24 {
        let (system, body, probe, end) = common::flyby(key, 0.55);
        let trip = system.advance(probe, end, 4096)?;
        let rails: Vec<_> = system
            .definition()
            .worlds
            .iter()
            .map(|w| json!({"id":w.id,"mu":w.mu_m3_s2,"orbit":w.orbit}))
            .collect();
        let switches: Vec<_> = trip
            .changes
            .iter()
            .map(|s| [s.before.frame, s.after.frame])
            .collect();
        println!(
            "{}",
            json!({"key":key,"rails":rails,"start":body,"elapsed_us":(end-common::EPOCH).to_string(),
            "switches":switches,"steps":trip.steps,"end":system.inertial(trip.end)?})
        );
    }
    Ok(())
}
