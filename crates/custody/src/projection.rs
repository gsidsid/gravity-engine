//! PostgreSQL keeps a unique locator for every surviving and retired member,
//! and a constrained balance for every dimension. Neither is a second motion
//! model. The journal and ticket anchor remain the executable cuts.
use super::*;
use anyhow::{Context, Result, ensure};
use sqlx::{PgConnection, Row};

type MemberKey = (u64, i16, u64);
pub(super) type StockKey = (u64, u64, u32);

#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct Holder {
    domain: Option<String>,
    ticket: Option<String>,
    retired: bool,
}
#[derive(Clone, Debug, PartialEq, Eq)]
struct Member {
    epoch: u64,
    owner: Actor,
    custodian: Actor,
    version: u64,
    parent: Option<u64>,
    holder: Holder,
}
#[derive(Default, Debug, PartialEq, Eq)]
pub(super) struct Index {
    members: BTreeMap<MemberKey, Member>,
    pub(super) stock: BTreeMap<StockKey, (u64, u64)>,
}

impl Index {
    fn add(&mut self, holder: Holder, book: &Book, ship: &Ship, h: &Hardware) -> Result<()> {
        let root = book.site().0;
        let epoch = ship
            .epoch
            .checked_add(u64::from(holder.retired))
            .context("epoch overflow")?;
        let mut member = |category, id, owner, custodian, version, parent| -> Result<()> {
            let member = Member {
                epoch,
                owner,
                custodian,
                version,
                parent,
                holder: holder.clone(),
            };
            ensure!(
                self.members.insert((root, category, id), member).is_none(),
                "duplicate custodian for {root}/{category}/{id}"
            );
            Ok(())
        };
        member(0, 0, ship.owner, ship.owner, epoch, None)?;
        for &id in h.dry.parts().keys() {
            member(1, id, ship.owner, ship.owner, epoch, None)?;
        }
        for (&id, a) in book.accounts() {
            member(
                2,
                id.0,
                a.owner,
                a.custodian,
                a.version,
                a.parent.map(|p| p.0),
            )?;
            for (&unit, &cap) in &a.capacity {
                self.stock
                    .insert((root, id.0, unit), (cap, a.balance(unit)));
            }
        }
        Ok(())
    }
    pub(super) fn live(&mut self, world: &District, select: Option<&BTreeSet<u64>>) -> Result<()> {
        for (&root, book) in &world.books {
            if select.is_some_and(|ids| !ids.contains(&root)) {
                continue;
            }
            let ship = &world.physical.fleet.ships[&root];
            let hardware = &world.physical.definitions[&world.physical.rigs[&root].hardware];
            self.add(
                Holder {
                    domain: Some(world.name.clone()),
                    ..Default::default()
                },
                book,
                ship,
                hardware,
            )?;
        }
        Ok(())
    }
    pub(super) fn ticket(&mut self, ticket: &Ticket, retired: bool) -> Result<()> {
        let carrier = &ticket.anchor.model;
        let (ship, _, hardware) = carrier.parts();
        self.add(
            Holder {
                ticket: Some(ticket.id.clone()),
                retired,
                ..Default::default()
            },
            &carrier.book,
            ship,
            hardware,
        )
    }
    pub(super) fn count(&self) -> usize {
        self.members.len()
    }
    pub(super) async fn insert(&self, conn: &mut PgConnection, universe: &str) -> Result<()> {
        for (&(root, kind, id), m) in &self.members {
            sqlx::query(
                "INSERT INTO custody.members VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,false)",
            )
            .bind(universe)
            .bind(root as i64)
            .bind(kind)
            .bind(id as i64)
            .bind(i64::try_from(m.epoch)?)
            .bind(i64::from(m.owner))
            .bind(i64::from(m.custodian))
            .bind(i64::try_from(m.version)?)
            .bind(m.parent.map(|v| v as i64))
            .bind(&m.holder.domain)
            .execute(&mut *conn)
            .await?;
        }
        for (&(root, id, unit), &(capacity, balance)) in &self.stock {
            sqlx::query("INSERT INTO custody.stock(universe,root,account,unit,capacity,balance) VALUES ($1,$2,$3,$4,$5,$6)")
                .bind(universe).bind(root as i64).bind(id as i64).bind(i64::from(unit))
                .bind(i64::try_from(capacity)?).bind(i64::try_from(balance)?).execute(&mut *conn).await?;
        }
        Ok(())
    }
    /// Membership keys and capacity are fixed by genesis. A later topology
    /// migration needs its own audited barrier.
    pub(super) async fn persist(
        &self,
        conn: &mut PgConnection,
        universe: &str,
        before: &Self,
    ) -> Result<()> {
        ensure!(
            self.members.keys().eq(before.members.keys())
                && self.stock.keys().eq(before.stock.keys()),
            "membership changed"
        );
        for (key, m) in &self.members {
            if before.members[key] == *m {
                continue;
            }
            let (root, kind, id) = *key;
            let row=sqlx::query("UPDATE custody.members SET epoch=$5,owner=$6,custodian=$7,version=$8,parent=$9,
                domain=$10,ticket=$11,retired=$12 WHERE universe=$1 AND root=$2 AND category=$3 AND member=$4")
                .bind(universe).bind(root as i64).bind(kind).bind(id as i64)
                .bind(i64::try_from(m.epoch)?).bind(i64::from(m.owner)).bind(i64::from(m.custodian))
                .bind(i64::try_from(m.version)?).bind(m.parent.map(|v|v as i64)).bind(&m.holder.domain)
                .bind(&m.holder.ticket).bind(m.holder.retired).execute(&mut *conn).await?;
            ensure!(row.rows_affected() == 1, "missing custody member");
        }
        for (key, &(cap, balance)) in &self.stock {
            let (prior_cap, prior) = before.stock[key];
            ensure!(cap == prior_cap, "capacity migration required");
            if balance == prior {
                continue;
            }
            let (root, id, unit) = *key;
            let row=sqlx::query("UPDATE custody.stock SET balance=$5 WHERE universe=$1 AND root=$2 AND account=$3 AND unit=$4 AND balance=$6")
                .bind(universe).bind(root as i64).bind(id as i64).bind(i64::from(unit))
                .bind(i64::try_from(balance)?).bind(i64::try_from(prior)?).execute(&mut *conn).await?;
            ensure!(row.rows_affected() == 1, "conflicting stock");
        }
        Ok(())
    }
    pub(super) async fn compare(
        &self,
        conn: &mut PgConnection,
        universe: &str,
        scope: Scope<'_>,
    ) -> Result<()> {
        let mut found = Self::default();
        let (domain, ids, lock) = match scope {
            Scope::Everything => (None, None, false),
            Scope::District(name) => (Some(name), None, false),
            Scope::ForUpdate(roots) => (
                None,
                Some(roots.iter().map(|&id| id as i64).collect::<Vec<_>>()),
                true,
            ),
        };
        let members =
            "SELECT * FROM custody.members WHERE universe=$1 AND ($2::text IS NULL OR domain=$2)
            AND ($3::bigint[] IS NULL OR root=ANY($3)) ORDER BY root,category,member";
        let stocks="SELECT s.* FROM custody.stock s JOIN custody.members m ON m.universe=s.universe AND m.root=s.root AND m.category=0
            WHERE s.universe=$1 AND ($2::text IS NULL OR m.domain=$2)
            AND ($3::bigint[] IS NULL OR s.root=ANY($3)) ORDER BY s.root,s.account,s.unit";
        let locked = |q: &str| {
            if lock {
                format!("{q} FOR UPDATE")
            } else {
                q.to_owned()
            }
        };
        for row in sqlx::query(&locked(members))
            .bind(universe)
            .bind(domain)
            .bind(&ids)
            .fetch_all(&mut *conn)
            .await?
        {
            let key = (
                row.try_get::<i64, _>("root")? as u64,
                row.try_get("category")?,
                row.try_get::<i64, _>("member")? as u64,
            );
            let holder = Holder {
                domain: row.try_get("domain")?,
                ticket: row.try_get("ticket")?,
                retired: row.try_get("retired")?,
            };
            found.members.insert(
                key,
                Member {
                    holder,
                    epoch: row.try_get::<i64, _>("epoch")?.try_into()?,
                    owner: row.try_get::<i64, _>("owner")?.try_into()?,
                    custodian: row.try_get::<i64, _>("custodian")?.try_into()?,
                    version: row.try_get::<i64, _>("version")?.try_into()?,
                    parent: row.try_get::<Option<i64>, _>("parent")?.map(|v| v as u64),
                },
            );
        }
        for row in sqlx::query(&locked(stocks))
            .bind(universe)
            .bind(domain)
            .bind(&ids)
            .fetch_all(&mut *conn)
            .await?
        {
            let key = (
                row.try_get::<i64, _>("root")? as u64,
                row.try_get::<i64, _>("account")? as u64,
                row.try_get::<i64, _>("unit")?.try_into()?,
            );
            found.stock.insert(
                key,
                (
                    row.try_get::<i64, _>("capacity")?.try_into()?,
                    row.try_get::<i64, _>("balance")?.try_into()?,
                ),
            );
        }
        ensure!(
            self.members == found.members,
            "member, version or custody mismatch"
        );
        ensure!(self.stock == found.stock, "stock mismatch");
        Ok(())
    }
}
pub(super) enum Scope<'a> {
    Everything,
    District(&'a str),
    ForUpdate(&'a BTreeSet<u64>),
}

pub(super) fn count_postings(totals: &mut BTreeMap<StockKey, i128>, entry: &Entry) -> Result<()> {
    for p in &entry.postings {
        ensure!(
            p.debit.site == entry.site && p.amount > 0 && p.debit != p.credit,
            "invalid posting"
        );
        for (address, delta) in [
            (p.debit, -i128::from(p.amount)),
            (p.credit, i128::from(p.amount)),
        ] {
            let key = (address.site.0, address.account.0, p.unit);
            *totals.entry(key).or_default() += delta;
        }
    }
    Ok(())
}

/// Called inside the journal's serializable transaction. Compare the exact
/// expected read set before applying any secondary projections.
pub(super) async fn project(
    conn: &mut PgConnection,
    key: &Key,
    old: &Index,
    new: &District,
) -> Result<()> {
    let (mut before, mut after) = (Index::default(), Index::default());
    let mut roots = BTreeSet::new();
    let mut net = BTreeMap::new();

    for stage in new.changes.iter() {
        match &stage.change {
            Change::Stock(entry) => {
                roots.insert(entry.site.0);
                count_postings(&mut net, entry)?;
            }
            Change::Departure(ticket) => {
                roots.insert(ticket.root);
                after.ticket(ticket, false)?;
            }
            Change::Transition {
                ticket,
                disposition,
                ..
            } => {
                roots.insert(ticket.root);
                if !matches!(disposition, Disposition::Installed { .. }) {
                    after.ticket(ticket, matches!(disposition, Disposition::Retired { .. }))?;
                }
            }
        }
    }
    for (&key, m) in &old.members {
        if roots.contains(&key.0) {
            before.members.insert(key, m.clone());
        }
    }
    for (&key, &qty) in &old.stock {
        if roots.contains(&key.0) {
            before.stock.insert(key, qty);
        }
    }
    after.live(new, Some(&roots))?;
    for (k, &(_, quantity)) in &before.stock {
        let delta = net.remove(k).unwrap_or(0);
        ensure!(
            after
                .stock
                .get(k)
                .is_some_and(|&(_, v)| i128::from(v) == i128::from(quantity) + delta),
            "stock disagrees with postings"
        );
    }
    ensure!(net.is_empty(), "posting outside inventory");
    before
        .compare(conn, &key.universe, Scope::ForUpdate(&roots))
        .await?;
    after.persist(conn, &key.universe, &before).await
}
