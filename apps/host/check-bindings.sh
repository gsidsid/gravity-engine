#!/bin/bash
# Generate into a fresh private directory. Never update baselines during a check.
set -euo pipefail
cd "$(dirname "$0")"
dir="$(mktemp -d /tmp/gravity-codegen.XXXXXXXX)"
cleanup(){
  for name in relay_pb.ts flight.v1_pb.ts; do
    if [[ -f "$dir/$name" ]]; then unlink "$dir/$name"; fi
  done
  for name in session_pb.ts operations_pb.ts flight.v1_pb.ts; do
    if [[ -f "$dir/sdk/$name" ]]; then unlink "$dir/sdk/$name"; fi
  done
  if [[ -d "$dir/sdk" ]]; then rmdir "$dir/sdk"; fi
  rmdir "$dir"
}
trap cleanup EXIT
plugin="--plugin=protoc-gen-es=node_modules/.bin/protoc-gen-es"
protoc "$plugin" --es_out="$dir" --es_opt=target=ts relay.proto
cmp relay_pb.ts "$dir/relay_pb.ts"
protoc "$plugin" --es_out="$dir" --es_opt=target=ts --proto_path=../../examples/orbital/contracts flight.v1.proto
cmp tests/flight/flight.v1_pb.ts "$dir/flight.v1_pb.ts"
node_modules/.bin/tsc --target es2022 --moduleResolution bundler --module esnext --strict --skipLibCheck --noEmit client.ts tests/flight/flight.v1_pb.ts

./generate-sdk.sh "$dir/sdk"
for name in session_pb.ts operations_pb.ts flight.v1_pb.ts; do
  cmp "sdk/generated/$name" "$dir/sdk/$name"
done
node_modules/.bin/tsc --target es2022 --moduleResolution bundler --module esnext --strict --skipLibCheck --noEmit sdk/generated/*.ts
