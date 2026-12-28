#!/usr/bin/env bash
set -eu
out="$GITHUB_WORKSPACE/reports"
mkdir -p "$out"
node scripts/flight-study/device.mjs "$out/device.json"
args=(--channel chrome --timeout 360 --settle)
control=staged
if [ "$BROWSER" = opengl ]; then
  args+=(--openGL)
  control=base
  node --input-type=module - <<'NODE' |tee "$out/gl-info.log"
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=gl','--mute-audio']})
const page=await browser.newPage()
const info=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2'), ext=gl?.getExtension('WEBGL_debug_renderer_info')
  return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'no unmasked renderer'
})
console.log(info)
await browser.close()
if(!/Apple|NVIDIA|AMD|Intel/i.test(info)||/SwiftShader|software|llvmpipe/i.test(info))process.exitCode=1
NODE
  if ! grep -Eqi 'Apple|NVIDIA|AMD|Intel' "$out/gl-info.log" || grep -Eqi 'SwiftShader|software|llvmpipe' "$out/gl-info.log"; then exit 1; fi
fi
if [ "$SITE" = city ]; then args+=(--lowStreet); fi
bad=0
run_flight(){
  local tag="$1" side="$2"
  shift 2
  echo "$SITE $BROWSER $tag $side"
  DEBUG=pw:browser node scripts/flight-study/profile.mjs "$GITHUB_WORKSPACE/built/$side" "$SITE" "$out/$tag-$side" "${args[@]}" "$@" 2>"$RUNNER_TEMP/pw.log" || bad=1
  grep -Ei 'GPU process|context lost|SIG[A-Z]+|^Error:|^TypeError:|^ReferenceError:|^TimeoutError:|INVALID_|CONTEXT_LOST|Fatal|WebGL|ContextMtl|MTLCommand' "$RUNNER_TEMP/pw.log" |cut -c1-435 |tail -30 > "$out/$tag-$side.err" || true
  tail -3 "$out/$tag-$side.err"
  if [ -f "$out/$tag-$side/zoom.json" ]; then
    node --input-type=module -e 'import {readFileSync} from "node:fs"; for(const m of ["timed","zoom"]){const r=JSON.parse(readFileSync(process.argv[1]+"/"+m+".json"));console.log(JSON.stringify([m,r.gpu,r.ready,r.timing,r.issues,r.errors.slice(0,2),r.startup?.residence,r.startup?.warm?.tiles?.shown]))}' "$out/$tag-$side"
  fi
}
run_flight 1 "$control" --plain
run_flight 1 trial --plain
run_flight 2 trial --plain
run_flight 2 "$control" --plain
run_flight diag "$control" --probe --monitor
run_flight diag trial --probe --monitor
exit "$bad"
