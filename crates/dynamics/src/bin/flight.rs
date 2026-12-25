use std::io::{self, Read};
fn main() -> Result<(), String> {
    let mut bytes = Vec::new();
    io::stdin()
        .take(4194305)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 4194304 {
        return Err("4 MiB batch limit exceeded".into());
    }
    let responses = gravity_dynamics::flight::batch(&bytes)?;
    println!(
        "{}",
        serde_json::to_string(&responses).map_err(|e| e.to_string())?
    );
    Ok(())
}
