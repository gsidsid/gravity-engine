//! Full reconciliation. Read a database cut, rerun each actual domain tape,
//! require the same head, then verify every linked projection and ticket chain.
//! There is no writer handle on this path.
use super::projection::{Index, Scope, StockKey, count_postings};
use super::*;
use anyhow::{Context, Result, ensure};
use sqlx::{PgConnection, PgPool, Row};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct Report {
    pub domains: u64,
    pub replayed: u64,
    pub receipts: u64,
    pub events: u64,
    pub changes: u64,
    pub operations: u64,
    pub postings: u64,
    pub members: u64,
    pub balances: u64,
    pub active_claims: u64,
    pub expired_claims: u64,
    pub terminals: u64,
    pub notices: u64,
    pub consumed: u64,
    pub waiting: u64,
    pub installed: u64,
    pub retired: u64,
    pub fuel_endowment_mg: u128,
    pub fuel_spent_mg: u128,
    pub electrical_endowment_mj: u128,
    pub electrical_spent_mj: u128,
    pub departure_cost_mj: u128,
}
struct Link {
    digest: Vec<u8>,
    at: i64,
    prior: Option<Notice>,
    result: Disposition,
    identity: Vec<u8>,
}
#[derive(Default)]
struct Ledger {
    report: Report,
    initial: Index,
    actual: Index,
    expected_fuel: u128,
    expected_charge: u128,
    postings: BTreeMap<StockKey, i128>,
    serials: BTreeMap<u64, (u64, u64)>,
    routes: BTreeMap<String, BTreeMap<u64, Link>>,
}

fn sim<T>(value: Sim<T>) -> Result<T> {
    value.map_err(anyhow::Error::msg)
}
impl Ledger {
    fn carrier(&mut self, book: &Book, ship: &Ship, rig: &Rig, def: &Hardware) {
        let r = &mut self.report;
        for claim in book.claims().values() {
            if claim.status.active() {
                r.active_claims += 1;
            } else {
                r.terminals += 1;
            }
            if claim.status == Status::Expired {
                r.expired_claims += 1;
            }
        }
        self.serials.entry(book.site().0).or_default().0 = book.serial();
        r.fuel_spent_mg += u128::from(ship.vehicle.spent_mg());
        r.fuel_endowment_mg +=
            u128::from(ship.vehicle.fuel_mg()) + u128::from(ship.vehicle.spent_mg());
        r.electrical_endowment_mj +=
            u128::from(rig.bus.ports[&def.source].units) + u128::from(rig.consumed_mj);
        r.electrical_spent_mj += u128::from(rig.consumed_mj);
    }
    fn worlds(&mut self, genesis: &District, current: &District) -> Result<()> {
        self.initial.live(genesis, None)?;
        self.actual.live(current, None)?;
        self.expected_fuel += u128::from(genesis.physical.fleet.fuel_endowment_mg);
        for rig in genesis.physical.rigs.values() {
            let def = &genesis.physical.definitions[&rig.hardware];
            self.expected_charge += u128::from(def.bus.ports[&def.source].units);
        }
        for (&root, book) in &current.books {
            let rig = &current.physical.rigs[&root];
            self.carrier(
                book,
                &current.physical.fleet.ships[&root],
                rig,
                &current.physical.definitions[&rig.hardware],
            );
        }
        Ok(())
    }
    async fn operation(
        &mut self,
        conn: &mut PgConnection,
        key: &Key,
        tick: i64,
        ordinal: i32,
        e: &Entry,
    ) -> Result<()> {
        count_postings(&mut self.postings, e)?;
        let serial = i64::try_from(e.serial)?;
        let valid: Option<bool> = sqlx::query_scalar(
            "SELECT (domain,tick,ordinal,at_us,actor,command,lots)=($4,$5,$6,$7,$8,$9,$10)
            FROM custody.operations WHERE universe=$1 AND site=$2 AND serial=$3",
        )
        .bind(&key.universe)
        .bind(e.site.0 as i64)
        .bind(serial)
        .bind(&key.domain)
        .bind(tick)
        .bind(ordinal)
        .bind(e.at_us)
        .bind(i64::from(e.cause.actor))
        .bind(&e.cause.command)
        .bind(i64::try_from(e.lots)?)
        .fetch_optional(&mut *conn)
        .await?;
        ensure!(
            valid == Some(true),
            "operation mismatch in {} at {tick}/{ordinal}",
            key.domain
        );
        let rows=sqlx::query("SELECT * FROM custody.postings WHERE universe=$1 AND site=$2 AND serial=$3 ORDER BY leg")
            .bind(&key.universe).bind(e.site.0 as i64).bind(serial).fetch_all(&mut *conn).await?;
        ensure!(
            rows.len() == e.postings.len(),
            "missing posting at {tick}/{ordinal}"
        );
        for (i, (r, p)) in rows.iter().zip(&e.postings).enumerate() {
            ensure!(
                r.try_get::<i32, _>("leg")? == i as i32
                    && r.try_get::<i64, _>("unit")? == i64::from(p.unit)
                    && r.try_get::<i64, _>("amount")? == i64::try_from(p.amount)?
                    && r.try_get::<i64, _>("debit")? == p.debit.account.0 as i64
                    && r.try_get::<i64, _>("receiver")? == p.credit.site.0 as i64
                    && r.try_get::<i64, _>("credit")? == p.credit.account.0 as i64,
                "posting mismatch at {tick}/{ordinal}/{i}"
            );
        }
        self.report.operations += 1;
        self.report.postings += e.postings.len() as u64;
        self.serials.entry(e.site.0).or_default().1 += 1;
        Ok(())
    }

