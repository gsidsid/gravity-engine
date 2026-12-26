#!/bin/sh
# Offline pictures and measurements of the generator. No browser or graphics card.
#   tools/genesis/draw.sh lineup plants|leaves|flora   specimens side by side
#   tools/genesis/draw.sh stones                       stones of seven kinds
#   tools/genesis/draw.sh world NAME [far|near|stand] [seconds] [CAMERA]   settled ground: temperate, lee, mars, moon, titan ...
#   tools/genesis/draw.sh rock far|mid|near|foot|stones [WIDTH HEIGHT SEED]   solid cliffs and loose stones
#   tools/genesis/draw.sh rubble kinds|hand|knee|slope|far [WIDTH HEIGHT SEED]   loose rock by itself, from 75 cm to 130 m
#   tools/genesis/draw.sh variety [n]                  likeness of nearest neighbours, old against new
#   tools/genesis/draw.sh survey NAME [n]              heights and covers of a settled region, as numbers
#   tools/genesis/draw.sh far NAME QUERY SHOTS [SIZE]   distant trees, in a browser (docs/generation.md)
# Pictures go to target/genesis. Needs node 24, a C++ compiler with zlib, rustc and python3.
set -e
cd "$(dirname "$0")/../.."
out=target/genesis; mkdir -p $out
tracer() { [ $out/trace -nt tools/genesis/trace.cpp ] || c++ -O3 -std=c++17 tools/genesis/trace.cpp -lz -o $out/trace; }
case "$1" in
  lineup) tracer; node tools/genesis/lineup.mjs "$2" "$2"; $out/trace $out/$2.bin $out/$2.png 40 ;;
  stones) tracer; node tools/genesis/stones.mjs; $out/trace $out/stones.bin $out/stones.png 40 ;;
  world) tracer; view=${3:-far}; node tools/genesis/region.mjs "$2" "$view" $5
    $out/trace "$out/$2-$view.bin" "$out/$2-$view.png" "${4:-20}" ;;
  rock) rustc --edition 2024 -O crates/environment/examples/rock_view.rs -o $out/rock_view
    $out/rock_view $out/$2.ppm "${3:-640}" "${4:-360}" "$2" "${5:-7}"
    python3 tools/genesis/png.py $out/$2.ppm $out/$2.png ;;
  rubble) rustc --edition 2024 -O crates/environment/examples/rubble_view.rs -o $out/rubble_view
    $out/rubble_view $out/rubble-$2.ppm "${3:-640}" "${4:-400}" "$2" "${5:-7}"
    python3 tools/genesis/png.py $out/rubble-$2.ppm $out/rubble-$2.png ;;
  variety) node tools/genesis/measure.mjs "${2:-8}" ;;
  survey) node tools/genesis/survey.mjs "$2" "${3:-128}" ;;
  far) shift; node tools/genesis/far.mjs "$@" ;;
  *) sed -n '2,11p' "$0" ;;
esac
