//! Writes the rings of a planet and the planet in the middle, for a flight
//! through them, at the size of the game.
//!   cargo run --release -p gravity-cosmos --example rings -- examples/systems/sol.json Saturn > worlds/rings.json
use gravity_cosmos::debris::{Drift, Look};
use gravity_cosmos::factory::Settings;
use serde_json::json;

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    let [_, file, name] = args.as_slice() else {
        return Err("give a system file and the name of a planet with rings".into());
    };
    let made = Settings::read(&std::fs::read(file).map_err(|e| e.to_string())?)?.make()?;
    let body = made.bodies.iter().find(|b| b.name == *name);
    let body = body.ok_or(format!("no body is called {name}"))?;
    let field = made
        .fields()
        .into_iter()
        .find(|f| f.parent == Some(body.id));
    let field = field.ok_or(format!("{name} has no rings"))?;
    let at = made.placed(body);
    let look = Look::of(&field, at.mu_m3_s2, made.settings.seed);
    let drift = Drift::new(look)?;
    // A flight begins in a dense band with a gap in sight.
    let radii = || (0..).map(|i| field.inner_m + 500. * f64::from(i));
    let cover = |r: f64| drift.cover(r);
    let most = radii()
        .take_while(|r| *r < field.outer_m)
        .map(cover)
        .fold(0., f64::max);
    let start_m = radii()
        .skip_while(|r| *r < 0.5 * (field.inner_m + field.outer_m))
        .take_while(|r| *r < field.outer_m)
        .find(|r| cover(*r) > 0.7 * most && cover(r + 9000.) == 0.)
        .ok_or("no dense band beside a gap")?;
    let file = json!({
        "name": body.name,
        "radius_m": at.radius_m,
        "mu_m3_s2": at.mu_m3_s2,
        "start_m": start_m,
        "look": drift.look(),
        "giant": made.giant(body)?,
    });
    println!("{}", serde_json::to_string_pretty(&file).unwrap());
    Ok(())
}
