use gravity_experiment::orbital;
use gravity_workshop::Blueprint;
use std::io::Read;
fn main() -> Result<(), String> {
    let path = std::env::args_os()
        .nth(1)
        .ok_or("expected blueprint path or --schema")?;
    if path == "--schema" {
        println!("{}", orbital::Case::schema());
        return Ok(());
    }
    let blueprint = Blueprint::load(std::path::Path::new(&path))?;
    let mut bytes = Vec::new();
    std::io::stdin()
        .take((gravity_content::MAX_BYTES + 1) as u64)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    println!("{}", orbital::execute(&bytes, &blueprint)?);
    Ok(())
}
