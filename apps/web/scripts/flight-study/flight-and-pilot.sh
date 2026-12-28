#!/usr/bin/env bash
set -eu
out="$GITHUB_WORKSPACE/reports"
bad=0
run_sample() {
  local tag="$1" side="$2" tool="$3"
  shift 3
  local stderr="$RUNNER_TEMP/pw-$tag-$side.log"
  echo "$SITE $BROWSER $tag $side"
  DEBUG=pw:browser node "scripts/flight-study/$tool.mjs" "$GITHUB_WORKSPACE/built/$side" "$SITE" "$out/$tag-$side" --channel chrome "$@" 2>"$stderr" || bad=1
  grep -Ei 'GPU process|context lost|SIG[A-Z]+|^Error:|^TypeError:|^ReferenceError:|^TimeoutError:|INVALID_|[Ee]rror:|CONTEXT_LOST|Fatal|WebProcess|WebGL' "$stderr" |cut -c1-430 |tail -40 > "$out/$tag-$side.err" || true
  tail -4 "$out/$tag-$side.err"
}
if [ "$BROWSER" = pilot ]; then
  run_sample 1 staged wall-route --seconds 12 --warm 27 --modes live --timeout 360000
  run_sample 1 trial wall-route --seconds 12 --warm 27 --modes live --timeout 360000
  run_sample 2 trial wall-route --seconds 12 --warm 27 --modes live --timeout 360000
  run_sample 2 staged wall-route --seconds 12 --warm 27 --modes live --timeout 360000
elif [ "$BROWSER" = clock ] || [ "$BROWSER" = street-clock ]; then
  opt=()
  if [ "$BROWSER" = street-clock ];then opt+=(--lowStreet);fi
  for step in 1-staged 1-trial 2-trial 2-staged; do
    run_sample "${step%-*}" "${step#*-}" wall-route --seconds 4 --warm 30 --modes timed,zoom --settle --timeout 360000 "${opt[@]}"
  done
else
  opt=()
  if [ "$BROWSER" = street ];then opt+=(--lowStreet);fi
  for step in clean-base clean-trial 1-trial 1-staged 2-staged 2-trial; do
    tag=${step%-*}; side=${step#*-}
    run_sample "$tag" "$side" profile --settle --plain --timeout 390 "${opt[@]}"
    if [ -f "$out/$step/zoom.json" ]; then
      node --input-type=module -e 'import {readFileSync} from "node:fs"; for(const m of ["timed","zoom"]){const r=JSON.parse(readFileSync(process.argv[1]+"/"+m+".json"));console.log(JSON.stringify([m,r.gpu,r.ready,r.timing,r.issues,r.errors.slice(0,2)]))}' "$out/$step"
    fi
  done
fi
exit "$bad"
