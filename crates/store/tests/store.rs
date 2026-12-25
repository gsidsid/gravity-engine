use anyhow::Result;
use gravity_authority::*;
use gravity_fleet::*;
use gravity_store::*;

const E: i64 = 9_007_199_254_740_993;
const RULES: &str = "gravity.tests.v1";
fn world() -> Domain<Fleet> {
    Domain::new(E, 60, formation(E, 2, Access::SharedService).unwrap()).unwrap()
}
fn command() -> Request<Action> {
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
#[tokio::test]
#[ignore = "private postgres"]
async fn fencing_packed_history_and_corruption() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("packing", "a")?;
    let mut journal = Journal::acquire(db.clone(), key.clone(), RULES, world()).await?;
    let request = command();
    let original = journal
        .commit(&[Input::Command(request.clone())])
        .await?
        .receipts
        .remove(0);
    assert_eq!(original.outcome, "CLAIMED");
    let mut next = Journal::acquire(db.clone(), key.clone(), RULES, world()).await?;
    assert!(
        journal
            .commit(&[])
            .await
            .unwrap_err()
            .to_string()
            .contains("STALE")
    );
    assert_eq!(
        next.lookup(1, &request.order).await?,
        Some(original.clone())
    );
    assert_eq!(next.lookup(2, &request.order).await?, None);
    let mut changed = request.order.clone();
    changed.config = 5;
    assert_eq!(
        next.lookup(1, &changed).await?.unwrap().outcome,
        "ID_CONFLICT"
    );
    let prior = next.hash().to_owned();
    assert!(
        next.commit(&[Input::Command(request.clone())])
            .await
            .is_err()
    );
    assert_eq!(next.hash(), prior);
    assert!(
        Journal::acquire(db.clone(), key.clone(), "other-build", world())
            .await
            .is_err()
    );
    next.commit(&[Input::Resume]).await?;
    for _ in 2..1812 {
        next.commit(&[]).await?;
    }
    assert_eq!(next.pack().await?, 1800);
    assert_eq!(next.pack().await?, 0);
    assert_eq!(next.dispatch("recorder").await?, 3);
    assert_eq!(next.dispatch("recorder").await?, 0);
    let tail = Journal::acquire(db.clone(), key.clone(), RULES, world()).await?;
    assert_eq!(tail.hash(), next.hash());
    assert_eq!(tail.lookup(1, &request.order).await?, Some(original));
    assert_eq!(tail.recent(1, 50).await?.len(), 3);
    assert_eq!(tail.recent(2, 50).await?.len(), 0);
    let report = audit::<Fleet>(&db, &key, RULES).await?;
    assert_eq!((report.replayed, report.checkpoint), (1812, 1800));
    sqlx::query("UPDATE history SET digest='x'::bytea WHERE universe='packing' AND tick=1805")
        .execute(&db)
        .await?;
    assert!(
        audit::<Fleet>(&db, &key, RULES)
            .await
            .unwrap_err()
            .to_string()
            .contains("1805")
    );
    assert!(Journal::acquire(db, key, RULES, world()).await.is_err());
    Ok(())
}
#[tokio::test]
#[ignore = "private postgres"]
async fn cross_domain_command_ids_and_business_rejection() -> Result<()> {
    let db = connect().await?;
    let mut a = Journal::acquire(db.clone(), Key::new("retries", "a")?, RULES, world()).await?;
    let mut b = Journal::acquire(db.clone(), Key::new("retries", "b")?, RULES, world()).await?;
    let mut c = command();
    c.order.expires_us = E;
    let sealed = [Input::Command(c.clone())];
    let (a1, b1) = tokio::join!(a.commit(&sealed), b.commit(&sealed));
    assert_ne!(a1.is_ok(), b1.is_ok());
    assert_eq!(a.state().tick + b.state().tick, 1);
    let ar = a.lookup(1, &c.order).await?.unwrap();
    assert_eq!(ar.outcome, "EXPIRED");
    assert_eq!(Some(ar), b.lookup(1, &c.order).await?);
    Ok(())
}

