#![cfg(feature = "postgres")]
use anyhow::Result;
use gravity_cosmos::{
    Address, Change, Generator,
    catalog::{Catalog, Edit},
};
use sqlx::{Executor, PgPool};
use std::{sync::Arc, time::Instant};
use tokio::{sync::Barrier, task::JoinSet};

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires the disposable PostgreSQL cluster"]
async fn one_committed_definition_across_concurrent_visitors_and_upgrades() -> Result<()> {
    let time = Instant::now();
    let name = format!("cosmos-fixture-{}", std::process::id());
    let pool = gravity_store::connect().await?;
    let epoch = 9_007_199_254_740_993;
    let g = Generator::new([92; 32], epoch);
    let key = Address([-5, 4, 66]);
    Catalog::install(&pool).await?;
    let catalog = Catalog::open(pool.clone(), &name, g.clone()).await?;
    let mut requests = JoinSet::new();
    let wait = Arc::new(Barrier::new(24));
    for _ in 0..24 {
        let writer = catalog.clone();
        let barrier = wait.clone();
        let proposal = g.propose(key).unwrap();
        requests.spawn(async move {
            barrier.wait().await;
            writer.accept(proposal).await
        });
    }
    let mut inserts = 0;
    let mut results = Vec::new();
    while let Some(result) = requests.join_next().await {
        let (accepted, new) = result??;
        inserts += usize::from(new);
        results.push(accepted);
    }
    assert_eq!(inserts, 1);
    assert!(results.windows(2).all(|w| w[0] == w[1]));
    let race = time.elapsed();
    let other = Address([55, -11, 15]);
    let host = |d: &gravity_cosmos::Definition| {
        if d.attempt < 2 {
            Err("reserved placement".to_owned())
        } else {
            Ok(())
        }
    };
    let proposed = g.propose_with(other, host).unwrap();
    assert!(catalog.accept(proposed.clone()).await.is_err());
    let (chosen, created) = catalog.accept_with(proposed.clone(), host).await?;
    assert!(created);
    assert_eq!(chosen.definition, proposed);
    assert_eq!(catalog.visit(other).await?, (chosen, false));
    let base = results.remove(0);
    let mut counterfeit = base.definition.clone();
    counterfeit.worlds[2].reserve_units += 1;
    assert!(catalog.accept(counterfeit).await.is_err());
    let rate = Edit {
        expected: 0,
        at_us: epoch,
        change: Change::SetRate(328_421),
    };
    let accepted = catalog.commit(key, "rate", rate).await?;
    assert_eq!(accepted, catalog.commit(key, "rate", rate).await?);
    assert!(
        catalog
            .commit(
                key,
                "rate",
                Edit {
                    change: Change::SetRate(0),
                    ..rate
                }
            )
            .await
            .is_err()
    );
    assert!(catalog.commit(key, "new-id", rate).await.is_err());
    let mut writers = JoinSet::new();
    let stamp = epoch + 11_761_325;
    for id in 0..8 {
        let c = catalog.clone();
        writers.spawn(async move {
            c.commit(
                key,
                &format!("wake-{id}"),
                Edit {
                    expected: 1,
                    at_us: stamp,
                    change: Change::SetActive(true),
                },
            )
            .await
        });
    }
    let mut winners = 0;
    while let Some(result) = writers.join_next().await {
        match result? {
            Ok(_) => winners += 1,
            Err(e) => assert!(e.to_string().contains("stale ledger revision")),
        }
    }
    assert_eq!(winners, 1);
    let withdraw = Edit {
        expected: 2,
        at_us: stamp,
        change: Change::Withdraw(4000),
    };
    let paid = catalog.commit(key, "extract", withdraw).await?;
    let state = catalog.audit(key).await?;
    assert_ne!(state.ledger.remainder, 0);
    assert_eq!(state.ledger.taken, 4000);
    pool.close().await;
    let restarted = gravity_store::connect().await?;
    let mut v2 = g.clone();
    v2.manifest.generator = 2;
    let replacement = Catalog::open(restarted.clone(), &name, v2.clone()).await?;
    assert_eq!(replacement.visit(key).await?, (state.clone(), false));
    assert_eq!(replacement.audit(key).await?, state);
    assert_eq!(replacement.commit(key, "extract", withdraw).await?, paid);
    let (second, created) = replacement.visit(Address([0, 0, 0])).await?;
    assert!(created);
    assert_eq!(second.definition.manifest.generator, 2);
    assert_eq!(state.definition.manifest.generator, 1);
    let mut incompatible = v2.clone();
    incompatible.seed = [5; 32];
    assert!(
        Catalog::open(restarted.clone(), &name, incompatible)
            .await
            .is_err()
    );
    let final_at = state.ledger.next_boundary(&state.definition).unwrap();
    let last = replacement
        .commit(
            key,
            "exhaust",
            Edit {
                expected: 3,
                at_us: final_at + 1,
                change: Change::Advance,
            },
        )
        .await?;
    assert_eq!(last.exhausted_us, Some(final_at));
    let full = replacement.audit(key).await?;
    assert_eq!(full.ledger.revision, 4);
    assert_eq!(
        full.ledger.produced + full.ledger.taken,
        base.ledger.reserve
    );
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM gravity_cosmos.operation WHERE world=$1")
            .bind(&name)
            .fetch_one(&restarted)
            .await?;
    assert_eq!(count, 4);
    println!(
        "24 concurrent inserts, {inserts} winner in {:.2} ms including opening the schema",
        race.as_secs_f64() * 1000.
    );
    println!(
        "8 concurrent wake requests, {winners} revision winner. {count} journal edits re-executed after connection restart."
    );
    println!(
        "v1 preserved and v2 admitted. {} reserve units conserved. Exhaustion at {} us",
        base.ledger.reserve, final_at
    );
    // A damaged historical effect must block an audit even with a valid head.
    sqlx::query(
        "UPDATE gravity_cosmos.operation SET effects='x'::bytea WHERE world=$1 AND revision=2",
    )
    .bind(&name)
    .execute(&restarted)
    .await?;
    assert!(
        replacement
            .audit(key)
            .await
            .unwrap_err()
            .to_string()
            .contains("divergence")
    );
    restarted.close().await;
    Ok(())
}

