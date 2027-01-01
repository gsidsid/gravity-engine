// Assemble an instrumented copy of a production build. This script and its
// hooks never enter a player's bundle. A reference checkout can be older than
// the test, including versions with no terrain or lighting telemetry.
import { build } from 'vite'
import { coverImages, coverMaterial, coverPipeline, coverTemporal } from './flight-cover.mjs'
import { markSections, markNativeSections } from './flight-passes.mjs'
import { pathControls } from './path-controls.mjs'
import { probeControls } from './observation-controls.mjs'
import { materialControls } from './material-controls.mjs'
import { bundleControls } from './bundle-controls.mjs'
import { moduleControl } from './module-control.mjs'
import { workerJobs } from './worker-jobs.mjs'
import { iceControl, recordIce, marker as iceMarker } from './ice-control.mjs'
import { terrainError } from './terrain-error.mjs'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values } = parseArgs({ options: {
  'ice-control': flag, 'terrain-error': flag, work: flag, 'worker-jobs': flag,
  'probe-control': string, 'material-control': string, 'bundle-control': string,
  'module-control': string,
  'path-control': string, 'path-light': flag,
  root: string, out: string, sharpness: string, native: flag, sample: string, cover: flag, cloudSamples: flag, rays: flag, passes: flag, stages: flag, fullTrace: flag, sourcemap: flag,
} })
assert(values.out, 'Choose a separate fixture directory with --out')
const ice = values['ice-control']
const relief = values['terrain-error']
assert(!relief || values.cover, 'Measure terrain displacement only with --cover on a separate visual flight')
const root = resolve(values.root || fileURLToPath(new URL('../',import.meta.url)))
const outDir = resolve(values.out)
const plans = ['simulation/sites.ts','urban/chart.ts'].every(file => existsSync(resolve(root, 'src/sandbox', file)))
assert(![root, resolve(root,'dist')].includes(outDir))
const sampling = values.sample && (await import('./alias-sampling.mjs')).aliasSampling(values.sample,values.native)
assert(!values.cover || !(values.sample || values.passes), 'Use --cover for a separate visual run')
const seen = new Set()
const raw = String.raw
const sceneHook = raw`
  // Capture after all draws have been encoded, before WebGPU submits this
  // canvas texture. The recorder may append a copy to this same encoder.
  if (globalThis.__afterFlightFrame && lumen) {
    const {frame, web, targets} = lumen
    const actual = camera.getProjectionMatrix()
    globalThis.__afterFlightFrame({
      canvas, scene, sample, lens, camera, lumen, surface, planetScene, t, dt, low,
      level, band, zoomTarget:route.destination,
      animated:typeof animated==='number'?animated:undefined,
      detailGrain:auditGrain(),motionDetail:auditMotion(scene),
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
        ship:[...vessel.root.getWorldMatrix().m], fov:camera.fov, level, band, distance:lens.range,
        output:[canvas.width,canvas.height], render:[targets?.w,targets?.h],
        jitter:[...lumen.jitter], count:lumen.count,
        film:lumen.filmSubmissions, backend:canvas.dataset.graphics,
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
const synapse = existsSync(resolve(root, 'src/raysynapse/raster.ts'))
const fixture = {
  name:'flight-evidence', enforce:'pre',
  transform(code,file){
    if (synapse && (values.passes || sampling) && file.endsWith('/raysynapse/dist/raysynapse.js')) {
      seen.add('raysynapse.js')
      if (values.passes) code = markNativeSections(code)
      return sampling ? sampling('raysynapse.js', code) : code
    }
    if (synapse && sampling && /\/src\/raysynapse\/(index|surface\.wgsl)\.ts$/.test(file)) {
      const name = file.split('/src/').at(-1)
      seen.add(name)
      return sampling(name,code)
    }
    if (synapse && file.endsWith('/src/raysynapse/raster.ts')) {
      seen.add('raysynapse/raster.ts')
      return replace(code, 'visibility = GPUShaderStage.FRAGMENT', 'visibility = GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE')
    }
    const name = file.replaceAll('\\','/').split('/src/sandbox/')[1]
    if(sampling && (name==='light/pipeline.ts' || !synapse && ['light/temporal.ts', 'light/pathGrid.ts', 'light/temporal.wgsl.ts'].includes(name))){
      code=sampling(name,code)
      if(name!=='light/pipeline.ts'){seen.add(name);return code}
    }
    // Align stochastic sample positions in paired experiments. The real
    // count still controls the ping-pong buffers and all readiness gates.
    const paired=values.cloudSamples||sampling
    switch(name){
      case 'ocean/surface.ts':
      case 'ocean/index.ts':
        if(!ice)return
        code=name==='ocean/surface.ts'?iceControl(code):recordIce(code)
        break
      case 'view/planet.ts':
        if(!paired)return
        code=replace(code,"shader.setFloat('tick', (count = (count + 1) % 1024))",
          "shader.setFloat('tick', (count = globalThis.__flightPhase ?? (count + 1) % 1024))")
        break
      case 'sky/cloudscape.ts':
        if(!paired)return
        code=replace(code,'const phase = count++','const phase = globalThis.__flightPhase ?? count++')
        if(!values.cloudSamples)break
        code=replace(code,"effect._bindTexture('newLight', sample.textures![0])",
          "if(veiled)globalThis.__localCloud={part:sample,phase,known,went:[...went]}\n        effect._bindTexture('newLight', sample.textures![0])")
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
        code=replace(code,'checking ??= check(scene, head.snapshot, shaders',"if(!checking)report(head.part,'check',0)\n    checking ??= check(scene, head.snapshot, shaders")
        break
      case 'port/exterior/series.ts': {
        const draw = '    mesh.getScene()._activeIndices.addCount(indices, false)'
        const work = values.work ? 'if (globalThis.__telemetry) globalThis.__telemetry.shellDraws = (globalThis.__telemetry.shellDraws || 0) + 1' : ''
        code=replace(code,draw,`    ${work}
    if (view?.base) globalThis.__flightNativeShell?.(mesh, 0, view.base, view.total, index, view.override)
    globalThis.__flightNativeShell?.(mesh, part.indexStart, part.indexCount, count, index, view?.override)