    fn remember(&mut self, t: &Ticket, prior: Option<Notice>, result: Disposition) -> Result<()> {
        sim(t.validate())?;
        let identity = digest(&encode(&(
            &t.source,
            &t.destination,
            t.root,
            t.departing_epoch,
            t.departed_us,
            t.maturity_us,
            t.spent_mj,
            t.failure,
            &t.children,
        ))?);
        let link = Link {
            digest: digest(&encode(t)?),
            at: t.anchor.now,
            prior,
            result,
            identity,
        };
        ensure!(
            self.routes
                .entry(t.id.clone())
                .or_default()
                .insert(t.revision, link)
                .is_none(),
            "duplicate transition"
        );
        Ok(())
    }
    async fn changes(
        &mut self,
        conn: &mut PgConnection,
        key: &Key,
        current: &District,
    ) -> Result<()> {
        let (mut tick, mut ordinal) = (0i64, -1i32);
        let mut hash = vec![0; 32];
        loop {
            let rows=sqlx::query("SELECT * FROM custody.changes WHERE universe=$1 AND domain=$2 AND (tick,ordinal)>($3,$4) ORDER BY tick,ordinal LIMIT 16")
                .bind(&key.universe).bind(&key.domain).bind(tick).bind(ordinal).fetch_all(&mut *conn).await?;
            if rows.is_empty() {
                break;
            }
            for row in rows {
                let at: i64 = row.try_get("tick")?;
                let i: i32 = row.try_get("ordinal")?;
                ensure!(
                    at > 0
                        && at as u64 <= current.tick
                        && i == if at == tick { ordinal + 1 } else { 0 },
                    "change ordinal mismatch at {at}/{i}"
                );
                (tick, ordinal) = (at, i);
                let bytes: &[u8] = row.try_get("payload")?;
                hash = chain(&hash, tick as u64, ordinal as usize, bytes);
                ensure!(
                    hash == row.try_get::<Vec<u8>, _>("chain")?,
                    "change mismatch in {} at {at}/{i}",
                    key.domain
                );
                match decode::<Change>(bytes)? {
                    Change::Stock(e) => self.operation(conn, key, tick, ordinal, &e).await?,
                    Change::Departure(t) => {
                        ensure!(
                            t.source == key.domain
                                && t.revision == 1
                                && t.anchor.now == t.departed_us,
                            "bad departure"
                        );
                        self.report.departure_cost_mj += u128::from(t.spent_mj);
                        self.remember(&t, None, sim(t.initial_status())?)?;
                    }
                    Change::Transition {
                        prior,
                        ticket: t,
                        disposition: d,
                        ..
                    } => {
                        ensure!(
                            prior.id == t.id
                                && prior.revision.checked_add(1) == Some(t.revision)
                                && t.destination == key.domain,
                            "bad transition"
                        );
                        let valid: Option<bool> = sqlx::query_scalar(
                            "SELECT (domain,tick,ordinal,reply)=($4,$5,$6,$7)
                            FROM custody.inbox WHERE universe=$1 AND ticket=$2 AND revision=$3",
                        )
                        .bind(&key.universe)
                        .bind(&t.id)
                        .bind(i64::try_from(prior.revision)?)
                        .bind(&key.domain)
                        .bind(tick)
                        .bind(ordinal)
                        .bind(encode(&d)?)
                        .fetch_optional(&mut *conn)
                        .await?;
                        ensure!(valid == Some(true), "inbox mismatch at {at}/{i}");
                        self.report.consumed += 1;
                        self.remember(&t, Some(prior), d)?;
                    }
                }
                self.report.changes += 1;
            }
        }
        ensure!(
            hash == current.chain,
            "custody change chain mismatch in {}",
            key.domain
        );
        Ok(())
    }

