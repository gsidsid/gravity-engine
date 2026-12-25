//! A restart computes about a second of steps again, however slow each of them was.
use anyhow::{Result, ensure};
use gravity_authority::*;
use gravity_store::*;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::time::Duration;

const E: i64 = 9_007_199_254_740_993;
const RULES: &str = "gravity.tests.slow.1";
const STEP: Duration = Duration::from_millis(40);
/// A second of slow steps, and the one that goes over it.
const MOST: u64 = 26;

/// Counts its steps and takes a while for each.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
struct Slow(u64);
impl Model for Slow {
    type Action = u32;
    type Control = u32;
    fn validate(&self, _: i64) -> Result<(), String> {
        Ok(())
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<u32>) -> Option<Permit> {
        None
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
        std::thread::sleep(STEP);
        self.0 += 1;
        Ok(())
    }
    fn apply(&mut self, _: Call<u32>, _: &u32, _: &mut Emit) -> Result<&'static str, String> {
        Ok("DONE")
    }
    fn neutral(_: &u32) -> bool {
        true
    }
    fn control(&mut self, _: Slot, _: Option<&u32>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
}
fn world(hz: u32) -> Domain<Slow> {
    Domain::new(E, hz, Slow::default()).unwrap()
}
/// All checkpoints, and whether each is an extra one.
async fn cuts(db: &PgPool, key: &Key) -> Result<Vec<(i64, bool)>> {
    let all = "SELECT tick,extra FROM cuts WHERE universe=$1 AND domain=$2 ORDER BY tick";
    let all = sqlx::query_as(all).bind(&key.universe).bind(&key.domain);
    Ok(all.fetch_all(db).await?)
}

#[tokio::test]
#[ignore = "private postgres"]
async fn a_slow_world_starts_again_within_about_a_second() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("slow", "restart")?;
    let mut journal = Journal::acquire(db.clone(), key.clone(), RULES, world(60)).await?;
    let mut tick = 0;
    // None of these ends is at a checkpoint. The last two are crashes soon after a start.
    for steps in [61, 38, 17, 17] {
        for _ in 0..steps {
            journal.commit(&[]).await?;
        }
        tick += steps;
        let hash = journal.hash().to_owned();
        drop(journal);
        journal = Journal::resume(db.clone(), key.clone(), RULES).await?;
        // The same way to read it as that of the restart.
        let again = inspect::<Slow>(&db, &key, RULES, false).await?.1.replayed;
        ensure!(again <= MOST, "computed {again} steps again");
        ensure!((journal.state().tick, journal.hash()) == (tick, &*hash));
        // Only the first and the latest are kept.
        let kept = cuts(&db, &key).await?;
        ensure!(kept.len() == 2 && kept[0] == (0, false) && kept[1].1);
    }
    // They are of no use to packed history.
    ensure!(journal.pack().await? == 0);
    ensure!(audit::<Slow>(&db, &key, RULES).await?.replayed == tick);
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn extra_checkpoints_leave_the_usual_ones_and_packed_history_alone() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("slow", "packed")?;
    // A usual checkpoint comes every 30 steps, and an extra one 25 steps after it.
    let mut journal = Journal::acquire(db.clone(), key.clone(), RULES, world(1)).await?;
    for tick in 1..=57 {
        journal.commit(&[]).await?;
        if tick == 28 {
            let kept = cuts(&db, &key).await?;
            ensure!(kept.len() == 2 && kept[1].1, "{kept:?}");
            ensure!(journal.maintenance().compact().await? == 0);
        }
    }
    let kept = cuts(&db, &key).await?;
    ensure!(kept[..2] == [(0, false), (30, false)], "{kept:?}");
    ensure!(kept.len() == 3 && kept[2].1, "{kept:?}");
    // Packing goes up to the usual one, and the next checkpoint can still replace the extra.
    ensure!(journal.maintenance().compact().await? == 30);
    for _ in 58..=60 {
        journal.commit(&[]).await?;
    }
    let usual = [(0, false), (30, false), (60, false)];
    ensure!(cuts(&db, &key).await? == usual);
    ensure!(journal.maintenance().compact().await? == 30);

    // An upgrade turns the latest one into a boundary of the history.
    while !cuts(&db, &key).await?.last().unwrap().1 {
        journal.commit(&[]).await?;
    }
    let tick = journal.state().tick as i64;
    let plan = Plan {
        from: RULES,
        to: "gravity.tests.slow.2",
        tick,
        initial: world(1),
    };
    upgrade(&db, &key, plan, |old: &Domain<Slow>| Ok(old.model.clone())).await?;
    let kept = cuts(&db, &key).await?;
    ensure!(kept[..3] == usual && kept[3..] == [(tick, false)]);
    let mut journal =
        Journal::acquire(db.clone(), key.clone(), "gravity.tests.slow.2", world(1)).await?;
    journal.commit(&[]).await?;
    ensure!(journal.maintenance().compact().await? == tick as u64 - 60);
    ensure!(audit::<Slow>(&db, &key, RULES).await?.replayed as i64 == tick);
    Ok(())
}
