#!/usr/bin/env bash
set -eu
out=$2
export GRAVITY_BROWSER=chromium
case "$1" in
sand)
  node scripts/flight-study/terrain-shader.mjs "$out/field" --noise
  node scripts/flight-study/terrain-shader.mjs "$out/detail" --noise --crop
  node scripts/flight-study/terrain-review.mjs "$out/field" "$out/detail"
  ;;
reflections)
  node scripts/flight-study/terrain-shader.mjs "$out/faces" --faces
  node scripts/flight-study/terrain-shader.mjs "$out/rings" --rings
  node scripts/flight-study/terrain-review.mjs "$out/faces" "$out/rings"
  ;;
skyline)
  for theme in alpine badlands ice; do
    node scripts/terminal-bench.mjs --wall 32/0/1 --theme "$theme" --check-only
  done
  node scripts/flight-study/urban-demand.mjs artifacts/port-packages > "$out/demand.json"
  node --expose-gc scripts/flight-study/urban-site.mjs artifacts/port-packages | tee "$out/site.ndjson"
  ;;
terrain)
  node scripts/flight-study/terrain.mjs "$out/topography"
  node scripts/flight-study/terrain-viewer.mjs "$out/topography"
  node scripts/flight-study/terrain-material.mjs "$out/topography"
  node scripts/flight-study/terrain-updates.mjs "$out/patches.json" dune forest alpine ice badlands
  ;;
work)
  node --test scripts/flight-study/*.test.mjs tests/{camera-intent,chase-canopy,garden-queue,street-sky,wall-reserve,wall-panes,address-book,ward-cover,sector-cover,rubble-plan,stand-cancellation}.test.mjs src/sandbox/genesis/lawn.test.mjs
  node_modules/.bin/tsc --noEmit
  ;;
launch)
  node --test tests/{contact-rows,illumination,probe-tiles,renderer-reflections,tile-rehearsal}.test.mjs src/sandbox/land/{climate,detail,footing,tiles}.test.mjs src/sandbox/view/{launch,recovery}.test.mjs
  node scripts/flight-study/shader-life.mjs
  ;;
*) exit 2;;
esac
