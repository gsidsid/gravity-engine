//! Serializable commit adapter for any gravity_authority::Model.
//! Private binary records are build-pinned. Only recipient projections cross the wire.
use anyhow::{Context, Result, ensure};
use bincode::Options;
use gravity_authority::*;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use sha2::{Digest, Sha256};
use sqlx::{PgPool, Postgres, Row, Transaction};
use std::{
    collections::BTreeMap,
    hash::{BuildHasher, RandomState},
    time::{Duration, Instant},
};

mod connect;
pub use connect::{Managed, connect, migrate};
mod maintenance;
pub use maintenance::Maintenance;
mod placement;
pub use placement::{Holding, Host, Placement, placements};
mod regions;
pub use regions::{close_region, position, regions};
pub use sqlx::PgPool as Pool;
mod replay;
pub use replay::{Audit, audit};
mod upgrade;
pub use upgrade::{Plan, Upgraded, upgrade};

const MAX_RECORD: u64 = 64 * 1024 * 1024;
pub fn encode<T: Serialize + ?Sized>(value: &T) -> Result<Vec<u8>> {
    let bytes = bincode::serialize(value)?;
    ensure!(bytes.len() as u64 <= MAX_RECORD, "record too large");
    Ok(bytes)
}
pub fn decode<T: DeserializeOwned>(bytes: &[u8]) -> Result<T> {
    ensure!(bytes.len() as u64 <= MAX_RECORD, "record too large");
    Ok(bincode::DefaultOptions::new()
        .with_fixint_encoding()
        .reject_trailing_bytes()
        .with_limit(MAX_RECORD)
        .deserialize(bytes)?)
}
pub fn digest(bytes: &[u8]) -> Vec<u8> {
    Sha256::digest(bytes).to_vec()
}
fn internal<T>(result: Result<T, String>) -> Result<T> {
    result.map_err(anyhow::Error::msg)
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Key {
    pub universe: String,
    pub domain: String,
}
impl Key {
    pub fn new(universe: &str, domain: &str) -> Result<Self> {
        for name in [universe, domain] {
            ensure!(
                (1..=96).contains(&name.len())
                    && name
                        .bytes()
                        .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b'.')),
                "invalid world key"
            );
        }
        Ok(Self {
            universe: universe.into(),
            domain: domain.into(),
        })
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
struct Step {
    tick: i64,
    fence: i64,
    from: i64,
    to: i64,
    inputs: Vec<u8>,
    effects: Vec<u8>,
    digest: Vec<u8>,
}
impl Step {
    fn from_row(r: sqlx::postgres::PgRow) -> Result<Self> {
        Ok(Self {
            tick: r.try_get("tick")?,
            fence: r.try_get("fence")?,
            from: r.try_get("from_us")?,
            to: r.try_get("at_us")?,
            inputs: r.try_get("inputs")?,
            effects: r.try_get("effects")?,
            digest: r.try_get("digest")?,
        })
    }
}

#[derive(Default, Clone, Copy, Debug)]
pub struct Timing {
    pub simulation_us: u64,
    pub storage_us: u64,
    pub retries: u32,
}
/// How long after its first conflict a step may still be tried again. A server stops
/// at 500 ms of lag, so this leaves room for the step itself.
const PATIENCE: Duration = Duration::from_millis(250);
const FIRST_WAIT: Duration = Duration::from_millis(2);
const LAST_WAIT: Duration = Duration::from_millis(32);
/// How long the steps since the last checkpoint may take to compute. A restart computes
/// them again before it can go on.
const REPLAY: Duration = Duration::from_secs(1);
pub struct Journal<M> {
    pool: PgPool,
    key: Key,
    fence: i64,
    rules: String,
    current: Domain<M>,
    digest: Vec<u8>,
    /// The tick of the latest checkpoint, and how long the steps since then took.
    checkpoint: i64,
    since: Duration,
}
struct Candidate<M> {
    next: Domain<M>,
    step: Step,
    checkpoint: Option<Vec<u8>>,
    /// The checkpoint is only there because the steps before it were slow.
    extra: bool,
    since: Duration,
    effects: Effects,
    receipts: Vec<(Vec<u8>, Vec<u8>)>,
    passages: Vec<Passage>,
}
/// One row to write or to mark in `passages`.
enum Passage {
    Depart {
        id: String,
        target: String,
        cargo: Vec<u8>,
    },
    Arrive {
        id: String,
        cargo: Vec<u8>,
    },
}
impl Passage {
    /// What a step does to the table, from its inputs and the cargo they made.
    fn list<M: Model>(inputs: &[Sealed<M>], cargo: Vec<Vec<u8>>) -> Result<Vec<Self>> {
        let mut cargo = cargo.into_iter();
        let mut all = Vec::new();
        for input in inputs {
            match input {
                Input::Depart {
                    passage, target, ..
                } => all.push(Self::Depart {
                    id: passage.clone(),
                    target: target.clone(),
                    cargo: cargo.next().context("missing cargo")?,
                }),
                Input::Arrive { passage, cargo } => all.push(Self::Arrive {
                    id: passage.clone(),
                    cargo: cargo.clone(),
                }),
                _ => {}
            }
        }
        Ok(all)
    }
}
impl<M: Model> Journal<M> {
    pub fn state(&self) -> &Domain<M> {
        &self.current
    }
    pub fn fence(&self) -> i64 {
        self.fence
    }
    pub fn key(&self) -> &Key {
        &self.key
    }
    pub fn pool(&self) -> &PgPool {
        &self.pool
    }
    pub fn rules(&self) -> &str {
        &self.rules
    }
    pub fn hash(&self) -> &[u8] {
        &self.digest
    }
    pub async fn acquire(pool: PgPool, key: Key, rules: &str, initial: Domain<M>) -> Result<Self> {
        ensure!(
            initial.tick == 0 && !rules.is_empty() && rules.len() <= 256,
            "invalid initial cut"
        );
        internal(initial.validate())?;
        let state = encode(&initial)?;
        let hash = digest(&state);
        let mut tx = pool.begin().await?;
        by_key(&mut tx).await?;
        let fence: Option<i64> = sqlx::query_scalar(
            "INSERT INTO frontier VALUES($1,$2,$3,$4,1,0,$5,0,$4)
             ON CONFLICT (universe,domain) DO UPDATE SET fence=frontier.fence+1
             WHERE frontier.rules=$3 AND frontier.genesis=$4 RETURNING fence",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .bind(rules)
        .bind(&hash)
        .bind(initial.now)
        .fetch_optional(&mut *tx)
        .await?;
        let fence =
            fence.context("incompatible build, content or initial state; migration required")?;
        if fence == 1 {
            sqlx::query("INSERT INTO cuts VALUES($1,$2,0,$3,$4,$5,$6)")
                .bind(&key.universe)
                .bind(&key.domain)
                .bind(rules)
                .bind(initial.now)
                .bind(state)
                .bind(hash)
                .execute(&mut *tx)
                .await?;
        }
        tx.commit().await?;
        Self::recover(pool, key, rules, fence).await
    }
    /// Take over a domain that is already saved, at its own time.
    pub async fn resume(pool: PgPool, key: Key, rules: &str) -> Result<Self> {
        let fence: Option<i64> = sqlx::query_scalar(
            "UPDATE frontier SET fence=fence+1 WHERE universe=$1 AND domain=$2 AND rules=$3
             RETURNING fence",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .bind(rules)
        .fetch_optional(&pool)
        .await?;
        let fence = fence.context("no such domain under these rules")?;
        Self::recover(pool, key, rules, fence).await
    }
    async fn recover(pool: PgPool, key: Key, rules: &str, fence: i64) -> Result<Self> {
        let start = Instant::now();
        let (current, audit) = replay::read::<M>(&pool, &key, rules, false).await?;
        ensure!(audit.fence == fence, "writer superseded during recovery");
        Ok(Self {
            pool,
            key,
            fence,
            rules: rules.into(),
            current,
            digest: audit.digest,
            checkpoint: audit.checkpoint,
            // If this server ends soon as well, the next one doesn't compute them again.
            since: start.elapsed(),
        })
    }
    /// Passages that wait to enter this domain, the oldest first, with their cargo.
    pub async fn waiting(&self) -> Result<Vec<(String, Vec<u8>)>> {
        Ok(sqlx::query_as(
            "SELECT id,cargo FROM passages WHERE universe=$1 AND target=$2 AND entered IS NULL
             ORDER BY departed,id",
        )
        .bind(&self.key.universe)
        .bind(&self.key.domain)
        .fetch_all(&self.pool)
        .await?)
    }
    pub async fn outcome(&self, actor: Actor, id: &str) -> Result<Option<Receipt>> {
        let reply: Option<Vec<u8>> = sqlx::query_scalar(
            "SELECT reply FROM outcomes WHERE universe=$1 AND actor=$2 AND command=$3",
        )
        .bind(&self.key.universe)
        .bind(actor as i64)
        .bind(id)
        .fetch_optional(&self.pool)
        .await?;
        reply
            .map(|bytes| {
                let r: Receipt = decode(&bytes)?;
                ensure!(r.actor == actor && r.id == id, "corrupt outcome");
                Ok(r)
            })
            .transpose()
    }
    pub async fn lookup(&self, actor: Actor, order: &Order<M::Action>) -> Result<Option<Receipt>> {
        let row: Option<(Vec<u8>, Vec<u8>)> = sqlx::query_as(
            "SELECT payload,reply FROM outcomes WHERE universe=$1 AND actor=$2 AND command=$3",
        )
        .bind(&self.key.universe)
        .bind(actor as i64)
        .bind(&order.id)
        .fetch_optional(&self.pool)
        .await?;
        let Some((payload, reply)) = row else {
            return Ok(None);
        };
        let mut reply: Receipt = decode(&reply)?;
        ensure!(
            reply.actor == actor && reply.id == order.id,
            "corrupt receipt"
        );
        if payload != encode(order)? {
            reply.outcome = "ID_CONFLICT".into()
        }
        Ok(Some(reply))
    }
    /// The receipts already recorded for these commands, by actor and command ID.
    async fn recorded(&self, inputs: &[Sealed<M>]) -> Result<BTreeMap<(Actor, String), Receipt>> {
        let mut orders = BTreeMap::new();
        for input in inputs {
            if let Input::Command(c) = input {
                orders.insert((c.session.actor as i64, c.order.id.as_str()), &c.order);
            }
        }
        let (actors, ids): (Vec<i64>, Vec<&str>) = orders.keys().copied().unzip();
        let rows: Vec<(i64, String, Vec<u8>, Vec<u8>)> = sqlx::query_as(
            "SELECT o.actor,o.command,o.payload,o.reply FROM outcomes o
             JOIN unnest($2::bigint[],$3::text[]) AS w(actor,command)
             ON o.actor=w.actor AND o.command=w.command WHERE o.universe=$1",
        )
        .bind(&self.key.universe)
        .bind(actors)
        .bind(ids)
        .fetch_all(&self.pool)
        .await?;
        let mut found = BTreeMap::new();
        for (actor, id, payload, reply) in rows {
            let order = orders
                .get(&(actor, id.as_str()))
                .context("unknown outcome")?;
            let mut reply: Receipt = decode(&reply)?;
            ensure!(
                reply.actor as i64 == actor && reply.id == id,
                "corrupt receipt"
            );
            if payload != encode(*order)? {
                reply.outcome = "ID_CONFLICT".into()
            }
            found.insert((reply.actor, id), reply);
        }
        Ok(found)
    }
    /// The caller resolves retries before sealing. A racing cross-domain duplicate
    /// cannot be committed twice, even if both writers initially see no receipt.
    fn prepare(&self, inputs: &[Sealed<M>], force: bool) -> Result<Candidate<M>> {
        let start = Instant::now();
        let gravity_authority::Proposal {
            next,
            effects,
            cargo,
        } = internal(self.current.compute(inputs))?;
        let passages = Passage::list::<M>(inputs, cargo)?;
        let state = encode(&next)?;
        let hash = digest(&state);
        let since = self.since + start.elapsed();
        // The speed of a machine is no part of the history. An audit accepts any checkpoint
        // that agrees with the steps.
        let kept = force || next.tick.is_multiple_of(next.hz as u64 * 30);
        let extra = !kept && since >= REPLAY;
        let checkpoint = (kept || extra).then_some(state);
        let step = Step {
            tick: i64::try_from(next.tick)?,
            fence: self.fence,
            from: self.current.now,
            to: next.now,
            inputs: encode(inputs)?,
            effects: encode(&effects)?,
            digest: hash,
        };
        ensure!(
            step.inputs.len() + step.effects.len() + 256 <= MAX_RECORD as usize,
            "step exceeds archive bound"
        );
        let mut receipts = Vec::new();
        for (c, r) in inputs
            .iter()
            .filter_map(|i| {
                if let Input::Command(c) = i {
                    Some(c)
                } else {
                    None
                }
            })
            .zip(&effects.receipts)
        {
            ensure!(
                r.id == c.order.id && r.actor == c.session.actor,
                "invalid outcome ordering"
            );
            receipts.push((encode(&c.order)?, encode(r)?));
        }
        ensure!(
            receipts.len() == effects.receipts.len(),
            "missing sealed request"
        );
        Ok(Candidate {
            next,
            step,
            checkpoint,
            extra,
            since,
            effects,
            receipts,
            passages,
        })
    }
    /// Commit one step. A command that already has a receipt fails the whole step.
    pub async fn commit(&mut self, inputs: &[Sealed<M>]) -> Result<Effects> {
        let timing = &mut Timing::default();
        self.commit_inner(inputs, false, async |_, _, _| Ok(()), timing)
            .await
    }
    /// Commit one step of a live server. Another domain of the universe can record
    /// a command between the caller's lookup and this commit. That command is left
    /// out of the step and its recorded receipt is returned in its place, so the
    /// returned receipts still follow the order of the commands in `inputs`.
    pub async fn commit_timed(&mut self, inputs: &[Sealed<M>]) -> Result<(Effects, Timing)> {
        let mut timing = Timing::default();
        let mut known = BTreeMap::new();
        let mut rest: Option<Vec<Sealed<M>>> = None;
        loop {
            let batch = rest.as_deref().unwrap_or(inputs);
            let result = self
                .commit_inner(batch, false, async |_, _, _| Ok(()), &mut timing)
                .await;
            let mut effects = match result {
                Ok(effects) => effects,
                Err(e) if recorded_elsewhere(&e) => {
                    let lookup = Instant::now();
                    let found = self.recorded(batch).await?;
                    timing.storage_us += lookup.elapsed().as_micros() as u64;
                    timing.retries += 1;
                    // Every round removes a command, so this ends.
                    if found.is_empty() {
                        return Err(e);
                    }
                    known.extend(found);
                    let open = |i: &&Sealed<M>| match i {
                        Input::Command(c) => {
                            !known.contains_key(&(c.session.actor, c.order.id.clone()))
                        }
                        _ => true,
                    };
                    rest = Some(inputs.iter().filter(open).cloned().collect());
                    continue;
                }
                Err(e) => return Err(e),
            };
            if !known.is_empty() {
                let mut fresh = std::mem::take(&mut effects.receipts).into_iter();
                for input in inputs {
                    if let Input::Command(c) = input {
                        let old = known.get(&(c.session.actor, c.order.id.clone()));
                        let reply = old.cloned().or_else(|| fresh.next());
                        effects.receipts.push(reply.context("missing receipt")?);
                    }
                }
            }
            return Ok((effects, timing));
        }
    }
    /// Commit a world step, its receipts and an application's SQL postings in
    /// the same serializable transaction. The hook may be retried. It must
    /// never perform nontransactional work. A failed hook publishes nothing.
    /// Return every SQL error: PostgreSQL drops the whole step after one, unless the
    /// hook went back to its own savepoint. A hook that hides one fails the step here.
    /// A command that already has a receipt fails the whole step.
    pub async fn commit_linked(
        &mut self,
        inputs: &[Sealed<M>],
        checkpoint: bool,
        write: impl AsyncFn(&mut sqlx::PgConnection, &Domain<M>, &Effects) -> Result<()>,
    ) -> Result<Effects> {
        let checked = async |db: &mut sqlx::PgConnection, next: &Domain<M>, fx: &Effects| {
            write(db, next, fx).await?;
            // COMMIT reports no error for a transaction that has already failed. This
            // does, and it gives no id if the hook ended the step's transaction.
            let open: bool =
                sqlx::query_scalar("SELECT pg_current_xact_id_if_assigned() IS NOT NULL")
                    .fetch_one(db)
                    .await
                    .context("the linked write hid a database error")?;
            ensure!(open, "the linked write ended the step's transaction");
            Ok(())
        };
        self.commit_inner(inputs, checkpoint, checked, &mut Timing::default())
            .await
    }
    async fn commit_inner(
        &mut self,
        inputs: &[Sealed<M>],
        force: bool,
        write: impl AsyncFn(&mut sqlx::PgConnection, &Domain<M>, &Effects) -> Result<()>,
        timing: &mut Timing,
    ) -> Result<Effects> {
        let simulation = Instant::now();
        let candidate = self.prepare(inputs, force)?;
        timing.simulation_us += simulation.elapsed().as_micros() as u64;
        let storage = Instant::now();
        let result = self.persevere(&candidate, &write, timing).await;
        timing.storage_us += storage.elapsed().as_micros() as u64;
        result?;
        self.since = candidate.since;
        if candidate.checkpoint.is_some() {
            self.checkpoint = candidate.step.tick;
            self.since = Duration::ZERO;
        }
        self.current = candidate.next;
        self.digest = candidate.step.digest;
        Ok(candidate.effects)
    }
    /// Write one step. After a conflict with another writer of the database, wait a
    /// short random time and write it again, until `PATIENCE` is spent.
    async fn persevere(
        &self,
        c: &Candidate<M>,
        post: &impl AsyncFn(&mut sqlx::PgConnection, &Domain<M>, &Effects) -> Result<()>,
        timing: &mut Timing,
    ) -> Result<()> {
        let mut conflicted = None;
        let mut most = FIRST_WAIT;
        loop {
            let error = match self.write(c, post).await {
                Err(e) if retryable(&e) => e,
                result => return result,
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
            timing.retries += 1;
        }
    }
    async fn write(
        &self,
        c: &Candidate<M>,
        post: &impl AsyncFn(&mut sqlx::PgConnection, &Domain<M>, &Effects) -> Result<()>,
    ) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            .execute(&mut *tx)
            .await?;
        by_key(&mut tx).await?;
        self.persist(&mut tx, c).await?;
        post(&mut tx, &c.next, &c.effects).await?;
        tx.commit().await?;
        Ok(())
    }

    async fn persist(&self, tx: &mut Transaction<'_, Postgres>, c: &Candidate<M>) -> Result<()> {
        let k = &self.key;
        let s = &c.step;
        let changed=sqlx::query("UPDATE frontier SET tick=$1,at_us=$2,digest=$3,checkpoint=CASE WHEN $4 THEN $1 ELSE checkpoint END
            WHERE universe=$5 AND domain=$6 AND fence=$7 AND tick=$8 AND at_us=$9 AND digest=$10 AND rules=$11 AND at_us<$2")
            .bind(s.tick).bind(s.to).bind(&s.digest).bind(c.checkpoint.is_some())
            .bind(&k.universe).bind(&k.domain).bind(self.fence).bind(s.tick-1).bind(s.from)
            .bind(&self.digest).bind(&self.rules).execute(&mut **tx).await?;
        ensure!(changed.rows_affected() == 1, "STALE_WRITER_OR_HEAD");
        sqlx::query("INSERT INTO history VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)")
            .bind(&k.universe)
            .bind(&k.domain)
            .bind(s.tick)
            .bind(self.fence)
            .bind(s.from)
            .bind(s.to)
            .bind(&s.inputs)
            .bind(&s.effects)
            .bind(&s.digest)
            .execute(&mut **tx)
            .await?;
        // Domains of one universe share these keys. One order for every writer keeps
        // two of them from waiting for each other until PostgreSQL ends a deadlock.
        let mut rows: Vec<_> = c.effects.receipts.iter().zip(&c.receipts).collect();
        rows.sort_by_key(|(r, _)| (r.actor, &r.id));
        for (receipt, (payload, reply)) in rows {
            sqlx::query("INSERT INTO outcomes VALUES($1,$2,$3,$4,$5,$6,$7)")
                .bind(&k.universe)
                .bind(receipt.actor as i64)
                .bind(&receipt.id)
                .bind(&k.domain)
                .bind(s.tick)
                .bind(payload)
                .bind(reply)
                .execute(&mut **tx)
                .await?;
        }
        // One statement for them all. A crowd can cause thousands of events in one tick, and
        // a statement for each would take long enough to stop the server.
        let events = &c.effects.events;
        if !events.is_empty() {
            let mut actors = Vec::with_capacity(events.len());
            let mut numbers = Vec::with_capacity(events.len());
            let mut bodies = Vec::with_capacity(events.len());
            for event in events {
                actors.push(i64::from(event.actor));
                numbers.push(i64::try_from(event.seq)?);
                bodies.push(encode(event)?);
            }
            sqlx::query(
                "INSERT INTO mail SELECT $1,$2,e.actor,e.seq,$3,e.event
                FROM UNNEST($4::bigint[],$5::bigint[],$6::bytea[]) AS e(actor,seq,event)",
            )
            .bind(&k.universe)
            .bind(&k.domain)
            .bind(s.tick)
            .bind(actors)
            .bind(numbers)
            .bind(bodies)
            .execute(&mut **tx)
            .await?;
        }
        for passage in &c.passages {
            let changed = match passage {
                Passage::Depart { id, target, cargo } => {
                    sqlx::query("INSERT INTO passages VALUES($1,$2,$3,$4,$5,NULL,$6)")
                        .bind(&k.universe)
                        .bind(id)
                        .bind(&k.domain)
                        .bind(s.tick)
                        .bind(target)
                        .bind(cargo)
                }
                Passage::Arrive { id, cargo } => sqlx::query(
                    "UPDATE passages SET entered=$1 WHERE universe=$2 AND id=$3 AND target=$4
                     AND entered IS NULL AND cargo=$5",
                )
                .bind(s.tick)
                .bind(&k.universe)
                .bind(id)
                .bind(&k.domain)
                .bind(cargo),
            }
            .execute(&mut **tx)
            .await?;
            ensure!(changed.rows_affected() == 1, "PASSAGE_USED_OR_UNKNOWN");
        }
        if let Some(state) = &c.checkpoint {
            sqlx::query("DELETE FROM cuts WHERE universe=$1 AND domain=$2 AND tick=$3 AND extra")
                .bind(&k.universe)
                .bind(&k.domain)
                .bind(self.checkpoint)
                .execute(&mut **tx)
                .await?;
            sqlx::query("INSERT INTO cuts VALUES($1,$2,$3,$4,$5,$6,$7,$8)")
                .bind(&k.universe)
                .bind(&k.domain)
                .bind(s.tick)
                .bind(&self.rules)
                .bind(s.to)
                .bind(state)
                .bind(&s.digest)
                .bind(c.extra)
                .execute(&mut **tx)
                .await?;
        }
        Ok(())
    }
    pub async fn recent(&self, actor: Actor, limit: i64) -> Result<Vec<Event>> {
        ensure!((1..=1024).contains(&limit), "history read budget");
        let rows:Vec<Vec<u8>>=sqlx::query_scalar("SELECT event FROM mail WHERE universe=$1 AND domain=$2 AND actor=$3 AND seq<=$4 ORDER BY seq DESC LIMIT $5")
            .bind(&self.key.universe).bind(&self.key.domain).bind(actor as i64)
            .bind(i64::try_from(*self.current.cursors.get(&actor).unwrap_or(&0))?).bind(limit).fetch_all(&self.pool).await?;
        rows.iter()
            .rev()
            .map(|row| {
                let event: Event = decode(row)?;
                ensure!(event.actor == actor, "event recipient mismatch");
                Ok(event)
            })
            .collect()
    }
    pub fn maintenance(&self) -> Maintenance {
        Maintenance {
            pool: self.pool.clone(),
            key: self.key.clone(),
            fence: self.fence,
        }
    }
    pub async fn dispatch(&self, consumer: &str) -> Result<u64> {
        self.maintenance().dispatch(consumer).await
    }
    pub async fn pack(&self) -> Result<u64> {
        self.maintenance().pack().await
    }
}
/// Find rows by their key. PostgreSQL prefers to read a small table in full, and a
/// serializable transaction then conflicts with every other writer of that table,
/// even one in another universe. By key such conflicts are rare but still possible,
/// because worlds share index pages, so a step must also be tried again. A connection
/// keeps the plans of its foreign key checks, so every transaction here that adds rows
/// needs this.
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

/// Another writer of this universe recorded one of the commands first.
fn recorded_elsewhere(error: &anyhow::Error) -> bool {
    error
        .downcast_ref::<sqlx::Error>()
        .and_then(sqlx::Error::as_database_error)
        .is_some_and(|e| e.is_unique_violation() && e.constraint() == Some("outcomes_pkey"))
}

/// Read a consistent cut without taking the writer fence. Full mode independently
/// re-executes every sealed batch. Fast mode starts at the latest checkpoint.
pub async fn inspect<M: Model>(
    pool: &PgPool,
    key: &Key,
    rules: &str,
    full: bool,
) -> Result<(Domain<M>, Audit)> {
    replay::read(pool, key, rules, full).await
}
