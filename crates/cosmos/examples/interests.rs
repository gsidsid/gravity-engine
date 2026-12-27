//! Lists places on a body that are worth going to, as JSON.
//!   cargo run --release -p gravity-cosmos --example interests -- examples/systems/sol.json Mars [COUNT]
use gravity_cosmos::factory::Settings;

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    let [_, file, name, more @ ..] = args.as_slice() else {
        return Err("give a system file and the name of a body".into());
    };
    let each = more.first().map_or(Ok(3), |n| n.parse());
    let each = each.map_err(|_| "COUNT must be a whole number")?;
    let made = Settings::read(&std::fs::read(file).map_err(|e| e.to_string())?)?.make()?;
    let body = made.bodies.iter().find(|b| b.name == *name);
    let body = body.ok_or(format!("no body is called {name}"))?;
    let all = made.interests(body, each)?;
    println!("{}", serde_json::to_string_pretty(&all).unwrap());
    Ok(())
}
