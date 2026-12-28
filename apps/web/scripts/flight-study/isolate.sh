#!/usr/bin/env bash
set -eu
out="$GITHUB_WORKSPACE/reports"
run(){
  tag=$1
  shift
  echo "------ $SITE $tag"
  DEBUG=pw:browser node scripts/flight-study/profile.mjs "$GITHUB_WORKSPACE/built/trial" "$SITE" "$out/$tag" --monitor --warm 6 --steps 12 --modes timed --timeout 185 "$@" 2>"$RUNNER_TEMP/pw.log" || echo "unsuccessful $tag"
  grep -Ei 'GPU process|context lost|SIG[A-Z]+|^Error:|^TypeError:|^ReferenceError:|^TimeoutError:|INVALID_|[Ee]rror:|CONTEXT_LOST|Metal.*[Ff]ail|[Ff]ailure|MTLCommandBuffer|watchdog|out of memory|[Hh]ang detected|GPU Restart' "$RUNNER_TEMP/pw.log" | cut -c1-680 |tail -75 > "$out/$tag.err" || true
  tail -6 "$out/$tag.err"
  if [ -f "$out/$tag/trace.json" ]; then
    node --input-type=module -e 'import {readFileSync} from "node:fs";const t=JSON.parse(readFileSync(process.argv[1]+"/trace.json"));console.log(t.diagnostic?.programs,t.diagnostic?.changed,t.diagnostic?.losses,t.events?.slice(-3))' "$out/$tag"
  fi
}
run normal
run chrome --channel chrome
run serial --case serial
run tiny --case tiny
run nocube --case nocube
run trivial --case trivial
run reduced --width 640
run default --native
run flush --case flush
run metal2 --channel chrome --case serial
run nodraw --case nodraw
run repeat
