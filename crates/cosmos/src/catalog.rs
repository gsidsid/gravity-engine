//! Authority-side SQLx storage. The primary key arbitrates concurrent first
//! access. A per-region compare-and-swap protects subsequent journal entries.
use crate::{Address, Change, Definition, Effects, Generator, Ledger};
use anyhow::{Result, anyhow, ensure};
use gravity_store::{decode, digest, encode};
use serde::{Deserialize, Serialize};
use sqlx::{PgPool, Row, postgres::PgRow};

#[derive(Clone)]
pub struct Catalog {
    pool: PgPool,
    name: String,
    generator: Generator,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Accepted {
    pub definition: Definition,
    pub ledger: Ledger,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Edit {
    pub expected: u64,
    pub at_us: i64,
    pub change: Change,
}

fn check<T>(value: Result<T, String>) -> Result<T> {
    value.map_err(anyhow::Error::msg)
}
fn valid(name: &str) -> bool {
    (1..=64).contains(&name.len())
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
}
fn read(row: &PgRow, address: Address) -> Result<Accepted> {
    let base: &[u8] = row.try_get("definition")?;
    let recorded: &[u8] = row.try_get("ledger")?;
    ensure!(
        digest(base) == row.try_get::<&[u8], _>("definition_hash")?
            && digest(recorded) == row.try_get::<&[u8], _>("ledger_hash")?,
        "damaged catalog entry"
    );
    let definition: Definition = decode(base)?;
    let ledger: Ledger = decode(recorded)?;
    check(definition.validate())?;
    check(ledger.validate(&definition))?;
    ensure!(
        address == definition.address
            && i64::try_from(ledger.revision)? == row.try_get::<i64, _>("revision")?,
        "catalog identity mismatch"
    );
    Ok(Accepted { definition, ledger })
}
const GET: &str = "SELECT * FROM gravity_cosmos.system WHERE world=$1 AND x=$2 AND y=$3 AND z=$4";
fn explain(error: sqlx::Error) -> anyhow::Error {
    let code = error
        .as_database_error()
        .and_then(|e| e.code())
        .unwrap_or_default();
    match &*code {
        "42P01" | "3F000" => {
            anyhow!(
                "the star catalog is not installed. Run Catalog::install with the role that owns the schema"
            )
        }
        "42501" => {
            anyhow!("this role lacks rights on the star catalog. Grant those in docs/cosmos.md")
        }
        _ => error.into(),
    }
}
impl Catalog {
    /// Create the catalog's tables, or do nothing if they exist. This needs
    /// CREATE on the database. Opening and using a catalog does not.
    pub async fn install(pool: &PgPool) -> Result<()> {
        let mut tx = pool.begin().await?;
        sqlx::query("SELECT pg_advisory_xact_lock(31074859)")
            .execute(&mut *tx)
            .await?;
        sqlx::raw_sql(include_str!("catalog.sql"))
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(())
    }
    /// Open a catalog in a database where [`Catalog::install`] has run.
    /// Only authority code can open an immutable world identity. Compatible
    /// generator revisions can coexist. They never replace visited definitions.
    pub async fn open(pool: PgPool, name: &str, generator: Generator) -> Result<Self> {
        check(generator.validate())?;
        ensure!(valid(name), "invalid catalog name");
        let id = digest(&encode(&(
            generator.seed,
            generator.origin,
            generator.epoch_us,
            generator.horizon_us,
        ))?);
        let mut tx = pool.begin().await?;
        sqlx::query("INSERT INTO gravity_cosmos.universe VALUES ($1,$2) ON CONFLICT DO NOTHING")
            .bind(name)
            .bind(&id)
            .execute(&mut *tx)
            .await
            .map_err(explain)?;
        let stored: Vec<u8> =
            sqlx::query_scalar("SELECT identity FROM gravity_cosmos.universe WHERE world=$1")
                .bind(name)
                .fetch_one(&mut *tx)
                .await
                .map_err(explain)?;
        ensure!(id == stored, "incompatible world identity");
        tx.commit().await?;
        Ok(Self {
            pool,
            name: name.into(),
            generator,
        })
    }
    pub async fn get(&self, address: Address) -> Result<Option<Accepted>> {
        let [x, y, z] = address.0;
        sqlx::query(GET)
            .bind(&self.name)
            .bind(x)
            .bind(y)
            .bind(z)
            .fetch_optional(&self.pool)
            .await?
            .map(|r| read(&r, address))
            .transpose()
    }
    /// Concurrent misses may speculate independently. The insert winner commits
    /// immutable bytes, all other callers read that same version after the lock.
    pub async fn visit(&self, address: Address) -> Result<(Accepted, bool)> {
        if let Some(current) = self.get(address).await? {
            return Ok((current, false));
        }
        let candidate = check(self.generator.propose(address))?;
        self.accept(candidate).await
    }
    /// Commit a validated proposal prepared outside the transaction. Reproduce
    /// the proposal from this writer's generator to reject fabricated content.
    pub async fn accept(&self, candidate: Definition) -> Result<(Accepted, bool)> {
        self.accept_with(candidate, |_| Ok(())).await
    }
    /// Run the host's versioned deterministic checks on *all* attempts including
    /// prior rejections. A writer may not skip directly to a preferred candidate.
    pub async fn accept_with(
        &self,
        candidate: Definition,
        validate: impl FnMut(&Definition) -> Result<(), String>,
    ) -> Result<(Accepted, bool)> {
        let address = candidate.address;
        let [x, y, z] = address.0;
        let ledger = check(Ledger::new(&candidate))?;
        let base = encode(&candidate)?;
        let expected = check(self.generator.propose_with(address, validate))?;
        ensure!(encode(&expected)? == base, "invalid proposal");
        let state = encode(&ledger)?;
        let mut tx = self.pool.begin().await?;
        let insert=sqlx::query("INSERT INTO gravity_cosmos.system VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8) ON CONFLICT DO NOTHING")
            .bind(&self.name).bind(x).bind(y).bind(z).bind(&base).bind(digest(&base)).bind(&state).bind(digest(&state)).execute(&mut *tx).await?;
        let row = sqlx::query(GET)
            .bind(&self.name)
            .bind(x)
            .bind(y)
            .bind(z)
            .fetch_one(&mut *tx)
            .await?;
        let accepted = read(&row, address)?;
        tx.commit().await?;
        Ok((accepted, insert.rows_affected() == 1))
    }
    pub async fn commit(&self, address: Address, operation: &str, edit: Edit) -> Result<Effects> {
        ensure!(valid(operation), "invalid operation identifier");
        let [x, y, z] = address.0;
        let request = encode(&edit)?;
        let mut tx = self.pool.begin().await?;
        let row=sqlx::query("SELECT * FROM gravity_cosmos.system WHERE world=$1 AND x=$2 AND y=$3 AND z=$4 FOR UPDATE")
            .bind(&self.name).bind(x).bind(y).bind(z).fetch_one(&mut *tx).await?;
        let accepted = read(&row, address)?;
        if let Some((prior,effects))=sqlx::query_as::<_,(Vec<u8>,Vec<u8>)>("SELECT request,effects FROM gravity_cosmos.operation WHERE world=$1 AND x=$2 AND y=$3 AND z=$4 AND operation=$5")
            .bind(&self.name).bind(x).bind(y).bind(z).bind(operation).fetch_optional(&mut *tx).await? {
            ensure!(prior==request,"operation identity conflict");
            tx.commit().await?;
            return decode(&effects);
        }
        ensure!(
            edit.expected == accepted.ledger.revision,
            "stale ledger revision"
        );
        let (next, effects) = check(accepted.ledger.apply(
            &accepted.definition,
            edit.at_us,
            edit.change,
        ))?;
        let revision = i64::try_from(next.revision)?;
        let bytes = encode(&next)?;
        let hash = digest(&bytes);
        let result=sqlx::query("UPDATE gravity_cosmos.system SET revision=$5,ledger=$6,ledger_hash=$7 WHERE world=$1 AND x=$2 AND y=$3 AND z=$4 AND revision=$8")
            .bind(&self.name).bind(x).bind(y).bind(z).bind(revision).bind(&bytes).bind(&hash).bind(revision-1).execute(&mut *tx).await?;
        ensure!(result.rows_affected() == 1, "stale catalog writer");
        sqlx::query("INSERT INTO gravity_cosmos.operation VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)")
            .bind(&self.name)
            .bind(x)
            .bind(y)
            .bind(z)
            .bind(revision)
            .bind(operation)
            .bind(request)
            .bind(encode(&effects)?)
            .bind(hash)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(effects)
    }
    /// Reconstruct from accepted bytes. The current generator is never consulted.
    pub async fn audit(&self, address: Address) -> Result<Accepted> {
        let [x, y, z] = address.0;
        let mut tx = self.pool.begin().await?;
        sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            .execute(&mut *tx)
            .await?;
        let row = sqlx::query(GET)
            .bind(&self.name)
            .bind(x)
            .bind(y)
            .bind(z)
            .fetch_one(&mut *tx)
            .await?;
        let accepted = read(&row, address)?;
        let mut replay = check(Ledger::new(&accepted.definition))?;
        while replay.revision < accepted.ledger.revision {
            let rows=sqlx::query("SELECT revision,request,effects,ledger_hash FROM gravity_cosmos.operation WHERE world=$1 AND x=$2 AND y=$3 AND z=$4 AND revision>$5 ORDER BY revision LIMIT 512")
                .bind(&self.name).bind(x).bind(y).bind(z).bind(i64::try_from(replay.revision)?).fetch_all(&mut *tx).await?;
            ensure!(!rows.is_empty(), "missing catalog tail");
            for row in rows {
                let edit: Edit = decode(row.try_get("request")?)?;
                ensure!(
                    edit.expected == replay.revision,
                    "non-contiguous catalog tape"
                );
                let (state, effects) =
                    check(replay.apply(&accepted.definition, edit.at_us, edit.change))?;
                ensure!(
                    i64::try_from(state.revision)? == row.try_get::<i64, _>("revision")?
                        && encode(&effects)? == row.try_get::<&[u8], _>("effects")?
                        && digest(&encode(&state)?) == row.try_get::<&[u8], _>("ledger_hash")?,
                    "catalog replay divergence at {}",
                    state.revision
                );
                replay = state;
            }
        }
        ensure!(replay == accepted.ledger, "catalog head mismatch");
        tx.commit().await?;
        Ok(accepted)
    }
}
