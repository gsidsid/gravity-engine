//! The database tests start their own PostgreSQL with TLS and password sign-in.
//! `::ffff:127.0.0.1` reaches this machine but is not a loopback address, so it
//! takes the same path as a remote host.
use anyhow::{Result, ensure};
use gravity_authority::*;
use gravity_fleet::*;
use gravity_store::*;
use sqlx::Executor;
use std::{
    fs,
    io::{Read, Write},
    net::{Shutdown, TcpListener},
    os::unix::net::{UnixListener, UnixStream},
    path::{Path, PathBuf},
    process::{Command, Output},
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
    thread,
};

const PASSWORD: &str = "s3cret-Pa55";
const REMOTE: &str = "[::ffff:127.0.0.1]";

fn refusal(url: &str) -> String {
    let error = Managed::parse(url).expect_err("accepted");
    format!("{error:#} {error:?}")
}
/// No error may hold any part of the setting.
fn clean(message: &str, parts: &[&str]) {
    for part in parts {
        assert!(!message.contains(part), "a secret part is in: {message}");
    }
}
fn schema_command(vars: &[(&str, &str)]) -> Output {
    let mut command = Command::new(env!("CARGO_BIN_EXE_gravity-migrate"));
    command
        .env_remove("GRAVITY_PG_DIR")
        .env_remove("GRAVITY_DATABASE_URL")
        .env_remove("RUST_BACKTRACE");
    command.envs(vars.iter().copied()).output().unwrap()
}
fn stderr(output: &Output) -> String {
    assert!(!output.status.success(), "command succeeded");
    String::from_utf8_lossy(&output.stderr).into_owned()
}

#[test]
fn a_remote_host_must_use_checked_tls() {
    for host in [
        "db.example.test",
        "10.0.0.5",
        REMOTE,
        "localhost.example.test",
        "0.0.0.0",
    ] {
        for mode in ["disable", "allow", "prefer"] {
            let message = refusal(&format!(
                "postgres://hal:{PASSWORD}@{host}/world?sslmode={mode}"
            ));
            assert!(message.contains("verify-full"), "{message}");
            clean(&message, &["hal", PASSWORD, host, "world"]);
        }
        for tail in [
            "",
            "?sslmode=require",
            "?sslmode=verify-ca",
            "?sslmode=verify-full",
        ] {
            Managed::parse(&format!("postgres://hal:{PASSWORD}@{host}/world{tail}")).unwrap();
        }
    }
    for host in ["localhost", "127.0.0.1", "[::1]", "%2Ftmp%2Fsocket"] {
        for tail in ["", "?sslmode=disable", "?sslmode=verify-full"] {
            Managed::parse(&format!("postgres://hal:{PASSWORD}@{host}/world{tail}")).unwrap();
        }
    }
}

#[test]
fn a_bad_setting_is_refused_without_repeating_it() {
    let bad = [
        "",
        "s3cret-Pa55",
        "mysql://hal:s3cret-Pa55@db.example.test/world",
        "postgres://db.example.test/world",
        "postgres://:s3cret-Pa55@db.example.test/world",
        "postgres://hal:s3cret-Pa55@/world",
        "postgres://hal:s3cret-Pa55@:5432/world",
        "postgres://hal:s3cret-Pa55@db.example.test",
        "postgres://hal:s3cret-Pa55@db.example.test/",
        "postgres://hal:s3cret-Pa55@db.example.test:port/world",
        // Reserved characters left as they are in the password.
        "postgres://hal:12/s3cret-Pa55@db.example.test/world",
        "postgres://hal:12?s3cret-Pa55@db.example.test/world",
        "postgres://hal:12#s3cret-Pa55@db.example.test/world",
        // A parameter must not move the connection or weaken it.
        "postgres://hal:s3cret-Pa55@localhost/world?host=db.example.test",
        "postgres://hal:s3cret-Pa55@localhost/world?hostaddr=10.0.0.5",
        "postgres://hal:s3cret-Pa55@localhost/world?h%6Fst=db.example.test",
        "postgres://hal@db.example.test/world?password=s3cret-Pa55",
        "postgres://hal:s3cret-Pa55@db.example.test/world?options=-csearch_path=x",
        "postgres://hal:s3cret-Pa55@db.example.test/world?sslmode=verify-full&sslmode=disable",
        "postgres://hal:s3cret-Pa55@db.example.test/world?sslmode=s3cret-Pa55",
    ];
    for url in bad {
        clean(&refusal(url), &["hal", PASSWORD, "example", "10.0.0.5"]);
    }
    let good = Managed::parse("postgres://hal:s3cret-Pa55@db.example.test/world").unwrap();
    assert_eq!(format!("{good:?}"), "Managed(..)");
}

