#!/bin/bash
# Generated messages are the only coupling between transport and a feature.
set -euo pipefail
cd "$(dirname "$0")"
dir="${1:-sdk/generated}"
mkdir -p "$dir"
plugin="--plugin=protoc-gen-es=node_modules/.bin/protoc-gen-es"
protoc "$plugin" --es_out="$dir" --es_opt=target=ts,import_extension=js \
  -I ../../crates/transport/proto -I ../universe/proto -I ../../examples/orbital/contracts \
  session.proto operations.proto flight.v1.proto
