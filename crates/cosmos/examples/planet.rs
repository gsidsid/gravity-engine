//! Writes the file of a body without air for `worlds`: its place in the sky
//! and its ground, both at the size of the game.
//!   cargo run --release -p gravity-cosmos --example planet -- examples/systems/sol.json Moon > worlds/moon.json
use gravity_cosmos::factory::Settings;
use serde_json::json;

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    let [_, file, name] = args.as_slice() else {
        return Err("give a system file and the name of a body".into());
    };
    let made = Settings::read(&std::fs::read(file).map_err(|e| e.to_string())?)?.make()?;
    let body = made.bodies.iter().find(|b| b.name == *name);
    let body = body.ok_or(format!("no body is called {name}"))?;
    let at = made.placed(body);
    let world = json!({
        "name": body.name,
        "radius_m": at.radius_m,
        "orbit": { "radius_m": at.distance_m, "period_s": at.orbit_s },
        "definition": made.ground(body)?,
    });
    println!("{}", serde_json::to_string_pretty(&world).unwrap());
    Ok(())
}