#[test]
fn the_environment_must_name_exactly_one_database() {
    let url = format!("postgres://hal:{PASSWORD}@db.example.test/world");
    // With no setting the private socket is still the only choice.
    assert!(stderr(&schema_command(&[])).contains("start through gravity world"));
    // Its path check still applies, and DATABASE_URL is still ignored.
    let elsewhere = schema_command(&[("GRAVITY_PG_DIR", "/var/run"), ("DATABASE_URL", &url)]);
    assert!(stderr(&elsewhere).contains("expected private loopback socket"));
    let both = stderr(&schema_command(&[
        ("GRAVITY_PG_DIR", "/tmp/gravity.none"),
        ("GRAVITY_DATABASE_URL", &url),
    ]));
    assert!(both.contains("both set"), "{both}");
    let plain = stderr(&schema_command(&[(
        "GRAVITY_DATABASE_URL",
        &format!("{url}?sslmode=disable"),
    )]));
    assert!(plain.contains("verify-full"), "{plain}");
    clean(&(both + &plain), &["hal", PASSWORD, "example"]);
}

/// The server declines TLS. The client must hang up before it sends a name.
#[tokio::test]
async fn a_server_without_tls_learns_nothing() {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    let server = std::thread::spawn(move || {
        let (mut peer, _) = listener.accept().unwrap();
        let mut request = [0; 8];
        peer.read_exact(&mut request).unwrap();
        peer.write_all(b"N").unwrap();
        let mut rest = Vec::new();
        let _ = peer.read_to_end(&mut rest);
        (request, rest)
    });
    let database = Managed::parse(&format!(
        "postgres://hal:{PASSWORD}@{REMOTE}:{port}/world?sslmode=require"
    ))
    .unwrap();
    let message = format!("{:?}", database.connect().await.unwrap_err());
    assert!(message.contains("TLS connection failed"), "{message}");
    clean(&message, &["hal", PASSWORD, "127.0.0.1", "world"]);
    let (request, rest) = server.join().unwrap();
    assert_eq!(request, [0, 0, 0, 8, 4, 210, 22, 47], "not a TLS request");
    assert!(rest.is_empty());
}

