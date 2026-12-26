use super::projection::{Index, Scope};
use super::*;
use anyhow::{Context, Result, bail, ensure};
use gravity_authority::{Effects, Input, Receipt, Request, Sealed, Session};
use gravity_store::Journal;
use sqlx::{PgConnection, PgPool, Row};

const MIGRATION: &str = include_str!("../migrations/0001_custody.sql");

/// Keep the optional schema independent of the host SQLx migrator.
pub async fn install(pool: &PgPool) -> Result<()> {
    let mut tx = pool.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(33065124)")
        .execute(&mut *tx)
        .await?;
    let installed: bool =
        sqlx::query_scalar("SELECT to_regclass('custody.installation') IS NOT NULL")
            .fetch_one(&mut *tx)
            .await?;
    let hash = digest(MIGRATION.as_bytes());
    if !installed {
        sqlx::raw_sql(MIGRATION).execute(&mut *tx).await?;
        sqlx::query("INSERT INTO custody.installation VALUES($1,$2)")
            .bind(VERSION as i32)
            .bind(hash)
            .execute(&mut *tx)
            .await?;
    } else {
        let versions: Vec<(i32, Vec<u8>)> = sqlx::query_as("SELECT * FROM custody.installation")
            .fetch_all(&mut *tx)
            .await?;
        ensure!(
            versions == [(VERSION as i32, hash)],
            "unsupported custody schema"
        );
    }
    tx.commit().await?;
    Ok(())
}

fn sim<T>(r: Sim<T>) -> Result<T> {
    r.map_err(anyhow::Error::msg)
}

/// Idempotent, exclusive genesis registration before taking the writer fence.
/// An interrupted bootstrap only reserves the declared IDs. Reopening requires
/// byte-identical initial evidence and the same rule version.
async fn register(pool: &PgPool, key: &Key, initial: &Domain<District>) -> Result<()> {
    sim(initial.validate())?;
    let w = &initial.model;
    ensure!(
        key.domain == w.name
            && initial.tick == 0
            && w.epoch_us == initial.epoch_us
            && w.hz == initial.hz
            && w.tick == 0
            && w.chain == vec![0; 32]
            && initial.leases.is_empty()
            && initial.cursors.is_empty()
            && w.books
                .values()
                .all(|b| b.serial() == 0 && b.claims().is_empty()),
        "invalid initial district"
    );
    let genesis = digest(&encode(initial)?);
    let mut index = Index::default();
    index.live(w, None)?;
    let mut tx = pool.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(33065125,hashtext($1))")
        .bind(&key.universe)
        .execute(&mut *tx)
        .await?;
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM gravity.frontier WHERE universe=$1 AND domain=$2)",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .fetch_one(&mut *tx)
    .await?;
    let prior: Option<(bool, bool)> = sqlx::query_as(
        "SELECT (rules,frame,mu,epoch_us,hz,genesis)=($3,$4,$5,$6,$7,$8),opened
            FROM custody.domains WHERE universe=$1 AND domain=$2",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(RULES)
    .bind(&w.frame)
    .bind(w.physical.reference.mu)
    .bind(w.epoch_us)
    .bind(w.hz as i32)
    .bind(&genesis)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some((compatible, opened)) = prior {
        ensure!(
            compatible && (!opened || exists),
            "incompatible genesis or missing frontier"
        );
    } else {
        ensure!(!exists, "domain already belongs to a different composition");
        sqlx::query("INSERT INTO custody.domains VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false)")
            .bind(&key.universe)
            .bind(&key.domain)
            .bind(RULES)
            .bind(&w.frame)
            .bind(w.physical.reference.mu)
            .bind(w.epoch_us)
            .bind(w.hz as i32)
            .bind(genesis)
            .bind(&w.chain)
            .execute(&mut *tx)
            .await?;
        index.insert(&mut tx, &key.universe).await?;
    }
    tx.commit().await?;
    Ok(())
}

