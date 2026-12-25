//! Headless consumer of the observer-only API for cross-target comparisons.
use std::io::{self, Read};
fn main() -> Result<(), String> {
    let mut raw = String::new();
    io::stdin()
        .take(2049)
        .read_to_string(&mut raw)
        .map_err(|e| e.to_string())?;
    println!("{}", gravity_worker::orbit(&raw)?);
    Ok(())
}