/// A PostgreSQL server that is removed with this value.
struct Cluster {
    base: PathBuf,
    port: u16,
}
impl Drop for Cluster {
    fn drop(&mut self) {
        let _ = Command::new("pg_ctl")
            .args(["-m", "immediate", "-w", "stop", "-D"])
            .arg(self.base.join("data"))
            .output();
        let _ = fs::remove_dir_all(&self.base);
    }
}
fn run(program: &str, args: &[&str], dir: &Path) {
    let output = Command::new(program)
        .args(args)
        .current_dir(dir)
        .env("LC_ALL", "C")
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "{program}: {}",
        String::from_utf8_lossy(&output.stderr)
    );
}
impl Cluster {
    fn start(name: &str) -> Self {
        let port = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        let base = std::env::temp_dir().join(format!("gravity-tls-{}-{name}", std::process::id()));
        fs::create_dir(&base).unwrap();
        let cluster = Self { base, port };
        let dir = &cluster.base;
        fs::write(dir.join("pw"), PASSWORD).unwrap();
        run(
            "initdb",
            &[
                "-D",
                "data",
                "-U",
                "admin",
                "--pwfile=pw",
                "-A",
                "scram-sha-256",
                "--locale=C",
                "-E",
                "UTF8",
            ],
            dir,
        );
        // One authority that signed the server, and one that did not.
        for ca in ["ca", "other"] {
            run(
                "openssl",
                &[
                    "req",
                    "-x509",
                    "-newkey",
                    "rsa:2048",
                    "-nodes",
                    "-days",
                    "2",
                    "-subj",
                    &format!("/CN={ca}"),
                    "-keyout",
                    &format!("{ca}.key"),
                    "-out",
                    &format!("{ca}.pem"),
                ],
                dir,
            );
        }
        run(
            "openssl",
            &[
                "req",
                "-newkey",
                "rsa:2048",
                "-nodes",
                "-subj",
                "/CN=server",
                "-keyout",
                "data/server.key",
                "-out",
                "server.csr",
            ],
            dir,
        );
        fs::write(
            dir.join("san"),
            "subjectAltName=IP:::ffff:127.0.0.1\nbasicConstraints=CA:FALSE\n",
        )
        .unwrap();
        run(
            "openssl",
            &[
                "x509",
                "-req",
                "-in",
                "server.csr",
                "-CA",
                "ca.pem",
                "-CAkey",
                "ca.key",
                "-CAcreateserial",
                "-days",
                "2",
                "-extfile",
                "san",
                "-out",
                "data/server.crt",
            ],
            dir,
        );
        run("chmod", &["600", "data/server.key"], dir);
        fs::write(
            dir.join("data/pg_hba.conf"),
            "hostssl all all 127.0.0.1/32 scram-sha-256\n",
        )
        .unwrap();
        let options = format!(
            "-p {port} -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c ssl=on"
        );
        run(
            "pg_ctl",
            &["-D", "data", "-w", "-l", "log", "-o", &options, "start"],
            dir,
        );
        cluster
    }
    fn url(&self, role: &str, database: &str, ca: &str) -> String {
        self.at(REMOTE, role, PASSWORD, database, ca)
    }
    fn at(&self, host: &str, role: &str, password: &str, database: &str, ca: &str) -> String {
        format!(
            "postgres://{role}:{password}@{host}:{}/{database}?sslmode=verify-full&sslrootcert={}",
            self.port,
            self.base.join(ca).display()
        )
    }
    /// Set up the server without the code under test.
    async fn admin(&self, database: &str) -> Result<sqlx::PgPool> {
        let port = self.port;
        let url =
            format!("postgres://admin:{PASSWORD}@127.0.0.1:{port}/{database}?sslmode=require");
        Ok(sqlx::PgPool::connect(&url).await?)
    }
}
/// The guide's SQL is what the test runs.
fn guide() -> Vec<String> {
    let text = include_str!("../../../docs/database.md");
    let blocks: Vec<String> = text
        .split("```sql\n")
        .skip(1)
        .map(|block| block.split("```").next().unwrap().to_owned())
        .collect();
    assert_eq!(blocks.len(), 2);
    blocks
}
fn world() -> Domain<Fleet> {
    Domain::new(0, 60, formation(0, 2, Access::SharedService).unwrap()).unwrap()
}
async fn failure(url: &str) -> String {
    let error = Managed::parse(url).unwrap().connect().await.unwrap_err();
    let message = format!("{error:#} {error:?}");
    clean(
        &message,
        &[
            "gravity_runtime",
            "gravity_migrate",
            "nobody",
            PASSWORD,
            "wrong-pass",
            "127.0.0.1",
            "7f00",
            "elsewhere",
            ".pem",
        ],
    );
    message
}

