use gravity_conversion::Scenario;
use std::io::{self, Read};
fn main() -> Result<(), String> {
    let file = std::env::args_os()
        .nth(1)
        .ok_or("expected a local plant fixture")?;
    let input: Box<dyn Read> = if file == "-" {
        Box::new(io::stdin())
    } else {
        Box::new(std::fs::File::open(file).map_err(|e| e.to_string())?)
    };
    let mut source = Vec::new();
    input
        .take(4194305)
        .read_to_end(&mut source)
        .map_err(|e| e.to_string())?;
    if source.len() > 4194304 {
        return Err("fixture exceeds 4 MiB".into());
    }
    let sc: Scenario = serde_json::from_slice(&source).map_err(|e| e.to_string())?;
    serde_json::to_writer(io::stdout().lock(), &sc.run()?).map_err(|e| e.to_string())
}
