//! Several worlds can use one database. PostgreSQL can refuse a step because another
//! writer got in its way. That must not end a world, or hide a real error.
use anyhow::{Result, ensure};
use gravity_host::{
    relay::Policy,
    store::{Store, connect},
};
use sqlx::Executor;
use std::time::{Duration, Instant};

/// Count the attempts to save a step of this world, and refuse the first `times`. A
/// sequence counts them, because PostgreSQL does not take its steps back with the
/// transaction.
async fn refuse(store: &Store, code: &str, times: i64) -> Result<()> {
    let world = &store.world;
    let plant = format!(
        "CREATE SEQUENCE tries_{world};
         CREATE FUNCTION refuse_{world}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
           IF NEW.world='{world}' THEN IF nextval('tries_{world}')<={times} THEN
             RAISE EXCEPTION 'planted' USING ERRCODE='{code}'; END IF; END IF;
           RETURN NEW; END $$;
         CREATE TRIGGER refuse_{world} BEFORE INSERT ON journal
           FOR EACH ROW EXECUTE FUNCTION refuse_{world}()"
    );
    store.pool.execute(plant.as_str()).await?;
    Ok(())
}
async fn tries(store: &Store) -> Result<i64> {
    let count = format!("SELECT last_value FROM tries_{}", store.world);
    Ok(sqlx::query_scalar(&count).fetch_one(&store.pool).await?)
}

#[tokio::test]
#[ignore = "private postgres"]
async fn a_step_is_saved_once_after_many_conflicts() -> Result<()> {
    for (seed, code) in [(7001, "40001"), (7002, "40P01")] {
        let mut store = Store::acquire(connect().await?, seed, Policy::Shared).await?;
        refuse(&store, code, 6).await?;
        store.commit(&[]).await?;
        assert_eq!(tries(&store).await?, 7);
        assert_eq!(store.state().tick, 1);
        let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM journal WHERE world=$1")
            .bind(&store.world)
            .fetch_one(&store.pool)
            .await?;
        assert_eq!(rows, 1);
        // Opening the world again replays its journal.
        let again = Store::acquire(store.pool.clone(), seed, Policy::Shared).await?;
        assert_eq!(again.state(), store.state());
    }
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn an_endless_conflict_and_a_real_error_are_both_reported() -> Result<()> {
    // 23505 is a duplicate key and 53100 a full disk. Neither may be tried again.
    for (seed, code, again) in [
        (7003, "40001", true),
        (7004, "23505", false),
        (7005, "53100", false),
    ] {
        let mut store = Store::acquire(connect().await?, seed, Policy::Shared).await?;
        refuse(&store, code, i64::MAX).await?;
        let start = Instant::now();
        let error = store.commit(&[]).await.unwrap_err();
        let spent = start.elapsed();
        let found = error
            .downcast_ref::<sqlx::Error>()
            .and_then(|e| e.as_database_error()?.code());
        assert_eq!(found.as_deref(), Some(code), "{error:#}");
        let tries = tries(&store).await?;
        assert_eq!(tries > 1, again, "{code} was tried {tries} times");
        ensure!(tries < 100, "{tries} tries without a useful wait");
        ensure!(spent < Duration::from_millis(400), "{code} took {spent:?}");
        assert_eq!(store.state().tick, 0);
    }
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
    for seed in [7006, 7007] {
        let world = Store::acquire(connect().await?, seed, Policy::Shared).await?;
        refuse(&world, "40001", 0).await?;
        worlds.push(world);
    }
    worlds[0].pool.execute("ANALYZE").await?;
    let running: Vec<_> = worlds
        .into_iter()
        .map(|mut world| {
            tokio::spawn(async move {
                let mut ended = 0;
                for _ in 0..STEPS {
                    ended += u32::from(world.commit(&[]).await.is_err());
                }
                let tries = tries(&world).await? as u64;
                anyhow::Ok((ended, tries.saturating_sub(STEPS)))
            })
        })
        .collect();
    for world in running {
        let (ended, retries) = world.await??;
        assert_eq!(ended, 0, "steps that ended in an error");
        ensure!(retries < STEPS / 50, "{retries} conflicts in {STEPS} steps");
    }
    Ok(())
}