#[tokio::test]
#[ignore = "starts postgres with TLS"]
async fn a_runtime_role_runs_a_migrated_world_and_changes_no_schema() -> Result<()> {
    let cluster = Cluster::start("roles");
    let [roles, rights] = guide().try_into().unwrap();
    cluster
        .admin("postgres")
        .await?
        .execute("CREATE DATABASE world")
        .await?;
    let admin = cluster.admin("world").await?;
    admin.execute(roles.as_str()).await?;
    for role in ["gravity_migrate", "gravity_runtime"] {
        admin
            .execute(format!("ALTER ROLE {role} PASSWORD '{PASSWORD}'").as_str())
            .await?;
    }
    let owner = cluster.url("gravity_migrate", "world", "ca.pem");
    let runtime = cluster.url("gravity_runtime", "world", "ca.pem");

    // Unmigrated: the server role is told what to do and leaves no trace.
    let missing = failure(&runtime).await;
    assert!(
        missing.contains("no Gravity schema") && missing.contains("gravity-migrate"),
        "{missing}"
    );
    let denied = Managed::parse(&runtime)?
        .migrate()
        .await
        .unwrap_err()
        .to_string();
    assert!(denied.contains("lacks a required right"), "{denied}");
    let made: bool = sqlx::query_scalar("SELECT to_regnamespace('gravity') IS NOT NULL")
        .fetch_one(&admin)
        .await?;
    assert!(!made);

    // The real command, twice.
    for _ in 0..2 {
        let output = schema_command(&[("GRAVITY_DATABASE_URL", &owner)]);
        ensure!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        assert_eq!(output.stdout, b"schema ready\n");
        assert!(output.stderr.is_empty());
    }
    let ungranted = failure(&runtime).await;
    assert!(ungranted.contains("docs/database.md"), "{ungranted}");
    Managed::parse(&owner)?
        .connect()
        .await?
        .execute(rights.as_str())
        .await?;
    // An installation from before the last migration has all rights but one.
    admin
        .execute("REVOKE DELETE ON gravity.cuts FROM gravity_runtime")
        .await?;
    let outdated = failure(&runtime).await;
    assert!(outdated.contains("gravity.cuts"), "{outdated}");
    admin
        .execute("GRANT DELETE ON gravity.cuts TO gravity_runtime")
        .await?;

    // A whole life of a world: write, checkpoint, deliver, pack, recover, audit.
    let pool = Managed::parse(&runtime)?.connect().await?;
    let encrypted: bool =
        sqlx::query_scalar("SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()")
            .fetch_one(&pool)
            .await?;
    assert!(encrypted);
    let key = Key::new("managed", "a")?;
    let mut journal = Journal::acquire(pool.clone(), key.clone(), "tests.v1", world()).await?;
    journal
        .commit(&[Input::Command(Request {
            session: Session {
                actor: 1,
                id: "a".into(),
            },
            issue: "new".into(),
            rtt_us: 200_000,
            order: Order {
                id: "one".into(),
                slot: flight_slot(1),
                epoch: 1,
                config: 1,
                expires_us: 1_000_000,
                lease: "".into(),
                op: Op::Claim,
            },
        })])
        .await?;
    for _ in 0..4 {
        journal
            .commit_linked(&[], true, async |_, _, _| Ok(()))
            .await?;
    }
    assert!(journal.maintenance().drain("feed").await? > 0);
    assert_eq!(journal.maintenance().compact().await?, 5);
    let again = Journal::acquire(pool.clone(), key.clone(), "tests.v1", world()).await?;
    assert_eq!((again.state().tick, again.fence()), (5, 2));
    assert_eq!(audit::<Fleet>(&pool, &key, "tests.v1").await?.replayed, 5);

    for forbidden in [
        "CREATE TABLE gravity.extra (n int)",
        "ALTER TABLE gravity.mail ADD COLUMN n int",
        "DROP TABLE gravity.deliveries",
        "CREATE SCHEMA extra",
        "DELETE FROM gravity.outcomes",
        "UPDATE gravity.outcomes SET tick=0",
        "UPDATE gravity._sqlx_migrations SET success=false",
    ] {
        let error = pool.execute(forbidden).await.unwrap_err();
        let code = error.as_database_error().and_then(|e| e.code()).unwrap();
        assert_eq!(code, "42501", "{forbidden}");
    }

    // A schema from another build is refused in every direction.
    for (change, undo, expected) in [
        (
            "UPDATE gravity._sqlx_migrations SET version=9999 WHERE version=3",
            "UPDATE gravity._sqlx_migrations SET version=3 WHERE version=9999",
            "missing migration 3",
        ),
        (
            "INSERT INTO gravity._sqlx_migrations VALUES(9999,'later',now(),true,'x',0)",
            "DELETE FROM gravity._sqlx_migrations WHERE version=9999",
            "newer than this build",
        ),
        (
            "UPDATE gravity._sqlx_migrations SET success=false WHERE version=2",
            "UPDATE gravity._sqlx_migrations SET success=true WHERE version=2",
            "did not finish",
        ),
        (
            "UPDATE gravity._sqlx_migrations SET checksum=checksum||'x' WHERE version=1",
            "UPDATE gravity._sqlx_migrations SET checksum=substr(checksum,1,length(checksum)-1) WHERE version=1",
            "differs from this build",
        ),
    ] {
        admin.execute(change).await?;
        let message = failure(&runtime).await;
        assert!(message.contains(expected), "{message}");
        admin.execute(undo).await?;
    }
    admin
        .execute("ALTER ROLE gravity_runtime SET synchronous_commit=off")
        .await?;
    let unsafe_commits = failure(&runtime).await;
    assert!(
        unsafe_commits.contains("durable synchronous commits"),
        "{unsafe_commits}"
    );
    admin
        .execute("ALTER ROLE gravity_runtime RESET synchronous_commit")
        .await?;
    Managed::parse(&runtime)?.connect().await?;
    Ok(())
}

