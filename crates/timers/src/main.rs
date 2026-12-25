use std::io::{self, Read};
fn main() {
    let mut buf = String::new();
    match io::stdin()
        .take(4194305)
        .read_to_string(&mut buf)
        .map_err(|e| e.to_string())
        .and_then(|_| gravity_timers::batch(&buf))
    {
        Ok(s) => println!("{s}"),
        Err(e) => {
            eprintln!("{e}");
            std::process::exit(2)
        }
    }
}
