#!/bin/sh
# Builds the mountain viewer without cargo, by leaving the save format out of the terrain files.
#   tools/genesis/crag.sh && target/genesis/crag/view OUT.ppm W H mount|wall|ledge|near [seed]
set -e
cd "$(dirname "$0")/../.."
from=crates/environment/src/planet; to=target/genesis/crag; mkdir -p $to/landform
cp $from/bedrock.rs $from/rubble.rs tools/genesis/crag_view.rs $to/
plain() { sed -e '/^use serde/d' -e '/#\[serde/d' -e 's/, Serialize, Deserialize//' "$1" > "$2"; }
plain $from/landform.rs $to/landform/mod.rs
for f in impact nature scarp; do plain $from/landform/$f.rs $to/landform/$f.rs; done
rustc --edition 2024 -O $to/crag_view.rs -o $to/view
