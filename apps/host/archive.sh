#!/bin/bash
# Run from the workspace root. Only restore trusted local archives.
set -euo pipefail
umask 077
mode="${1:?snapshot or restore}"
archive="${2:?supply an archive path}"
seed="${3:-17}"
socket="${4:-${GRAVITY_PG_DIR:-}}"
[[ "$socket" =~ ^/tmp/gravity\.[a-zA-Z0-9]+$ && -S "$socket/.s.PGSQL.5432" && -O "$socket" ]] || {
  echo "Use apps/host/disposable.sh or pass the active local socket directory." >&2; exit 2;
}
[[ "$seed" =~ ^[0-9]+$ ]] || exit 2
unset PGHOSTADDR PGPASSWORD PGSERVICE PGSERVICEFILE PGOPTIONS
export PGHOST="$socket" PGPORT=5432 PGDATABASE=postgres PGUSER=gravity
case "$mode" in
  snapshot)
    [[ ! -e "$archive" ]] || { echo "Archive already exists." >&2; exit 2; }
    if [[ "$(psql -XAtc "select to_regclass('public.heads') is null")" == t ]]; then
      [[ -z "${4:-}" && "$socket" == "${GRAVITY_PG_DIR:-}" ]] || exit 2
      cargo run --locked -q -p gravity-host -- --sample-cut --seed "$seed"
    fi
    [[ "$(psql -XAtc "select count(*) from heads where world='$seed'")" == 1 ]] || exit 2
    tmp="$(mktemp "$archive.XXXXXXXX")"
    trap 'unlink "$tmp"' EXIT
    pg_dump -Fc --no-owner --no-acl > "$tmp"
    ln "$tmp" "$archive"
    echo "Saved private archive $archive"
    ;;
  restore)
    [[ "$socket" == "${GRAVITY_PG_DIR:-}" && -z "${4:-}" ]] || exit 2
    [[ "$(psql -XAtc "select count(*) from pg_tables where schemaname='public'")" == 0 ]] || {
      echo "Restore requires a fresh disposable cluster." >&2; exit 2;
    }
    pg_restore --single-transaction --no-owner --no-acl --dbname=postgres -- "$archive"
    cargo run --locked -q -p gravity-host -- --verify --seed "$seed"
    echo "Restore replay verified for world $seed"
    ;;
  *) exit 2;;
esac
