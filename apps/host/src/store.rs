//! A fenced, serializable, single-writer PostgreSQL journal.
use crate::relay::{Actor, Input, Order, Policy, Relay, Reply};
use anyhow::{Context, Result, ensure};
use sqlx::{
    PgPool, Postgres, Row, Transaction,
    postgres::{PgConnectOptions, PgPoolOptions},
    types::Json,
};
use std::{
    hash::{BuildHasher, RandomState},
    path::Path,
    time::{Duration, Instant},
};
const RULES: &str = concat!("relay.v1/clock60/schema1/host-", env!("CARGO_PKG_VERSION"));

/// How long after its first conflict a step may still be tried again.
const PATIENCE: Duration = Duration::from_millis(250);
const FIRST_WAIT: Duration = Duration::from_millis(2);
const LAST_WAIT: Duration = Duration::from_millis(32);

pub async fn connect() -> Result<PgPool> {
    let path = std::env::var("GRAVITY_PG_DIR").context("use apps/host/disposable.sh")?;
    ensure!(
        path.starts_with("/tmp/gravity.")
            && !path[13..].contains('/')
            && Path::new(&path).join(".s.PGSQL.5432").exists(),
        "requires private local PostgreSQL socket"
    );
    let opts = PgConnectOptions::new()
        .socket(path)
        .username("gravity")
        .database("postgres")
        .port(5432);
    let pool = PgPoolOptions::new()
        .max_connections(4)
        .connect_with(opts)
        .await?;
    let settings: (String, String) =
        sqlx::query_as("SELECT current_setting('synchronous_commit'), current_setting('fsync')")
            .fetch_one(&pool)
            .await?;
    ensure!(
        settings == ("on".into(), "on".into()),
        "durable PostgreSQL commits required"
    );
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("migrations");
    sqlx::migrate::Migrator::new(dir).await?.run(&pool).await?;
    Ok(pool)
}

