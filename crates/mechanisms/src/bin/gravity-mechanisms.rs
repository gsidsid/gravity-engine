//! Offline versioned recordings. Only the caller owns the branch.
use gravity_mechanisms::{FieldTape, Scenario};
use std::io::{self, Read, Write};

fn run() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1);
    let first = args
        .next()
        .ok_or("usage: gravity-mechanisms [--fields] INPUT.json | -")?;
    let fields = first == "--fields";
    let path = if fields {
        args.next().ok_or("missing field recording")?
    } else {
        first
    };
    if args.next().is_some() {
        return Err("expected one mechanism recording".into());
    }
    let input: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin())
    } else {
        Box::new(std::fs::File::open(path).map_err(|e| e.to_string())?)
    };
    let mut bytes = Vec::new();
    input
        .take(4_194_305)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 4_194_304 {
        return Err("input exceeds 4 MiB".into());
    }
    let report = if fields {
        let tape: FieldTape = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
        tape.run()?
    } else {
        let sc: Scenario = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
        sc.run()?
    };
    let mut out = io::BufWriter::new(io::stdout().lock());
    serde_json::to_writer(&mut out, &report).map_err(|e| e.to_string())?;
    out.write_all(b"\n")
        .and_then(|_| out.flush())
        .map_err(|e| e.to_string())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("gravity-mechanisms: {e}");
        std::process::exit(2);
    }
}
