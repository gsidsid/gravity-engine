#!/usr/bin/env bash
# Tries an image with throwaway secrets: deploy/check.sh IMAGE
# Serves a world through the TLS proxy, restarts it, backs it up and restores it into
# an empty database. Removes only what it made. Needs Docker, OpenSSL, curl and Python.
set -euo pipefail
image="${1:?usage: deploy/check.sh IMAGE}"
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
host=play.example.com
site="https://$host"
export GRAVITY_IMAGE="$image" GRAVITY_SECRETS="$work/secrets" GRAVITY_PORT="${GRAVITY_PORT:-18443}"
export GRAVITY_HOST="$host" GRAVITY_ORIGIN="$site" GRAVITY_WORLD=drill GRAVITY_PROFILE=fleet
export GRAVITY_ACTORS=2 GRAVITY_DATABASE=world

dc() { docker compose --env-file /dev/null -p "gravity-check-$$" -f "$here/compose.yaml" "$@"; }
finish() {
    status=$?
    [ "$status" -eq 0 ] || dc logs --tail 40 || true
    dc down --volumes --timeout 60 >/dev/null 2>&1 || true
    rm -rf "$work"
    [ "$status" -eq 0 ] && echo "PASS" || echo "FAIL"
    exit "$status"
}
trap finish EXIT
fail() { echo "$1" >&2; exit 1; }
same() { [ "$2" = "$3" ] || fail "$1: expected $3, got $2"; echo "ok: $1"; }

"$here/secrets.sh" 2 "$GRAVITY_SECRETS" >/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$host" -addext "subjectAltName=DNS:$host" \
    -keyout "$GRAVITY_SECRETS/tls/privkey.pem" -out "$GRAVITY_SECRETS/tls/fullchain.pem" 2>/dev/null
chmod 644 "$GRAVITY_SECRETS/tls/privkey.pem"
key="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["1"])' "$GRAVITY_SECRETS/pilot_keys.json")"

# The status of one request through the proxy.
ask() {
    local path="$1"; shift
    curl --silent --output /dev/null --write-out '%{http_code}' --http1.1 --max-time 2 \
        --cacert "$GRAVITY_SECRETS/tls/fullchain.pem" --resolve "$host:$GRAVITY_PORT:127.0.0.1" \
        "$@" "https://$host:$GRAVITY_PORT$path" || true
}
join() {
    ask /ws -H "Origin: $1" -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
        -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: MDEyMzQ1Njc4OWFiY2RlZg=='
}
grant() { ask /grant/1 -X POST -H "Origin: $1" -H "Authorization: Bearer $2"; }
report() { dc run --rm --no-deps -T universe gravity-universe --world drill "$1" 2>/dev/null; }
field() { python3 -c 'import json,sys; print(json.load(sys.stdin)[sys.argv[1]])' "$1"; }
ready() {
    for _ in $(seq 60); do
        [ "$(docker inspect -f '{{.State.Health.Status}}' "$(dc ps -q universe)")" != healthy ] || return 0
        sleep 1
    done
    fail "the server did not become ready"
}

dc up --detach --no-build --quiet-pull
ready
same "runs as its own user" "$(dc exec -T universe id -u)" 10001
same "root file system is read-only" "$(dc exec -T universe sh -c 'touch /opt/gravity/x 2>/dev/null && echo open || echo closed')" closed
for f in LICENSE NOTICE rust-notices.txt; do dc exec -T universe test -s "/opt/gravity/licenses/$f" || fail "no $f"; done
echo "ok: licence files are present"

same "right key" "$(grant "$site" "$key")" 200
same "wrong key" "$(grant "$site" "$(printf 'x%.0s' $(seq 64))")" 403
same "missing key" "$(ask /grant/1 -X POST -H "Origin: $site")" 403
same "other origin" "$(grant https://other.example.com "$key")" 403
same "socket from the page" "$(join "$site")" 101
same "socket from another page" "$(join https://other.example.com)" 403
for path in /healthz /readyz /metrics /; do same "proxy hides $path" "$(ask "$path")" 404; done
sleep 8 # let the request allowance refill, so that only the socket limit is measured
for n in 1 2 3 4 5 6; do join "$site" > "$work/socket.$n" & done
wait $(jobs -p)
same "one address gets four sockets" "$(cat "$work"/socket.* | grep -o 101 | wc -l | tr -d ' ')" 4

before="$(report --inspect)"
dc restart --timeout 60 universe
ready
after="$(report --inspect)"
[ "$(field tick <<<"$after")" -gt "$(field tick <<<"$before")" ] || fail "the world did not continue"
[ "$(field fence <<<"$after")" -gt "$(field fence <<<"$before")" ] || fail "the restart left the old writer in place"
echo "ok: the world continues after a restart"

server="$(dc ps -q universe)"
dc stop --timeout 60 universe
same "clean stop" "$(docker inspect -f '{{.State.ExitCode}}' "$server")" 0
original="$(report --verify)"
[ "$(field tick <<<"$original")" -gt 0 ] || fail "nothing was committed"
admin() { dc exec -T database sh -c 'PGPASSWORD="$(cat /run/secrets/admin_password)" exec "$@"' sh "$@"; }
admin pg_dump -U postgres -Fc world > "$work/world.dump"
admin createdb -U postgres restored
admin pg_restore -U postgres --exit-on-error --single-transaction -d restored < "$work/world.dump"
export GRAVITY_DATABASE=restored
same "restored history replays to the same end" "$(report --verify)" "$original"
dc up --detach --no-build
ready
[ "$(report --inspect | field tick)" -gt "$(field tick <<<"$original")" ] || fail "the restored world did not continue"
echo "ok: the restored world is served"