    async fn tickets(&mut self, conn: &mut PgConnection, universe: &str) -> Result<()> {
        for (id, links) in std::mem::take(&mut self.routes) {
            let mut expected = None;
            let mut at = None;
            let first = &links.first_key_value().context("empty ticket")?.1.identity;
            for (index, (&revision, link)) in links.iter().enumerate() {
                ensure!(
                    revision == index as u64 + 1
                        && first == &link.identity
                        && expected == link.prior
                        && (index == 0 || expected.is_some())
                        && at.is_none_or(|t| t < link.at),
                    "disconnected ticket {id}/{revision}"
                );
                at = Some(link.at);
                expected = match &link.result {
                    Disposition::Waiting { notice: n, .. } => {
                        ensure!(
                            n.digest == link.digest && n.revision == revision && n.id == id,
                            "ticket anchor mismatch"
                        );
                        let valid: Option<bool> = sqlx::query_scalar(
                            "SELECT (destination,next_us,notice,consumed)=($4,$5,$6,$7)
                            FROM custody.outbox WHERE universe=$1 AND ticket=$2 AND revision=$3",
                        )
                        .bind(universe)
                        .bind(&id)
                        .bind(i64::try_from(revision)?)
                        .bind(&n.destination)
                        .bind(n.next_us)
                        .bind(encode(n)?)
                        .bind(index + 1 < links.len())
                        .fetch_optional(&mut *conn)
                        .await?;
                        ensure!(valid == Some(true), "outbox mismatch for {id}/{revision}");
                        self.report.notices += 1;
                        Some(n.clone())
                    }
                    _ => None,
                };
            }
            let (&version, last) = links.last_key_value().unwrap();
            let r = sqlx::query("SELECT * FROM custody.tickets WHERE universe=$1 AND id=$2")
                .bind(universe)
                .bind(&id)
                .fetch_one(&mut *conn)
                .await?;
            let bytes: &[u8] = r.try_get("anchor")?;
            ensure!(
                digest(bytes) == last.digest
                    && r.try_get::<Vec<u8>, _>("digest")? == last.digest
                    && r.try_get::<i64, _>("revision")? == i64::try_from(version)?
                    && r.try_get::<i32, _>("version")? == VERSION as i32
                    && r.try_get::<i64, _>("anchor_us")? == last.at
                    && r.try_get::<Vec<u8>, _>("disposition")? == encode(&last.result)?
                    && r.try_get::<bool, _>("terminal")? == last.result.terminal(),
                "ticket projection mismatch for {id}"
            );
            let t: Ticket = decode(bytes)?;
            ensure!(
                r.try_get::<&str, _>("source")? == t.source
                    && r.try_get::<&str, _>("destination")? == t.destination
                    && r.try_get::<i64, _>("root")? == t.root as i64
                    && r.try_get::<i64, _>("departed_us")? == t.departed_us
                    && r.try_get::<i64, _>("maturity_us")? == t.maturity_us,
                "ticket metadata mismatch for {id}"
            );
            let retired = matches!(last.result, Disposition::Retired { .. });
            if matches!(last.result, Disposition::Installed { .. }) {
                self.report.installed += 1;
            } else {
                self.actual.ticket(&t, retired)?;
                let (ship, rig, def) = t.anchor.model.parts();
                self.carrier(&t.anchor.model.book, ship, rig, def);
                if retired {
                    self.report.retired += 1;
                } else {
                    self.report.waiting += 1;
                }
            }
        }
        Ok(())
    }
    async fn finish(mut self, conn: &mut PgConnection, universe: &str) -> Result<Report> {
        self.actual
            .compare(conn, universe, Scope::Everything)
            .await?;
        let r = &mut self.report;
        r.members = self.actual.count() as u64;
        r.balances = self.actual.stock.len() as u64;
        ensure!(
            self.initial.count() == self.actual.count()
                && self.initial.stock.keys().eq(self.actual.stock.keys()),
            "member count mismatch"
        );
        ensure!(
            r.fuel_endowment_mg == self.expected_fuel
                && r.electrical_endowment_mj == self.expected_charge,
            "unbalanced fuel or power"
        );
        ensure!(
            self.serials.values().all(|(a, b)| a == b),
            "incomplete operation sequence"
        );
        for (key, (cap, initial)) in self.initial.stock {
            let delta = self.postings.remove(&key).unwrap_or(0);
            let (max, actual) = self.actual.stock[&key];
            ensure!(
                max == cap && i128::from(initial) + delta == i128::from(actual),
                "unbalanced stock for {key:?}"
            );
        }
        ensure!(self.postings.is_empty(), "unregistered postings");
        let counts: (i64, i64, i64, i64, i64, i64) = sqlx::query_as(
            "SELECT
            (SELECT count(*) FROM custody.changes WHERE universe=$1),
            (SELECT count(*) FROM custody.operations WHERE universe=$1),
            (SELECT count(*) FROM custody.postings WHERE universe=$1),
            (SELECT count(*) FROM custody.tickets WHERE universe=$1),
            (SELECT count(*) FROM custody.outbox WHERE universe=$1),
            (SELECT count(*) FROM custody.inbox WHERE universe=$1)",
        )
        .bind(universe)
        .fetch_one(&mut *conn)
        .await?;
        ensure!(
            counts
                == (
                    r.changes as i64,
                    r.operations as i64,
                    r.postings as i64,
                    (r.waiting + r.installed + r.retired) as i64,
                    r.notices as i64,
                    r.consumed as i64
                )
                && r.notices == r.waiting + r.consumed,
            "orphaned transfer or posting"
        );
        Ok(self.report)
    }
}

