use gravity_berthing::scenario::Scenario;
use std::{fs::File, io::Read};
fn run() -> Result<(), String> {
    let path = std::env::args_os()
        .nth(1)
        .ok_or("expected a headless scenario path")?;
    let mut data = Vec::new();
    File::open(path)
        .map_err(|e| e.to_string())?
        .take(4_194_305)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    if data.len() > 4_194_304 {
        return Err("fixture exceeds 4 MiB".into());
    }
    let scene: Scenario = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    let report = scene.run()?;
    println!(
        "{}",
        serde_json::to_string(&report).map_err(|e| e.to_string())?
    );
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(2)
    }
}
