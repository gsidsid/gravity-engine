//! How the store reaches PostgreSQL. The default is the private local socket
//! made by `gravity world` or `disposable.sh`. A managed database is used only
//! when GRAVITY_DATABASE_URL is set. No error from this file repeats any part
//! of that setting. See docs/database.md.
use anyhow::{Context, Result, anyhow, bail, ensure};
use sqlx::{
    Connection, PgConnection, PgPool,
    migrate::{MigrateError, Migrator},
    postgres::{PgConnectOptions, PgPoolOptions, PgSslMode},
};
use std::{
    collections::BTreeMap, fmt, io::ErrorKind, net::IpAddr, path::Path, str::FromStr,
    time::Duration,
};

const URL: &str = "GRAVITY_DATABASE_URL";
const SOCKET: &str = "GRAVITY_PG_DIR";
const POOL: u32 = 6;
const PATIENCE: Duration = Duration::from_secs(20);
/// Everything else is refused. In particular `host` would replace the checked
/// host, and `options` could replace the search path.
const PARAMETERS: [&str; 5] = [
    "sslmode",
    "sslrootcert",
    "sslcert",
    "sslkey",
    "application_name",
];
static MIGRATIONS: Migrator = sqlx::migrate!("./migrations");

/// Open the database chosen by the environment. The private socket is migrated
/// on the way. A managed database is only checked: see [`migrate`].
pub async fn connect() -> Result<PgPool> {
    match Managed::from_env()? {
        Some(database) => database.connect().await,
        None => private().await,
    }
}

/// Install or update the store's schema in the database chosen by the
/// environment. Run this with the migration role, never from a server.
pub async fn migrate() -> Result<()> {
    match Managed::from_env()? {
        Some(database) => database.migrate().await,
        None => {
            private().await?.close().await;
            Ok(())
        }
    }
}

/// A checked connection setting. It has no public way to read the secret back,
/// and its `Debug` form is empty.
#[derive(Clone)]
pub struct Managed(PgConnectOptions);
impl fmt::Debug for Managed {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("Managed(..)")
    }
}

impl Managed {
    /// `None` means the private socket. Setting both is refused, so a local
    /// command can never reach a deployed database by inheriting its setting.
    pub fn from_env() -> Result<Option<Self>> {
        let Some(url) = std::env::var_os(URL) else {
            return Ok(None);
        };
        ensure!(
            std::env::var_os(SOCKET).is_none(),
            "{URL} and {SOCKET} are both set. Unset one to choose the database"
        );
        let url = url
            .to_str()
            .with_context(|| format!("{URL} is not UTF-8"))?;
        Self::parse(url).map(Some)
    }

    /// Check a `postgres://` URL without opening a connection.
    pub fn parse(url: &str) -> Result<Self> {
        let rest = url
            .strip_prefix("postgres://")
            .or_else(|| url.strip_prefix("postgresql://"))
            .with_context(|| format!("{URL} must start with postgres://"))?;
        let (address, query) = rest.split_once('?').unwrap_or((rest, ""));
        // sqlx fills gaps from the login name and PG variables. Require all
        // three parts, so a mistyped setting cannot pick another database.
        let parts = address.split_once('/').and_then(|(authority, name)| {
            let (login, host) = authority.rsplit_once('@')?;
            let user = login.split(':').next()?;
            (!user.is_empty()
                && !host.is_empty()
                && !host.starts_with(':')
                && !name.is_empty()
                && !name.contains(['/', '@']))
            .then_some(())
        });
        ensure!(
            parts.is_some() && !rest.contains('#'),
            "{URL} must be postgres://USER:PASSWORD@HOST:PORT/DATABASE. \
             Percent-encode reserved characters in the password"
        );
        let mut mode = None;
        for pair in query.split('&').filter(|pair| !pair.is_empty()) {
            // sqlx logs the values of parameters it does not know.
            let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
            ensure!(
                PARAMETERS.contains(&key),
                "{URL} has an unsupported parameter. Use only {}",
                PARAMETERS.join(", ")
            );
            if key == "sslmode" {
                ensure!(mode.is_none(), "{URL} sets sslmode twice");
                mode = Some(value);
            }
        }
        let mut options = PgConnectOptions::from_str(url)
            .map_err(|_| anyhow!("{URL} is not a valid PostgreSQL URL"))?;
        // The URL form of an IPv6 address has brackets. The resolver does not.
        if let Some(address) = options
            .get_host()
            .strip_prefix('[')
            .and_then(|host| host.strip_suffix(']'))
            .map(str::to_owned)
        {
            options = options.host(&address);
        }
        let local = options.get_socket().is_some() || is_local(options.get_host());
        let tls = match mode {
            // An encrypted link to an unverified server still gives it the
            // password, so every TLS mode checks the certificate and name.
            Some("require" | "verify-ca" | "verify-full") => PgSslMode::VerifyFull,
            None if !local => PgSslMode::VerifyFull,
            None | Some("disable") if local => PgSslMode::Disable,
            Some("disable" | "allow" | "prefer") if !local => {
                bail!("{URL} must use sslmode=verify-full, because this host is not local")
            }
            _ => bail!(
                "{URL} has an unsupported sslmode. Use verify-full, or disable for a local host"
            ),
        };
        Ok(Self(
            options
                .ssl_mode(tls)
                .options([("search_path", "gravity,pg_catalog")]),
        ))
    }