/// Audit under a paused barrier. If a writer advances while its own history
/// is being read, the mismatched cut fails closed and the caller may retry.
pub async fn reconcile(pool: &PgPool, universe: &str) -> Result<Report> {
    ensure!(
        pool.options().get_max_connections() >= 2,
        "audit requires two connections"
    );
    let mut tx = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        .execute(&mut *tx)
        .await?;
    let heads = sqlx::query(
        "SELECT d.*,f.tick,f.digest,f.fence,c.state FROM custody.domains d
        LEFT JOIN gravity.frontier f USING(universe,domain)
        LEFT JOIN gravity.cuts c ON c.universe=d.universe AND c.domain=d.domain AND c.tick=0
        WHERE d.universe=$1 ORDER BY d.domain",
    )
    .bind(universe)
    .fetch_all(&mut *tx)
    .await?;
    ensure!(!heads.is_empty(), "no registered domains");
    let mut ledger = Ledger::default();
    for h in heads {
        let key = Key::new(universe, h.try_get("domain")?)?;
        ensure!(
            h.try_get::<bool, _>("opened")? && h.try_get::<&str, _>("rules")? == RULES,
            "incomplete registration"
        );
        let bytes: &[u8] = h.try_get("state")?;
        ensure!(
            digest(bytes) == h.try_get::<Vec<u8>, _>("genesis")?,
            "changed genesis"
        );
        let initial: Domain<District> = decode(bytes)?;
        let (world, audit) = gravity_store::inspect::<District>(pool, &key, RULES, true).await?;
        ensure!(
            audit.tick == h.try_get::<i64, _>("tick")?
                && audit.fence == h.try_get::<i64, _>("fence")?
                && audit.digest == h.try_get::<Vec<u8>, _>("digest")?
                && world.model.chain == h.try_get::<Vec<u8>, _>("chain")?,
            "custody or frontier changed during audit"
        );
        ensure!(
            world.model.name == key.domain
                && world.model.frame == h.try_get::<&str, _>("frame")?
                && world.model.physical.reference.mu == h.try_get::<f64, _>("mu")?
                && world.epoch_us == h.try_get::<i64, _>("epoch_us")?
                && world.hz as i32 == h.try_get::<i32, _>("hz")?,
            "profile mismatch"
        );
        ledger.report.domains += 1;
        ledger.report.replayed += audit.replayed;
        ledger.report.receipts += audit.actions;
        ledger.report.events += audit.events;
        ledger.worlds(&initial.model, &world.model)?;
        ledger.changes(&mut tx, &key, &world.model).await?;
    }
    ledger.tickets(&mut tx, universe).await?;
    let report = ledger.finish(&mut tx, universe).await?;
    tx.commit().await?;
    Ok(report)
}
