use gravity_avionics::experiment::Experiment;
use std::io::{self, Read, Write};

fn run() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1);
    let path = args
        .next()
        .ok_or("usage: gravity-avionics CONTROL.json | -")?;
    if args.next().is_some() {
        return Err("expected one input".into());
    }
    let reader: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin())
    } else {
        Box::new(std::fs::File::open(path).map_err(|e| e.to_string())?)
    };
    let mut data = vec![];
    reader
        .take(4_194_305)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    if data.len() > 4_194_304 {
        return Err("experiment exceeds 4 MiB".into());
    }
    let case: Experiment = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    let report = case.run()?;
    let mut out = io::BufWriter::new(io::stdout().lock());
    serde_json::to_writer(&mut out, &report).map_err(|e| e.to_string())?;
    out.write_all(b"\n")
        .and_then(|_| out.flush())
        .map_err(|e| e.to_string())
}

fn main() {
    if let Err(e) = run() {
        eprintln!("gravity-avionics: {e}");
        std::process::exit(2);
    }
}