/// Uses its own database, so the other test cannot install the tables first.
#[tokio::test]
#[ignore = "requires the disposable PostgreSQL cluster"]
async fn a_role_without_schema_rights_uses_an_installed_catalog() -> Result<()> {
    let server = gravity_store::connect().await?;
    server.execute("CREATE DATABASE stars").await?;
    server.execute("CREATE ROLE gravity_runtime").await?;
    let settings = server.connect_options().as_ref().clone().database("stars");
    let owner = PgPool::connect_with(settings.clone()).await?;
    let runtime = PgPool::connect_with(settings.options([("role", "gravity_runtime")])).await?;
    let g = Generator::new([7; 32], 0);
    let open = || Catalog::open(runtime.clone(), "small", g.clone());

    let missing = open().await.err().unwrap().to_string();
    assert!(missing.contains("not installed"), "{missing}");
    assert!(Catalog::install(&runtime).await.is_err());
    for _ in 0..2 {
        Catalog::install(&owner).await?;
    }
    let ungranted = open().await.err().unwrap().to_string();
    assert!(ungranted.contains("lacks rights"), "{ungranted}");
    // The guide's own grants, and nothing more.
    let guide = include_str!("../../../docs/cosmos.md");
    let grants = guide.split("```sql\n").nth(1).unwrap();
    owner.execute(grants.split("```").next().unwrap()).await?;

    let catalog = open().await?;
    let key = Address([1, 2, 3]);
    assert!(catalog.visit(key).await?.1);
    let edit = Edit {
        expected: 0,
        at_us: 0,
        change: Change::SetRate(5),
    };
    let effects = catalog.commit(key, "rate", edit).await?;
    assert_eq!(catalog.commit(key, "rate", edit).await?, effects);
    assert_eq!(catalog.audit(key).await?.ledger.revision, 1);
    assert_eq!(open().await?.audit(key).await?.ledger.revision, 1);
    for forbidden in [
        "CREATE SCHEMA IF NOT EXISTS gravity_cosmos",
        "CREATE TABLE gravity_cosmos.extra (n int)",
        "UPDATE gravity_cosmos.universe SET world='x'",
        "DELETE FROM gravity_cosmos.operation",
    ] {
        let error = runtime.execute(forbidden).await.unwrap_err();
        let code = error.as_database_error().and_then(|e| e.code()).unwrap();
        assert_eq!(code, "42501", "{forbidden}");
    }
    Ok(())
}
