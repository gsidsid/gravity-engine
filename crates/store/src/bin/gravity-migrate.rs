//! Install or update the store schema, then exit. See docs/database.md.
fn main() -> anyhow::Result<()> {
    anyhow::ensure!(
        std::env::args().len() == 1,
        "gravity-migrate takes no arguments. Set GRAVITY_DATABASE_URL"
    );
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?
        .block_on(gravity_store::migrate())?;
    println!("schema ready");
    Ok(())
}