    /// Open a pool on a schema that already matches this build. This changes
    /// nothing in the database, so the role needs no schema rights.
    pub async fn connect(&self) -> Result<PgPool> {
        let mut db = self.open().await?;
        current(&mut db).await?;
        let _ = db.close().await;
        self.pool().await
    }

    async fn pool(&self) -> Result<PgPool> {
        PgPoolOptions::new()
            .max_connections(POOL)
            .acquire_timeout(PATIENCE)
            .connect_with(self.0.clone())
            .await
            .map_err(|e| explain(&e))
    }

    /// Install or update the schema, then check it.
    pub async fn migrate(&self) -> Result<()> {
        let db = self.open().await?;
        let _ = db.close().await;
        install(&self.0).await.map_err(|e| match &e {
            MigrateError::Execute(e) | MigrateError::ExecuteMigration(e, _) => explain(e),
            // The remaining kinds only name migration versions.
            other => anyhow!("cannot migrate: {other}"),
        })?;
        let mut db = self.open().await?;
        current(&mut db).await?;
        let _ = db.close().await;
        Ok(())
    }

    /// One plain connection first. A pool retries a refused connection and then
    /// reports only a timeout.
    async fn open(&self) -> Result<PgConnection> {
        let mut db = tokio::time::timeout(PATIENCE, PgConnection::connect_with(&self.0))
            .await
            .map_err(|_| anyhow!("the database did not answer in {} s", PATIENCE.as_secs()))?
            .map_err(|e| explain(&e))?;
        durable(&mut db).await?;
        Ok(db)
    }
}

fn is_local(host: &str) -> bool {
    host.eq_ignore_ascii_case("localhost")
        || host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}

async fn private() -> Result<PgPool> {
    let socket = std::env::var(SOCKET).context("start through gravity world or disposable.sh")?;
    ensure!(
        socket.starts_with("/tmp/gravity.")
            && !socket[13..].contains('/')
            && Path::new(&socket).join(".s.PGSQL.5432").exists(),
        "expected private loopback socket"
    );
    let options = PgConnectOptions::new()
        .socket(&socket)
        .username("gravity")
        .database("postgres")
        .port(5432)
        .options([("search_path", "gravity,pg_catalog")]);
    let first = single(&options).await?;
    durable(&mut *first.acquire().await?).await?;
    first.close().await;
    install(&options).await?;
    Ok(PgPoolOptions::new()
        .max_connections(POOL)
        .connect_with(options)
        .await?)
}

/// A pool of one. Unlike a plain connection it waits while the database is still
/// starting or has no free connection.
async fn single(options: &PgConnectOptions) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(1)
        .connect_with(options.clone())
        .await
}

async fn durable(db: &mut PgConnection) -> Result<()> {
    let settings: (String, String) =
        sqlx::query_as("SELECT current_setting('synchronous_commit'), current_setting('fsync')")
            .fetch_one(db)
            .await
            .map_err(|e| explain(&e))?;
    ensure!(
        settings == ("on".into(), "on".into()),
        "durable synchronous commits required"
    );
    Ok(())
}