fn ask(actor: Actor, id: &str, expires_us: i64) -> Sealed<Fleet> {
    let mut c = command();
    c.session.actor = actor;
    c.order.slot = flight_slot(actor.into());
    c.order.id = id.into();
    c.order.expires_us = expires_us;
    Input::Command(c)
}
async fn recorded(db: &sqlx::PgPool, universe: &str) -> Result<Vec<(i64, String, String)>> {
    Ok(sqlx::query_as(
        // cmin counts the statements of a transaction. The place on disk says nothing.
        "SELECT actor,command,domain FROM outcomes WHERE universe=$1
         ORDER BY tick,domain,cmin::text::bigint",
    )
    .bind(universe)
    .fetch_all(db)
    .await?)
}

/// A live server that lost the race for a command answers with the winner's receipt.
#[tokio::test]
#[ignore = "private postgres"]
async fn a_command_recorded_by_another_domain_is_answered_and_not_run() -> Result<()> {
    let db = connect().await?;
    let (ka, kb) = (Key::new("raced", "a")?, Key::new("raced", "b")?);
    let mut a = Journal::acquire(db.clone(), ka.clone(), RULES, world()).await?;
    let mut b = Journal::acquire(db.clone(), kb.clone(), RULES, world()).await?;
    let late = E + 1_000_000;
    let (first, _) = a
        .commit_timed(&[ask(1, "claim", late), ask(1, "other", late)])
        .await?;
    assert_eq!(first.receipts[0].outcome, "CLAIMED");

    // "claim" has the same bytes, "other" does not. The rest belongs to b.
    let batch = [
        ask(2, "mine", late),
        ask(1, "claim", late),
        ask(1, "other", late + 1),
        ask(2, "claim", E),
    ];
    let (fx, timing) = b.commit_timed(&batch).await?;
    let replies: Vec<_> = fx
        .receipts
        .iter()
        .map(|r| (r.actor, r.id.as_str(), r.outcome.as_str()))
        .collect();
    assert_eq!(
        replies,
        [
            (2, "mine", "CLAIMED"),
            (1, "claim", "CLAIMED"),
            (1, "other", "ID_CONFLICT"),
            (2, "claim", "EXPIRED"),
        ]
    );
    assert_eq!(fx.receipts[1], first.receipts[0]);
    assert_eq!(timing.retries, 1);
    // Ship 1 was claimed in a only, and b still advanced by one tick.
    assert_eq!(b.state().tick, 1);
    assert!(b.state().leases.values().all(|l| l.session.actor == 2));
    assert!(fx.events.iter().all(|e| e.actor == 2));

    // A batch of nothing but old commands is still a tick.
    let (fx, _) = b.commit_timed(&batch[1..2]).await?;
    assert_eq!(fx.receipts, first.receipts[..1]);
    assert_eq!(b.state().tick, 2);
    assert!(b.commit(&batch[1..2]).await.is_err());
    assert_eq!(b.state().tick, 2);
    assert_eq!(recorded(&db, "raced").await?.len(), 4);
    for (key, live) in [(ka, &a), (kb, &b)] {
        let report = audit::<Fleet>(&db, &key, RULES).await?;
        assert_eq!(report.replayed, live.state().tick);
        assert_eq!(report.digest, live.hash());
    }
    Ok(())
}