#[tokio::test]
#[ignore = "starts postgres with TLS"]
async fn failed_connections_name_the_problem_and_no_secret() -> Result<()> {
    let cluster = Cluster::start("errors");
    // Signed by an authority that this client was not given.
    let missing = failure(&cluster.url("admin", "postgres", "missing.pem")).await;
    assert!(missing.contains("certificate file"), "{missing}");
    let stranger = failure(&cluster.url("admin", "postgres", "other.pem")).await;
    assert!(stranger.contains("TLS connection failed"), "{stranger}");
    // The certificate is good, but for another address.
    let misnamed = failure(&cluster.at("127.0.0.1", "admin", PASSWORD, "postgres", "ca.pem")).await;
    assert!(misnamed.contains("TLS connection failed"), "{misnamed}");
    for (role, password, database, expected) in [
        ("admin", "wrong-pass", "postgres", "refused the sign-in"),
        ("nobody", PASSWORD, "postgres", "refused the sign-in"),
        ("admin", PASSWORD, "elsewhere", "does not exist"),
    ] {
        let message = failure(&cluster.at(REMOTE, role, password, database, "ca.pem")).await;
        assert!(message.contains(expected), "{message}");
    }
    let free = TcpListener::bind("127.0.0.1:0")?.local_addr()?.port();
    let closed = failure(&format!(
        "postgres://nobody:{PASSWORD}@{REMOTE}:{free}/elsewhere"
    ))
    .await;
    assert!(closed.contains("cannot reach the database"), "{closed}");
    // The same holds for what an operator sees.
    let shown = stderr(&schema_command(&[(
        "GRAVITY_DATABASE_URL",
        &cluster.at(REMOTE, "nobody", "wrong-pass", "postgres", "ca.pem"),
    )]));
    assert!(shown.contains("refused the sign-in"), "{shown}");
    clean(&shown, &["nobody", "wrong-pass", "7f00", "127.0.0.1"]);
    Ok(())
}

/// A host may open the store from a spawned task.
#[test]
fn connection_futures_can_move_between_threads() {
    fn movable<T: Send>(_: T) {}
    movable(connect());
    movable(migrate());
}

