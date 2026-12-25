use anyhow::Result;
use gravity_authority::Domain;
use gravity_coupling::fixture;
use gravity_custody::*;
use gravity_fleet::Access;
use gravity_store::{Key, Plan, connect, upgrade};
use sqlx::PgPool;
use std::collections::BTreeMap;

/// A district with no ships yet. Custody pins it like any other.
fn yard() -> Domain<District> {
    let mut physical = fixture(9_007_199_254_740_993, 1, 0, 3, Access::SharedService).unwrap();
    physical.withdraw(1).unwrap();
    District::create(
        "yard",
        "primary",
        60,
        physical,
        BTreeMap::new(),
        BTreeMap::new(),
    )
    .unwrap()
}
/// Every row of the core and custody tables.
async fn rows(db: &PgPool) -> Result<Vec<String>> {
    let tables: Vec<String> = sqlx::query_scalar(
        "SELECT format('%I.%I',schemaname,tablename) FROM pg_tables
         WHERE schemaname IN ('gravity','custody') ORDER BY 1",
    )
    .fetch_all(db)
    .await?;
    let mut all = Vec::new();
    for table in tables {
        let sql = format!("SELECT '{table} '||t::text FROM {table} t ORDER BY 1");
        all.extend(sqlx::query_scalar::<_, String>(&sql).fetch_all(db).await?);
    }
    Ok(all)
}

/// Custody pins the rules and starting state of each district in its own tables.
#[tokio::test]
#[ignore = "private postgres"]
async fn a_custody_world_refuses_an_upgrade_and_still_opens() -> Result<()> {
    let db = connect().await?;
    install(&db).await?;
    let key = Key::new("upgrade", "yard")?;
    let mut world = Writer::acquire(db.clone(), key.clone(), yard()).await?;
    for _ in 0..3 {
        world.commit(&[]).await?;
    }
    let hash = world.hash().to_vec();
    drop(world);
    let before = rows(&db).await?;
    let plan = |to| Plan {
        from: RULES,
        to,
        tick: 3,
        initial: yard(),
    };
    let same = |old: &Domain<District>| Ok(old.model.clone());
    let result = upgrade(&db, &key, plan("custody.next"), same).await;
    let Err(error) = result else {
        let opened = Writer::acquire(db, key, yard()).await;
        panic!("the upgrade was accepted, then: {:?}", opened.err());
    };
    assert!(error.to_string().contains("custody"), "{error:#}");
    assert_eq!(rows(&db).await?, before);
    let world = Writer::acquire(db.clone(), key, yard()).await?;
    assert_eq!((world.state().tick, world.hash()), (3, &hash[..]));

    // A world in the same database that custody does not know still upgrades.
    let key = Key::new("plain", "yard")?;
    let mut world = gravity_store::Journal::acquire(db.clone(), key.clone(), RULES, yard()).await?;
    for _ in 0..3 {
        world.commit(&[]).await?;
    }
    assert_eq!(
        upgrade(&db, &key, plan("custody.next"), same).await?.tick,
        3
    );
    Ok(())
}