/// Two servers that record the same commands in opposite order must not wait for
/// each other. PostgreSQL ends such a deadlock only after a second.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn two_domains_racing_for_many_commands_both_advance() -> Result<()> {
    const ROUNDS: u64 = 60;
    let db = connect().await?;
    let (ka, kb) = (Key::new("crossed", "a")?, Key::new("crossed", "b")?);
    let mut a = Journal::acquire(db.clone(), ka.clone(), RULES, world()).await?;
    let mut b = Journal::acquire(db.clone(), kb.clone(), RULES, world()).await?;
    let mut lost = 0;
    for round in 0..ROUNDS {
        let batch: Vec<_> = (0..24)
            .map(|n| ask(1 + n % 2, &format!("r{round:02}.{:02}", 23 - n), E))
            .collect();
        let back: Vec<_> = batch.iter().rev().cloned().collect();
        let (ra, rb) = tokio::join!(a.commit_timed(&batch), b.commit_timed(&back));
        let ((ra, ta), (mut rb, tb)) = (ra?, rb?);
        rb.receipts.reverse();
        assert_eq!(ra.receipts, rb.receipts, "round {round}");
        assert_eq!(ra.receipts.len(), batch.len());
        lost += ta.retries + tb.retries;
    }
    println!("{lost} retries in {ROUNDS} rounds");
    assert!(lost > 0, "the servers never raced");
    assert_eq!((a.state().tick, b.state().tick), (ROUNDS, ROUNDS));
    let rows = recorded(&db, "crossed").await?;
    assert_eq!(rows.len() as u64, ROUNDS * 24);
    // Rows come in the order their transaction wrote them, so also took their locks.
    for step in rows.chunk_by(|x, y| x.1[..3] == y.1[..3] && x.2 == y.2) {
        assert!(step.is_sorted(), "{step:?}");
    }
    for key in [ka, kb] {
        assert_eq!(audit::<Fleet>(&db, &key, RULES).await?.replayed, ROUNDS);
    }
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn concurrent_archive_chunks_interruption_and_stale_jobs() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("archiving", "bounded")?;
    let initial = Domain::new(E, 1, formation(E, 2, Access::Isolated).unwrap()).unwrap();
    let mut writer = Journal::acquire(db.clone(), key.clone(), RULES, initial.clone()).await?;
    for _ in 0..92 {
        writer.commit(&[]).await?;
    }
    let task = writer.maintenance();
    let prefix = task.pack_chunk(1024).await?;
    assert!((1..30).contains(&prefix));
    assert_eq!(audit::<Fleet>(&db, &key, RULES).await?.replayed, 92);
    // A blocked archive may be cancelled while the live head advances.
    let mut blocker = db.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(hashtext('archiving'),hashtext('bounded'))")
        .execute(&mut *blocker)
        .await?;
    let other = task.clone();
    let pending = tokio::spawn(async move { other.compact().await });
    tokio::time::sleep(std::time::Duration::from_millis(40)).await;
    assert!(!pending.is_finished());
    for _ in 0..10 {
        writer.commit(&[]).await?;
    }
    assert_eq!(writer.state().tick, 102);
    pending.abort();
    assert!(pending.await.unwrap_err().is_cancelled());
    blocker.rollback().await?;
    let recovered = Journal::acquire(db.clone(), key.clone(), RULES, initial).await?;
    assert_eq!(writer.hash(), recovered.hash());
    assert!(task.pack().await.is_err());
    assert!(task.dispatch("recorder").await.is_err());
    let current = recovered.maintenance();
    let (a, b) = tokio::join!(current.compact(), current.compact());
    assert_eq!(a? + b? + prefix, 90);
    assert_eq!(audit::<Fleet>(&db, &key, RULES).await?.replayed, 102);
    let counts: (i64, i64) =
        sqlx::query_as("SELECT count(*), count(state) FROM cuts WHERE universe='archiving'")
            .fetch_one(&db)
            .await?;
    assert_eq!(counts, (4, 3));
    sqlx::query("UPDATE packed SET records='x'::bytea WHERE universe='archiving' AND first_tick=1")
        .execute(&db)
        .await?;
    assert!(
        audit::<Fleet>(&db, &key, RULES)
            .await
            .unwrap_err()
            .to_string()
            .contains("corrupt packed")
    );
    Ok(())
}

