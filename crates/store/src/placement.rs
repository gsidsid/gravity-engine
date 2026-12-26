//! Which machine runs which domain. One row per domain names the machine and a deadline
//! that it renews. After the deadline another machine continues from the last commit.
//!
//! The deadline only decides when somebody else may try. What keeps two writers apart is
//! the fence: a takeover raises it in the same transaction that changes the row, so the
//! old writer cannot commit again, however late it wakes up.
use super::*;
use std::{
    sync::{Arc, Mutex, PoisonError},
    time::Instant,
};

/// How long a takeover waits for a step that the old writer is just committing.
const LOCK_WAIT: &str = "SET LOCAL lock_timeout='250ms'";

/// This process as one of the machines that share a database.
#[derive(Clone)]
pub struct Host {
    pool: PgPool,
    /// The caller's connections, which may think for as long as a replay takes.
    reads: PgPool,
    machine: String,
    term: Duration,
}
/// The right to run one domain until a deadline. Clones share the deadline, so one task
/// can renew it while the writer looks at it.
#[derive(Clone)]
pub struct Holding {
    host: Host,
    key: Key,
    fence: i64,
    until: Arc<Mutex<Instant>>,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Placement {
    pub domain: String,
    /// The machine that runs the domain, or the last one that did.
    pub machine: String,
    pub fence: i64,
    /// Whether its deadline is still ahead.
    pub held: bool,
}

impl Host {
    /// `machine` is the name under which others reach this one. `term` is how long a
    /// domain stays without a writer, at most, after its machine is gone.
    ///
    /// The host opens its own connections to the database of `pool`. PostgreSQL ends one
    /// that leaves a transaction open for a whole term. Otherwise a machine that stops in
    /// the middle of a commit, without closing its connection, would keep the row of the
    /// domain locked and nobody could take over.
    pub async fn new(pool: &PgPool, machine: &str, term: Duration) -> Result<Self> {
        ensure!(
            (1..=255).contains(&machine.len()) && machine.bytes().all(|c| c.is_ascii_graphic()),
            "invalid machine name"
        );
        ensure!(
            (Duration::from_millis(200)..=Duration::from_secs(60)).contains(&term),
            "invalid term"
        );
        let idle = term.as_millis().to_string();
        let options = pool.connect_options().as_ref().clone();
        let limited = pool
            .options()
            .clone()
            .connect_with(options.options([("idle_in_transaction_session_timeout", idle)]))
            .await?;
        Ok(Self {
            pool: limited,
            reads: pool.clone(),
            machine: machine.into(),
            term,
        })
    }
    /// The connections for everything that this host writes.
    pub fn pool(&self) -> &PgPool {
        &self.pool
    }
    /// Starts a new region on this machine. No other machine can see it before it is held.
    pub async fn region<M: Model>(
        &self,
        key: Key,
        rules: &str,
        initial: Domain<M>,
    ) -> Result<(Journal<M>, Holding)> {
        let journal = Journal::acquire(self.pool.clone(), key, rules, initial).await?;
        let asked = Instant::now();
        let mut tx = self.pool.begin().await?;
        by_key(&mut tx).await?;
        sqlx::query("INSERT INTO regions VALUES($1,$2)")
            .bind(&journal.key.universe)
            .bind(&journal.key.domain)
            .execute(&mut *tx)
            .await?;
        let placed = self.place(&mut tx, &journal.key, journal.fence).await?;
        ensure!(placed, "this region already has a machine");
        tx.commit().await?;
        let holding = self.holding(journal.key.clone(), journal.fence, asked);
        Ok((journal, holding))
    }
    /// The domains that no machine runs, those without one for the longest time first.
    /// Domains under other rules are left out, because this build cannot run them.
    ///
    /// A domain appears here once it has had a machine. Ask for the first one of a universe
    /// by its name, and also for a region that [`Journal::region`] started.
    pub async fn free(&self, universe: &str, rules: &str) -> Result<Vec<String>> {
        Ok(sqlx::query_scalar(
            "SELECT p.domain FROM placements p JOIN frontier f USING(universe,domain)
             WHERE p.universe=$1 AND f.rules=$2
             AND (p.until IS NULL OR p.until<=clock_timestamp())
             AND NOT EXISTS (SELECT 1 FROM regions r
                 WHERE r.universe=p.universe AND r.domain=p.domain AND r.closed)
             ORDER BY p.until NULLS FIRST,p.domain",
        )
        .bind(universe)
        .bind(rules)
        .fetch_all(&self.pool)
        .await?)
    }
    /// Takes over a saved domain at its last commit, unless a machine holds it or it is
    /// closed. `None` also means that its old writer is still in a transaction. Ask again.
    ///
    /// A replay that takes longer than a term keeps the domain.
    pub async fn claim<M: Model>(
        &self,
        key: Key,
        rules: &str,
    ) -> Result<Option<(Journal<M>, Holding)>> {
        let Some(holding) = self.take(&key, rules).await? else {
            return Ok(None);
        };
        // On a thread of its own, because a long replay would stop the timer of a renewal.
        let (pool, rules, fence) = (self.reads.clone(), rules.to_owned(), holding.fence);
        let rt = tokio::runtime::Handle::current();
        let replay = tokio::task::spawn_blocking(move || {
            rt.block_on(Journal::recover(pool, key, &rules, fence))
        });
        // After an error the deadline runs out by itself. Letting go here would make all
        // machines try a broken domain again and again without a pause.
        let mut journal = tokio::select! {
            journal = replay => journal.context("the replay ended")??,
            () = holding.keep() => anyhow::bail!("the domain was lost during its replay"),
        };
        journal.pool = self.pool.clone();
        Ok(Some((journal, holding)))
    }
    async fn take(&self, key: &Key, rules: &str) -> Result<Option<Holding>> {
        // Look first without a lock, so that asking never disturbs a live writer.
        if !available(&self.pool, key).await? {
            return Ok(None);
        }
        let asked = Instant::now();
        let mut tx = self.pool.begin().await?;
        by_key(&mut tx).await?;
        sqlx::query(LOCK_WAIT).execute(&mut *tx).await?;
        // Machines that want the same domain queue here. Each statement sees what was
        // committed before it began, so the next one in the queue sees the new holder.
        let found: Result<Option<i64>, _> = sqlx::query_scalar(
            "SELECT fence FROM frontier WHERE universe=$1 AND domain=$2 AND rules=$3 FOR UPDATE",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .bind(rules)
        .fetch_optional(&mut *tx)
        .await;
        let fence = match found {
            Err(e) if is_locked(&e) => return Ok(None),
            found => found?.context("no such domain under these rules")? + 1,
        };
        // The holder can also renew at the last moment. Then its row wins.
        if !available(&mut *tx, key).await? || !self.place(&mut tx, key, fence).await? {
            return Ok(None);
        }
        sqlx::query("UPDATE frontier SET fence=$3 WHERE universe=$1 AND domain=$2")
            .bind(&key.universe)
            .bind(&key.domain)
            .bind(fence)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(Some(self.holding(key.clone(), fence, asked)))
    }
    /// Writes this machine into the row, unless another one still holds it.
    async fn place(
        &self,
        tx: &mut Transaction<'_, Postgres>,
        key: &Key,
        fence: i64,
    ) -> Result<bool> {
        let placed = sqlx::query(
            "INSERT INTO placements AS p
             VALUES($1,$2,$3,$4,clock_timestamp()+make_interval(secs=>$5))
             ON CONFLICT (universe,domain) DO UPDATE
             SET machine=excluded.machine,fence=excluded.fence,until=excluded.until
             WHERE p.until IS NULL OR p.until<=clock_timestamp()",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .bind(&self.machine)
        .bind(fence)
        .bind(self.term.as_secs_f64())
        .execute(&mut **tx)
        .await;
        match placed {
            Err(e) if is_locked(&e) => Ok(false),
            placed => Ok(placed?.rows_affected() == 1),
        }
    }
    fn holding(&self, key: Key, fence: i64, asked: Instant) -> Holding {
        Holding {
            host: self.clone(),
            key,
            fence,
            until: Arc::new(Mutex::new(asked + self.term)),
        }
    }
}

impl Holding {
    pub fn key(&self) -> &Key {
        &self.key
    }
    pub fn fence(&self) -> i64 {
        self.fence
    }
    /// The time left on this machine's clock. It started when the last renewal was sent,
    /// so it ends before the deadline in the database. At zero, stop answering pilots:
    /// another machine may run the domain already.
    pub fn left(&self) -> Duration {
        self.lock().saturating_duration_since(Instant::now())
    }
    /// Moves the deadline to one term from now, also after it has passed if nobody took
    /// over. `false` means that the domain has another writer and this one must end.
    pub async fn renew(&self) -> Result<bool> {
        let asked = Instant::now();
        let renewed = sqlx::query(
            "UPDATE placements SET until=clock_timestamp()+make_interval(secs=>$4)
             WHERE universe=$1 AND domain=$2 AND fence=$3 AND until IS NOT NULL
             AND EXISTS (SELECT 1 FROM frontier WHERE universe=$1 AND domain=$2 AND fence=$3)",
        )
        .bind(&self.key.universe)
        .bind(&self.key.domain)
        .bind(self.fence)
        .bind(self.host.term.as_secs_f64())
        .execute(&self.host.pool)
        .await?
        .rows_affected()
            == 1;
        *self.lock() = if renewed {
            asked + self.host.term
        } else {
            asked
        };
        Ok(renewed)
    }
    /// Renews in time until the domain is lost, then returns. While the database does not
    /// answer, it asks again until the deadline.
    pub async fn keep(&self) {
        let pause = self.host.term / 3;
        loop {
            tokio::time::sleep(pause).await;
            match tokio::time::timeout(pause, self.renew()).await {
                Ok(Ok(true)) => {}
                Ok(Ok(false)) => return,
                _ if self.left().is_zero() => return,
                _ => {}
            }
        }
    }
    /// Lets another machine take over at once. End the writer first. To close a region,
    /// call [`close_region`] before this.
    pub async fn release(self) -> Result<()> {
        sqlx::query(
            "UPDATE placements SET until=NULL WHERE universe=$1 AND domain=$2 AND fence=$3",
        )
        .bind(&self.key.universe)
        .bind(&self.key.domain)
        .bind(self.fence)
        .execute(&self.host.pool)
        .await?;
        *self.lock() = Instant::now();
        Ok(())
    }
    fn lock(&self) -> std::sync::MutexGuard<'_, Instant> {
        self.until.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Every domain of this universe that has had a machine and is not closed.
pub async fn placements(pool: &PgPool, universe: &str) -> Result<Vec<Placement>> {
    let rows: Vec<(String, String, i64, bool)> = sqlx::query_as(
        "SELECT domain,machine,fence,COALESCE(until>clock_timestamp(),false) FROM placements p
         WHERE universe=$1 AND NOT EXISTS (SELECT 1 FROM regions r
             WHERE r.universe=p.universe AND r.domain=p.domain AND r.closed)
         ORDER BY domain",
    )
    .bind(universe)
    .fetch_all(pool)
    .await?;
    let place = |(domain, machine, fence, held)| Placement {
        domain,
        machine,
        fence,
        held,
    };
    Ok(rows.into_iter().map(place).collect())
}

async fn available(db: impl sqlx::PgExecutor<'_>, key: &Key) -> Result<bool> {
    Ok(sqlx::query_scalar(
        "SELECT NOT EXISTS (SELECT 1 FROM placements
             WHERE universe=$1 AND domain=$2 AND until>clock_timestamp())
         AND NOT EXISTS (SELECT 1 FROM regions WHERE universe=$1 AND domain=$2 AND closed)",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .fetch_one(db)
    .await?)
}
fn is_locked(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .and_then(|e| e.code())
        .is_some_and(|c| c == "55P03")
}