/// Stand before the real database and refuse every other connection with `code`, as
/// PostgreSQL does while it recovers from a crash or has no free connection.
fn refusing(dir: &Path, code: &'static str) -> Arc<AtomicUsize> {
    let real = Path::new(&std::env::var("GRAVITY_PG_DIR").unwrap()).join(".s.PGSQL.5432");
    let listener = UnixListener::bind(dir.join(".s.PGSQL.5432")).unwrap();
    let refused = Arc::new(AtomicUsize::new(0));
    let count = refused.clone();
    thread::spawn(move || {
        for (i, client) in listener.incoming().enumerate() {
            let mut client = client.unwrap();
            if i % 2 == 1 {
                let mut server = UnixStream::connect(&real).unwrap();
                let (mut a, mut b) = (client.try_clone().unwrap(), server.try_clone().unwrap());
                thread::spawn(move || {
                    let _ = std::io::copy(&mut a, &mut b);
                    let _ = b.shutdown(Shutdown::Both);
                });
                thread::spawn(move || {
                    let _ = std::io::copy(&mut server, &mut client);
                    let _ = client.shutdown(Shutdown::Both);
                });
                continue;
            }
            // Each request starts with its length. The one with code 80877103 asks
            // for TLS and is followed by the real one.
            loop {
                let mut head = [0; 8];
                client.read_exact(&mut head).unwrap();
                let length = u32::from_be_bytes(head[..4].try_into().unwrap()) as usize;
                client.read_exact(&mut vec![0; length - 8]).unwrap();
                if head[4..] != 80_877_103u32.to_be_bytes() {
                    break;
                }
                client.write_all(b"N").unwrap();
            }
            let fields = format!("SFATAL\0VFATAL\0C{code}\0Mnot now\0\0");
            client.write_all(b"E").unwrap();
            let length = fields.len() as u32 + 4;
            client.write_all(&length.to_be_bytes()).unwrap();
            client.write_all(fields.as_bytes()).unwrap();
            count.fetch_add(1, Ordering::Relaxed);
        }
    });
    refused
}
fn waits_for_a_database_that_answers(code: &'static str) {
    let dir = PathBuf::from(format!("/tmp/gravity.wait-{}-{code}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let refused = refusing(&dir, code);
    let output = schema_command(&[("GRAVITY_PG_DIR", dir.to_str().unwrap())]);
    fs::remove_dir_all(&dir).unwrap();
    let message = String::from_utf8_lossy(&output.stderr);
    assert!(output.status.success(), "{message}");
    // The first look, the schema, the migrations and the world's own pool.
    assert_eq!(refused.load(Ordering::Relaxed), 4);
}
#[test]
#[ignore = "private postgres"]
fn a_world_waits_for_a_database_that_is_still_starting() {
    waits_for_a_database_that_answers("57P03");
}
#[test]
#[ignore = "private postgres"]
fn a_world_waits_for_a_free_connection() {
    waits_for_a_database_that_answers("53300");
}

/// A connection that was open before the schema existed can miss it for good. Hold the
/// lock that guards its creation, so that four new worlds all have one open by then.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn worlds_on_a_new_database_use_no_connection_older_than_its_schema() -> Result<()> {
    let options = sqlx::postgres::PgConnectOptions::new()
        .socket(std::env::var("GRAVITY_PG_DIR")?)
        .username("gravity")
        .database("postgres");
    let admin = sqlx::PgPool::connect_with(options).await?;
    // Other tests of this cluster may have made the schema. Put theirs aside.
    let used: bool = sqlx::query_scalar("SELECT to_regnamespace('gravity') IS NOT NULL")
        .fetch_one(&admin)
        .await?;
    if used {
        admin
            .execute("ALTER SCHEMA gravity RENAME TO aside")
            .await?;
    }
    let mut lock = admin.begin().await?;
    lock.execute("SELECT pg_advisory_xact_lock(31074856)")
        .await?;
    let worlds: Vec<_> = (0..4).map(|_| tokio::spawn(connect())).collect();
    let early: Vec<i32> = loop {
        let waiting: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM pg_locks
             WHERE locktype='advisory' AND objid=31074856 AND NOT granted",
        )
        .fetch_one(&admin)
        .await?;
        if waiting == 4 {
            break sqlx::query_scalar("SELECT pid FROM pg_stat_activity")
                .fetch_all(&admin)
                .await?;
        }
        ensure!(
            !worlds.iter().any(|w| w.is_finished()),
            "a world did not wait"
        );
        tokio::time::sleep(std::time::Duration::from_millis(5)).await;
    };
    lock.commit().await?;
    for world in worlds {
        let pool = world.await??;
        let mut held = vec![];
        for _ in 0..pool.options().get_max_connections() {
            let mut db = pool.acquire().await?;
            let pid: i32 = sqlx::query_scalar("SELECT pg_backend_pid()")
                .fetch_one(&mut *db)
                .await?;
            ensure!(
                !early.contains(&pid),
                "a connection is older than the schema"
            );
            db.execute("SELECT 1 FROM frontier").await?;
            held.push(db);
        }
        drop(held);
        pool.close().await;
    }
    if used {
        admin.execute("DROP SCHEMA gravity CASCADE").await?;
        admin
            .execute("ALTER SCHEMA aside RENAME TO gravity")
            .await?;
    }
    Ok(())
}
