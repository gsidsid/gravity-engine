// Assemble an instrumented copy of a production build. This script and its
// hooks never enter a player's bundle. A reference checkout can be older than
// the test, including versions with no terrain or lighting telemetry.
import { build } from 'vite'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values } = parseArgs({ options: {
  root: string, out: string, native: flag, rays: flag,
} })
assert(values.out, 'Choose a separate fixture directory with --out')
const root = resolve(values.root || 'apps/web')
const outDir = resolve(values.out)
assert(![root, resolve(root,'dist')].includes(outDir))
const seen = new Set()
const raw = String.raw
const sceneHook = raw`
  // Freeze after the rich frame has been submitted, before the WebGL back
  // buffer can be invalidated. All values below are from this exact frame.
  if (globalThis.__afterFlightFrame && lumen) {
    const {frame, web, targets} = lumen
    const actual = camera.getProjectionMatrix()
    globalThis.__afterFlightFrame({
      canvas, scene, sample, lens, camera, lumen, surface, planetScene, t, dt, low,
      sampleLand: (x,z)=>[surface?.displayedHeight?.(x,z),sounding&&soundingAt(sounding,x,z)],
      elev: altitude, viewHeight:lens.height, portShare:planetScene?.portShare,
      share:typeof land!=='undefined'?land?.share:undefined, mapped:typeof mapped!=='undefined'?mapped:undefined,
      focus:[chartE,chartS], distance:lens.range, sunDir,
      describe: () => ({
        time, t, mission:sample.setup.mission, world:world?.theme, seed:world?.seed,
        place:world?.place, stand:sample.setup.stand, position:[...craft.state.position_m],
        sun:frame.sunward.asArray(), radiance:frame.sun.asArray(), haze:[...frame.haze],
        weather:structuredClone(frame.weather), air:{...frame.air}, shown:frame.shown,
        eye:eye.asArray(), view:[...camera.getViewMatrix().m], projection:[...actual.m],
        ship:[...vessel.root.getWorldMatrix().m], fov:camera.fov,
        output:[canvas.width,canvas.height], render:[targets?.w,targets?.h],
        jitter:[...lumen.jitter], count:lumen.count,
        sky:frame.sky?.isReady()??false, sunMapped:lumen.mapped,
        shadowTiles:lumen.sunTile, hasShadowPlane:!!lumen.sunPlane, webReady:web.ready,
        triangles:web.triangles, moving:web.moving, root:web.root,
        ground:planetScene?.auditTiles, rock:planetScene?.auditRubble,
        whole:planetScene?.whole, scene:{...canvas.dataset},
        size:scene.meshes.length, calls:engine._drawCalls?.current,
        frameTime:engine.getDeltaTime(),
      })
    })
  }
`
function replace(code, from, to) {
  assert(code.includes(from),'Missing fixture hook '+from)
  return code.replace(from, to)
}
const fixture = {
  name:'flight-evidence', enforce:'pre',
  transform(code,file){
    const name = file.replaceAll('\\','/').split('/src/sandbox/')[1]
    switch(name){
      case 'view/surface.ts':
        code=replace(code, 'return {weather,sounding,', 'return {weather,sounding,auditTiles:land?.tiles,auditRubble:land?.rubble,auditActive:active,auditChart:chart.place,auditPort:ported,auditSketch:sketch?.root.isEnabled(),auditComing:coming?.id,')
        break
      case 'view/scene.ts':
        code=replace(code,'const render=()=>{', 'const render=()=>{ if(globalThis.__holdFlight) return;')
        code="import {directionOn as auditUp,vectorOn as auditVector} from '../simulation/stations'\n"+code
        code=replace(code,'  const {craft,air}=sample,',
          '  if(globalThis.__beforeFlightFrame)sample=globalThis.__beforeFlightFrame(sample,{ctrl,dt,radius:RADIUS,spin,directionOn:auditUp,vectorOn:auditVector,offsetOn,sounding,soundingAt})??sample\n  const {craft,air}=sample,')
        code=replace(code,'  scene.render()','  scene.render()\n'+sceneHook)
        if(values.native && code.includes('lumen?.setQuality('))
          code=code.replace(/lumen\?\.setQuality\([^\n]+/, "lumen?.setQuality('high')")
        break
      case 'light/pipeline.ts':
        if(values.native && code.includes('this.budget.update('))
          code=replace(code,'engine.getDeltaTime(), true, stable','engine.getDeltaTime(), false, stable')
        if(values.rays) code=replace(code,"effect.setFloat('sunMapped', flag(this.mapped))","effect.setFloat('sunMapped', 0)")
        break
      default:return
    }
    seen.add(name)
    return code
  }
}
await build({ root, logLevel:'error', plugins:[fixture], build:{outDir,emptyOutDir:false} })
for(const name of ['view/surface.ts','view/scene.ts','light/pipeline.ts']) assert(seen.has(name),name)