#[tokio::test]
#[ignore = "private postgres"]
async fn external_posting_is_atomic_with_step_and_forced_snapshot() -> Result<()> {
    let db = connect().await?;
    let key = Key::new("linked", "atomic")?;
    let mut w = Journal::acquire(db.clone(), key.clone(), RULES, world()).await?;
    sqlx::query("CREATE TABLE linked_probe (tick bigint PRIMARY KEY, outcome text)")
        .execute(&db)
        .await?;
    let req = command();
    let input = Input::Command(req.clone());
    let failed = w
        .commit_linked(std::slice::from_ref(&input), true, async |db, view, fx| {
            sqlx::query("INSERT INTO linked_probe VALUES($1,$2)")
                .bind(view.tick as i64)
                .bind(&fx.receipts[0].outcome)
                .execute(db)
                .await?;
            anyhow::bail!("business posting fault")
        })
        .await;
    assert!(failed.is_err());
    assert!(w.lookup(1, &req.order).await?.is_none());
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM linked_probe")
        .fetch_one(&db)
        .await?;
    assert_eq!((w.state().tick, count), (0, 0));
    w.commit(&[input]).await?;
    for _ in 0..5 {
        w.commit_linked(&[], true, async |db, d, _| {
            sqlx::query("INSERT INTO linked_probe VALUES($1,'ok')")
                .bind(d.tick as i64)
                .execute(db)
                .await?;
            Ok(())
        })
        .await?;
    }
    assert_eq!(w.maintenance().compact().await?, 6);
    let result = audit::<Fleet>(&db, &key, RULES).await?;
    assert_eq!((result.replayed, result.checkpoint), (6, 6));
    // An operator cut between cadence boundaries is independently checked.
    sqlx::query("UPDATE cuts SET at_us=at_us+1 WHERE universe='linked' AND tick=3")
        .execute(&db)
        .await?;
    assert!(
        audit::<Fleet>(&db, &key, RULES)
            .await
            .unwrap_err()
            .to_string()
            .contains("checkpoint disagrees at tick 3")
    );
    Ok(())
}

/// A crowd can cause thousands of events in one tick. This one needs no commands, because
/// a test above depends on how few rows the outcomes table has.
#[tokio::test]
#[ignore = "private postgres"]
async fn every_event_of_a_crowded_tick_is_stored() -> Result<()> {
    use gravity_flight::{Burn, Plan, Power, Vector};
    let mut fleet = formation(E, 128, Access::SharedService).unwrap();
    for ship in fleet.ships.values_mut() {
        for n in 0..4 {
            let burn = |i: i64| Burn {
                id: format!("b{i}"),
                start_us: E + 20_000 + 2 * (16 * n + i),
                duration_us: 1,
                reserve_mg: 0,
                power: Power {
                    axis: Vector::x(),
                    throttle_ppm: 1,
                },
            };
            let plan = Plan {
                id: format!("p{n}"),
                legs: (0..16).map(burn).collect(),
            };
            ship.vehicle.arm(plan, E + 1).unwrap();
        }
    }
    let start = Domain::new(E, 60, fleet).unwrap();
    let db = connect().await?;
    let key = Key::new("crowd", "main")?;
    let mut journal = Journal::acquire(db.clone(), key.clone(), RULES, start.clone()).await?;
    assert!(journal.commit(&[]).await?.events.is_empty());
    let caused = journal.commit(&[]).await?.events;
    assert_eq!(caused.len(), 128 * 64 * 2);
    let rows: Vec<(i64, i64, i64, Vec<u8>)> =
        sqlx::query_as("SELECT actor,seq,tick,event FROM mail WHERE universe=$1 AND domain=$2")
            .bind("crowd")
            .bind("main")
            .fetch_all(&db)
            .await?;
    assert_eq!(rows.len(), caused.len());
    let stored: std::collections::BTreeSet<_> = rows.into_iter().collect();
    let expected = caused
        .iter()
        .map(|e| (e.actor.into(), e.seq as i64, 2, encode(e).unwrap()))
        .collect();
    assert_eq!(stored, expected);
    assert_eq!(audit::<Fleet>(&db, &key, RULES).await?.events, 16_384);
    // A server that opens the world again replays the crowded tick.
    let again = Journal::acquire(db, key, RULES, start).await?;
    assert_eq!(again.hash(), journal.hash());
    Ok(())
}
