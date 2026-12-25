#!/bin/sh
# Makes new passwords and pilot keys in a private folder: deploy/secrets.sh [PILOTS] [FOLDER]
# Never replaces existing files.
set -eu
pilots="${1:-2}"
folder="${2:-$(dirname "$0")/secrets}"
case "$pilots" in ''|*[!0-9]*|0*) echo "PILOTS must be a number from 1" >&2; exit 2 ;; esac
[ ! -e "$folder" ] || { echo "$folder already exists" >&2; exit 1; }
random() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
mkdir -p "$(dirname "$folder")"
# The folder is private. The files inside are readable because each container
# runs as its own user and receives only the files it is given.
mkdir -m 700 "$folder"
umask 022
mkdir "$folder/tls"
for name in admin_password migrate_password runtime_password; do
    random > "$folder/$name"
done
{
    printf '{'
    pilot=1
    while [ "$pilot" -le "$pilots" ]; do
        [ "$pilot" -eq 1 ] || printf ','
        printf '"%s":"%s"' "$pilot" "$(random)"
        pilot=$((pilot + 1))
    done
    printf '}\n'
} > "$folder/pilot_keys.json"
echo "wrote $folder"
