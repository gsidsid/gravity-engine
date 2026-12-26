# Run a world on a server

This guide puts one world server behind a TLS proxy, either with Docker Compose or with systemd. The files are in [deploy](../deploy). Every host name in them is an example.

A GitHub check builds the container image on Linux and runs `deploy/check.sh IMAGE` with it: it serves a small world through the TLS proxy, restarts it, backs it up and restores it into an empty database. Run the same script with your own image before you rely on it.

## What runs

| Part | Role |
| --- | --- |
| `gravity-universe` | Serves one world. One server writes a world at a time. |
| `gravity-migrate` | Prepares the database, then exits. |
| PostgreSQL 16 | Holds the world. |
| A proxy | Ends TLS and limits each address. The server has no TLS. |

The web page that pilots load is not included. Serve it from any https address and name that address in `GRAVITY_ORIGIN`.

## Start with Docker Compose

You need Docker with Compose, a host name, and its certificate.

```sh
deploy/secrets.sh 2
cp deploy/.env.example deploy/.env
```

1. The first command makes the database passwords and a key for each of 2 pilots in `deploy/secrets`.
2. Edit `deploy/.env`.
3. Put `fullchain.pem` and `privkey.pem` in `deploy/secrets/tls`. The proxy runs as its own user, so both files must be readable (mode 644). The `secrets` folder itself is private to you.

```sh
docker compose -f deploy/compose.yaml up --build --detach
```

Compose starts the database, runs `gravity-migrate`, grants the server its rights, then starts the server and the proxy. Give each pilot their own key from `pilot_keys.json` over a private channel.

The database has no network. Programs on the machine reach it through a shared socket. All containers run as non-root users with read-only root file systems and no capabilities.

## Start with systemd

1. Copy `gravity-universe`, `gravity-migrate`, `deploy/start`, `LICENSE`, `NOTICE` and `rust-notices.txt` to the machine. The programs belong in `/opt/gravity/bin`. You can take all of them from `/opt/gravity` in the image. [Dependencies](dependencies.md) explains the notices.
2. Create a system user and group named `gravity`.
3. Prepare the database and its two roles as in [Use a managed PostgreSQL database](database.md). [grants.sql](../deploy/grants.sql) holds the grants.
4. Copy `deploy/universe.env.example` to `/etc/gravity/universe.env` and edit it.
5. Put the password of `gravity_runtime` in `/etc/gravity/runtime_password` and the pilot keys in `/etc/gravity/pilot_keys.json`. Both can belong to root with mode 600. systemd passes them to the server.
6. Install `deploy/gravity-universe.service`, then run `systemctl enable --now gravity-universe`.

The unit needs systemd 250 or later. The server listens on loopback port 8877. Put a proxy on the same machine and start from [nginx.conf.template](../deploy/nginx.conf.template), which says what to change without Docker.

## Settings

| Setting | Meaning |
| --- | --- |
| `GRAVITY_WORLD` | World to open or create |
| `GRAVITY_PROFILE` | `fleet`, `physical` or `mixed` |
| `GRAVITY_ACTORS` | Pilots the world has room for |
| `GRAVITY_ORIGIN` | Address of the web page, `https://host` or `https://host:port`. Leave out `:443`. |
| `GRAVITY_HOST` | Name the proxy answers to (Compose) |
| `GRAVITY_IMAGE` | Server image (Compose) |
| `GRAVITY_DATABASE` | Database name (Compose) |
| `GRAVITY_DATABASE_URL` | Database address without a password (systemd) |

Choose the world, profile and pilot count before the first start. They are part of the saved world. `gravity-universe --help` lists every option. To serve your own design, add `--blueprint FILE` with `--profile physical` to the server's command and mount the file read-only.

## Secrets

- `deploy/start` reads the database password from the file named in `GRAVITY_PASSWORD_FILE`. The password never appears in an environment variable or on a command line.
- To replace a pilot key, edit the file and restart the server. Keys are read only at the start.
- To replace a database password, change it in PostgreSQL with `\password`, then in the file, then restart.
- Keep `deploy/secrets`, `deploy/.env` and backups out of Git and out of images. The ignore files already do this.

## Limit each address

Keep the limits in the proxy. The server has 64 places for pilots, and a socket takes one only when its grant is accepted. Connections without a grant share 128 other places and have 5 seconds in all. When those are full, the oldest is dropped. A flood can then only keep pilots out if it opens more than 128 connections in the time a pilot needs to join, which is about 640 a second for pilots 200 ms away. The proxy limits are there to stop that.

The example allows each address 4 sockets, 2 requests a second with bursts of 12, and 5 seconds to send a request. A join takes up to 3 requests. Raise the socket limit if many pilots share one address.

The Compose example serves IPv4 only, because Docker can hide IPv6 addresses from the proxy. These limits don't stop an attacker with very many addresses. If your proxy sees every client under one address, as with rootless Docker or behind another load balancer, all pilots share one limit. Pass the real address through first.

## Health and logs

The operator port, 9877, stays on loopback and has no credentials.

| Path | Meaning |
| --- | --- |
| `/healthz` | 503 when the writer is stuck and a restart could help |
| `/readyz` | 200 when the world is committing |
| `/metrics` | Prometheus text, without pilot or world names |

With Compose, `docker compose -f deploy/compose.yaml ps` shows readiness. With systemd, use `curl http://127.0.0.1:9877/readyz`. Logs go to the container log or the journal. Docker restarts a server that exits, but not one that is only marked unhealthy, so alert on that yourself.

## Back up

```sh
mkdir -p -m 700 deploy/backups
backup="deploy/backups/world-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose -f deploy/compose.yaml exec -T database \
  sh -c 'PGPASSWORD="$(cat /run/secrets/admin_password)" exec pg_dump -U postgres -Fc world' \
  > "$backup.partial" && mv "$backup.partial" "$backup"
```

