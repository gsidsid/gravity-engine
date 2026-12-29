// Assemble an instrumented copy of a production build. This script and its
// hooks never enter a player's bundle. A reference checkout can be older than
// the test, including versions with no terrain or lighting telemetry.
import { build } from 'vite'
import { markSections } from './flight-passes.mjs'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values } = parseArgs({ options: {
  root: string, out: string, sharpness: string, native: flag, rays: flag, passes: flag, stages: flag, fullTrace: flag, branchControl: flag,
  intervene: flag, maps: flag, matrix: flag,
} })
assert(values.out, 'Choose a separate fixture directory with --out')
const root = resolve(values.root || 'apps/web')
const outDir = resolve(values.out)
const plans = ['simulation/sites.ts','urban/chart.ts'].every(file => existsSync(resolve(root, 'src/sandbox', file)))
assert(![root, resolve(root,'dist')].includes(outDir))
const seen = new Set()
const maps = values.maps && await import('./flight-study/spawn-map.mjs')
const raw = String.raw
const sceneHook = raw`
  // Freeze after the rich frame has been submitted, before the WebGL back
  // buffer can be invalidated. All values below are from this exact frame.
  if (globalThis.__afterFlightFrame && (lumen || canvas.dataset.labDirect)) {
    const {frame, web, targets} = lumen ?? {}
    const direct=!lumen&&canvas.dataset.labDirect
    const extent=canvas.dataset.renderSize?.split('x').map(Number)
    const actual = camera.getProjectionMatrix()
    globalThis.__afterFlightFrame({
      canvas, scene, sample, lens, camera, lumen, surface, planetScene, t, dt, low, direct, extent,
      detailGrain:auditGrain(),
      sampleLand: (x,z)=>[surface?.displayedHeight?.(x,z),sounding&&soundingAt(sounding,x,z)],
      elev: altitude, viewHeight:lens.height, portShare:planetScene?.portShare,
      share:typeof land!=='undefined'?land?.share:undefined, mapped:typeof mapped!=='undefined'?mapped:undefined,
      ${values.matrix?`
      trackRadius:track.radius,mainCamera:scene.activeCamera===camera,
      cabinDrawn:seated?!!((direct||frame?.cabin)&&cockpit?.auditCabin()):undefined,
      mapInView:sample.setup.mission==='raise'||lens.range>=14100?planet.auditMap(camera):undefined,
      skyPath:planet.auditSky(camera),`:''}
      focus:[chartE,chartS], distance:lens.range, sunDir,
      describe: () => ({
        time, t, mission:sample.setup.mission, world:world?.theme, seed:world?.seed,
        place:world?.place, stand:sample.setup.stand, position:[...craft.state.position_m],
        sun:sunDir.asArray(), radiance:frame?.sun.asArray(), haze:frame&&[...frame.haze],
        weather:structuredClone(frame?.weather), air:frame&&{...frame.air}, shown:frame?.shown,
        eye:eye.asArray(), view:[...camera.getViewMatrix().m], projection:[...actual.m],
        ship:[...vessel.root.getWorldMatrix().m], fov:camera.fov,
        output:[canvas.width,canvas.height], render:direct?extent:[targets?.w,targets?.h],
        jitter:lumen&&[...lumen.jitter], count:lumen?.count,
        sky:frame?.sky?.isReady()??false, sunMapped:lumen?.mapped,
        shadowTiles:lumen?.sunTile, hasShadowPlane:!!lumen?.sunPlane, webReady:web?.ready,
        triangles:web?.triangles, moving:web?.moving, root:web?.root,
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
    const original=code
    if(values.matrix&&file.replaceAll('\\','/').endsWith('/src/sandbox.tsx')){
      // The orbital missions normally start their pilot immediately.
      // Pin the initial clock only on controlled replay pages. Live launches
      // and the release game retain the normal initial state.
      return replace(code,'useState(onApproach(initial)),[rate,speed]',
        'useState(globalThis.__matrix?.phase==="launch"||onApproach(initial)),[rate,speed]')
    }
    const name = file.replaceAll('\\','/').split('/src/sandbox/')[1]
    switch(name){
      case 'genesis/woods.ts':
        if(!values.intervene)return
        // Flush queued strips before making the switch. A reply can arrive
        // between the last frame of one flight and the next warm-up.
        code=replace(code,'if (stage) stage.write', 'if (stage && !globalThis.__flightTest?.direct) stage.write')
        code=replace(code,'engine.updateTextureData(atlas.getInternalTexture()!',
          'stage?.flush(); engine.updateTextureData(atlas.getInternalTexture()!')
        code=replace(code,'stats.atlasTransfers += staged ? 1 : count',`
          const test = globalThis.__flightTest
          if (test && staged) { test.stats.transfers++; test.stats.rectangles += count }
          stats.atlasTransfers += staged ? 1 : count`)
        code=replace(code,'if (next && planes)', 'if (next && planes && !globalThis.__flightTest?.fifo)')
        code=replace(code,'if (order !== wanted) stats.prioritized++',`
          if (order !== wanted) {
            stats.prioritized++
            if (globalThis.__flightTest) globalThis.__flightTest.stats.promotions++
          }`)
        code=replace(code,'stats.atlasWrites++',
          'stats.atlasWrites++; if (globalThis.__flightTest) globalThis.__flightTest.stats.writes++')
        break
      case 'renderer/contactDepth.ts':
        if(!values.intervene)return
        code=replace(code,'if (!this.patches.size', 'if (globalThis.__flightTest?.noContact || !this.patches.size')
        break
      case 'land/stands.ts':
        if (!values.branchControl) return
        // Only for the closed comparison. Feed a separately checked out
        // selector the very same stands, heights, view and completion order.
        code="import {branchLayers as referenceLayers} from './branchReference.ts'\n"+code
        code=replace(code,'const sharedBranches = branchLayers(genes, lively)',
          'const referenceBranches = referenceLayers(genes, lively)\n  const sharedBranches = branchLayers(genes, lively)')
        code=replace(code,'if (batch) branches([batch])',`
          const reference = referenceBranches(near, i * branchStep, j * branchStep, lens.getDirection(ahead), cone)
          if (reference) globalThis.__referenceBranches = reference
          if (batch) branches([batch])`)
        break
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
        code=replace(code, 'return {weather,sounding,', 'return {weather,sounding,auditTiles:land?.tiles,auditGrid:land?.handoff?.shown,auditPlants:land?.plants,auditContact:land?.auditContact,auditRubble:land?.rubble,auditActive:active,auditChart:chart.place,auditSurvey:current,auditCentre:typeof middle!=="undefined"?middle:undefined,auditPort:ported,auditSketch:sketch?.root.isEnabled(),auditComing:coming?.id,auditNext:coming?.at,auditStage:coming?(coming.stop?3:coming.land?2:1):0,')
        break
      case 'cockpit/index.ts':
        if(!values.matrix)return
        // The first mesh is the actual pressure frame and console. The
        // second is glass, which also draws during the hidden rehearsal.
        code=replace(code,'let disposed = false',`
          let auditDeck=false
          meshes[0].onBeforeDrawObservable.add(()=>{
            if(scene.activeCamera===camera&&!scene.metadata?.portCapture)auditDeck=true
          })
          let disposed = false`)
        code=replace(code,'    update,','    update, resetAudit:()=>{auditDeck=false}, auditCabin:()=>auditDeck&&root.isEnabled(),')
        break
      case 'view/planet.ts':
        if(!values.matrix)return
        // A valid planet can be drawn either in advance or directly.
        code=replace(code,'let whole: Camera | undefined',
          'let auditCamera: Camera | undefined, auditSky=0, whole: Camera | undefined')
        const here='const wholeHere = !!whole && !scene.metadata?.portCapture && whole === scene.activeCamera'
        code=replace(code,here,here+'\n      if(effect && !scene.metadata?.portCapture && scene.activeCamera===auditCamera)auditSky=wholeHere?2:1')
        code=replace(code,'return Object.assign(update, { ready: () => ready })',
          `return Object.assign(update, { ready: () => ready,
            beginAudit:(camera:Camera)=>{auditCamera=camera;auditSky=0},
            auditSky:(camera:Camera)=>camera===auditCamera?auditSky:0,
            auditMap:(camera:Camera)=>planetary && aloft >= edge && sees(camera,9500) })`)
        break
      case 'view/scene.ts':
        if(values.sharpness){
          const scale=Number(values.sharpness)
          assert(Number.isFinite(scale)&&scale>=.1&&scale<=4)
          code=replace(code,' sharpen(flightSharpness)',' sharpen('+scale+')')
        }
        code=replace(code,'const render=()=>{', 'const render=()=>{ if(globalThis.__holdFlight) return;')
        code=(existsSync(resolve(root,'src/sandbox/view/detail.ts'))?"import {grain as auditGrain} from './detail'\n":"const auditGrain=()=>undefined\n")+code
        code="import {directionOn as auditUp,vectorOn as auditVector} from '../simulation/stations'\n"+code
        if(values.matrix)code="import {horizonPose as matrixPose} from '../flightdeck/regulation'\n"+code
        if(plans)code="import * as auditSites from '../simulation/sites'\nimport * as auditCity from '../urban/chart'\n"+code
        code=replace(code,'  const {craft,air}=sample,',
          '  if(globalThis.__beforeFlightFrame)sample=globalThis.__beforeFlightFrame(sample,{ctrl,dt,route,camera,radius:RADIUS,spin,directionOn:auditUp,vectorOn:auditVector,offsetOn,sounding,soundingAt'+
          (values.matrix?',matrixPose':'')+
          (plans?',readers:{structures:auditSites.structures,urbanStructures:auditSites.urbanStructures,address:auditCity.address,building:auditCity.building}':'')+
          '})??sample\n  const {craft,air}=sample,')
        const draw=code.includes('scene.render(!earlyCamera)')?'scene.render(!earlyCamera)':'scene.render()'
        const tag='  // Inspect the current presentation'
        const markerDraw=code.includes(tag)?tag:'  '+draw
        code=replace(code,markerDraw,`
          // The after-render builder can already have adopted a new survey
          // by the time the canvas is read. Record heights submitted now.
          globalThis.__probeLand?.({
            focus:[chartE,chartS], low, chart:planetScene?.auditChart,
            observer:planetScene?.ground?eye.subtract(planetScene.ground.position).asArray():undefined,
            patches:planetScene?.auditGrid, aperture:planetScene?.auditContact, radius:RADIUS, grain:auditGrain(),
            active:planetScene?.auditActive, survey:planetScene?.auditSurvey,
            sampleLand:(x,z)=>[surface?.displayedHeight?.(x,z),sounding&&soundingAt(sounding,x,z)]
          })
          ${values.matrix?'planet.beginAudit(camera);cockpit?.resetAudit();if(lumen) (lumen as any).auditSun=undefined':''}
          ${markerDraw}
        `)
        // The previous hook ran before the ready latch, omitting the
        // first exposed frame. Include overlays and the release turn.
        const marker='  // Populate the flight deck'
        if(code.includes(marker))code=replace(code,marker,sceneHook+'\n'+marker)
        else code=replace(code,'          '+draw,'          '+draw+sceneHook)
        if(values.native && code.includes('lumen?.setQuality('))
          code=code.replace(/lumen\?\.setQuality\([^\n]+/, "lumen?.setQuality('high')")
        break
      case 'light/pipeline.ts':
        if(values.matrix){
          const trace=code.includes('this.charts()')?'this.charts()':"effect._bindTexture('guidePast', t.past[1 - now].textures![2])"
          code=replace(code,trace,trace+'\n    ;(this as any).auditSun={enabled,static:this.web.hasStatic,site:!!frame.site,plane:!!this.sunPlane,tile:this.sunTile,mapped:this.mapped,root:this.web.root}')
        }
        if(values.intervene){
          code=replace(code,'this.wallDepth.present(opaque)', '!globalThis.__flightTest?.noWalls && this.wallDepth.present(opaque)')
        }
        if (values.passes) code = markSections(code)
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
    if(maps&&original!==code)return {code,map:maps.fixtureMap(original,code,file)}
    return code
  }
}
await build({ root, logLevel:'error', plugins:[fixture], build:{outDir,emptyOutDir:false,...(maps?{sourcemap:'hidden'}:{})} })
if(maps)maps.stripMapSources(outDir)
for(const name of ['view/surface.ts','view/scene.ts','light/pipeline.ts']) assert(seen.has(name),name)
if (values.branchControl) assert(seen.has('land/stands.ts'))
if (values.intervene) for (const name of ['genesis/woods.ts','renderer/contactDepth.ts']) assert(seen.has(name),name)