${draw}`)
        break
      }
      case 'illumination/tiles.ts': {
        if(!relief)return
        const thin='submit(mesh, sub, grid.buffer, coarse.start, coarse.count)'
        code=replace(code,thin,thin+'\n        globalThis.__terrainError.stride(mesh,stride)')
        break
      }
      case 'land/tileStream.ts': {
        const draw = '    tile.getScene()._activeIndices.addCount(count, false)'
        const work = values.work ? 'if (globalThis.__telemetry) globalThis.__telemetry.gridDraws = (globalThis.__telemetry.gridDraws || 0) + 1' : ''
        code=replace(code,draw,`    ${work}
    globalThis.__flightNativeTile?.(tile, range?.start ?? part.indexStart, count, index)
${draw}`)
        break
      }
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
            const piece=lookup(under.level-1, 2*under.x+(k&1),2*under.z+(k>>1))
            if(!piece?.mesh)missing.push([name,piece?.asked?'waiting':'unqueued'])
          }
          shortage={target:under.name,source:part?.name,missing,top:under.high,
            distance:distance(under,eye),height:eye.y,position:[eye.x,eye.z],
            phase:[horizon,sprint,arriving,turning]}
        }
        if (focused) opening = false`)
        code=replace(code,'        lensReady,','        lensReady, shortage,')
        // A healthy column under the eye can coexist with a coarse hillside
        // in front of it. Snapshot the first missing split of each drawn tile
        // before the depth fence. Never score the survey from a later frame.
        if(values.cover)code=replace(code,'    wanted.sort(order)',`
        const target=new Set(desired), balanced=new Set(out)
        morph.shown.splitState=n=>{
          if(n.level<=finest||n.provisional)return
          let ready=0, sent=0, queued=0, visited=0, rank=Infinity, loss
          for(let k=0;k<4;k++){
            const child=lookup(n.level-1, 2*n.x+(k&1), 2*n.z+(k>>1))
            if(!child)continue
            if(child.visited===frame)visited++
            if(child.mesh){
              ready++
              if(child.error!==undefined)loss=Math.max(loss??0,child.error)
            }else if(child.asked)sent++
            else if(pending.has(child)){
              queued++
              rank=Math.min(rank,pending.get(child).rank)
            }
          }
          const radius=n.level>0?n.size*splitReach(n,last,lastGaze,cone,resolution):n.level?reach?.two:reach?.four
          return {tile:n.name,target:target.has(n),balanced:balanced.has(n),ready,sent,queued,visited,
            rank:queued?rank:undefined,range:Math.round(distance(n,last)),radius:Math.round(radius),loss}
        }
        wanted.sort(order)`)
        break
      case 'land/index.ts':
        // Match the actual stochastic coverage pattern for paired vegetation
        // tests. plantFrame and upload fences must keep their own real age.
        if(paired)code=replace(code,".setFloat('tick', scene.getFrameId() % 64)",
          ".setFloat('tick', globalThis.__canopyPhase = (globalThis.__flightPhase ?? scene.getFrameId()) % 64)")
        if(code.includes('    get contactShare()'))code=replace(code,'    get contactShare()', '    get auditContact(){return fine?aperture.asArray():undefined},\n    get contactShare()')
        break
      case 'view/surface.ts':
        if(relief)code=replace(code,'return {weather,sounding,','return {weather,sounding,auditWorld:chart,')
        // Reproduce recorded asynchronous survey boundaries in a fixture.
        // Requests still pass through the workers, fit and readiness gates.
        if(code.includes('const at=nextSurvey(')&&code.includes('const settled=()=>{')){
          code=replace(code,'const at=nextSurvey(', 'const at=globalThis.__surveyTrack?globalThis.__surveyTrack[current]?.slice(1):nextSurvey(')
          code=replace(code,'const settled=()=>{', 'const settled=()=>{ if(globalThis.__surveyTrack && globalThis.__surveyAt < globalThis.__surveyTrack[current]?.[0])return false;')
        }
        code=replace(code, 'return {weather,sounding,', 'return {weather,sounding,auditTiles:land?.tiles,auditGrid:land?.handoff?.shown,auditContact:land?.auditContact,auditContactShare:land?.contactShare,auditRubble:land?.rubble,auditActive:active,auditChart:chart.place,auditSurvey:current,auditCentre:typeof middle!=="undefined"?middle:undefined,auditPort:ported,auditSketch:sketch?.root.isEnabled(),auditComing:coming?.id,auditNext:coming?.at,auditStage:coming?(coming.stop?3:coming.land?2:1):0,')
        break
      case 'view/scene.ts':
        if(relief)code=`
          import {gridTile as referenceGrid} from '../land/tile.ts'
          globalThis.__terrainError=(${terrainError.toString()})(async()=>{
            const {default:init,ground_tile}=await import('../../pkg/gravity.js')
            await init()
            return (world,key)=>referenceGrid(ground_tile(world,key.level,key.x,key.z),key,()=>0).heights
          })
        `+code
        // Failures can precede both the first delivered frame and recorder setup.
        if(code.includes('const lumen=new Pipeline(scene,bay)'))code=replace(code,
          'const lumen=new Pipeline(scene,bay)',
          'const lumen=new Pipeline(scene,bay);if(globalThis.__commandTrace)globalThis.__light=lumen')
        // Advancing the same weather and blade phase lets two independent
        // builds compare real motion even when their wall clocks differ.
        if(code.includes('const animated=clock.read('))
          code=replace(code,'const animated=clock.read(', 'const animated=globalThis.__flightAnimation??clock.read(')
        if(values.sharpness){
          const scale=Number(values.sharpness)
          assert(Number.isFinite(scale)&&scale>=.1&&scale<=4)
          code=replace(code,' sharpen(flightSharpness)',' sharpen('+scale+')')
        }
        code=replace(code,'const render=()=>{', 'const render=()=>{ if(globalThis.__holdFlight) return;')
        code=(existsSync(resolve(root,'src/sandbox/renderer/motionDetail.ts'))
          ? "import {flightDetail as auditMotion} from '../renderer/motionDetail'\n"
          : "const auditMotion=()=>undefined\n")+code
        code=(existsSync(resolve(root,'src/sandbox/view/detail.ts'))?"import {grain as auditGrain} from './detail'\n":"const auditGrain=()=>undefined\n")+code
        code="import {directionOn as auditUp,vectorOn as auditVector} from '../simulation/stations'\n"+code
        if(plans)code="import * as auditSites from '../simulation/sites'\nimport * as auditCity from '../urban/chart'\n"+code
        code=replace(code,'  const {craft,air}=sample,',
          '  let auditLensSeconds\n  if(globalThis.__beforeFlightFrame)sample=globalThis.__beforeFlightFrame(sample,{ctrl,dt,radius:RADIUS,spin,directionOn:auditUp,vectorOn:auditVector,offsetOn,sounding,soundingAt,'+
          'navigate:route.go,zoom:(to,seconds)=>{if(route.destination!==to)route.go(to);auditLensSeconds=seconds}'+
          (plans?',readers:{structures:auditSites.structures,urbanStructures:auditSites.urbanStructures,address:auditCity.address,building:auditCity.building}':'')+
          '})??sample\n  const {craft,air}=sample,')
        const chase='exterior.beta=Math.acos(clamp(back.y,-.999,.999))'
        code=replace(code,chase,chase+
          ';if(Number.isFinite(globalThis.__flightSide)){exterior.alpha=globalThis.__flightSide;exterior.beta=.96}')
        // Preserve inertia, orbit readiness, reversal and the normal lens
        // constraints. Only a fixed-step zoom film overrides its input dt.
        code=replace(code,'route.step(inFlight?dt:0,','route.step(inFlight?(auditLensSeconds??dt):0,')
        // Keep the production camera-update argument. Replaying without it
        // would apply inertia twice and move the view after the land probe.
        const draw=code.includes('lumen.render(!earlyCamera)')?'lumen.render(!earlyCamera)':code.includes('scene.render(!earlyCamera)')?'scene.render(!earlyCamera)':'scene.render()'
        code=replace(code,'  '+draw,`
          // The after-render builder can already have adopted a new survey
          // by the time the canvas is read. Record heights submitted now.
          globalThis.__probeLand?.({
            focus:[chartE,chartS], low, chart:planetScene?.auditChart,
            ${relief?'world:planetScene?.auditWorld,':''}
            observer:planetScene?.ground?eye.subtract(planetScene.ground.position).asArray():undefined,
            patches:planetScene?.auditGrid, aperture:planetScene?.auditContact, radius:RADIUS, grain:auditGrain(),
            contactShare:planetScene?.auditContactShare,
            active:planetScene?.auditActive, survey:planetScene?.auditSurvey,
            sampleLand:(x,z)=>[surface?.displayedHeight?.(x,z),sounding&&soundingAt(sounding,x,z)]
          })
          ${draw}
        `)
        // The previous hook ran before the ready latch, omitting the
        // first exposed frame. Include overlays and the release turn.
        const marker='  // Populate the flight deck'
        if(code.includes(marker))code=replace(code,marker,sceneHook+'\n'+marker)
        else code=replace(code,'          '+draw,'          '+draw+sceneHook)
        if(values.native && code.includes('lumen?.setQuality('))
          code=code.replace(/lumen\?\.setQuality\([^\n]+/, "lumen?.setQuality('high')")
        break
      case 'light/paths.ts':
        code=replace(code,'extra.times + 1', '1 + (globalThis.__repeatFlightStage?.(stage,extra.times) ?? extra.times)')
        break
      case 'light/bloom.ts':
        // Count repeats only inside the branch that dispatches them.
        // A weather-dependent pass may disappear on a clear day.
        code=code.replaceAll('1 + extra.times', '1 + (globalThis.__repeatFlightStage?.(extra.stage,extra.times) ?? extra.times)')
        break
      case 'light/temporal.ts':
        if(!values.cover)return
        code=coverTemporal(code)
        break
      case 'light/temporal.wgsl.ts':
        if(!values.cover)return
        code=coverMaterial(code)
        break
      case 'light/images.ts':
        if(!values.cover && !synapse)return
        code=coverImages(code)
        break
      case 'light/pipeline.ts': {
        if(values['path-light'] || paths || values.fullTrace || values.rays)
          code=replace(code, `const traced = (import.meta.env.DEV || import.meta.env.MODE === 'test') &&
      new URLSearchParams(globalThis.location?.search).get('light') === 'paths'`, 'const traced = true')
        if(values.cover || synapse)code=coverPipeline(code, !!values.cover)
        code=code.replaceAll('1 + this.extra.times', '1 + (globalThis.__repeatFlightStage?.(this.extra.stage,this.extra.times) ?? this.extra.times)')
        code=code.replace('if (stage !== this.drawn_.name || !this.drawn_.target) return',
          '$&\n    globalThis.__repeatFlightStage?.(stage,times)')
        if(paired){
          if(synapse)code=replace(code,'const { x, y } = pathGrid(this.count)', 'const { x, y } = pathGrid(globalThis.__flightPhase ?? this.count)')
          else code=replace(code,'this.grid = pathGrid(++this.count)',
            '++this.count\n    this.grid = pathGrid(globalThis.__flightPhase ?? this.count)')
          code=replace(code,'frame: this.count, moving:', 'frame: globalThis.__flightPhase ?? this.count, moving:')
          assert.equal(code.split("setFloat('frame', this.count)").length,synapse?2:3)
          code=code.replaceAll("setFloat('frame', this.count)","setFloat('frame', globalThis.__flightPhase ?? this.count)")
        }
        if (values.passes) code = markSections(code)
        if(values.native && !sampling && code.includes('this.budget.update('))
          code=replace(code,'engine.getDeltaTime(), true, stable','engine.getDeltaTime(), false, stable')
        // Same world, material passes and path resolution. Trace every
        // scheduled bounce and use a ray for the direct sun, even when
        // a cached answer would pass the ordinary validity checks.
        if(values.fullTrace)code=replace(code,'sparing: flag(!reset)','sparing: 0')
        if(values.rays||values.fullTrace)code=replace(code,'this.portShare, this.sunlight?.plane)','this.portShare, undefined)')
        break
      }
      default:return
    }
    seen.add(name)
    return code
  }
}
const paths = values['path-control']
const probe = values['probe-control']
const materials = values['material-control']
const bundles = values['bundle-control']
const modules = values['module-control']
if(modules)console.warn('Diagnostic WebGPU modules',modules)
if(bundles)console.warn('Diagnostic WebGPU bundles',bundles)
if(materials)console.warn('Diagnostic material variant',materials)
if(probe)console.warn('Diagnostic observation variant',probe)
if(paths)console.warn('Diagnostic light path variant',paths)
const work = values.work && (await import('./work-scopes.mjs')).workScopes()
const built = await build({ root, logLevel:'error', plugins:[paths && pathControls(paths), probe && probeControls(probe),
  materials && materialControls(materials), bundles && bundleControls(bundles), modules && moduleControl(modules),
  values['worker-jobs'] && workerJobs(), fixture, work],
  build:{outDir,emptyOutDir:false,sourcemap:values.sourcemap?'hidden':false} })
