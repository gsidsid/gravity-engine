//! Which domains of a universe are regions that a server runs besides the first one.
use super::*;

impl<M: Model> Journal<M> {
    /// Starts a new region. A server opens it again after a restart until it is closed.
    pub async fn region(pool: PgPool, key: Key, rules: &str, initial: Domain<M>) -> Result<Self> {
        let journal = Self::acquire(pool, key, rules, initial).await?;
        sqlx::query("INSERT INTO regions VALUES($1,$2)")
            .bind(&journal.key.universe)
            .bind(&journal.key.domain)
            .execute(&journal.pool)
            .await?;
        Ok(journal)
    }
}
/// The time that a saved domain has reached.
pub async fn position(pool: &PgPool, key: &Key) -> Result<i64> {
    Ok(
        sqlx::query_scalar("SELECT at_us FROM frontier WHERE universe=$1 AND domain=$2")
            .bind(&key.universe)
            .bind(&key.domain)
            .fetch_one(pool)
            .await?,
    )
}
/// The open regions of this universe.
pub async fn regions(pool: &PgPool, universe: &str) -> Result<Vec<String>> {
    Ok(sqlx::query_scalar(
        "SELECT domain FROM regions WHERE universe=$1 AND NOT closed ORDER BY domain",
    )
    .bind(universe)
    .fetch_all(pool)
    .await?)
}
/// Its writer must have ended. Refused while something is on its way there.
pub async fn close_region(pool: &PgPool, universe: &str, domain: &str) -> Result<()> {
    let closed = sqlx::query(
        "UPDATE regions SET closed=true WHERE universe=$1 AND domain=$2 AND NOT EXISTS
         (SELECT 1 FROM passages WHERE universe=$1 AND target=$2 AND entered IS NULL)",
    )
    .bind(universe)
    .bind(domain)
    .execute(pool)
    .await?;
    ensure!(closed.rows_affected() == 1, "a region still in use");
    Ok(())
}
