//! A tank measured in litres becomes one measured in millilitres that also leaks.
//! Both rule sets are compiled in, as docs/world-upgrades.md asks of a real one.
use anyhow::{Result, bail, ensure};
use gravity_authority::*;
use gravity_store::*;
use serde::{Deserialize, Serialize};
use sqlx::{Executor, PgPool};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Litres {
    amount: u32,
    valve: u32,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Millis {
    leak: u8,
    amount: u64,
    valve: u32,
}
const SLOT: Slot = Slot {
    entity: 9,
    channel: 1,
};
macro_rules! tank {
    ($name:ident, $limit:expr, $flow:expr) => {
        impl Model for $name {
            type Action = u32;
            type Control = u32;
            fn validate(&self, _: i64) -> Result<(), String> {
                (self.amount <= $limit)
                    .then_some(())
                    .ok_or("overfull".into())
            }
            fn permit(&self, actor: Actor, slot: Slot, _: &Op<u32>) -> Option<Permit> {
                (actor == 1 && slot == SLOT).then_some(Permit {
                    epoch: 1,
                    config: 1,
                    lease_required: true,
                })
            }
            fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
                let flow: fn(&mut Self) = $flow;
                flow(self);
                Ok(())
            }
            fn apply(
                &mut self,
                call: Call<u32>,
                valve: &u32,
                out: &mut Emit,
            ) -> Result<&'static str, String> {
                self.valve = *valve;
                out.to(call.actor, SLOT.entity, "VALVE", &call.order.id, b"")?;
                Ok("SET")
            }
            fn neutral(_: &u32) -> bool {
                true
            }
            fn control(&mut self, _: Slot, _: Option<&u32>, _: &mut Emit) -> Result<bool, String> {
                Ok(true)
            }
        }
    };
}
tank!(Litres, 1_000, |t| t.amount += t.valve);
tank!(Millis, 1_000_000, |t| t.amount =
    t.amount + u64::from(t.valve) * 1_000 - u64::from(t.leak));

const V1: &str = "tank.1";
const V2: &str = "tank.2";
const V3: &str = "tank.3";
fn first() -> Domain<Litres> {
    let model = Litres {
        amount: 5,
        valve: 0,
    };
    Domain::new(7, 60, model).unwrap()
}
/// What a server built for the new rules would start from.
fn second() -> Domain<Millis> {
    let model = Millis {
        leak: 3,
        amount: 5_000,
        valve: 0,
    };
    Domain::new(7, 60, model).unwrap()
}
fn plan(tick: i64) -> Plan<'static, Millis> {
    Plan {
        from: V1,
        to: V2,
        tick,
        initial: second(),
    }
}
fn convert(old: &Domain<Litres>) -> Result<Millis> {
    Ok(Millis {
        leak: 3,
        amount: u64::from(old.model.amount) * 1_000,
        valve: old.model.valve,
    })
}
fn order(id: &str, op: Op<u32>) -> Order<u32> {
    Order {
        id: id.into(),
        slot: SLOT,
        epoch: 1,
        config: 1,
        lease: "grip".into(),
        expires_us: 100_000_000,
        op,
    }
}
fn send(id: &str, op: Op<u32>) -> Input<u32, u32> {
    Input::Command(Request {
        session: Session {
            actor: 1,
            id: "a".into(),
        },
        issue: "grip".into(),
        rtt_us: 0,
        order: order(id, op),
    })
}
/// Nine ticks: a held control, an open valve and three litres a tick.
async fn seed(db: &PgPool, key: &Key) -> Result<Journal<Litres>> {
    let mut world = Journal::acquire(db.clone(), key.clone(), V1, first()).await?;
    world.commit(&[send("claim", Op::Claim)]).await?;
    world.commit(&[send("open", Op::Invoke(3))]).await?;
    for _ in 0..7 {
        world.commit(&[]).await?;
    }
    assert_eq!((world.state().tick, world.state().model.amount), (9, 26));
    Ok(world)
}
/// Every stored row of one world.
async fn rows(db: &PgPool, key: &Key) -> Result<Vec<String>> {
    let mut all = Vec::new();
    for table in [
        "frontier",
        "cuts",
        "history",
        "outcomes",
        "mail",
        "deliveries",
        "consumer_offsets",
        "packed",
        "upgrades",
    ] {
        let sql = format!("SELECT t::text FROM {table} t WHERE universe=$1 ORDER BY 1");
        all.extend(
            sqlx::query_scalar::<_, String>(&sql)
                .bind(&key.universe)
                .fetch_all(db)
                .await?,
        );
    }
    Ok(all)
}

