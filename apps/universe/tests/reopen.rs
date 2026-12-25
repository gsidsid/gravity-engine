//! A physical world opens again after a restart, whatever its ships did. Run it with
//!   apps/host/disposable.sh cargo test --locked -p gravity-universe --features physical \
//!     --test reopen -- --ignored
#![cfg(feature = "physical")]
#[path = "../../../crates/coupling/tests/support/pilots.rs"]
mod pilots;
use gravity_store::{Journal, Key, audit, connect};
use pilots::{crowd, pilots};

const RULES: &str = "reopen";

#[tokio::test]
#[ignore = "private postgres"]
async fn a_crowded_world_opens_after_every_restart() -> anyhow::Result<()> {
    let pool = connect().await?;
    let key = Key::new("reopen", "crowd")?;
    let mut ticks = 0;
    // Each server saves the full state once, then stops some time later.
    for (save, stop) in [(600, 700), (800, 840)] {
        let mut world = Journal::acquire(pool.clone(), key.clone(), RULES, crowd(12)).await?;
        assert_eq!(world.state().tick, ticks);
        while world.state().tick < stop {
            let inputs = pilots(world.state());
            let full = world.state().tick + 1 == save;
            world
                .commit_linked(&inputs, full, async |_, _, _| Ok(()))
                .await?;
        }
        assert!(world.state().model.contacts > 0, "no ships met");
        ticks = stop;
    }
    let report = audit::<gravity_coupling::Physical>(&pool, &key, RULES).await?;
    assert_eq!(report.tick, ticks as i64);
    Ok(())
}
