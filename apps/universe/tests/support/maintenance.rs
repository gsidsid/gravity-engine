use super::*;
use gravity_fleet::Access;
use gravity_store::{Journal, Key};
use std::io::Write;

/// Block only this domain's compactor. The live writer must cross tick 1800
/// and continue publishing even while a checkpoint cannot be archived.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn service_interruption_cannot_skip_a_batch() -> Result<()> {
    let name = "archive_pressure";
    let pool = gravity_store::connect().await?;
    let mut j = Journal::acquire(
        pool.clone(),
        Key::new(name, DOMAIN)?,
        RULES,
        build_world(2, Access::SharedService)?,
    )
    .await?;
    for _ in 0..1790 {
        j.commit(&[]).await?;
    }
    drop(j);
    let mut lock = Command::new("psql")
        .args(["-XqAt", "-v", "ON_ERROR_STOP=1"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let mut input = lock.stdin.take().unwrap();
    writeln!(
        input,
        "BEGIN; SELECT pg_advisory_xact_lock(hashtext('archive_pressure'),hashtext('main'));"
    )?;
    writeln!(input, "\\echo HELD")?;
    let mut lines = BufReader::new(lock.stdout.take().unwrap()).lines();
    let held = lines.any(|l| l.is_ok_and(|s| s == "HELD"));
    ensure!(held, "missing maintenance lock");
    let host = Host::start(name, false, "fleet")?;
    let mut c = host.pilot(name, 1, 0).await?;
    let receipt = claim(&mut c, "before-loss").await?;
    ensure!(!receipt.is_empty(), "lease missing");
    tokio::time::timeout(Duration::from_millis(1300), c.until(EPOCH + 30_400_000)).await??;
    let tick = c.replica.tick;
    ensure!(tick >= 1824, "writer blocked at checkpoint");
    drop(host);
    drop(c);
    drop(input);
    ensure!(lock.wait()?.success(), "advisory lock process");
    let next = Host::start(name, false, "fleet")?;
    ensure!(next.head >= tick, "resume lost a published cut");
    let mut c = next.pilot(name, 1, 0).await?;
    let query = c
        .request(Body::Lookup(wire::ReceiptQuery {
            id: "before-loss".into(),
        }))
        .await?;
    ensure!(
        query.outcome == "CLAIMED" && c.replica.windows.is_empty(),
        "lost receipt or leaked lease"
    );
    for _ in 0..6 {
        c.update().await?;
    }
    let report = next.verify(name)?;
    assert_eq!(report["checkpoint"], 1800);
    assert_eq!(report["actions"], 1);
    assert_eq!(report["replayed"], report["tick"]);
    let count=Command::new("psql").args(["-XAt","-c","SELECT sum(last_tick-first_tick+1) FROM gravity.packed WHERE universe='archive_pressure'"]).output()?;
    ensure!(
        count.status.success() && String::from_utf8(count.stdout)?.trim() == "1800",
        "archive not recovered"
    );
    println!(
        "{}",
        json!({"case":"archive_pressure","tick_while_blocked":tick,"audit":report})
    );
    Ok(())
}