#[tokio::test]
#[ignore = "private postgres"]
async fn an_upgraded_world_continues_and_every_part_verifies() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("upgrade", "tank")?;
    let mut old = seed(&db, &key).await?;
    let last = old.state().clone();
    let done = upgrade(&db, &key, plan(9), convert).await?;
    assert_eq!((done.tick, done.at_us, done.fence), (9, last.now, 2));
    assert_eq!(done.from_digest, old.hash());

    // The writer from before the upgrade cannot commit or come back.
    let stale = old.commit(&[]).await.unwrap_err().to_string();
    assert!(stale.contains("STALE"), "{stale}");
    let closed = Journal::acquire(db.clone(), key.clone(), V1, first()).await;
    assert!(
        closed
            .err()
            .unwrap()
            .to_string()
            .contains("migration required")
    );
    let again = upgrade(&db, &key, plan(9), convert).await.unwrap_err();
    assert!(again.to_string().contains("runs under tank.2, not tank.1"));

    // The new server starts from its own tick-0 world and gets the converted one.
    let mut world = Journal::acquire(db.clone(), key.clone(), V2, second()).await?;
    let state = world.state();
    assert_eq!(
        (state.tick, state.now, state.model.amount),
        (9, last.now, 26_000)
    );
    assert_eq!(
        (&state.leases, &state.cursors),
        (&last.leases, &last.cursors)
    );
    // A retry of an old command is still answered, not run again.
    let retry = world.lookup(1, &order("open", Op::Invoke(3))).await?;
    assert_eq!(retry.unwrap().outcome, "SET");
    // The player still holds the control, and event numbers go on.
    let effects = world.commit(&[send("more", Op::Invoke(5))]).await?;
    assert_eq!(effects.receipts[0].outcome, "SET");
    assert_eq!(effects.events[0].seq, last.cursors[&1] + 1);
    for _ in 0..4 {
        world
            .commit_linked(&[], true, async |_, _, _| Ok(()))
            .await?;
    }
    assert_eq!(
        world.state().model.amount,
        26_000 + 3_000 + 4 * 5_000 - 5 * 3
    );
    assert_eq!(world.maintenance().drain("feed").await?, 3);

    let check = async || -> Result<()> {
        let before = audit::<Litres>(&db, &key, V1).await?;
        assert_eq!((before.from_tick, before.tick, before.replayed), (0, 9, 9));
        assert_eq!((before.actions, before.events), (2, 2));
        assert_eq!(before.replaced_by.as_deref(), Some(V2));
        let after = audit::<Millis>(&db, &key, V2).await?;
        assert_eq!((after.from_tick, after.tick, after.replayed), (9, 14, 5));
        assert_eq!((after.actions, after.events), (1, 1));
        Ok(())
    };
    check().await?;
    // Packing keeps the parts apart.
    assert_eq!(world.maintenance().compact().await?, 14);
    check().await?;
    let crossing: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM packed WHERE universe='upgrade' AND first_tick<=9 AND last_tick>9",
    )
    .fetch_one(&db)
    .await?;
    assert_eq!(crossing, 0);

    // Two more changes at one tick, so the middle part has no steps.
    let end = world.state().model.clone();
    for (from, to) in [(V2, V3), (V3, "tank.4")] {
        let plan = Plan {
            from,
            to,
            tick: 14,
            initial: second(),
        };
        upgrade(&db, &key, plan, |old: &Domain<Millis>| {
            Ok(old.model.clone())
        })
        .await?;
    }
    let back = Plan {
        from: "tank.4",
        to: V2,
        tick: 14,
        initial: second(),
    };
    let back = upgrade(&db, &key, back, |old: &Domain<Millis>| {
        Ok(old.model.clone())
    })
    .await;
    assert!(
        back.unwrap_err()
            .to_string()
            .contains("already ran under tank.2")
    );
    let mut world = Journal::acquire(db.clone(), key.clone(), "tank.4", second()).await?;
    assert_eq!(world.state().model, end);
    world.commit(&[]).await?;
    check().await?;
    assert_eq!(audit::<Millis>(&db, &key, V3).await?.replayed, 0);
    assert_eq!(audit::<Millis>(&db, &key, "tank.4").await?.replayed, 1);
    assert!(audit::<Millis>(&db, &key, "tank.9").await.is_err());

    // Damage on either side of an upgrade is found.
    for (change, rules) in [
        (
            "UPDATE upgrades SET state=state||'x' WHERE universe='upgrade' AND part=1",
            V2,
        ),
        (
            "UPDATE upgrades SET at_us=at_us+1 WHERE universe='upgrade' AND part=1",
            V2,
        ),
        (
            "UPDATE upgrades SET to_rules='x' WHERE universe='upgrade' AND part=2",
            "tank.4",
        ),
        (
            "DELETE FROM upgrades WHERE universe='upgrade' AND part=3",
            "tank.4",
        ),
    ] {
        let mut tx = db.begin().await?;
        let kept = rows(&db, &key).await?;
        tx.execute(change).await?;
        tx.commit().await?;
        assert!(audit::<Millis>(&db, &key, rules).await.is_err(), "{change}");
        // Put the saved row back from its text form.
        db.execute("DELETE FROM upgrades WHERE universe='upgrade'")
            .await?;
        for row in kept.iter().rev().take(3) {
            sqlx::query("INSERT INTO upgrades SELECT ($1::upgrades).*")
                .bind(row)
                .execute(&db)
                .await?;
        }
        assert_eq!(rows(&db, &key).await?, kept);
    }
    db.execute("UPDATE upgrades SET from_digest=digest WHERE universe='upgrade' AND part=1")
        .await?;
    assert!(audit::<Litres>(&db, &key, V1).await.is_err());
    Ok(())
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_failed_upgrade_leaves_the_world_unchanged() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("refused", "tank")?;
    let mut world = seed(&db, &key).await?;
    let before = rows(&db, &key).await?;
    let same = async |result: Result<Upgraded>, reason: &str| -> Result<()> {
        let error = format!("{:#}", result.expect_err(reason));
        ensure!(error.contains(reason), "expected {reason}, got {error}");
        assert_eq!(rows(&db, &key).await?, before, "{reason}");
        Ok(())
    };

    let refuse = |_: &Domain<Litres>| bail!("no density");
    same(upgrade(&db, &key, plan(9), refuse).await, "no density").await?;
    let overfull = |old: &Domain<Litres>| {
        let model = convert(old)?;
        Ok(Millis {
            amount: 1_000_001,
            ..model
        })
    };
    same(upgrade(&db, &key, plan(9), overfull).await, "overfull").await?;
    // Valid now, but not one tick later.
    let brim = |old: &Domain<Litres>| {
        let model = convert(old)?;
        Ok(Millis {
            amount: 1_000_000,
            ..model
        })
    };
    same(upgrade(&db, &key, plan(9), brim).await, "cannot advance").await?;
    let (pool, name) = (db.clone(), key.clone());
    let panicked = tokio::spawn(async move {
        let fall = |_: &Domain<Litres>| -> Result<Millis> { panic!("expected in this test") };
        upgrade(&pool, &name, plan(9), fall).await
    });
    assert!(panicked.await.unwrap_err().is_panic());
    assert_eq!(rows(&db, &key).await?, before);

    same(
        upgrade(&db, &key, plan(8), convert).await,
        "at tick 9, not 8",
    )
    .await?;
    let wrong = Plan {
        from: "tank.0",
        ..plan(9)
    };
    same(
        upgrade(&db, &key, wrong, convert).await,
        "runs under tank.1",
    )
    .await?;
    let mut late = plan(9);
    late.initial.epoch_us += 1;
    late.initial.now += 1;
    same(upgrade(&db, &key, late, convert).await, "another clock").await?;
    let nowhere = Key::new("nowhere", "tank")?;
    assert!(upgrade(&db, &nowhere, plan(9), convert).await.is_err());

    // A connection lost inside the transaction, at the first and the last write.
    db.execute(
        "CREATE FUNCTION cut_off() RETURNS trigger LANGUAGE plpgsql AS
         $$BEGIN PERFORM pg_terminate_backend(pg_backend_pid()); RETURN NEW; END$$",
    )
    .await?;
    for (event, table) in [("UPDATE", "frontier"), ("INSERT", "upgrades")] {
        db.execute(
            format!(
                "CREATE TRIGGER cut_off AFTER {event} ON {table}
                 FOR EACH ROW WHEN (NEW.universe='refused') EXECUTE FUNCTION cut_off()"
            )
            .as_str(),
        )
        .await?;
        same(
            upgrade(&db, &key, plan(9), convert).await,
            "terminating connection",
        )
        .await?;
        db.execute(format!("DROP TRIGGER cut_off ON {table}").as_str())
            .await?;
    }

    // History that does not verify is not converted.
    let damage = "UPDATE history SET effects=effects||'x' WHERE universe='refused' AND tick=4";
    db.execute(damage).await?;
    let error = upgrade(&db, &key, plan(9), convert).await.unwrap_err();
    assert!(format!("{error:#}").contains("effect mismatch at tick 4"));
    db.execute(
        "UPDATE history SET effects=substr(effects,1,length(effects)-1)
         WHERE universe='refused' AND tick=4",
    )
    .await?;
    assert_eq!(rows(&db, &key).await?, before);

    // A writer that is still running commits while the state is converted.
    let live = |old: &Domain<Litres>| {
        tokio::task::block_in_place(|| {
            tokio::runtime::Handle::current().block_on(world.commit(&[]))
        })?;
        convert(old)
    };
    let raced = upgrade(&db, &key, plan(9), live).await.unwrap_err();
    assert!(raced.to_string().contains("world changed"), "{raced}");
    world.commit(&[]).await?;
    let report = audit::<Litres>(&db, &key, V1).await?;
    assert_eq!(
        (report.tick, report.fence, report.replaced_by),
        (11, 1, None)
    );

    // After all that, the same world upgrades at its real tick.
    assert_eq!(upgrade(&db, &key, plan(11), convert).await?.tick, 11);
    let world = Journal::acquire(db.clone(), key.clone(), V2, second()).await?;
    assert_eq!(world.state().model.amount, 32_000);
    Ok(())
}