if(ice){
  for(const name of ['ocean/surface.ts','ocean/index.ts'])assert(seen.has(name),name)
  assert([built].flat().some(bundle => bundle.output.some(chunk => chunk.code?.includes(iceMarker))),
    'Built fixture lacks the frozen ocean control')
  console.warn('Diagnostic only. Frozen sea shading disabled')
}
if(relief)assert(seen.has('illumination/tiles.ts'),'Missing primary terrain stride observation')
if(synapse)assert(seen.has('raysynapse/raster.ts'))
if(synapse && (values.passes || sampling))assert(seen.has('raysynapse.js'))
if(synapse && sampling) {
  for(const name of ['raysynapse/index.ts','raysynapse/surface.wgsl.ts'])assert(seen.has(name),name)
  const emitted=marker=>[built].flat().some(bundle=>bundle.output.some(chunk=>chunk.code?.includes(marker)))
  assert(emitted('__aliasNativePass') && emitted('aliasSample'), 'Missing RaySynapse sampling or timing control')
  const spatial=['linear','ssaa','fxaa'].filter(method=>emitted('fn spatial_'+method+'('))
  assert.deepEqual(spatial, values.sample==='temporal' ? [] : [values.sample], 'Incorrect flight sampling kernel')
} else if((values.cover && !synapse) || sampling){
  if(values.cover)assert(seen.has('light/images.ts'))
  for(const name of ['light/temporal.wgsl.ts','light/temporal.ts'])assert(seen.has(name),name)
  // Seeing a source file is insufficient if its instrumented export was
  // eliminated. Check only this invocation's chunks, never stale files.
  const marker = values.cover ? 'textureStore(surfaceImage, id, auditSurface)' :
    values.sample==='temporal' ? 'fn neighbourhood(' : 'fn spatial_'+values.sample+'('
  assert([built].flat().some(bundle => bundle.output.some(chunk => chunk.code?.includes(marker))),
    'Built fixture lacks the requested resolve kernel '+marker)
}
if(values.cloudSamples||sampling)for(const name of ['view/planet.ts','sky/cloudscape.ts','land/index.ts'])assert(seen.has(name),name)
if(sampling && !synapse)assert(seen.has('light/pathGrid.ts'))
for(const name of ['view/surface.ts','view/scene.ts','light/pipeline.ts']) assert(seen.has(name),name)
