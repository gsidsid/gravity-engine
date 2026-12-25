use gravity_exchange::example::{Scenario, run, scenario};
fn main() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1);
    let input: Scenario = if let Some(path) = args.next() {
        if args.next().is_some() {
            return Err("usage: markets [route.json]".into());
        }
        let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
        serde_json::from_slice(&bytes).map_err(|e| e.to_string())?
    } else {
        scenario()?
    };
    println!(
        "{}",
        serde_json::to_string_pretty(&run(input)?).map_err(|e| e.to_string())?
    );
    Ok(())
}
#[test]
fn route_is_reproducible() {
    let report = run(scenario().unwrap()).unwrap();
    assert_eq!(report.audit.deliveries, 2);
    assert_eq!(report.audit.sponsored, 1);
    assert_eq!(report.audit.voyages, 3);
    assert_eq!(report, gravity_exchange::example::route().unwrap());
}
