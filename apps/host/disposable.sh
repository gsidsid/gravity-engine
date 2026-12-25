#!/bin/bash
# Permit only a private temporary PostgreSQL cluster. No inherited database URL.
set -euo pipefail
umask 077
unset PGDATABASE PGHOST PGHOSTADDR PGUSER PGPORT PGPASSWORD PGOPTIONS PGSERVICE PGSERVICEFILE DATABASE_URL
base="$(mktemp -d /tmp/gravity.XXXXXXXX)"
child=""
cleanup() {
  if [[ -n "$child" ]]; then kill "$child" >/dev/null 2>&1 || true; wait "$child" || true; fi
  if [[ -f "$base/data/postmaster.pid" ]]; then pg_ctl -D "$base/data" -m fast -w stop >/dev/null; fi
  rm -rf -- "$base"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
export PGHOST="$base" PGUSER=gravity PGPORT=5432 PGDATABASE=postgres GRAVITY_PG_DIR="$base"
initdb -D "$base/data" --auth-local=trust --auth-host=reject --encoding=UTF8 --locale=C --username="$PGUSER" --no-instructions >/dev/null
# macOS refuses to start PostgreSQL when the shell sets no locale. The cluster is C.
LC_ALL=C pg_ctl -D "$base/data" -o "-k $base -h '' -c unix_socket_permissions=0700 -c max_wal_size=128MB -c min_wal_size=32MB -p $PGPORT" -l "$base/postgres.log" -w start >/dev/null
echo "Private PostgreSQL in $base, removed on exit. Stop with Ctrl+C." >&2
"$@" &
child=$!
wait "$child"
child=""
