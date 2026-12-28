// Assemble an instrumented copy of a production build. This script and its
// hooks never enter a player's bundle. A reference checkout can be older than
// the test, including versions with no terrain or lighting telemetry.
import { build } from 'vite'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values } = parseArgs({ options: {
  root: string, out: string, sharpness: string, native: flag, rays: flag, stages: flag, fullTrace: flag, timings: flag,
  'flat-ground': flag,
} })
assert(values.out, 'Choose a separate fixture directory with --out')
const root = resolve(values.root || 'apps/web')
const outDir = resolve(values.out)
const plans = ['simulation/sites.ts','urban/chart.ts'].every(file => existsSync(resolve(root, 'src/sandbox', file)))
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
      detailGrain:auditGrain(),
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
      case 'view/reveal.ts':
        if(!values.stages)return
        // Profile the actual production schedule without adding telemetry
        // to the player or holding a shader or worker wait on the CPU.
        code=replace(code,'const shaders = new Set<string>()',`
          const report=(p, event, delta) => globalThis.__buildStep?.({
            total:parts.length,id:parts.indexOf(p),event,delta,
            now:performance.now(),meshes:scene.meshes.length,frame:scene.getFrameId()
          })
          const step=(p, work, spare, blocked, notify)=>{
            const at=performance.now(), done=advance(work,spare,blocked,notify)
            report(p,done?'built':'slice',performance.now()-at)
            return done
          }
          const shaders = new Set<string>()`)
        code=replace(code,'work ??= part.work()', "if(!work)report(part,'start',0)\n      work ??= part.work()")
        code=replace(code,'advance(work, until - performance.now(), pause, resume)','step(part, work, until - performance.now(), pause, resume)')
        code=replace(code,'head.part.show!()', "head.part.show!()\n    report(head.part,'show',0)")
        code=replace(code,'checking ??= check(scene, head.snapshot, shaders)',"if(!checking)report(head.part,'check',0)\n    checking ??= check(scene, head.snapshot, shaders)")
        break
      case 'land/tiles.ts':
        if(!values.stages||!code.includes('    if (focused) opening = false'))return
        // Distinguish a missing packet from a ready mesh temporarily
        // held behind a neighbour by the stitched-edge constraints.
        code=replace(code,'  let departureMissing=0','  let shortage\n  let departureMissing=0')
        code=replace(code,'    if (focused) opening = false',`
        shortage=undefined
        if(under&&!focused){
          const part=found.find(n=>Math.floor(eye.x/n.size)===n.x&&Math.floor(eye.z/n.size)===n.z)
          const missing=[]
          for(let k=0;k<4;k++){
            const name=nameOf(under.level-1, 2*under.x+(k&1),2*under.z+(k>>1))
            const piece=nodes.get(name)
            if(!piece?.mesh)missing.push([name,piece?.asked?'waiting':'unqueued'])
          }
          shortage={target:under.name,source:part?.name,missing,top:under.high,
            distance:distance(under,eye),height:eye.y,position:[eye.x,eye.z],
            phase:[horizon,sprint,arriving,turning]}
        }
        if (focused) opening = false`)
        code=replace(code,'        lensReady,','        lensReady, shortage,')
        break
      case 'land/index.ts':
        if(!code.includes('    get contactShare()'))return
        code=replace(code,'    get contactShare()', '    get auditContact(){return fine?aperture.asArray():undefined},\n    get contactShare()')
        break
      case 'view/surface.ts':
        // Reproduce recorded asynchronous survey boundaries in a fixture.
        // Requests still pass through the workers, fit and readiness gates.
        if(code.includes('const at=nextSurvey(')&&code.includes('const settled=()=>{')){
          code=replace(code,'const at=nextSurvey(', 'const at=globalThis.__surveyTrack?globalThis.__surveyTrack[current]?.slice(1):nextSurvey(')
          code=replace(code,'const settled=()=>{', 'const settled=()=>{ if(globalThis.__surveyTrack && globalThis.__surveyAt < globalThis.__surveyTrack[current]?.[0])return false;')
        }
        code=replace(code, 'return {weather,sounding,', 'return {weather,sounding,auditTiles:land?.tiles,auditGrid:land?.handoff?.shown,auditContact:land?.auditContact,auditRubble:land?.rubble,auditActive:active,auditChart:chart.place,auditSurvey:current,auditCentre:typeof middle!=="undefined"?middle:undefined,auditPort:ported,auditSketch:sketch?.root.isEnabled(),auditComing:coming?.id,auditNext:coming?.at,auditStage:coming?(coming.stop?3:coming.land?2:1):0,')
        break
      case 'view/scene.ts':
        if(values.timings)code=replace(code,'engine._features.forceBitmapOverHTMLImageElement=true',
          'engine._features.forceBitmapOverHTMLImageElement=true\n globalThis.__flightContext?.(engine,Mesh)')
        if(values['flat-ground'])code='globalThis.__flatGround=true\n'+code
        if(values.sharpness){
          const scale=Number(values.sharpness)
          assert(Number.isFinite(scale)&&scale>=.1&&scale<=4)
          code=replace(code,' sharpen(flightSharpness)',' sharpen('+scale+')')
        }
        code=replace(code,'const render=()=>{', 'const render=()=>{ if(globalThis.__holdFlight) return;')
        code=(existsSync(resolve(root,'src/sandbox/view/detail.ts'))?"import {grain as auditGrain} from './detail'\n":"const auditGrain=()=>undefined\n")+code
        code="import {directionOn as auditUp,vectorOn as auditVector} from '../simulation/stations'\n"+code
        if(plans)code="import * as auditSites from '../simulation/sites'\nimport * as auditCity from '../urban/chart'\n"+code
        code=replace(code,'  const {craft,air}=sample,',
          '  if(globalThis.__beforeFlightFrame)sample=globalThis.__beforeFlightFrame(sample,{ctrl,dt,radius:RADIUS,spin,directionOn:auditUp,vectorOn:auditVector,offsetOn,sounding,soundingAt'+
          (plans?',readers:{structures:auditSites.structures,urbanStructures:auditSites.urbanStructures,address:auditCity.address,building:auditCity.building}':'')+
          '})??sample\n  const {craft,air}=sample,')
        code=replace(code,'  scene.render()',`
          // The after-render builder can already have adopted a new survey
          // by the time the canvas is read. Record heights submitted now.
          globalThis.__probeLand?.({
            focus:[chartE,chartS], low, chart:planetScene?.auditChart,
            observer:planetScene?.ground?eye.subtract(planetScene.ground.position).asArray():undefined,
            patches:planetScene?.auditGrid, aperture:planetScene?.auditContact, radius:RADIUS, grain:auditGrain(),
            active:planetScene?.auditActive, survey:planetScene?.auditSurvey,
            sampleLand:(x,z)=>[surface?.displayedHeight?.(x,z),sounding&&soundingAt(sounding,x,z)]
          })
          ${values.timings ? "globalThis.__flightStage?.('opaque')" : ''}
          scene.render()
        `)
        // The previous hook ran before the ready latch, omitting the
        // first exposed frame. Include overlays and the release turn.
        const marker='  // Populate the flight deck'
        if(code.includes(marker))code=replace(code,marker,sceneHook+'\n'+marker)
        else code=replace(code,'          scene.render()','          scene.render()'+sceneHook)
        if(values.native && code.includes('lumen?.setQuality('))
          code=code.replace(/lumen\?\.setQuality\([^\n]+/, "lumen?.setQuality('high')")
        break
      case 'view/radiance.ts': {
        if(!values.timings)return
        // Keep the completed front cube. Remove the back target, including
        // any pending pair, only after the recorder starts its route.
        const marker='if(!warmed&&sky.isReady(true))'
        code=replace(code,marker,`
          if(globalThis.__freezeFlightProbe && scene.metadata.gravityRadiance){
            off()
            globalThis.__telemetry.frozenFrames++
            return
          }
          ${marker}`)
        break
      }
      case 'light/ground.ts': {
        if(!values['flat-ground'])return
        // Leave CUT, depth, vertex deformation and the reflection branch
        // intact. The diagnostic changes the surface seen by later passes.
        const marker='if(glimpse.a>0.&&transmission<=0.)'
        const flat='if(glimpse.a<=0.){'+
          'lumenSurface(normalize(mat3(world)*n),vec3(.18),.9,0.,illumination.r,illumination.g,1.,0.);'+
          'gl_FragColor=vec4(0.);return;}'
        code=replace(code,marker,flat+marker)
        break
      }
      case 'light/pipeline.ts':
        if(values.timings){
          // Boundaries in submission order. No extra passes, fences or readbacks.
          for(const [name,marker] of [
            ['trace','this.rain()'],
            ['denoise',"effect = this.bind('gather', t.past[now])"],
            ['shade',"effect = this.bind('shade', t.lit)"],
            ['transparent','// Blended meshes continue on the shaded frame'],
            ['resolve',"effect = this.bind('resolve', t.image[now])"],
            ['finish','let source = t.image[now]'],
          ])code=replace(code,marker,`globalThis.__flightStage?.('${name}')\n    ${marker}`)
        }
        if(values.native && code.includes('this.budget.update('))
          code=replace(code,'engine.getDeltaTime(), true, stable','engine.getDeltaTime(), false, stable')
        // Same world, material passes and path resolution. Trace every
        // scheduled bounce and use a ray for the direct sun, even when
        // a cached answer would pass the ordinary validity checks.
        if(values.fullTrace) code=replace(code,"effect.setFloat('sparing', flag(!this.reset && !this.freshPaths))","effect.setFloat('sparing', 0)")
        if(values.rays||values.fullTrace) code=replace(code,"effect.setFloat('sunMapped', flag(this.mapped))","effect.setFloat('sunMapped', 0)")
        break
      default:return
    }
    seen.add(name)
    return code
  }
}
await build({ root, logLevel:'error', plugins:[fixture], build:{outDir,emptyOutDir:false} })
for(const name of ['view/surface.ts','view/scene.ts','light/pipeline.ts']) assert(seen.has(name),name)
if(values['flat-ground'])assert(seen.has('light/ground.ts'))