async fn append_entry(
    conn: &mut PgConnection,
    key: &Key,
    tick: i64,
    ordinal: i32,
    e: &Entry,
) -> Result<()> {
    sqlx::query("INSERT INTO custody.operations VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)")
        .bind(&key.universe)
        .bind(e.site.0 as i64)
        .bind(i64::try_from(e.serial)?)
        .bind(&key.domain)
        .bind(tick)
        .bind(ordinal)
        .bind(e.at_us)
        .bind(i64::from(e.cause.actor))
        .bind(&e.cause.command)
        .bind(i64::try_from(e.lots)?)
        .execute(&mut *conn)
        .await?;
    for (i, p) in e.postings.iter().enumerate() {
        sqlx::query("INSERT INTO custody.postings VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)")
            .bind(&key.universe)
            .bind(e.site.0 as i64)
            .bind(i64::try_from(e.serial)?)
            .bind(i as i32)
            .bind(i64::from(p.unit))
            .bind(i64::try_from(p.amount)?)
            .bind(p.debit.account.0 as i64)
            .bind(p.credit.site.0 as i64)
            .bind(p.credit.account.0 as i64)
            .execute(&mut *conn)
            .await?;
    }
    Ok(())
}
async fn notify_out(conn: &mut PgConnection, key: &Key, d: &Disposition) -> Result<()> {
    if let Disposition::Waiting { notice: n, .. } = d {
        sqlx::query("INSERT INTO custody.outbox VALUES ($1,$2,$3,$4,$5,$6,false)")
            .bind(&key.universe)
            .bind(&n.id)
            .bind(i64::try_from(n.revision)?)
            .bind(&n.destination)
            .bind(n.next_us)
            .bind(encode(n)?)
            .execute(&mut *conn)
            .await?;
    }
    Ok(())
}
async fn append_departure(
    conn: &mut PgConnection,
    key: &Key,
    t: &Ticket,
    anchor: &[u8],
    d: &Disposition,
) -> Result<()> {
    let profile: Option<(String, f64, i32, i64)> = sqlx::query_as(
        "SELECT frame,mu,hz,epoch_us FROM custody.domains
        WHERE universe=$1 AND domain=$2 AND rules=$3 AND opened",
    )
    .bind(&key.universe)
    .bind(&t.destination)
    .bind(RULES)
    .fetch_optional(&mut *conn)
    .await?;
    ensure!(
        profile.is_some_and(|(frame, mu, hz, epoch)| t.compatible(&frame, mu, hz as u32, epoch)),
        "INCOMPATIBLE_DESTINATION"
    );
    sqlx::query(
        "INSERT INTO custody.tickets VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8,$7,$9,$10,$11,false)",
    )
    .bind(&key.universe)
    .bind(&t.id)
    .bind(&key.domain)
    .bind(&t.destination)
    .bind(t.root as i64)
    .bind(t.version as i32)
    .bind(t.departed_us)
    .bind(t.maturity_us)
    .bind(anchor)
    .bind(digest(anchor))
    .bind(encode(d)?)
    .execute(&mut *conn)
    .await?;
    notify_out(conn, key, d).await
}
struct Delivery<'a> {
    prior: &'a Notice,
    ticket: &'a Ticket,
    anchor: &'a [u8],
    disposition: &'a Disposition,
}
async fn append_transition(
    conn: &mut PgConnection,
    key: &Key,
    tick: i64,
    ordinal: i32,
    delivery: Delivery<'_>,
) -> Result<()> {
    let Delivery {
        prior: p,
        ticket: t,
        anchor,
        disposition: d,
    } = delivery;
    let reply = encode(d)?;
    let row=sqlx::query("UPDATE custody.tickets SET revision=revision+1,anchor_us=$7,anchor=$8,digest=$9,disposition=$10,terminal=$11
        WHERE universe=$1 AND id=$2 AND destination=$3 AND version=$4 AND revision=$5 AND digest=$6
        AND NOT terminal AND anchor_us<$7 AND root=$12 AND source=$13 AND departed_us=$14 AND maturity_us=$15")
        .bind(&key.universe).bind(&t.id).bind(&key.domain).bind(VERSION as i32).bind(i64::try_from(p.revision)?).bind(&p.digest)
        .bind(t.anchor.now).bind(anchor).bind(digest(anchor)).bind(&reply).bind(d.terminal()).bind(t.root as i64).bind(&t.source)
        .bind(t.departed_us).bind(t.maturity_us).execute(&mut *conn).await?;
    ensure!(row.rows_affected() == 1, "STALE_TICKET");
    let row = sqlx::query(
        "UPDATE custody.outbox SET consumed=true WHERE universe=$1 AND ticket=$2 AND revision=$3
        AND NOT consumed AND destination=$4 AND notice=$5 AND next_us=$6",
    )
    .bind(&key.universe)
    .bind(&t.id)
    .bind(i64::try_from(p.revision)?)
    .bind(&key.domain)
    .bind(encode(p)?)
    .bind(p.next_us)
    .execute(&mut *conn)
    .await?;
    ensure!(row.rows_affected() == 1, "STALE_NOTICE");
    sqlx::query("INSERT INTO custody.inbox VALUES ($1,$2,$3,$4,$5,$6,$7)")
        .bind(&key.universe)
        .bind(&t.id)
        .bind(i64::try_from(p.revision)?)
        .bind(&key.domain)
        .bind(tick)
        .bind(ordinal)
        .bind(reply)
        .execute(&mut *conn)
        .await?;
    notify_out(conn, key, d).await
}

async fn write(
    conn: &mut PgConnection,
    key: &Key,
    prior: &[u8],
    index: &Index,
    state: &Domain<District>,
) -> Result<()> {
    let w = &state.model;
    if w.changes.is_empty() {
        ensure!(w.chain == prior, "unlinked state change");
        return Ok(());
    }
    let tick = i64::try_from(state.tick)?;
    for (i, stage) in w.changes.iter().enumerate() {
        let ordinal = i as i32;
        sqlx::query("INSERT INTO custody.changes VALUES ($1,$2,$3,$4,$5,$6)")
            .bind(&key.universe)
            .bind(&key.domain)
            .bind(tick)
            .bind(ordinal)
            .bind(&stage.payload)
            .bind(&stage.chain)
            .execute(&mut *conn)
            .await?;
        match &stage.change {
            Change::Stock(e) => append_entry(conn, key, tick, ordinal, e).await?,
            Change::Departure(ticket) => {
                let (anchor, d) = stage
                    .transfer
                    .as_ref()
                    .context("missing departure evidence")?;
                append_departure(conn, key, ticket, anchor, d).await?;
            }
            Change::Transition {
                prior,
                ticket,
                disposition,
                ..
            } => {
                let (anchor, _) = stage
                    .transfer
                    .as_ref()
                    .context("missing arrival evidence")?;
                append_transition(
                    conn,
                    key,
                    tick,
                    ordinal,
                    Delivery {
                        prior,
                        ticket,
                        anchor,
                        disposition,
                    },
                )
                .await?;
            }
        }
    }
    projection::project(conn, key, index, w).await?;
    let row=sqlx::query("UPDATE custody.domains SET chain=$4 WHERE universe=$1 AND domain=$2 AND chain=$3 AND opened")
        .bind(&key.universe).bind(&key.domain).bind(prior).bind(&w.chain).execute(&mut *conn).await?;
    ensure!(row.rows_affected() == 1, "divergent custody chain");
    Ok(())
}

/// Only notices are delivered between writers. The destination loads the
/// trusted anchor locally and authenticates its previous version in the commit.
pub async fn pending(pool: &PgPool, key: &Key, limit: u32) -> Result<Vec<Notice>> {
    ensure!((1..=1024).contains(&limit), "notice budget");
    let rows: Vec<Vec<u8>> = sqlx::query_scalar(
        "SELECT notice FROM custody.outbox WHERE universe=$1 AND destination=$2
        AND NOT consumed ORDER BY next_us,ticket LIMIT $3",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .bind(i64::from(limit))
    .fetch_all(pool)
    .await?;
    rows.iter().map(|row| decode(row)).collect()
}
pub async fn disposition(pool: &PgPool, universe: &str, id: &str) -> Result<Option<Disposition>> {
    let row: Option<Vec<u8>> =
        sqlx::query_scalar("SELECT disposition FROM custody.tickets WHERE universe=$1 AND id=$2")
            .bind(universe)
            .bind(id)
            .fetch_optional(pool)
            .await?;
    row.map(|b| decode(&b)).transpose()
}

pub struct Writer {
    journal: Journal<District>,
}
impl Writer {
    pub async fn acquire(pool: PgPool, key: Key, initial: Domain<District>) -> Result<Self> {
        install(&pool).await?;
        register(&pool, &key, &initial).await?;
        let journal = Journal::acquire(pool.clone(), key.clone(), RULES, initial).await?;
        let mut tx = pool.begin().await?;
        let mut index = Index::default();
        index.live(&journal.state().model, None)?;
        let row=sqlx::query("SELECT 1 FROM gravity.frontier WHERE universe=$1 AND domain=$2 AND fence=$3 AND digest=$4 FOR UPDATE")
            .bind(&key.universe).bind(&key.domain).bind(journal.fence()).bind(journal.hash()).fetch_optional(&mut *tx).await?;
        ensure!(row.is_some(), "stale recovery");
        index
            .compare(&mut tx, &key.universe, Scope::District(&key.domain))
            .await?;
        let row = sqlx::query(
            "UPDATE custody.domains SET opened=true WHERE universe=$1 AND domain=$2 AND chain=$3",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        .bind(&journal.state().model.chain)
        .execute(&mut *tx)
        .await?;
        ensure!(row.rows_affected() == 1, "custody chain mismatch");
        tx.commit().await?;
        Ok(Self { journal })
    }
    pub fn state(&self) -> &Domain<District> {
        self.journal.state()
    }
    pub fn key(&self) -> &Key {
        self.journal.key()
    }
    pub fn fence(&self) -> i64 {
        self.journal.fence()
    }
    pub fn hash(&self) -> &[u8] {
        self.journal.hash()
    }
    pub fn maintenance(&self) -> gravity_store::Maintenance {
        self.journal.maintenance()
    }
    pub async fn lookup(&self, actor: Actor, order: &Order<Action>) -> Result<Option<Receipt>> {
        ensure!(actor > 0, "reserved actor");
        self.journal.lookup(actor, order).await
    }
    pub async fn recent(&self, actor: Actor, limit: i64) -> Result<Vec<Event>> {
        ensure!(actor > 0, "reserved actor");
        self.journal.recent(actor, limit).await
    }
    pub async fn pending(&self, limit: u32) -> Result<Vec<Notice>> {
        pending(self.journal.pool(), self.key(), limit).await
    }

    async fn sealed(
        &mut self,
        inputs: &[Sealed<District>],
        incoming: Option<&Ticket>,
    ) -> Result<Effects> {
        let k = self.key().clone();
        let mut index = Index::default();
        index.live(&self.state().model, None)?;
        if let Some(t) = incoming {
            index.ticket(t, false)?;
        }
        let prior = self.state().model.chain.clone();
        let barrier=incoming.is_some() || inputs.iter().any(|i|matches!(i,Input::Command(c) if matches!(c.order.op,Op::Invoke(Action::Depart{..}))));
        self.journal
            .commit_linked(inputs, barrier, async |conn, state, _| {
                write(conn, &k, &prior, &index, state).await
            })
            .await
    }

    /// Host-only entry point. Actor/session bindings come from authentication.
    /// Retried commands are answered before testing today's epoch or lease.
    /// Duplicate-only submissions do not move time. An empty batch is a tick.
    pub async fn commit(&mut self, inputs: &[Sealed<District>]) -> Result<Effects> {
        ensure!(
            inputs.len() <= gravity_authority::MAX_INPUTS,
            "input budget"
        );
        for input in inputs {
            match input {
                Input::Command(c) => ensure!(
                    c.session.actor > 0
                        && checked_name(&c.order.id)
                        && !matches!(c.order.op, Op::Invoke(Action::Gate(_))),
                    "invalid external command"
                ),
                Input::Sample(s) => ensure!(s.session.actor > 0, "reserved actor"),
                Input::Leave(s) => ensure!(s.actor > 0, "reserved actor"),
                Input::Resume => ensure!(inputs.len() == 1, "exclusive resume required"),
                Input::Hold { .. } => bail!("a single writer cannot pause a multi-domain clock"),
                Input::Depart { .. } | Input::Arrive { .. } => {
                    bail!("tickets move assemblies here")
                }
            }
        }
        enum Answer {
            Stored(Receipt),
            Pending(usize, bool),
        }
        for attempt in 0..3 {
            let mut seen = BTreeMap::new();
            let mut sealed = vec![];
            let mut answers = vec![];
            for input in inputs {
                if let Input::Command(c) = input {
                    let actor = c.session.actor;
                    let key = (actor, &c.order.id);
                    if let Some(&(index, previous)) = seen.get(&key) {
                        answers.push(Answer::Pending(index, previous != &c.order));
                        continue;
                    }
                    if let Some(old) = self.journal.lookup(actor, &c.order).await? {
                        answers.push(Answer::Stored(old));
                        continue;
                    }
                    let ordinal = seen.len();
                    seen.insert(key, (ordinal, &c.order));
                    answers.push(Answer::Pending(ordinal, false));
                }
                sealed.push(input.clone());
            }
            let mut effects = if sealed.is_empty() && !inputs.is_empty() {
                Effects::default()
            } else {
                match self.sealed(&sealed, None).await {
                    Err(e)
                        if attempt < 2
                            && e.downcast_ref::<sqlx::Error>()
                                .and_then(sqlx::Error::as_database_error)
                                .and_then(|e| e.constraint())
                                == Some("outcomes_pkey") =>
                    {
                        continue;
                    }
                    value => value?,
                }
            };
            let receipts = std::mem::take(&mut effects.receipts);
            for answer in answers {
                let r = match answer {
                    Answer::Stored(r) => r,
                    Answer::Pending(i, conflict) => {
                        let mut r = receipts.get(i).context("missing receipt")?.clone();
                        if conflict {
                            r.outcome = "ID_CONFLICT".into();
                        }
                        r
                    }
                };
                effects.receipts.push(r);
            }
            return Ok(effects);
        }
        bail!("command contention budget")
    }

    /// Advance committed ticks without introducing new input into a historical gap.
    pub async fn catch_up(&mut self, through_tick: u64) -> Result<()> {
        ensure!(
            through_tick
                .checked_sub(self.state().tick)
                .is_some_and(|n| n <= 4096),
            "catch-up horizon"
        );
        while self.state().tick < through_tick {
            self.commit(&[]).await?;
        }
        Ok(())
    }

    /// A delayed or immature delivery advances only the exclusive transit anchor
    /// and emits another notice. Old notices resolve from the committed inbox.
    pub async fn notify(&mut self, n: &Notice, admit: bool) -> Result<Disposition> {
        ensure!(
            n.version == VERSION && n.destination == self.key().domain,
            "INCOMPATIBLE_NOTICE"
        );
        let row=sqlx::query("SELECT o.notice,i.reply,t.anchor,t.digest,t.disposition,t.terminal,t.version,t.revision,t.anchor_us
            FROM custody.outbox o JOIN custody.tickets t ON t.universe=o.universe AND t.id=o.ticket
            LEFT JOIN custody.inbox i ON i.universe=o.universe AND i.ticket=o.ticket AND i.revision=o.revision
            WHERE o.universe=$1 AND o.ticket=$2 AND o.revision=$3 AND o.destination=$4")
            .bind(&self.key().universe).bind(&n.id).bind(i64::try_from(n.revision)?).bind(&n.destination)
            .fetch_optional(self.journal.pool()).await?.context("UNKNOWN_NOTICE")?;
        ensure!(
            row.try_get::<Vec<u8>, _>("notice")? == encode(n)?
                && row.try_get::<i32, _>("version")? == VERSION as i32,
            "INCOMPATIBLE_NOTICE"
        );
        if let Some(previous) = row.try_get::<Option<Vec<u8>>, _>("reply")? {
            if row.try_get::<bool, _>("terminal")? {
                return decode(row.try_get::<&[u8], _>("disposition")?);
            }
            return decode(&previous);
        }
        let anchor: Vec<u8> = row.try_get("anchor")?;
        ensure!(
            digest(&anchor) == n.digest
                && row.try_get::<Vec<u8>, _>("digest")? == n.digest
                && row.try_get::<i64, _>("revision")? == i64::try_from(n.revision)?
                && !row.try_get::<bool, _>("terminal")?,
            "STALE_TICKET"
        );
        let ticket: Ticket = decode(&anchor)?;
        sim(ticket.validate())?;
        ensure!(
            sim(ticket.notice())? == *n
                && ticket.anchor.now == row.try_get::<i64, _>("anchor_us")?,
            "ticket mismatch"
        );
        ensure!(
            self.state().tick >= ticket.anchor.tick,
            "DESTINATION_BEHIND"
        );
        let input = Input::Command(Request {
            session: Session {
                actor: 0,
                id: "transit".into(),
            },
            issue: String::new(),
            rtt_us: 0,
            order: Order {
                id: format!("gate.{}.{}", n.id, n.revision),
                slot: Slot::default(),
                epoch: 1,
                config: 1,
                lease: String::new(),
                expires_us: i64::MAX,
                op: Op::Invoke(Action::Gate(Decision { anchor, admit })),
            },
        });
        self.sealed(&[input], Some(&ticket)).await?;
        let stage = self
            .state()
            .model
            .changes
            .last()
            .context("missing disposition")?;
        match &stage.change {
            Change::Transition { disposition, .. } => Ok(disposition.clone()),
            _ => bail!("missing ticket transition"),
        }
    }
}
