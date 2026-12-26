# Use a managed PostgreSQL database

A world normally runs on the private local database that `./gravity world` starts. You need nothing here for that. Use this guide to keep a world in a PostgreSQL server that someone else runs.

## Choose the database

Set `GRAVITY_DATABASE_URL` in the environment of the server process:

```text
postgres://USER:PASSWORD@HOST:5432/DATABASE?sslmode=verify-full
```

- User, host and database are required. Percent-encode reserved characters in the password. You can leave the password out and use `PGPASSWORD` or a `.pgpass` file.
- The only parameters accepted are `sslmode`, `sslrootcert`, `sslcert`, `sslkey` and `application_name`.
- If `GRAVITY_PG_DIR` is also set, the connection is refused. That variable selects the private local database, so a local command cannot reach a deployed world by accident. `./gravity world` and `apps/host/disposable.sh` always set it.

The setting is a secret. Give it to the process from a secret store or a file that only the service account can read. Don't put it on a command line. Errors at startup and from `gravity-migrate` name the kind of failure and a PostgreSQL code. They never repeat the user, password, host or database. If a running server loses its connection and can't sign in again, PostgreSQL's own message reaches its log. That message can name the role and the database, but not the password or host.

## Encryption

Any host other than `localhost`, a loopback address or a local socket path must use TLS. The certificate and the host name are always checked. `require` and `verify-ca` are accepted and treated as `verify-full`. `disable`, `allow` and `prefer` are refused.

Public certificate authorities are built in. If your provider signs with its own authority, download its certificate and add `sslrootcert=/path/to/ca.pem`. That adds an authority and keeps the public ones, unlike `psql`. The operating system's certificate store is not used.

A local host uses no TLS unless you ask for `sslmode=verify-full`.

## Create two roles

One role owns the tables and changes them. The server uses the other, which can only read and write rows. Run this as an administrator in the world's database. Replace `world` with the database name, and set both passwords with your provider's tool or `\password`.

```sql
CREATE ROLE gravity_migrate LOGIN;
CREATE ROLE gravity_runtime LOGIN;
GRANT CONNECT ON DATABASE world TO gravity_migrate, gravity_runtime;
GRANT CREATE ON DATABASE world TO gravity_migrate;
```

Build the migration command and run it as `gravity_migrate`:

```sh
cargo build --locked --release -p gravity-store --bin gravity-migrate
target/release/gravity-migrate
```

It prints `schema ready`. Running it again changes nothing. Then connect as `gravity_migrate` and grant the runtime rights:

```sql
GRANT USAGE ON SCHEMA gravity TO gravity_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA gravity TO gravity_runtime;
GRANT INSERT ON gravity.frontier, gravity.cuts, gravity.history, gravity.outcomes,
  gravity.mail, gravity.deliveries, gravity.consumer_offsets, gravity.packed,
  gravity.passages, gravity.regions, gravity.placements TO gravity_runtime;
GRANT UPDATE ON gravity.frontier, gravity.cuts, gravity.history,
  gravity.consumer_offsets, gravity.passages, gravity.regions, gravity.placements TO gravity_runtime;
GRANT DELETE ON gravity.history, gravity.cuts TO gravity_runtime;
```

Start the server with the `gravity_runtime` setting. It never creates or changes a table. It stops with a clear message if the schema is missing, older or newer than the build, or different from it.

For each new build, stop the server, back up, run that build's `gravity-migrate`, grant rights on any new tables, then start the server. If the build also changes the simulation rules, [upgrade each world](world-upgrades.md) before you start it.

## If a world does not open

A server replays a world from its last full save before it opens it. If the result differs from what was saved, it stops and changes nothing. Back up the database before you try anything else.

| Error | What to do |
| --- | --- |
| `incompatible build, content or initial state` | Start the build and content that saved the world, or [upgrade the world](world-upgrades.md). |
| `state mismatch at tick N` or `effect mismatch at tick N` | Start the exact build that saved the world. If that build also refuses, restore the last backup that opens. Keep the refused copy and report the tick. |

A physical world saved under rules older than `gravity.physical.1.5.0` can report a state mismatch although nothing in it is wrong. It could happen once several ships had been close together. There is no repair for such a save, so go back to a backup that opens.

Development builds used the name `gravity.physical.1.5.0` before fast collisions were fixed. A world saved by one of them still opens, but collisions between its old ships report no push, so those ships are never wrecked. Create such a world again.

## Limits

- `synchronous_commit` and `fsync` must both read `on`. Any other value is refused.
- Connect to the primary server directly or through a pooler in session mode. Transaction pooling breaks prepared statements and the search path.
- Each server process opens up to 6 connections. One that shares its regions with other machines through a `Host` opens up to 12.
- Optional modules that keep their own tables are separate. [custody](../crates/custody) installs its schema with its own `install` call. The [cosmos](../crates/cosmos) catalog does the same with `Catalog::install`, and [its guide](cosmos.md) lists the rights to grant.
- `./gravity world --backup` and `--restore` work on local worlds only. Use your provider's backups for a managed database.

Run the checks with PostgreSQL 16 and OpenSSL on `PATH`:

```sh
cargo test --locked -p gravity-store --test connect -- --include-ignored
```