Each backup has its own name, and a file that ends in `.partial` is a failed one.

The dump is consistent while the server runs. It adds load, so take it at a quiet time. Copy it to another machine and restore it regularly to check it. With a managed database, use your provider's backups. `./gravity world --backup` is for local worlds only.

## Restore

Restore into a new, empty database, so that the old one stays as it was.

```sh
docker compose -f deploy/compose.yaml stop universe
docker compose -f deploy/compose.yaml exec -T database \
  sh -c 'PGPASSWORD="$(cat /run/secrets/admin_password)" exec createdb -U postgres restored'
docker compose -f deploy/compose.yaml exec -T database \
  sh -c 'PGPASSWORD="$(cat /run/secrets/admin_password)" exec pg_restore -U postgres --exit-on-error --single-transaction -d restored' \
  < deploy/backups/NAME.dump
docker compose -f deploy/compose.yaml exec -T database \
  sh -c 'PGPASSWORD="$(cat /run/secrets/admin_password)" exec vacuumdb -U postgres --analyze-only -d restored'
```

The last command gathers statistics, which a restored database lacks. Without them, replaying the history can take many times longer.

Set `GRAVITY_DATABASE=restored` in `deploy/.env`. Replay the whole history, then start:

```sh
docker compose -f deploy/compose.yaml run --rm --no-deps universe gravity-universe --world main --verify
docker compose -f deploy/compose.yaml up --detach
```

Use your own world name, and add `--profile` if it isn't `fleet`. Later backups must name the new database.

## Upgrade

1. Read the changelog. If the simulation rules changed, prepare a [world upgrade](world-upgrades.md) too.
2. Set a new tag in `GRAVITY_IMAGE` and build it with `docker compose -f deploy/compose.yaml build`. Keep the old image.
3. Stop the server with `docker compose -f deploy/compose.yaml stop universe`. The world is offline from here.
4. Take a backup now. One from before the stop lacks what pilots did after it.
5. Only if the rules changed: run `docker compose -f deploy/compose.yaml run --rm migrate`, gather statistics with the `vacuumdb` command from [Restore](#restore) for the live database, then run your world upgrade program. The new server refuses the world until both are done. The Compose file has no step for your program. It needs the same database address, secret and socket volume as the `migrate` service. It also needs the old rules name, which the old server printed when it started: `docker compose -f deploy/compose.yaml logs universe`.
6. Run `docker compose -f deploy/compose.yaml up --detach`. This runs the new `gravity-migrate` before the new server.

With systemd, stop the service, back up, replace the programs and notices, run the new `gravity-migrate` as the migration role and apply `grants.sql`. If the rules changed, run `vacuumdb --analyze-only` and your world upgrade as the migration role too. Then start.

If the rules changed, a page from the old build is refused with `INCOMPATIBLE`, and must be loaded again. Commands sent before the upgrade still take effect once: repeating one returns its first receipt.

A new PostgreSQL 16 image needs only a restart. A new major version needs a dump and a restore.

### How long the world is offline

A world upgrade replays the whole history, so its time grows with the age of the world. In the drill below, on a busy Apple M2, a world with one minute of history was upgraded in 0.5 to 0.9 s, and its pilots could command their ships again 1.7 to 2.3 s after the old server's last update. Longer histories have not been timed. Time yours on a restored copy first.

The drill does all of this with eight pilots who keep sending commands, on a private database:

```sh
apps/host/disposable.sh cargo test --release --locked -j 2 -p gravity-universe \
  --test upgrade_drill -- --ignored --nocapture
```

It prints the time of each step. `GRAVITY_DRILL_SECONDS` sets how long the pilots fly before and after the upgrade. It runs the programs directly, without containers or a proxy.

## Roll back

There is no downgrade. A server refuses a database that a newer build has changed. Restore the backup from before the upgrade into a new database, as in [Restore](#restore), set the old `GRAVITY_IMAGE`, and start. The restored world is exactly the one that was stopped. Everything after that backup is lost to it, and pilots who had played on see a gap in their events.

## Stop

`docker compose -f deploy/compose.yaml stop` and `systemctl stop gravity-universe` both finish the current commit and exit with status 0. `docker compose down --volumes` deletes the world.

## Known limits

- One server runs one world, with room for 64 pilots. There is no standby and no failover.
- The server stops if a pause of the machine or the database puts it half a second behind, and is then restarted. Pilots must reconnect. Give the database a fast local disk and don't share the machine with heavy work.
- In a physical world, many touching ships make every step slower, and pilots can crowd together on purpose. If strangers can join, start with `GRAVITY_ACTORS` at 32 or less for ships of up to 32 parts, then measure your own design. This number comes from one Mac. The server gives a crowd that is too heavy a slower clock of its own, and everyone else goes on at full speed. With `--one-clock` the world runs slowly for everyone until the crowd parts. Neither stops the world. Uneven ships, whose boxes do not line up, are different. When they meet at more than about 3 m/s each, a single tick can take up to 0.8 seconds, even with few ships. With 128 parts, only pressing together can take up to 1.9 seconds. Their region slows for that moment. With `--recover-stalls`, which implies `--one-clock`, a tick over 500 ms holds it instead. Fewer pilots do not prevent this. Keep such ships to about 16 parts. See [How many ships can crowd together](crowding.md).
- `fsync` and `synchronous_commit` must stay on.
- A flood of about 640 connections a second without a key can keep out new pilots who are 200 ms away. Pilots who have joined stay. The proxy limits are the protection against it.
- Certificates are not renewed for you. Reload the proxy after you replace one.
