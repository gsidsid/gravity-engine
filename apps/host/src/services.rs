//! Optional persistent services. Each operation locks the world head to serialize
//! against pacing and check the writer before observing the current frontier.
use crate::store::Store;
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{Postgres, Row, Transaction, types::Json};

impl Store {
    async fn at_head(&self) -> Result<Transaction<'_, Postgres>> {
        let mut tx = self.pool.begin().await?;
        let row: Option<i64> =
            sqlx::query_scalar("SELECT at_us FROM heads WHERE world=$1 AND fence=$2 FOR UPDATE")
                .bind(&self.world)
                .bind(self.fence)
                .fetch_optional(&mut *tx)
                .await?;
        ensure!(row == Some(self.state().at_us), "STALE_WRITER_OR_HEAD");
        Ok(tx)
    }
    /// Competing proposals, even for distinct generator versions, return one
    /// authoritative definition. No regeneration of an already visited region.
    pub async fn visit(
        &self,
        x: i32,
        y: i32,
        version: i32,
        candidate: &Value,
    ) -> Result<(i32, Value)> {
        ensure!(
            version > 0
                && candidate.is_object()
                && serde_json::to_vec(candidate)?.len() <= 1_048_576,
            "invalid region"
        );
        let mut tx = self.at_head().await?;
        sqlx::query("INSERT INTO regions VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING")
            .bind(&self.world)
            .bind(x)
            .bind(y)
            .bind(version)
            .bind(Json(candidate))
            .execute(&mut *tx)
            .await?;
        let (version, Json(saved)) = sqlx::query_as(
            "SELECT version,definition FROM regions WHERE world=$1 AND x=$2 AND y=$3",
        )
        .bind(&self.world)
        .bind(x)
        .bind(y)
        .fetch_one(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok((version, saved))
    }
    pub async fn reserve(&self, r: &Reservation<'_>) -> Result<String> {
        ensure!(r.amount > 0 && r.src != r.dest, "invalid transfer");
        let mut tx = self.at_head().await?;
        let at = self.state().at_us;
        sqlx::query("UPDATE reservations SET state='expired' WHERE world=$1 AND expires_us<=$2 AND state='held'")
            .bind(&self.world).bind(at).execute(&mut *tx).await?;
        if let Some(row) = sqlx::query(
            "SELECT *, (actor,src,dest,amount,expires_us,src_revision,dest_revision)=($3,$4,$5,$6,$7,$8,$9) AS matches
            FROM reservations WHERE world=$1 AND operation=$2",
        )
        .bind(&self.world)
        .bind(r.id)
        .bind(r.actor)
        .bind(r.src)
        .bind(r.dest)
        .bind(r.amount)
        .bind(r.expires_us).bind(r.src_revision).bind(r.dest_revision)
        .fetch_optional(&mut *tx)
        .await?
        {
            ensure!(row.try_get::<bool, _>("matches")?, "ID_CONFLICT");
            tx.commit().await?;
            return Ok(row.try_get("state")?);
        }
        ensure!(r.expires_us > at, "expired");
        let mut unit = None;
        for (id, version) in [(r.src, r.src_revision), (r.dest, r.dest_revision)] {
            let (kind, qty, capacity, revision): (String, i64, i64, i64) = sqlx::query_as(
                "SELECT unit,qty,capacity,revision FROM stores WHERE world=$1 AND id=$2 FOR UPDATE",
            )
            .bind(&self.world)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
            ensure!(revision == version, "revision conflict");
            ensure!(
                unit.as_ref().is_none_or(|u| u == &kind),
                "incompatible unit"
            );
            unit = Some(kind);
            let available = if id == r.src { qty } else { capacity - qty };
            let held: i64 = sqlx::query_scalar(
                "SELECT coalesce(sum(amount),0)::bigint FROM reservations
                WHERE world=$1 AND (CASE WHEN $2 THEN src ELSE dest END)=$3 AND state='held'",
            )
            .bind(&self.world)
            .bind(id == r.src)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
            ensure!(
                available - held >= r.amount,
                "insufficient unreserved capacity or stock"
            );
        }
        sqlx::query("INSERT INTO reservations VALUES($1,$2,$3,$4,$5,$6,$7,'held',$8,$9)")
            .bind(&self.world)
            .bind(r.id)
            .bind(r.actor)
            .bind(r.src)
            .bind(r.dest)
            .bind(r.amount)
            .bind(r.expires_us)
            .bind(r.src_revision)
            .bind(r.dest_revision)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok("held".into())
    }
    pub async fn settle(&self, id: &str, actor: &str) -> Result<String> {
        let mut tx = self.at_head().await?;
        let at = self.state().at_us;
        let (state,src,dest,amount,expiry):(String,String,String,i64,i64)=sqlx::query_as(
            "SELECT state,src,dest,amount,expires_us FROM reservations WHERE world=$1 AND operation=$2 AND actor=$3 FOR UPDATE")
            .bind(&self.world).bind(id).bind(actor).fetch_one(&mut *tx).await?;
        if state != "held" {
            return Ok(state);
        }
        let outcome = if at >= expiry {
            "expired"
        } else {
            for (key, delta) in [(src, -amount), (dest, amount)] {
                sqlx::query("WITH updated AS (
                    UPDATE stores SET qty=qty+$3,revision=revision+1 WHERE world=$1 AND id=$2 RETURNING unit,revision)
                    INSERT INTO postings SELECT $1,$4,$2,$5,$3,unit,revision FROM updated")
                    .bind(&self.world).bind(&key).bind(delta).bind(id).bind(at).execute(&mut *tx).await?;
            }
            "settled"
        };
        sqlx::query("UPDATE reservations SET state=$3 WHERE world=$1 AND operation=$2")
            .bind(&self.world)
            .bind(id)
            .bind(outcome)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(outcome.into())
    }
    pub async fn acquire_domain(&self, name: &str) -> Result<Domain> {
        let mut tx = self.at_head().await?;
        let generation=sqlx::query_scalar("INSERT INTO domains VALUES($1,$2,1)
            ON CONFLICT (world,id) DO UPDATE SET generation=domains.generation+1 RETURNING generation")
            .bind(&self.world).bind(name).fetch_one(&mut *tx).await?;
        tx.commit().await?;
        Ok(Domain {
            name: name.into(),
            generation,
            world: self.world.clone(),
        })
    }
    async fn domain_tx(&self, domain: &Domain) -> Result<Transaction<'_, Postgres>> {
        ensure!(domain.world == self.world, "wrong universe");
        let mut tx = self.at_head().await?;
        let current: i64 = sqlx::query_scalar(
            "SELECT generation FROM domains WHERE world=$1 AND id=$2 FOR UPDATE",
        )
        .bind(&self.world)
        .bind(&domain.name)
        .fetch_one(&mut *tx)
        .await?;
        ensure!(current == domain.generation, "stale domain fence");
        Ok(tx)
    }
    /// Exclusive custody covers every child found at the departure barrier.
    pub async fn depart(
        &self,
        src: &Domain,
        dest: &str,
        assembly: &str,
        expected_epoch: i64,
        id: &str,
        maturity: i64,
    ) -> Result<()> {
        let mut tx = self.domain_tx(src).await?;
        let retry:Option<bool>=sqlx::query_scalar(
            "SELECT (source,destination,assembly,original_epoch,maturity_us)=($3,$4,$5,$6,$7) FROM tickets
                WHERE world=$1 AND id=$2")
            .bind(&self.world).bind(id).bind(&src.name).bind(dest).bind(assembly).bind(expected_epoch).bind(maturity)
            .fetch_optional(&mut *tx).await?;
        if let Some(matches) = retry {
            ensure!(matches, "ID_CONFLICT");
            return Ok(());
        }
        let rows=sqlx::query("SELECT id,epoch,state,domain FROM members WHERE world=$1 AND assembly=$2 ORDER BY id FOR UPDATE")
            .bind(&self.world).bind(assembly).fetch_all(&mut *tx).await?;
        ensure!(!rows.is_empty() && rows.len() <= 1024, "invalid manifest");
        let mut manifest = Vec::new();
        for row in rows {
            let member: String = row.try_get("id")?;
            let epoch: i64 = row.try_get("epoch")?;
            let Json(anchor): Json<Anchor> = row.try_get("state")?;
            ensure!(
                epoch == expected_epoch
                    && row.try_get::<Option<String>, _>("domain")?.as_ref() == Some(&src.name),
                "member not under source custody"
            );
            ensure!(
                anchor.at_us == self.state().at_us && anchor.charge >= 0,
                "stale anchor"
            );
            manifest.push((member, epoch, anchor));
        }
        sqlx::query("INSERT INTO tickets(world,id,source,destination,departure_us,maturity_us,version,manifest,assembly,original_epoch)
            VALUES($1,$2,$3,$4,$5,$6,1,$7,$8,$9)")
            .bind(&self.world).bind(id).bind(&src.name).bind(dest).bind(self.state().at_us).bind(maturity).bind(Json(&manifest)).bind(assembly).bind(expected_epoch).execute(&mut *tx).await?;
        sqlx::query(
            "UPDATE members SET ticket=$3,domain=NULL,epoch=epoch+1 WHERE world=$1 AND assembly=$2",
        )
        .bind(&self.world)
        .bind(assembly)
        .bind(id)
        .execute(&mut *tx)
        .await?;
        sqlx::query("INSERT INTO ticket_outbox VALUES($1,$2)")
            .bind(&self.world)
            .bind(id)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn admit(
        &self,
        dest: &Domain,
        id: &str,
        version: i32,
    ) -> Result<Vec<(String, Anchor)>> {
        let mut tx = self.domain_tx(dest).await?;
        let row = sqlx::query(
            "SELECT * FROM tickets WHERE world=$1 AND id=$2 AND destination=$3 FOR UPDATE",
        )
        .bind(&self.world)
        .bind(id)
        .bind(&dest.name)
        .fetch_one(&mut *tx)
        .await?;
        if let Some(Json(saved)) = row.try_get("disposition")? {
            return Ok(saved);
        }
        ensure!(
            version == 1 && row.try_get::<i32, _>("version")? == version,
            "incompatible ticket"
        );
        let now = self.state().at_us;
        ensure!(
            now >= row.try_get::<i64, _>("maturity_us")?,
            "ticket not mature"
        );
        let Json(manifest): Json<Vec<(String, i64, Anchor)>> = row.try_get("manifest")?;
        let mut installed = Vec::new();
        for (member, epoch, anchor) in manifest {
            let next = anchor.evaluate(now)?;
            let updated = sqlx::query(
                "UPDATE members SET domain=$3,ticket=NULL,state=$4,epoch=epoch+1
                WHERE world=$1 AND id=$2 AND ticket=$5 AND epoch=$6 AND state=$7",
            )
            .bind(&self.world)
            .bind(&member)
            .bind(&dest.name)
            .bind(Json(&next))
            .bind(id)
            .bind(epoch + 1)
            .bind(Json(&anchor))
            .execute(&mut *tx)
            .await?;
            ensure!(updated.rows_affected() == 1, "custody or anchor conflict");
            installed.push((member, next));
        }
        sqlx::query("UPDATE tickets SET arrival_us=$3,disposition=$4 WHERE world=$1 AND id=$2")
            .bind(&self.world)
            .bind(id)
            .bind(now)
            .bind(Json(&installed))
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(installed)
    }
}

#[derive(Clone, Debug)]
pub struct Reservation<'a> {
    pub id: &'a str,
    pub actor: &'a str,
    pub src: &'a str,
    pub dest: &'a str,
    pub src_revision: i64,
    pub dest_revision: i64,
    pub amount: i64,
    pub expires_us: i64,
}
#[derive(Clone, Debug)]
pub struct Domain {
    pub name: String,
    pub generation: i64,
    world: String,
}

/// A collinear, constant velocity crossing. One quantum of charge per microsecond
/// powers the onboard sensor. Position remains ballistic when it goes dark.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Anchor {
    pub at_us: i64,
    pub x_um: i64,
    pub speed_m_s: i64,
    pub charge: i64,
    pub dark_at_us: Option<i64>,
}
impl Anchor {
    fn evaluate(&self, now: i64) -> Result<Self> {
        let dt = now.checked_sub(self.at_us).context("interval overflow")?;
        ensure!(dt >= 0, "backward transit");
        let x_um = (self.x_um as i128 + dt as i128 * self.speed_m_s as i128).try_into()?;
        Ok(Self {
            at_us: now,
            x_um,
            speed_m_s: self.speed_m_s,
            charge: (self.charge - dt).max(0),
            dark_at_us: self
                .dark_at_us
                .or_else(|| (dt >= self.charge).then(|| self.at_us + self.charge)),
        })
    }
}
