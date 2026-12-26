//! Move a stopped world to new rules at a declared tick. See docs/world-upgrades.md.
//! Nothing here runs when a server starts.
use super::*;

/// What the operator declares before an upgrade.
pub struct Plan<'a, M> {
    /// The rules the world runs under now.
    pub from: &'a str,
    /// The new rules. The world must never have used them.
    pub to: &'a str,
    /// The world's last committed tick.
    pub tick: i64,
    /// The tick-0 world that a server under the new rules passes to
    /// [`Journal::acquire`]. It identifies the content and is not played.
    pub initial: Domain<M>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Upgraded {
    pub tick: i64,
    pub at_us: i64,
    pub fence: i64,
    pub from_digest: Vec<u8>,
    pub digest: Vec<u8>,
}

/// Replay the whole history under the old rules, convert the last state, then
/// record the change in one transaction. Any error leaves the world as it was.
///
/// `convert` returns only the new model. The clock, controls held by players and
/// event numbers carry over unchanged. It must check what the new rules conserve.
pub async fn upgrade<Old: Model, New: Model>(
    pool: &PgPool,
    key: &Key,
    plan: Plan<'_, New>,
    convert: impl FnOnce(&Domain<Old>) -> Result<New>,
) -> Result<Upgraded> {
    let Plan {
        from,
        to,
        tick,
        initial,
    } = plan;
    ensure!(
        !to.is_empty() && to.len() <= 256 && to != from,
        "invalid new rules"
    );
    let head: Option<(String, i64, Vec<u8>)> =
        sqlx::query_as("SELECT rules,tick,genesis FROM frontier WHERE universe=$1 AND domain=$2")
            .bind(&key.universe)
            .bind(&key.domain)
            .fetch_optional(pool)
            .await?;
    let (rules, at, from_genesis) = head.context("no such world")?;
    ensure!(rules == from, "this world runs under {rules}, not {from}");
    ensure!(
        at == tick,
        "this world is at tick {at}, not {tick}. Stop its server and declare the last tick"
    );
    let reused: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM upgrades WHERE universe=$1 AND domain=$2 AND from_rules=$3)",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(to)
    .fetch_one(pool)
    .await?;
    ensure!(!reused, "this world already ran under {to}");
    // Custody keeps its own copy of the rules and starting state, and would no
    // longer open this world. It can only register a world that is not saved yet.
    let installed: bool = sqlx::query_scalar("SELECT to_regclass('custody.domains') IS NOT NULL")
        .fetch_one(pool)
        .await?;
    if installed {
        let pinned: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM custody.domains WHERE universe=$1 AND domain=$2)",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .fetch_one(pool)
        .await?;
        ensure!(!pinned, "a world that uses custody cannot be upgraded");
    }

    let (old, audit) = replay::read::<Old>(pool, key, from, true)
        .await
        .context("the history does not verify under the old rules")?;
    ensure!(audit.tick == tick, "the world changed during the upgrade");
    ensure!(
        initial.tick == 0 && initial.epoch_us == old.epoch_us && initial.hz == old.hz,
        "the new initial world has another clock"
    );
    internal(initial.validate()).context("invalid new initial world")?;
    let model = convert(&old).context("the converter refused this world")?;
    let new = Domain {
        epoch_us: old.epoch_us,
        hz: old.hz,
        tick: old.tick,
        now: old.now,
        model,
        leases: old.leases.clone(),
        cursors: old.cursors.clone(),
    };
    internal(new.validate()).context("the converted world is invalid")?;
    let state = encode(&new)?;
    let reread: Domain<New> = decode(&state).context("the converted world cannot be read back")?;
    ensure!(
        encode(&reread)? == state,
        "the converted world changes when it is read back"
    );
    // A state can be valid and still unable to continue.
    internal(reread.propose(&[])).context("the converted world cannot advance")?;
    let hash = digest(&state);

    let mut tx = pool.begin().await?;
    // Raising the fence stops a writer that was idle at this tick.
    let fence: Option<i64> = sqlx::query_scalar(
        "UPDATE frontier SET rules=$3,genesis=$4,digest=$5,checkpoint=tick,fence=fence+1
         WHERE universe=$1 AND domain=$2 AND rules=$6 AND tick=$7 AND digest=$8 AND fence=$9
         RETURNING fence",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(to)
    .bind(digest(&encode(&initial)?))
    .bind(&hash)
    .bind(from)
    .bind(tick)
    .bind(&audit.digest)
    .bind(audit.fence)
    .fetch_optional(&mut *tx)
    .await?;
    let fence = fence.context("the world changed during the upgrade. Stop its server first")?;
    // End the old part with a checkpoint, so later packing cannot cross it. One that is
    // there already stays from now on.
    sqlx::query(
        "INSERT INTO cuts VALUES($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (universe,domain,tick) DO UPDATE SET extra=false",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(tick)
    .bind(from)
    .bind(old.now)
    .bind(encode(&old)?)
    .bind(&audit.digest)
    .execute(&mut *tx)
    .await?;
    sqlx::query("DELETE FROM cuts WHERE universe=$1 AND domain=$2 AND extra")
        .bind(&key.universe)
        .bind(&key.domain)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO upgrades SELECT $1,$2,count(*)+1,$3,$4,$5,$6,$7,$8,$9,$10,$11
         FROM upgrades WHERE universe=$1 AND domain=$2",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(tick)
    .bind(old.now)
    .bind(from)
    .bind(from_genesis)
    .bind(&audit.digest)
    .bind(audit.fence)
    .bind(to)
    .bind(state)
    .bind(&hash)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Upgraded {
        tick,
        at_us: old.now,
        fence,
        from_digest: audit.digest,
        digest: hash,
    })
}
