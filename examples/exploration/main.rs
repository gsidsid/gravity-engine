use std::{fs::File, io::Read};
fn main() -> Result<(), String> {
    let file = std::env::args_os()
        .nth(1)
        .ok_or("expected an exploration fixture path")?;
    let mut data = Vec::new();
    File::open(file)
        .and_then(|f| f.take(65537).read_to_end(&mut data))
        .map_err(|e| e.to_string())?;
    let result = gravity_guidance::exploration::run_json(&data)?;
    println!(
        "{}",
        serde_json::to_string_pretty(&result).map_err(|e| e.to_string())?
    );
    Ok(())
}