/// Create or update the schema. Open every connection that is to use it afterwards.
/// PostgreSQL resolves a connection's search path once. If another server commits the
/// new schema at that moment, the connection can miss it for as long as it lives.
async fn install(options: &PgConnectOptions) -> Result<(), MigrateError> {
    let first = single(options).await?;
    let mut tx = first.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(31074856)")
        .execute(&mut *tx)
        .await?;
    // CREATE SCHEMA IF NOT EXISTS needs CREATE on the database even when the
    // schema exists. An administrator may have made it for this role.
    let exists: bool = sqlx::query_scalar("SELECT to_regnamespace('gravity') IS NOT NULL")
        .fetch_one(&mut *tx)
        .await?;
    if !exists {
        sqlx::query("CREATE SCHEMA gravity")
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    first.close().await;
    let pool = single(options).await?;
    MIGRATIONS.run(&pool).await?;
    pool.close().await;
    Ok(())
}

/// Require exactly this build's migrations, without taking a lock or writing.
async fn current(db: &mut PgConnection) -> Result<()> {
    const RUN: &str = "Run gravity-migrate from this build with the migration role";
    let rows: Vec<(i64, Vec<u8>, bool)> =
        sqlx::query_as("SELECT version,checksum,success FROM gravity._sqlx_migrations")
            .fetch_all(&mut *db)
            .await
            .map_err(|e| match code(&e).as_deref() {
                Some("42P01" | "3F000") => anyhow!("the database has no Gravity schema. {RUN}"),
                Some("42501") => anyhow!(
                    "this role cannot read the Gravity schema. \
                     Grant it the runtime rights in docs/database.md"
                ),
                _ => explain(&e),
            })?;
    let mut applied: BTreeMap<_, _> = rows
        .into_iter()
        .map(|(v, sum, ok)| (v, (sum, ok)))
        .collect();
    for migration in MIGRATIONS.iter() {
        let version = migration.version;
        let Some((checksum, success)) = applied.remove(&version) else {
            bail!("the database is missing migration {version}. {RUN}")
        };
        ensure!(success, "migration {version} did not finish");
        ensure!(
            checksum == *migration.checksum,
            "migration {version} in the database differs from this build"
        );
    }
    if let Some(version) = applied.keys().next() {
        bail!("the database has migration {version}, which is newer than this build")
    }
    // A migration can need a right that the role doesn't have yet. Without this one, a
    // world would only stop at its first extra checkpoint. A role that only reads is fine.
    let granted: bool = sqlx::query_scalar(
        "SELECT has_table_privilege('gravity.cuts','DELETE')
             OR NOT has_table_privilege('gravity.cuts','INSERT')",
    )
    .fetch_one(db)
    .await
    .map_err(|e| explain(&e))?;
    ensure!(
        granted,
        "this role cannot delete from gravity.cuts. \
         Grant it the runtime rights in docs/database.md again"
    );
    Ok(())
}

fn code(error: &sqlx::Error) -> Option<String> {
    Some(error.as_database_error()?.code()?.into_owned())
}

/// Driver and server messages can hold the user, host or database name. Keep
/// only the kind of failure, and drop the source so `{:#}` cannot reveal it.
fn explain(error: &sqlx::Error) -> anyhow::Error {
    if let Some(code) = code(error) {
        return match code.as_str() {
            "28P01" | "28000" => anyhow!("the database refused the sign-in ({code})"),
            "3D000" => anyhow!("the named database does not exist ({code})"),
            "42501" => anyhow!("the database role lacks a required right ({code})"),
            "53300" => anyhow!("the database has no free connections ({code})"),
            _ => anyhow!("the database reported error {code}"),
        };
    }
    match error {
        sqlx::Error::Io(e) if e.kind() == ErrorKind::NotFound => {
            anyhow!("a certificate file or local socket named in the setting does not exist")
        }
        // The TLS library reports a rejected certificate as invalid data.
        sqlx::Error::Io(e) if e.kind() != ErrorKind::InvalidData => {
            anyhow!("cannot reach the database: {}", e.kind())
        }
        sqlx::Error::Tls(_) | sqlx::Error::Io(_) => anyhow!(
            "the TLS connection failed. The server must offer TLS with a certificate \
             for this host name, from a public authority or the one in sslrootcert"
        ),
        sqlx::Error::PoolTimedOut => anyhow!("the database did not answer in time"),
        sqlx::Error::Configuration(_) => anyhow!("the connection setting is not usable"),
        _ => anyhow!("the database connection failed"),
    }
}
