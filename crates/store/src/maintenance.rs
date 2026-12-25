//! Background maintenance owns neither simulation state nor a writer handle.
//! Transactions touch only immutable receipts, event offsets and already covered
//! history. Stale jobs cannot initiate work for a younger writer.
use super::*;

#[derive(Clone)]
pub struct Maintenance {
    pub(super) pool: PgPool,
    pub(super) key: Key,
    pub(super) fence: i64,
}
impl Maintenance {
    /// Return the number of newly delivered events. A duplicate batch can
    /// traverse a previously delivered prefix and still advance its cursor.
    pub async fn dispatch(&self, consumer: &str) -> Result<u64> {
        let mut total = 0;
        loop {
            let (posted, visited) = self.dispatch_batch(consumer).await?;
            total += posted;
            if visited < 512 || posted > 0 {
                return Ok(total);
            }
        }
    }
    /// Drain through the last available event, in bounded transactions.
    pub async fn drain(&self, consumer: &str) -> Result<u64> {
        let mut total = 0;
        loop {
            let (posted, visited) = self.dispatch_batch(consumer).await?;
            total += posted;
            if visited < 512 {
                return Ok(total);
            }
        }
    }
    async fn dispatch_batch(&self, consumer: &str) -> Result<(u64, u64)> {
        ensure!(
            !consumer.is_empty() && consumer.len() <= 64,
            "invalid consumer"
        );
        let k = &self.key;
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET LOCAL lock_timeout='2s'")
            .execute(&mut *tx)
            .await?;
        let _: i64 = sqlx::query_scalar(
            "SELECT tick FROM frontier WHERE universe=$1 AND domain=$2 AND fence=$3",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(self.fence)
        .fetch_one(&mut *tx)
        .await?;
        sqlx::query("INSERT INTO consumer_offsets VALUES($1,$2,$3,0,0,0) ON CONFLICT DO NOTHING")
            .bind(&k.universe)
            .bind(&k.domain)
            .bind(consumer)
            .execute(&mut *tx)
            .await?;
        let pos: (i64, i64, i64) = sqlx::query_as(
            "SELECT tick,actor,seq FROM consumer_offsets
             WHERE universe=$1 AND domain=$2 AND consumer=$3 FOR UPDATE",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(consumer)
        .fetch_one(&mut *tx)
        .await?;
        let row:(i64,Option<i64>,Option<i64>,Option<i64>,i64)=sqlx::query_as(
            "WITH todo AS MATERIALIZED (
                SELECT * FROM mail WHERE universe=$1 AND domain=$2 AND (tick,actor,seq)>($4,$5,$6)
                ORDER BY tick,actor,seq LIMIT 512
            ), posted AS (
                INSERT INTO deliveries SELECT universe,domain,actor,seq,$3,event FROM todo
                ON CONFLICT DO NOTHING RETURNING seq
            ), tail AS (SELECT tick,actor,seq FROM todo ORDER BY tick DESC,actor DESC,seq DESC LIMIT 1)
            SELECT (SELECT count(*) FROM posted),(SELECT tick FROM tail),(SELECT actor FROM tail),(SELECT seq FROM tail),(SELECT count(*) FROM todo)")
            .bind(&k.universe).bind(&k.domain).bind(consumer).bind(pos.0).bind(pos.1).bind(pos.2)
            .fetch_one(&mut *tx).await?;
        if let (Some(tick), Some(actor), Some(seq)) = (row.1, row.2, row.3) {
            sqlx::query("UPDATE consumer_offsets SET tick=$4,actor=$5,seq=$6 WHERE universe=$1 AND domain=$2 AND consumer=$3")
                .bind(&k.universe).bind(&k.domain).bind(consumer).bind(tick).bind(actor).bind(seq).execute(&mut *tx).await?;
        }
        tx.commit().await?;
        Ok((row.0 as u64, row.4 as u64))
    }
    /// Pack immutable, fully checkpointed batches, retaining every original input,
    /// digest and effect. PostgreSQL owns compression and crash-atomic replacement.
    pub async fn pack(&self) -> Result<u64> {
        self.pack_chunk(8 * 1024 * 1024).await
    }
    pub async fn compact(&self) -> Result<u64> {
        let mut packed = 0;
        loop {
            let n = self.pack().await?;
            if n == 0 {
                return Ok(packed);
            }
            packed += n;
        }
    }
    /// Use smaller batches on constrained devices. One legal step may exceed
    /// this soft limit. The hard record bound still applies.
    pub async fn pack_chunk(&self, soft_bytes: u32) -> Result<u64> {
        ensure!(
            (1024..=16 * 1024 * 1024).contains(&soft_bytes),
            "archive chunk bound"
        );
        let k = &self.key;
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET LOCAL lock_timeout='2s'")
            .execute(&mut *tx)
            .await?;
        sqlx::query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))")
            .bind(&k.universe)
            .bind(&k.domain)
            .execute(&mut *tx)
            .await?;
        let cutoff: i64 = sqlx::query_scalar(
            // An extra checkpoint goes away again, so it can't cover anything.
            "SELECT (SELECT max(tick) FROM cuts c WHERE c.universe=f.universe
               AND c.domain=f.domain AND NOT c.extra)
             FROM frontier f WHERE universe=$1 AND domain=$2 AND fence=$3",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(self.fence)
        .fetch_one(&mut *tx)
        .await?;
        let first: Option<i64> = sqlx::query_scalar(
            "SELECT min(tick) FROM history WHERE universe=$1 AND domain=$2 AND tick<=$3",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(cutoff)
        .fetch_one(&mut *tx)
        .await?;
        let Some(first) = first else { return Ok(0) };
        let covered_by: i64 = sqlx::query_scalar(
            "SELECT min(tick) FROM cuts WHERE universe=$1 AND domain=$2 AND tick>=$3 AND tick<=$4",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(first)
        .bind(cutoff)
        .fetch_one(&mut *tx)
        .await?;
        let last: i64 = sqlx::query_scalar(
            "WITH sized AS (
              SELECT tick,sum(128+octet_length(inputs)+octet_length(effects))
                OVER (ORDER BY tick ROWS UNBOUNDED PRECEDING) AS bytes
              FROM history WHERE universe=$1 AND domain=$2 AND tick BETWEEN $3 AND $4
              ORDER BY tick LIMIT 1800
             ) SELECT max(tick) FROM sized WHERE tick=$3 OR bytes<=$5",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(first)
        .bind(covered_by)
        .bind(i64::from(soft_bytes))
        .fetch_one(&mut *tx)
        .await?;
        let rows=sqlx::query("SELECT * FROM history WHERE universe=$1 AND domain=$2 AND tick BETWEEN $3 AND $4 ORDER BY tick FOR UPDATE")
            .bind(&k.universe).bind(&k.domain).bind(first).bind(last).fetch_all(&mut *tx).await?;
        let steps = rows
            .into_iter()
            .map(Step::from_row)
            .collect::<Result<Vec<_>>>()?;
        ensure!(
            steps.len() as i64 == last - first + 1,
            "incomplete journal span"
        );
        let encoded = encode(&steps)?;
        sqlx::query("INSERT INTO packed (universe,domain,first_tick,last_tick,records,digest,covered_by) VALUES($1,$2,$3,$4,$5,$6,$7)")
            .bind(&k.universe)
            .bind(&k.domain)
            .bind(first)
            .bind(last)
            .bind(&encoded)
            .bind(digest(&encoded)).bind(covered_by)
            .execute(&mut *tx)
            .await?;
        let n = sqlx::query(
            "DELETE FROM history WHERE universe=$1 AND domain=$2 AND tick BETWEEN $3 AND $4",
        )
        .bind(&k.universe)
        .bind(&k.domain)
        .bind(first)
        .bind(last)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        ensure!(n == steps.len() as u64, "packing race");
        sqlx::query("UPDATE cuts c SET state=NULL WHERE c.universe=$1 AND c.domain=$2 AND c.tick>0 AND c.state IS NOT NULL
            AND c.tick<(SELECT max(tick) FROM cuts WHERE universe=$1 AND domain=$2 AND tick<$3)
            AND EXISTS(SELECT 1 FROM packed p WHERE p.universe=$1 AND p.domain=$2 AND p.last_tick=c.tick)")
            .bind(&k.universe).bind(&k.domain).bind(cutoff).execute(&mut *tx).await?;
        tx.commit().await?;
        Ok(n)
    }
}
