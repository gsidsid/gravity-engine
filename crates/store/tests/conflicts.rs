//! PostgreSQL can refuse a step because another writer of the database got in its
//! way. That must not end a world, and must not hide a real error.
use anyhow::{Result, ensure};
use gravity_authority::*;
use gravity_fleet::*;
use gravity_store::*;
use sqlx::Executor;
use std::{
    sync::atomic::{AtomicU32, Ordering::Relaxed},
    time::{Duration, Instant},
};

const E: i64 = 9_007_199_254_740_993;
const RULES: &str = "gravity.tests.v1";
fn world() -> Domain<Fleet> {
    Domain::new(E, 60, formation(E, 2, Access::SharedService).unwrap()).unwrap()
}
fn claim() -> Request<Action> {
    Request {
        session: Session {
            actor: 1,
            id: "actor-a".into(),
        },
        issue: "new".into(),
        rtt_us: 200_000,
        order: Order {
            id: "request1".into(),
            slot: flight_slot(1),
            epoch: 1,
            config: 1,
            expires_us: E + 1_000_000,
            lease: "".into(),
            op: Op::Claim,
        },
    }
}
async fn open(universe: &str, domain: &str) -> Result<Journal<Fleet>> {
    Journal::acquire(
        connect().await?,
        Key::new(universe, domain)?,
        RULES,
        world(),
    )
    .await
}
/// Let PostgreSQL itself report `code` inside the step's transaction.
async fn refuse(db: &mut sqlx::PgConnection, code: &str) -> Result<()> {
    let raise = format!("DO $$ BEGIN RAISE EXCEPTION 'planted' USING ERRCODE='{code}'; END $$");
    db.execute(raise.as_str()).await?;
    Ok(())
}
fn code(error: &anyhow::Error) -> Option<String> {
    let error = error.downcast_ref::<sqlx::Error>()?.as_database_error()?;
    Some(error.code()?.into_owned())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn a_step_is_saved_once_after_many_conflicts() -> Result<()> {
    let mut calm = open("calm", "a").await?;
    let expected = calm.commit(&[Input::Command(claim())]).await?;
    for conflict in ["40001", "40P01"] {
        let name = format!("busy-{conflict}");
        let mut busy = open(&name, "a").await?;
        busy.pool()
            .execute("CREATE TABLE IF NOT EXISTS linked (universe text)")
            .await?;
        let tries = AtomicU32::new(0);
        let effects = busy
            .commit_linked(&[Input::Command(claim())], false, async |db, _, _| {
                sqlx::query("INSERT INTO linked VALUES($1)")
                    .bind(&name)
                    .execute(&mut *db)
                    .await?;
                if tries.fetch_add(1, Relaxed) < 6 {
                    refuse(db, conflict).await?;
                }
                Ok(())
            })
            .await?;
        assert_eq!(tries.load(Relaxed), 7, "the linked write runs on every try");
        assert_eq!(effects.receipts, expected.receipts);
        assert_eq!(busy.hash(), calm.hash());
        assert_eq!(busy.state().tick, 1);
        for table in ["history", "outcomes", "linked"] {
            let rows: i64 =
                sqlx::query_scalar(&format!("SELECT count(*) FROM {table} WHERE universe=$1"))
                    .bind(&name)
                    .fetch_one(busy.pool())
                    .await?;
            assert_eq!(rows, 1, "{table}");
        }
        // Reopening replays the saved history and checks its digests.
        assert_eq!(open(&name, "a").await?.hash(), calm.hash());
    }
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn an_endless_conflict_and_a_real_error_are_both_reported() -> Result<()> {
    let mut journal = open("refused", "a").await?;
    let before = journal.hash().to_owned();
    // 23505 is a duplicate key and 53100 a full disk. Neither may be tried again.
    for (refusal, again) in [("40001", true), ("23505", false), ("53100", false)] {
        let tries = AtomicU32::new(0);
        let start = Instant::now();
        let error = journal
            .commit_linked(&[], false, async |db, _, _| {
                tries.fetch_add(1, Relaxed);
                refuse(db, refusal).await
            })
            .await
            .unwrap_err();
        let (spent, tries) = (start.elapsed(), tries.load(Relaxed));
        assert_eq!(code(&error).as_deref(), Some(refusal), "{error:#}");
        assert_eq!(tries > 1, again, "{refusal} was tried {tries} times");
        ensure!(tries < 100, "{tries} tries without a useful wait");
        ensure!(
            spent < Duration::from_millis(400),
            "{refusal} took {spent:?}"
        );
        assert_eq!(journal.hash(), before);
    }
    journal.commit(&[]).await?;
    Ok(())
}

/// PostgreSQL answers COMMIT without an error when the transaction has already failed,
/// so a linked write that hides an error could lose the whole step.
#[tokio::test]
#[ignore = "private postgres"]
async fn a_linked_write_that_hides_an_error_fails_the_step() -> Result<()> {
    let mut journal = open("hidden", "a").await?;
    journal
        .pool()
        .execute("CREATE TABLE hidden (id int PRIMARY KEY)")
        .await?;
    let before = journal.hash().to_owned();
    let inputs = [Input::Command(claim())];
    for (hidden, reason) in [
        ("SELECT 1/0", "hid a database error"),
        ("INSERT INTO hidden VALUES (1),(1)", "hid a database error"),
        ("ROLLBACK", "ended the step's transaction"),
    ] {
        let error = journal
            .commit_linked(&inputs, false, async |db, _, _| {
                let _ = db.execute(hidden).await;
                Ok(())
            })
            .await
            .unwrap_err();
        assert!(format!("{error:#}").contains(reason), "{hidden}: {error:#}");
        assert_eq!((journal.state().tick, journal.hash()), (0, &before[..]));
        for table in ["history", "outcomes"] {
            let rows: i64 = sqlx::query_scalar(&format!(
                "SELECT count(*) FROM {table} WHERE universe='hidden'"
            ))
            .fetch_one(journal.pool())
            .await?;
            assert_eq!(rows, 0, "{hidden}: {table}");
        }
    }
    // Going back to a savepoint is the right way to carry on after an error.
    let effects = journal
        .commit_linked(&inputs, false, async |db, _, _| {
            db.execute("INSERT INTO hidden VALUES (1)").await?;
            db.execute("SAVEPOINT attempt").await?;
            if db.execute("INSERT INTO hidden VALUES (1)").await.is_err() {
                db.execute("ROLLBACK TO attempt").await?;
            }
            Ok(())
        })
        .await?;
    assert_eq!(effects.receipts[0].outcome, "CLAIMED");
    journal.commit(&[]).await?;
    assert_eq!(open("hidden", "a").await?.hash(), journal.hash());
    Ok(())
}

/// With current statistics PostgreSQL would rather read all of a small table. Each
/// step then conflicts with every other world of the database. Reading by key leaves
/// a rare conflict on a shared index page, so a few retries are fine.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn worlds_that_share_a_database_rarely_conflict() -> Result<()> {
    const STEPS: u64 = 1000;
    let mut worlds = vec![];
    for (universe, domain) in [("one", "a"), ("one", "b"), ("two", "a")] {
        worlds.push(open(universe, domain).await?);
    }
    worlds[0].pool().execute("ANALYZE").await?;
    let running: Vec<_> = worlds
        .into_iter()
        .map(|mut world| {
            tokio::spawn(async move {
                let mut retries = 0;
                for _ in 0..STEPS {
                    retries += world.commit_timed(&[]).await?.1.retries;
                }
                assert_eq!(world.state().tick, STEPS);
                anyhow::Ok(retries)
            })
        })
        .collect();
    for world in running {
        let retries = u64::from(world.await??);
        ensure!(retries < STEPS / 50, "{retries} conflicts in {STEPS} steps");
    }
    Ok(())
}
