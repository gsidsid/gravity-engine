//! A physical world opens again after a restart, whatever its ships did. Run it with
//!   apps/host/disposable.sh cargo test --locked -p gravity-universe --features physical \
//!     --test reopen -- --ignored
#![cfg(feature = "physical")]
#[path = "../../../crates/coupling/tests/support/pilots.rs"]
mod pilots;
use gravity_authority::Domain;
use gravity_coupling::{Damaged, Physical};
use gravity_store::{Journal, Key, Plan, audit, connect, upgrade};
use gravity_universe::physical::Worn;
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
    let report = audit::<Physical>(&pool, &key, RULES).await?;
    assert_eq!(report.tick, ticks as i64);
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn a_saved_world_goes_on_with_damage_after_an_upgrade() -> anyhow::Result<()> {
    const NEW: &str = "reopen.damage";
    let pool = connect().await?;
    // The pilots reuse their command numbers, so this world needs its own universe.
    let key = Key::new("upgraded", "crowd")?;
    let initial = || -> anyhow::Result<Domain<Damaged>> { Worn::initial(crowd(12)) };
    let mut old = Journal::acquire(pool.clone(), key.clone(), RULES, crowd(12)).await?;
    while old.state().tick < 300 {
        let inputs = pilots(old.state());
        old.commit_linked(&inputs, false, async |_, _, _| Ok(()))
            .await?;
    }
    let fuel = old.state().model.fleet.accounted_mg();
    let ships = old.state().model.fleet.ships.len();
    drop(old);
    // The new rules refuse the old world until it is upgraded.
    let refused = Journal::acquire(pool.clone(), key.clone(), NEW, initial()?).await;
    assert!(refused.is_err());
    let plan = Plan {
        from: RULES,
        to: NEW,
        tick: 300,
        initial: initial()?,
    };
    upgrade::<Physical, Damaged>(&pool, &key, plan, Worn::convert).await?;
    let mut new = Journal::acquire(pool.clone(), key.clone(), NEW, initial()?).await?;
    assert_eq!(new.state().tick, 300);
    assert_eq!(new.state().model.fleet.accounted_mg(), fuel);
    assert_eq!(new.state().model.fleet.ships.len(), ships);
    for _ in 0..120 {
        new.commit_linked(&[], false, async |_, _, _| Ok(()))
            .await?;
    }
    drop(new);
    assert_eq!(audit::<Damaged>(&pool, &key, NEW).await?.tick, 420);
    Ok(())
}