pub struct Store {
    pub pool: PgPool,
    pub world: String,
    pub fence: i64,
    current: Relay,
}
impl Store {
    pub fn state(&self) -> &Relay {
        &self.current
    }
    pub async fn acquire(pool: PgPool, seed: u64, policy: Policy) -> Result<Self> {
        let world = seed.to_string();
        let initial = Relay::new(seed, policy);
        let mut tx = pool.begin().await?;
        by_key(&mut tx).await?;
        sqlx::query("INSERT INTO heads(world,at_us,rules) VALUES($1,$2,$3) ON CONFLICT DO NOTHING")
            .bind(&world)
            .bind(initial.at_us)
            .bind(RULES)
            .execute(&mut *tx)
            .await?;
        let (fence,tick,at,cut,rules):(i64,i64,i64,i64,String)=sqlx::query_as(
            "UPDATE heads SET fence=fence+1 WHERE world=$1 RETURNING fence,tick,at_us,snapshot_tick,rules")
            .bind(&world).fetch_one(&mut *tx).await?;
        ensure!(rules == RULES, "unsupported replay version");
        if tick == 0 {
            sqlx::query("INSERT INTO snapshots VALUES($1,0,$2) ON CONFLICT DO NOTHING")
                .bind(&world)
                .bind(Json(&initial))
                .execute(&mut *tx)
                .await?;
        }
        let Json(mut current): Json<Relay> =
            sqlx::query_scalar("SELECT state FROM snapshots WHERE world=$1 AND tick=$2")
                .bind(&world)
                .bind(cut)
                .fetch_one(&mut *tx)
                .await?;
        current.valid()?;
        ensure!(
            current.seed == initial.seed && current.policy == policy && current.tick == cut as u64,
            "incompatible snapshot"
        );
        // Fence the old writer before replay. Any failed replay leaves publication stopped.
        tx.commit().await?;
        if cut > 0 {
            let Json(saved): Json<Relay> =
                sqlx::query_scalar("SELECT state FROM journal WHERE world=$1 AND tick=$2")
                    .bind(&world)
                    .bind(cut)
                    .fetch_one(&pool)
                    .await?;
            ensure!(current == saved, "checkpoint mismatch at {cut}");
        } else {
            ensure!(current == initial, "initial state mismatch");
        }
        let rows = sqlx::query(
            "SELECT * FROM journal WHERE world=$1 AND tick>$2 AND tick<=$3 ORDER BY tick",
        )
        .bind(&world)
        .bind(cut)
        .bind(tick)
        .fetch_all(&pool)
        .await?;
        for row in rows {
            let seq: i64 = row.try_get("tick")?;
            let Json(inputs): Json<Vec<Input>> = row.try_get("inputs")?;
            let Json(replies): Json<Vec<Reply>> = row.try_get("replies")?;
            let Json(saved): Json<Relay> = row.try_get("state")?;
            let (next, actual) = current.advance(&inputs)?;
            ensure!(
                next.tick == seq as u64
                    && row.try_get::<&str, _>("rules")? == RULES
                    && row.try_get::<i64, _>("from_us")? == current.at_us
                    && row.try_get::<i64, _>("to_us")? == next.at_us
                    && actual == replies
                    && next == saved,
                "replay diverged at tick {seq}"
            );
            current = next;
        }
        ensure!(
            current.at_us == at && current.tick == tick as u64,
            "incomplete journal"
        );
        Ok(Self {
            pool,
            world,
            fence,
            current,
        })
    }
    pub async fn lookup(&self, actor: Actor, order: &Order) -> Result<Option<Reply>> {
        let row: Option<(Json<Order>, Json<Reply>)> = sqlx::query_as(
            "SELECT payload,reply FROM receipts WHERE world=$1 AND actor=$2 AND command_id=$3",
        )
        .bind(&self.world)
        .bind(actor.name())
        .bind(&order.id)
        .fetch_optional(&self.pool)
        .await?;
        Ok(row.map(|(Json(old), Json(reply))| {
            if old == *order {
                reply
            } else {
                Reply {
                    id: order.id.clone(),
                    at_us: reply.at_us,
                    outcome: "ID_CONFLICT".into(),
                }
            }
        }))
    }
    /// Save one step. After a conflict with another writer of the database, wait a
    /// short random time and save it again, until `PATIENCE` is spent.
    pub async fn commit(&mut self, inputs: &[Input]) -> Result<Vec<Reply>> {
        let (next, replies) = self.current.advance(inputs)?;
        let mut conflicted = None;
        let mut most = FIRST_WAIT;
        loop {
            let error = match self.attempt(inputs, &next, &replies).await {
                Ok(()) => break,
                Err(e) if retryable(&e) => e,
                Err(e) => return Err(e),
            };
            let since = conflicted.get_or_insert_with(Instant::now);
            // Half fixed and half random, so that two writers do not stay in step.
            let share = RandomState::new().hash_one(0) as u32 as f64 / f64::from(u32::MAX);
            let wait = most.mul_f64(0.5 + 0.5 * share);
            if since.elapsed() + wait >= PATIENCE {
                return Err(error);
            }
            tokio::time::sleep(wait).await;
            most = (most * 2).min(LAST_WAIT);
        }
        self.current = next;
        Ok(replies)
    }
    async fn attempt(&self, inputs: &[Input], next: &Relay, replies: &[Reply]) -> Result<()> {
        let current = &self.current;
        let tick = i64::try_from(next.tick)?;
        let checkpoint = tick % 1800 == 0;
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            .execute(&mut *tx)
            .await?;
        by_key(&mut tx).await?;
        let changed=sqlx::query(
            "UPDATE heads SET tick=$1,at_us=$2,snapshot_tick=CASE WHEN $3 THEN $1 ELSE snapshot_tick END
            WHERE world=$4 AND fence=$5 AND tick=$6 AND at_us=$7 AND rules=$8 AND at_us<$2")
            .bind(tick).bind(next.at_us).bind(checkpoint).bind(&self.world).bind(self.fence)
            .bind(tick-1).bind(current.at_us).bind(RULES).execute(&mut *tx).await?;
        ensure!(changed.rows_affected() == 1, "STALE_WRITER_OR_HEAD");
        sqlx::query("INSERT INTO journal VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)")
            .bind(&self.world)
            .bind(tick)
            .bind(tick - 1)
            .bind(current.at_us)
            .bind(next.at_us)
            .bind(self.fence)
            .bind(RULES)
            .bind(Json(inputs))
            .bind(Json(replies))
            .bind(Json(next))
            .execute(&mut *tx)
            .await?;
        for ((actor, order), reply) in inputs
            .iter()
            .filter_map(|i| match i {
                Input::Act { session, order, .. } => Some((session.actor, order)),
                _ => None,
            })
            .zip(replies)
        {
            sqlx::query("INSERT INTO receipts VALUES($1,$2,$3,$4,$5,$6)")
                .bind(&self.world)
                .bind(actor.name())
                .bind(&order.id)
                .bind(tick)
                .bind(Json(order))
                .bind(Json(reply))
                .execute(&mut *tx)
                .await?;
        }
        for fact in next.facts.iter().filter(|f| f.id.0 > current.latest()) {
            sqlx::query("INSERT INTO outbox VALUES($1,$2,$3,$4)")
                .bind(&self.world)
                .bind(i64::try_from(fact.id.0)?)
                .bind(tick)
                .bind(Json(fact))
                .execute(&mut *tx)
                .await?;
        }
        if checkpoint {
            sqlx::query("INSERT INTO snapshots VALUES($1,$2,$3)")
                .bind(&self.world)
                .bind(tick)
                .bind(Json(next))
                .execute(&mut *tx)
                .await?;
        }
        tx.commit().await?;
        Ok(())
    }
    /// The recorder is a durable subscriber. Receipt and effect are one insert.
    pub async fn dispatch(&self, consumer: &str) -> Result<u64> {
        let r = sqlx::query(
            "INSERT INTO recorder SELECT o.world,$2,o.event_id,o.fact FROM outbox o
             WHERE o.world=$1 AND NOT EXISTS(SELECT 1 FROM recorder r
               WHERE (r.world,r.consumer,r.event_id)=(o.world,$2,o.event_id))
             ORDER BY o.event_id LIMIT 128 ON CONFLICT DO NOTHING",
        )
        .bind(&self.world)
        .bind(consumer)
        .execute(&self.pool)
        .await?;
        Ok(r.rows_affected())
    }
}
/// Find rows by their key. PostgreSQL prefers to read a small table in full, and a
/// serializable transaction then conflicts with every other world of the database. By
/// key such conflicts are rare but still possible, because worlds share index pages. A
/// connection keeps the plans of its foreign key checks, so `acquire` needs this too.
async fn by_key(tx: &mut Transaction<'_, Postgres>) -> Result<()> {
    sqlx::query("SET LOCAL enable_seqscan=off")
        .execute(&mut **tx)
        .await?;
    Ok(())
}
fn retryable(error: &anyhow::Error) -> bool {
    error
        .downcast_ref::<sqlx::Error>()
        .and_then(sqlx::Error::as_database_error)
        .and_then(|e| e.code())
        .is_some_and(|c| c == "40001" || c == "40P01")
}
