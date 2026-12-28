#!/usr/bin/env bash
set -eu
out="$GITHUB_WORKSPACE/reports"
bad=0
run(){
  tag=$1
  side=$2
  shift 2
  echo "$SITE $tag $side"
  DEBUG=pw:browser node scripts/flight-study/profile.mjs "$GITHUB_WORKSPACE/built/$side" "$SITE" "$out/$tag-$side" "$@" 2>"$RUNNER_TEMP/pw.log" || bad=1
  grep -E 'GPU process|context lost|SIG[A-Z]+|^Error:|^TypeError:|^ReferenceError:|^TimeoutError:|INVALID_|[Ee]rror:|CONTEXT_LOST' "$RUNNER_TEMP/pw.log" | cut -c1-450 | tail -50 > "$out/$tag-$side.err" || true
  tail -4 "$out/$tag-$side.err"
  if [ -f "$out/$tag-$side/zoom.json" ]; then
    node --input-type=module -e 'import {readFileSync} from "node:fs"; for(const m of ["timed","zoom"]){const r=JSON.parse(readFileSync(process.argv[1]+"/"+m+".json"));console.log(m,r.gpu,r.timing,r.issues,r.errors.slice(0,2))}' "$out/$tag-$side"
  fi
}
run 1 base --plain --channel chrome
run 1 trial --plain --channel chrome
run 2 trial --plain --channel chrome
run 2 base --plain --channel chrome
run diag base --monitor --probe --channel chrome
run diag trial --monitor --probe --channel chrome
# Separate image reads from timed runs, including a second control for natural differences.
for side in base trial; do
  run images "$side" --plain --modes pictures,zoomPictures --steps 32 --rate 8 --every 1 --channel chrome
done
run repeat base --plain --modes pictures,zoomPictures --steps 32 --rate 8 --every 1 --channel chrome
exit "$bad"
