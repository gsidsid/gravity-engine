#!/usr/bin/env bash
set -eu
out="$GITHUB_WORKSPACE/reports"
bad=0
opts=(--channel chrome --settle)
diag=(--probe --monitor)
case "$BROWSER" in
  webkit) opts=(--webkit --settle);diag=(--probe) ;;
  street) opts+=(--lowStreet) ;;
esac
run_flight(){
  tag=$1
  side=$2
  shift 2
  echo "$SITE $BROWSER $tag $side"
  DEBUG=pw:browser node scripts/flight-study/profile.mjs "$GITHUB_WORKSPACE/built/$side" "$SITE" "$out/$tag-$side" "${opts[@]}" "$@" 2>"$RUNNER_TEMP/pw.log" || bad=1
  grep -Ei 'GPU process|context lost|SIG[A-Z]+|^Error:|^TypeError:|^ReferenceError:|^TimeoutError:|INVALID_|[Ee]rror:|CONTEXT_LOST|Fatal|WebProcess|WebGL' "$RUNNER_TEMP/pw.log" |cut -c1-430 |tail -40 > "$out/$tag-$side.err" || true
  tail -3 "$out/$tag-$side.err"
  if [ -f "$out/$tag-$side/zoom.json" ]; then
    node --input-type=module -e 'import {readFileSync} from "node:fs"; for(const m of ["timed","zoom"]){const r=JSON.parse(readFileSync(process.argv[1]+"/"+m+".json"));console.log(JSON.stringify([m,r.gpu,r.ready,r.timing,r.issues,r.errors.slice(0,2)]))}' "$out/$tag-$side"
  fi
}
if [ "$BROWSER" = webkit ]; then
  # Native WebKit uses its own graphics stack. Compare clean main only.
  control=base
else
  control=staged
  run_flight clean base --plain --timeout 390
fi
run_flight 1 "$control" --plain --timeout 390
run_flight 1 trial --plain --timeout 390
run_flight 2 trial --plain --timeout 390
run_flight 2 "$control" --plain --timeout 390
run_flight diag "$control" "${diag[@]}" --timeout 390
run_flight diag trial "${diag[@]}" --timeout 390
if [ "$BROWSER" != webkit ]; then
  run_flight clean trial --plain --timeout 390
fi
exit "$bad"
