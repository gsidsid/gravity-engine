//! File-only, headless entry point. A dash reads a single scenario on stdin.
use gravity_aero::Scenario;
use std::io::{self, Read, Write};

fn execute() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1);
    let mut path = args
        .next()
        .ok_or("usage: gravity-surface [--terrain] SCENARIO.json | -")?;
    let terrain = path == "--terrain";
    if terrain {
        path = args.next().ok_or("expected terrain source")?;
    }
    if args.next().is_some() {
        return Err("expected one scenario".into());
    }
    let input: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin())
    } else {
        Box::new(std::fs::File::open(path).map_err(|e| e.to_string())?)
    };
    let mut data = Vec::new();
    input
        .take(4_194_305)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    if data.len() > 4_194_304 {
        return Err("scenario input larger than 4 MiB".into());
    }
    let sc: Scenario = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    let mut out = io::BufWriter::new(io::stdout().lock());
    if terrain {
        serde_json::to_writer(&mut out, &sc.model.terrain_geometry()?)
    } else {
        serde_json::to_writer(&mut out, &sc.run()?)
    }
    .map_err(|e| e.to_string())?;
    out.write_all(b"\n")
        .and_then(|_| out.flush())
        .map_err(|e| e.to_string())?;
    Ok(())
}
fn main() {
    if let Err(e) = execute() {
        eprintln!("gravity-surface: {e}");
        std::process::exit(2);
    }
}
