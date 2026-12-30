// Trace consecutive rendered frames, including the incomplete ones. Run
// against renderer-fixture.mjs output, never a build shipped to players.
// Re-run a timing route with --profile-frame cpu, launch (fixture --sourcemap)
// or --profile-frame gpu. For direct main-thread spans build a separate
// fixture with --work and run --profile-frame work. All incur overhead.
// Use --profile-frame workers on a normal fixture for Chrome thread tasks.
// Use --profile-frame pacing for callback intervals and queue depth.
// Add --trace-pacing to attribute task occupancy between frames in Chrome.
// Compare bounded queue limits on the same fixture with --in-flight 1, 2 or 3.
// Add --tile-counts to gpu to snapshot indirect arguments and tile coverage.
import { cpuTimer, launchTimer, startCpuProfile } from './flight-profile.mjs'
import { installWork, workSummary } from './flight-work.mjs'
import { startWorkers } from './flight-workers.mjs'
import { pacingTimer, pacingSummary, startPacingTrace } from './flight-pacing.mjs'
import { installGpuProfile, gpuSummary } from './flight-gpu-profile.mjs'
import { webGPUArgs } from './gpu-observer.mjs'
import { cloudSample } from './flight-cloud.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve,join } from 'node:path'
import { existsSync,mkdirSync,writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {replayIndex} from './renderer-report.mjs'
import {cpuBusy,cpuMeter,machine,observeCanvas,readCanvas,routeCpu,routeRate,rendererDevice,watchRenderer,zoomPlan,zoomEvidence} from './renderer-webgpu.mjs'
import { coverSamples } from './flight-cover.mjs'
import { visibleGrids } from './flight-grid.mjs'
import { passTimer, passSummary, sections } from './flight-passes.mjs'
import { installGeometryAudit } from './geometry-audit.mjs'
import { flightCapture } from './flight-capture.mjs'
import { exposure, saveStrips } from './flight-exposure.mjs'
import { compareDepth, depthSummary } from './flight-depth.mjs'
import { visualTiming, surveyDifference, contactEdge, flightTimer, lensGrid, surfaceClearance, course, onCourse, meetsFlightTarget, delivery, analyse, followSurvey, routeObstacles, droppedPixels, locations, summarise } from './flight-paths.mjs'
import { equipment } from '../src/sandbox/avionics/vehicle.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { portOf } from '../src/sandbox/simulation/worlds.ts'

const str={type:'string'}
const {values:o,positionals}=parseArgs({allowPositionals:true,allowNegative:true,options:{
  'trace-pacing':{type:'boolean'},'in-flight':str,'pace-visual':{type:'boolean'},
  reel:{type:'boolean'},brake:{type:'boolean'},geometry:{type:'boolean'},bank:{type:'boolean'},depth:{type:'boolean'},buffered:{type:'boolean'},strict:{type:'boolean'},zoom:str,'profile-frame':str,'tile-counts':{type:'boolean'},'align-phase':{type:'boolean'},
  passes:{type:'boolean'},gpu:{type:'boolean'},handoffs:{type:'boolean'},'survey-track':str,dpr:str,camera:str,plates:str,seed:str,profile:str,steps:str,dist:str,out:str,speed:str,rate:str,width:str,warm:str,repeat:str,roam:str,margin:str,obstacles:str,noFilm:{type:"boolean"},realtime:{type:"boolean"},telemetry:{type:"boolean"},target:str
}})
const width=+(o.width??1280),height=Math.round(width*9/16)
const dpr=+(o.dpr??1),timeGPU=!!(o.gpu||o.passes)
const frameProfile=o['profile-frame']
const tileCounts=!!o['tile-counts']
assert(!o.geometry||(o.telemetry&&!o.strict&&!timeGPU&&!frameProfile),'Run --geometry separately with --telemetry')
assert(!tileCounts||frameProfile==='gpu','Use --tile-counts with --profile-frame gpu')
assert(!o['trace-pacing']||frameProfile==='pacing','Use --trace-pacing with --profile-frame pacing')
const inFlight=o['in-flight']
assert(inFlight===undefined||frameProfile==='pacing'&&['1','2','3'].includes(inFlight),
  'Use --in-flight 1, 2 or 3 only with --profile-frame pacing')
assert(frameProfile===undefined||(['cpu','launch','gpu','work','workers','pacing'].includes(frameProfile)&&!timeGPU&&!o.strict),
  'Run --profile-frame cpu, launch, gpu, workers, work or pacing separately from --gpu, --passes and --strict')
assert(!o.passes||!o.strict,'Use a separate full-frame flight for the strict check')
assert(dpr>=.5&&dpr<=4,'Use --dpr between 0.5 and 4')
const root=resolve(o.out||'artifacts/motion')
const speed=+(o.speed||equipment('kestrel').airControl.disengageAboveMps)
const rate=+(o.rate||30),steps=+(o.steps||300)
const profile=o.profile||'sweep'
const margin=+(o.margin??(profile==='hold'?0:150))
assert(profile!=='contour'||margin>0,'A contour route requires a positive clearance')
// Report-only preserves the historical survey-only route for comparisons
// and deliberate collision probes. A zero margin still means raw motion.
const obstacles=o.obstacles??(margin?'avoid':'report')
assert(obstacles==='report'||(obstacles==='avoid'&&margin>0),'Use --obstacles avoid with a positive margin, or --obstacles report for historical paths')
const repeat=+(o.repeat??1)
const warm=+(o.warm??0),realtime=!!(o.realtime||frameProfile),pixels=!(o.telemetry||frameProfile),target=+(o.target??30)
// Fixed-step films include signed-depth evidence unless --no-depth is set.
// Explicit --depth on realtime pictures makes this a visual diagnostic:
// the GPU copies can themselves change the recorded cadence.
const buffered=!!o.buffered
const bank=!!o.bank
assert(!bank||(!timeGPU&&!realtime&&pixels&&!buffered),'Use --bank with --cloudSamples in a fixed picture run')
assert(!buffered||pixels,'--buffered requires a picture run')
const depth=pixels&&(o.depth??(buffered||!realtime))
assert(!o.depth||pixels,'Depth diagnostics require a picture run without --telemetry')
assert(target>0&&target<=240&&Number.isInteger(warm)&&warm>=0)
assert(!realtime||!warm,'Live probes begin with the first flight frame')
// Full-size plates must come from identical poses. Reading the canvas can
// stall presentation, so never mix them into the real-time cadence trial.
const plates=o.plates===undefined?[]:o.plates.split(',').map(s=>/^\d+$/.test(s)?Number(s):NaN)
assert(!plates.length||(!realtime&&pixels&&plates.length<=32&&plates.every(i=>Number.isInteger(i)&&i>=0&&i<=steps)),
  'Use at most 32 comma-separated waypoint indices in a fixed-step picture run')
// Optional diagnostic. Replay the same waypoint once after a survey
// replacement. Never use the held poses or synchronous PNGs for timing.
const handoffs=!!o.handoffs
const paceVisual=o['pace-visual']
assert(!paceVisual||(!realtime&&pixels&&!timeGPU&&!handoffs&&!warm&&!buffered&&!o.strict),
  'Use --pace-visual only for a fixed-pose recording without holds, timers or cadence checks')
const align=!!o['align-phase']
assert(!align||(!timeGPU&&!realtime&&pixels&&!handoffs&&!warm),'Use --align-phase only for fixed visual routes')
assert(!align||!bank||plates.length,'Select --plates with --bank --align-phase to probe the regular visual route')
assert(!handoffs||(!realtime&&depth&&!buffered),'Use --handoffs only with fixed picture runs and depth')
// Entries are [last waypoint on old ground, east, south] from a prior
// recording. Drawing the old ground while waiting for workers is diagnostic
// only. This path cannot run as a speed test or force unready data on screen.
const track=o['survey-track']&&JSON.parse(o['survey-track'])
if(o['survey-track']!==undefined)assert(handoffs&&Array.isArray(track)&&track.length>0&&track.length<=4&&
  track.every((r,i)=>Array.isArray(r)&&r.length===3&&r.every(Number.isSafeInteger)&&
    r[0]>(track[i-1]?.[0]??0)&&r[0]<steps&&r.slice(1).every(v=>Math.abs(v)<=20480&&!(v%128))),
  'Use --handoffs and 1 to 4 [waypoint,east,south] triples on the 128 m grid')
const cameraMode=o.camera??'default'
assert(['default','chase','side'].includes(cameraMode),'Use --camera default, chase or side')
const zoomStops=zoomPlan(o.zoom)
assert(zoomStops.length<=steps,'Use at least one waypoint per zoom request')
assert(!o.reel || pixels && !realtime && !handoffs, 'Use --reel only for fixed visual runs')
const settings={paceVisual,reel:!!o.reel,brake:!!o.brake,geometry:o.geometry,align,bank,cameraMode,zoomStops,handoffs,track,dpr,timeGPU,frameProfile,passes:!!o.passes,warm,realtime,pixels,depth,buffered,plates,target,seed:+(o.seed||68341),speed,rate,steps,profile,margin,obstacles}
assert(Number.isFinite(margin)&&margin>=0&&Number.isInteger(repeat)&&repeat>0&&repeat<=100)
assert(Number.isInteger(settings.seed)&&Number.isInteger(width)&&width>=256&&width<=3840)
assert(!(profile==='return'&&steps%2),'Use an even step count for the mirrored path')
assert(Number.isInteger(steps)&&steps>=3&&steps<=12000&&speed>0&&rate>0)
assert(['sweep','contour','climb','entry','orbit','hold','cloud','return'].includes(profile))
assert(o.dist)
assert.equal(frameProfile==='work',existsSync(join(o.dist,'frame-work.json')),
  'Use --profile-frame work only with a dedicated renderer-fixture.mjs --work build and vice versa')
const jobMarks=existsSync(join(o.dist,'worker-jobs.json'))
assert(!jobMarks||frameProfile==='workers','Use --worker-jobs fixtures only with --profile-frame workers')
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(o.dist)},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({headless:!process.env.GRAVITY_HEADED,channel:process.env.GRAVITY_BROWSER,args:webGPUArgs()})
const W=256,H=144

function record({reel,paceVisual,geometry,align,bank,opacity,coverSamples,edgeCheck,timer,passTimer,sections,profileTimer,handoffs,track,cameraMode,zoomStops,measureGrid,path,plates,warm,W,H,profile,contactGap,score,dropped,fit,advance,realtime,pixels,speed,margin,film,forecast,obstacles,port,depth,compare,buffered,capture,grid,portrait,exposure}){
  const frames=[],stills=[],faults=[]
  let inspect,holding=false,waited=0,zoomLeg,visualStart
  if(track){
    window.__surveyTrack=track
    window.__surveyAt=-1
  }
  let frameTimer,preflight,frameBeganMs,clock,pose,leg,travelled=0,prev,prev2,last,origin,corridor,at=-1,quiet=0,started=false
  const image=document.createElement('canvas')
  image.width=W;image.height=H
  const screen=image.getContext('2d',{willReadFrequently:true,alpha:false})
  const sheets=[],encodes=[]
  const atlas=document.createElement('canvas')
  atlas.width=W*8;atlas.height=H*8
  const contact=atlas.getContext('2d',{alpha:false})
  const telemetry=window.__telemetry={frames,stills,faults,sheets,plates:[],devicePixelRatio:window.devicePixelRatio}
  if(geometry)window.__geometryReady=geometry.settle
  // A restored device can resume submitting apparently healthy frames.
  // Charge the interruption to the picture that was still on display.
  const watched=new WeakSet()
  function watch(device){
    if(watched.has(device))return
    watched.add(device)
    const info=device.adapterInfo??{}
    telemetry.adapter={vendor:info.vendor,architecture:info.architecture,device:info.device,
      description:info.description,software:info.isFallbackAdapter,features:[...device.features].sort(),
      logicalCPUs:navigator.hardwareConcurrency}
    void device.lost.then(e=>{
      if(telemetry.done||e.reason==='destroyed')return
      const held=frames.at(-1)
      if(held)held.graphicsLost=true
      const losses=telemetry.graphicsLosses??=[]
      losses.push({ms:performance.now(),frame:held?.frame??null,message:e.message})
      telemetry.done=true
    })
  }
  function saveSheet(){
    // Snapshot the atlas before clearing. Synchronous whole-sheet JPEG
    // compression would manufacture a stall on every 64th picture.
    // A full-size plate also has a pending encode. Reserve the sheet's
    // position independently so no holes appear when tasks finish out of order.
    const slot = sheets.length
    sheets.push(null)
    encodes.push(new Promise(resolve=>{
      atlas.toBlob(blob=>{
        if (!blob) return resolve('Could not encode atlas '+slot)
        const reader = new FileReader()
        reader.onerror=()=>resolve('Could not read atlas '+slot)
        reader.onload=()=>{sheets[slot]=reader.result;resolve()}
        reader.readAsDataURL(blob)
      },'image/jpeg',.925)
    }))
    contact.clearRect(0,0,W*8,H*8)
  }
  const previous=document.createElement('canvas')
  previous.width=W;previous.height=H
  const small=previous.getContext('2d',{alpha:false,willReadFrequently:true})
  function jpeg(item){
    small.putImageData(new ImageData(item.rgb,W,H),0,0)
    return previous.toDataURL('image/jpeg',.96)
  }
  window.__beforeFlightFrame=(sample,{ctrl,radius,spin,directionOn,vectorOn,offsetOn,sounding,soundingAt,readers,zoom})=>{
    // Include the CPU work that built this exact picture. A short queue
    // delay alone cannot certify a long-running frame.
    frameBeganMs=performance.now()
    if(cameraMode!=='default')ctrl.camera='chase'
    // A city has hundreds of thousands of possible obstacles. Run the
    // diagnostic envelope scan once behind the initial cover. Its elapsed
    // time stays in startup. Never give its results to the game scheduler.
    if(!started){
      if(align)window.__flightAnimation=0
      if(!preflight&&sounding?.site&&readers&&Object.values(readers).every(x=>typeof x==='function')){
        const offset=offsetOn(sample.setup.place,sample.craft.state)
        const begin=performance.now()
        const route=forecast(path,offset,sounding.site,readers)
        preflight={site:sounding.site,offset,route,ms:performance.now()-begin}
      }
      return
    }
    if(at>=path.length-1)return
    frameTimer?.begin()
    if(!origin){
      const place=sample.setup.place
      origin={sample,time:sample.craft.state.time_s,place,offset:offsetOn(place,sample.craft.state),altitude:sample.craft.altitude_m}
      telemetry.origin={place,offset:origin.offset,altitude:origin.altitude}
      const audit=telemetry.obstacles={mode:obstacles,accounted:false,status:port||sounding?.port?'missing site':'no site'}
      if(sounding){
        const survey=(x,z)=>soundingAt(sounding.base?{base:sounding.base,site:sounding.site}:sounding,
          x+origin.offset[0],z+origin.offset[1])
        if(sounding.site){
          if(readers&&Object.values(readers).every(x=>typeof x==='function')){
            const start=performance.now()
            const same=preflight?.site===sounding.site&&preflight.offset.every((v,i)=>v===origin.offset[i])
            corridor=same?preflight.route:forecast(path,origin.offset,sounding.site,readers)
            Object.assign(audit,{status:'checked',accounted:obstacles==='avoid',radius:corridor.radius,
              crossed:corridor.crossed,forecastMs:same?preflight.ms:performance.now()-start,
              forecastDuringStartup:!!same})
            preflight=undefined
          }else audit.status='missing fixture readers'
        }
        path=fit(path,survey,origin.altitude,speed,margin,audit.accounted?corridor.roofs:undefined,profile==='contour')
        for(const p of path)p.ground=survey(p.east,p.south)
        if(corridor){
          let minimum=Infinity
          audit.conflicts=0
          for(let i=1;i<path.length;i++){
            const gap=origin.altitude+Math.min(path[i-1].up,path[i].up)-corridor.segments[i]
            if(gap<minimum){minimum=gap;audit.closestLeg=i}
            if(gap<0)audit.conflicts++
          }
          audit.minimum=Number.isFinite(minimum)?minimum:null
          audit.shortfall=audit.accounted&&minimum<margin-1e-5
        }
      }
      if(profile==='contour'&&(!sounding||path.some(p=>!Number.isFinite(p.ground))))throw Error('Incomplete survey on low flight')
      telemetry.path=path
    }
    const elapsed=(performance.now()-clock)/1000
    const next=realtime?advance(path,elapsed,at):undefined
    holding=!!track&&at===track[telemetry.handoffs?.length??0]?.[0]
    if(!holding)waited=0
    else if(!inspect&&++waited>240){
      telemetry.captureError='No survey replacement at waypoint '+at+' after 240 additional draws'
      window.__holdFlight=true
      telemetry.done=true
      return origin.sample
    }
    if(!inspect&&!holding)at=next?.at??at+1
    if(track)window.__surveyAt=at
    leg=next?.leg??Math.max(1,at)
    const p=next?.point??path[at]
    if(align){
      window.__flightAnimation=p.seconds
      window.__flightPhase=33+at
    }else if(bank){
      window.__flightPhase=34+at
      window.__flightAnimation=22+p.seconds
    }
    const a=path[leg-1],b=path[leg]
    const dt=b.seconds-a.seconds
    if(cameraMode==='side'){
      // A fixed sideways look relative to the actual course. Hold the last
      // nonzero heading at rest even if the renderer skipped the final turn.
      let j=leg
      while(j>1&&path[j].east===path[j-1].east&&path[j].south===path[j-1].south)j--
      const x=path[j].east-path[j-1].east,z=path[j].south-path[j-1].south
      window.__flightSide=Math.atan2(x,-z)
    }
    const previousPoint=pose??path[0]
    if(zoomStops.length){
      if(!zoom)throw Error('Use a renderer fixture with camera stop support')
      zoomLeg=Math.min(zoomStops.length-1,Math.floor(p.seconds*zoomStops.length/path.at(-1).seconds))
      zoom(zoomStops[zoomLeg].level,realtime?undefined:p.seconds-previousPoint.seconds)
    }
    travelled+=Math.hypot(p.east-previousPoint.east,p.south-previousPoint.south,p.up-previousPoint.up)
    pose=p
    const base=origin.sample
    const east=p.east+origin.offset[0],south=p.south+origin.offset[1]
    const altitude=origin.altitude+p.up,time_s=origin.time+p.seconds
    const direction=directionOn(origin.place,east,south)
    const c=Math.cos(time_s*spin),s=Math.sin(time_s*spin)
    const rotate=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
    const position_m=rotate(direction.map(v=>v*(radius+altitude)))
    const airspeed=rotate(vectorOn(origin.place,[(b.east-a.east)/dt,(b.up-a.up)/dt,(b.south-a.south)/dt]))
    const velocity_m_s=[airspeed[0]-spin*position_m[1],airspeed[1]+spin*position_m[0],airspeed[2]]
    const state={...base.craft.state,time_s,position_m,velocity_m_s}
    const craft={...base.craft,state,altitude_m:altitude}
    // Hold meteorology and vehicle attitude fixed, independently of the
    // diagnostic path. No simulated thrust, collision or flight data is saved.
    const air=base.air&&{...base.air,ground_m:Number.isFinite(p.ground)?p.ground:base.air.ground_m,environment:{...base.air.environment,offset_m:[east,south],relative_air_m_s:airspeed,speed_m_s:Math.hypot(...airspeed)}}
    return {...base,craft,air}
  }
  let terrain,submitted,recorder,finished=false
  let surveyOwner,surveyRevision,rays
  window.__probeLand=({focus,observer,low,active,chart,world,survey,sampleLand,patches,aperture,contactShare,radius,grain})=>{
    const on=low&&active&&focus.every(Number.isFinite)
    const probes=on&&String(submitted?.r.chart)===String(chart)
      ? (submitted?.anchors??[]).map(([x,z])=>sampleLand(x,z)[0]) : []
    const anchors=[]
    if(on)for(let i=0;i<9;i++){
      const x=focus[0]+(i%3-1)*128,z=focus[1]+(Math.floor(i/3)-1)*128
      anchors.push([x,z,sampleLand(x,z)[0]])
    }
    const sampleGrid=on&&depth&&patches?grid(patches,aperture,radius,grain,window.__terrainError?.frame(world,radius)):undefined
    // Match the camera position passed to the live tile scheduler. The
    // active chart may have changed since positioning the ship.
    const below=on&&observer?sampleLand(observer[0],observer[2])[0]:undefined
    terrain={probes,anchors,survey,sampleGrid,aperture:on?aperture?.slice():undefined,contactShare,observer,below,ground:on?sampleLand(...focus):[]}
  }
  window.__afterFlightFrame=f=>{
    if(telemetry.done||finished)return
    const {canvas,planetScene:scene,lumen,focus,low,elev,camera}=f
    const engine=f.scene.getEngine()
    const geometrySample=geometry?.(f)
    watch(engine._device)
    if(canvas.dataset.state!=='ready')return frameTimer?.end()
    // Wait for the actual 32-frame sampling cycle, never reset the renderer's
    // counter or history. Frame 0 is the stationary lead-in, waypoint 0 next.
    if(align&&!started&&lumen.count%32){
      telemetry.phaseWait=(telemetry.phaseWait??0)+1
      return
    }
    if(timer&&!telemetry.gpu){
      const t=timer(engine,telemetry.gpu={})
      frameTimer=passTimer?passTimer(t,sections,window,telemetry.gpu):t
    }
    if(profileTimer&&!telemetry.diagnostic)frameTimer=profileTimer(engine,telemetry.diagnostic={})
    const r={}
    if(geometrySample)r.geometry=geometrySample
    if(pixels&&!realtime&&f.sample.setup.mission!=='rings')r.planet=f.lens.center.asArray()
    if(align)Object.assign(r,{jitter:[...lumen.jitter],phase:lumen.count%32,film:lumen.filmSubmissions,animation:f.animated})
    frameTimer?.end(r)
    // In an aligned replay, leave the normal wind clock and sample phase
    // intact and inspect only the specified plates. A missing draw at any
    // selected instant still fails the phase check.
    if(bank&&at>=0&&(!align||plates.includes(at))){
      // Queue the cloud copy before submission. The camera can move again
      // while the GPU completes this frame, so snapshot the phase and light.
      const waypoint=at
      r.bank={sun:f.lumen.frame.sunward.asArray(),windClock:f.animated,jitter:[...f.lumen.jitter]}
      const air=f.planetScene?.weather
      if(air)r.bank.air=[air.base_m,air.top_m,air.cloud,air.clouds?.middle?.base_m,air.clouds?.middle?.top_m,air.clouds?.middle?.cover]
      encodes.push(opacity(f,align).then(sample=>{
        if(sample.phase!==(align?33:34)+waypoint)throw Error('Wrong bank phase at '+waypoint)
        Object.assign(r.bank,sample)
      }).catch(e=>String(e)))
    }
    const tiles=scene?.auditTiles
    if(!started){
      quiet=scene?.whole&&(!tiles||tiles.settled)&&lumen.web.ready?quiet+1:0
      if(!warm||quiet>=warm){started=true;clock=performance.now()}
    }
    const now=performance.now()
    let portraitPromise
    const plate=shot=>{
      portraitPromise??=portrait(engine)
      encodes.push(portraitPromise.then(({png})=>{shot.png='data:image/png;base64,'+png},e=>String(e)))
      return shot
    }
    if(!holding&&!inspect&&plates.includes(at))telemetry.plates.push(plate({at,frame:frames.length}))
    if(reel&&at>=0){
      // Copy each presented colour target before the next frame. Preserve
      // the full-size PNG probes separately and never time these draws.
      const index=at
      const image=portraitPromise??portrait(engine,undefined,true)
      encodes.push(image.then(({png,jpeg})=>window.__saveFlightImage(index,jpeg??png,!!png)).catch(String))
    }
    if(!terrain)throw Error('Use a renderer fixture with pre-render terrain capture')
    const {probes,anchors,ground,survey}=terrain
    if(terrain.aperture)r.contact={bounds:terrain.aperture,share:terrain.contactShare}
    // The new survey commits after drawing. The canvas still contains
    // the exact last view from the retiring ground. Capture it now, then
    // repeat only this pose with the new chart on the next animation turn.
    if(handoffs&&at>=0&&at<path.length-1){
      const pairs=telemetry.handoffs??=[]
      const switching=scene?.ground?.isDisposed()
      if(inspect||switching&&pairs.length<4){
        const side=inspect?'after':'before'
        const pair=inspect??{at,id:pairs.length+1}
        pair[side]=plate({frame:frames.length,survey})
        r.handoff=side
        if(inspect){pairs.push(pair);inspect=undefined}
        else inspect=pair
      }
    }
    // Snapshot the policy now. The renderer reuses its state object.
    if(f.motionDetail)r.motionDetail={...f.motionDetail}
    if(cameraMode==='side'&&at>=0)r.leg=leg
    r.surveyOrigin=scene?.auditCentre
    r.surveyNext=scene?.auditNext
    r.surveyStage=scene?.auditStage
    if(terrain.observer&&r.surveyOrigin)r.surveyOffset=Math.max(
      Math.abs(terrain.observer[0]-r.surveyOrigin[0]),Math.abs(terrain.observer[2]-r.surveyOrigin[1]))
    if(holding)r.hold=true
    // Resident geometry, distinct from the indexed draws recorded in the
    // submission timeline. A dry site may have no ray texture at all.
    const web=lumen.web
    if(web!==surveyOwner||web.revision!==surveyRevision){
      surveyOwner=web
      surveyRevision=web.revision
      rays=0
      if(web.texture)for(const shape of web.shapes)rays+=shape.tree.order.length
    }
    const clearance=contactGap(elev,ground[0])
    const {height,required}=measureGrid(terrain.observer,terrain.below,f.viewHeight,ground[0],
      f.detailGrain||6*Math.tan(camera.fov*.5)/canvas.height,tiles?.metres)
    Object.assign(r,{frame:frames.length,at,ms:now,frameBeganMs,t:f.t,sim:pose?.seconds??null,alt:elev,low,focus,ground,clearance,rawClearance:clearance===null?null:elev-ground[0],
      // Probe light over open ground is complete with an empty survey.
      // A required but unpublished roof or coat must still fail readiness.
      metresTravelled:travelled,lighting:lumen.web.ready&&canvas.dataset.shadows==='ready',
      lightComplete:lumen.web.complete,lightReady:lumen.web.ready,
      revision:lumen.web.revision,staticRevision:lumen.web.staticRevision,
      cameraHeight:height,cameraGround:terrain.below,fov:camera.fov,output:canvas.height,outputWidth:canvas.width,
      level:f.level,band:f.band,zoomTarget:f.zoomTarget,zoomLeg,distance:f.distance,
      sun:lumen.frame.sunward.asArray(),sunTiles:lumen.sunTile,site:!!lumen.frame.site,preparingSite:!!lumen.frame.incoming,
      requiredMetres:required,
      height:f.viewHeight,share:f.share,mapped:f.mapped,portShare:f.portShare,
      detail:canvas.dataset.detail,whole:!!scene?.whole,
      survey,active:scene?.auditActive,port:scene?.auditPort,sketch:scene?.auditSketch,chart:scene?.auditChart,coming:scene?.auditComing,
      width:lumen.targets?.w,internalHeight:lumen.targets?.h,tiles,mesh:f.scene.meshes.length,draws:f.scene.getEngine()._drawCalls?.current,
      rays,surveyInputs:web.triangles,posedSurveyTriangles:lumen.maps.projection?.triangles??0,
      shadow:lumen.mapped,shadowRefresh:lumen.maps.refreshing,cloud:scene?.weather?.cloud,eye:camera.globalPosition.asArray(),
      view:Array.from(camera.getViewMatrix().m),projection:Array.from(camera.getProjectionMatrix().m)})
    if(at>=0&&(submitted?.r.at??-1)<0&&corridor&&!telemetry.obstacles.forecastDuringStartup)r.obstacleForecastMs=telemetry.obstacles.forecastMs
    const roof=corridor?.segments[leg]
    if(Number.isFinite(roof)){
      r.obstacleRoof=roof
      r.obstacleClearance=origin.altitude+Math.min(path[leg-1].up,path[leg].up)-roof
    }
    const item=submitted={r,anchors,probes,sampleGrid:terrain.sampleGrid}
    if(pixels)r.imageMissing=true
    frames.push(r)
    if(frames.length===1)telemetry.start=f.describe()
    if(lumen?.auditSurface&&(!depth||buffered||realtime||timer))
      throw Error('Use a separate fixed-step picture run for --cover, without timers or --buffered')
    const groundMatrix=depth&&r.active&&scene?.ground?.getWorldMatrix().m
    if(groundMatrix){
      r.depthEye=r.eye.map((p,i)=>p-groundMatrix[i+12])
      r.aperture=terrain.aperture
    }
    if(pixels){
      const broken=reason=>{
        window.__holdFlight=true
        telemetry.captureError=String(reason)
        telemetry.done=true
      }
      recorder??=capture(engine,W,H,processFrame,broken,buffered?4:1,false,!!lumen?.auditSurface)
      const target=groundMatrix?lumen.targets?.image?.[lumen.count & 1]:undefined
      if(groundMatrix&&!target)return broken('Missing active depth at frame '+r.frame)
      const audit=groundMatrix?lumen.auditSurface:undefined
      if(audit&&audit.frame!==lumen.count)return broken('Stale surface diagnostic at frame '+r.frame)
      recorder.enqueue(item,target,audit)
    }else processFrame(item)
    // Hold only the fixture's draw loop. Workers keep serving requests.
    // Absolute deadlines avoid adding a display refresh to every step.
    if(paceVisual&&at>=0&&at+1<path.length){
      visualStart??=frameBeganMs
      const due=visualStart+1000*path[at+1].seconds
      function wait(){
        if(finished||telemetry.done||telemetry.captureError)return
        const left=due-performance.now()
        window.__holdFlight=left>0
        if(left>0)setTimeout(wait,Math.ceil(left))
      }
      wait()
    }
    if(at===path.length-1||(!realtime&&frames.length>=path.length+1800)){
      finished=true
      telemetry.end=f.describe()
      window.__holdFlight=true
      const end=count=>{
        if(count!==frames.length)telemetry.captureError='Missing pictures in flight sequence'
        if(film&&frames.length%64)saveSheet()
        if(window.__terrainError)encodes.push(window.__terrainError.finish()
          .then(summary=>{telemetry.terrainError=summary},error=>'Terrain reference: '+error))
        Promise.all([...encodes,frameTimer?.close()]).then(results=>{
          const error=results.find(Boolean)
          if(error)telemetry.captureError=error
          telemetry.done=true
        })
      }
      if(recorder)recorder.finish(end)
      else end(frames.length)
    }
  }
  function processFrame({r,anchors,probes,sampleGrid,surface,material},data,heights,readMs=0){
    const at=r.at
    if(data)screen.putImageData(new ImageData(data,W,H),0,0)
    if(film){
      const i=r.frame%64
      contact.drawImage(image,i%8*W,Math.floor(i/8)*H)
      if(i===63)saveSheet()
    }
    const gray=pixels?new Uint8Array(W*H):null
    if(pixels){
      data??=screen.getImageData(0,0,W,H).data
      for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(data[j]*54+data[j+1]*183+data[j+2]*19)>>8
    }
    if(pixels){
      // Score even the first visible picture. There is no earlier frame
      // against which to detect newly missing blocks until the next one.
      Object.assign(r,score(prev?.gray??gray,gray,W,H,last?.r,r))
      delete r.imageMissing
    }
    const reasons=[]
    if(pixels&&prev2){
      const dot=dropped(prev2.gray,prev.gray,gray,W,H)
      if(dot.count){
        last.r.spots=dot
        if(dot.count>=4){
          const before=faults.at(-1)
          if(before?.frame===r.frame-1)before.reasons.push('isolated dark pixels')
          else faults.push({frame:r.frame-1,at:last.r.at,reasons:['isolated dark pixels'],rank:dot.count})
        }
      }
    }
    if(last){
      r.rise=null
      for(let i=0;i<probes.length;i++){
        const [x,z,from]=last.probes[i],to=probes[i]
        if(!Number.isFinite(from)||!Number.isFinite(to))continue
        const delta=to-from
        if(r.rise===null||Math.abs(delta)>r.rise){
          r.rise=Math.abs(delta)
          if(r.rise>.01)r.displacement={x,z,from,to,delta}
        }
      }
      if(r.rise>2&&JSON.stringify(r.chart)===JSON.stringify(last.r.chart))reasons.push('terrain displacement')
      if(r.clearance!==null&&r.clearance<0&&(last.r.clearance===null||last.r.clearance>=0))reasons.push('terrain intersection')
      if(r.obstacleClearance<0&&!(last.r.obstacleClearance<0))reasons.push('obstacle envelope')
      if(r.blacks)reasons.push('black block')
      if(r.mapped!==last.r.mapped)reasons.push('planet ready state')
      if(Number.isFinite(r.share)&&Math.abs(r.share-last.r.share)>.06)reasons.push('planet blend discontinuity')
      if(r.whole&&!last.r.whole)reasons.push('scenery built')
      if(last.r.active&&r.active&&last.r.tiles?.focused&&!r.tiles?.focused)reasons.push('focus lost')
      if(r.hard>.035||Math.abs(r.mean-last.r.mean)>12){
        r.jump=!r.motion?.likely
        reasons.push(r.jump?'frame jump':'likely camera motion')
      }
      if(last.r.active===r.active&&r.active&&last.r.tiles?.covered&&!r.tiles?.covered)reasons.push('coverage lost')
      if(r.active!==last.r.active)reasons.push('surface handoff')
      if(last.r.port!==r.port||last.r.sketch!==r.sketch)reasons.push('port handoff')
      if(r.width!==last.r.width)reasons.push('resolution')
      if(prev2&&r.hard>.01&&Math.abs(r.mean-prev2.mean)<2&&Math.abs(r.mean-last.r.mean)>6){last.r.flash=true;reasons.push('one-frame flash')}
    }
    const rank=(r.blacks??0)*30+(r.hard??0)*150+(r.changed??0)*30+Math.min(80,r.rise??0)+(reasons.length?4:0)
    const snap={frame:r.frame,mean:r.mean,gray}
    if(pixels&&!realtime)snap.r=r
    if(depth){
      const begin=performance.now()
      snap.depth=heights
      if(sampleGrid)r.grid=sampleGrid(r,heights,W,H)
      if(r.aperture)r.contactEdge=edgeCheck(r,data,heights,W,H)
      const evidence=prev?compare({frame:last.r,gray:prev.gray,depth:prev.depth},
        {frame:r,gray,depth:snap.depth},W,H):{unavailable:'first frame'}
      if(surface){
        r.cover=coverSamples(heights,surface)
        snap.surface=surface
        snap.material=material
        if(prev?.surface)r.cover.depth=compare({frame:last.r,gray:prev.gray,depth:prev.surface,material:prev.material},
          {frame:r,gray,depth:surface,material},W,H)
      }
      r.depth={...evidence,ms:performance.now()-begin+readMs}
    }
    if(pixels&&!realtime&&(r.blacks||last?.r.flash||last?.r.blacks))exposure(prev,prev2,snap,W,H,telemetry.strips??=[])
    if(reasons.length)faults.push({frame:r.frame,at,reasons,rank})
    if(pixels&&prev){
      for(const a of stills)if(a.frame===r.frame-1)a.after=image.toDataURL('image/jpeg',.96)
      if(stills.length<10||rank>stills[stills.length-1].rank){
        // Retain temporal context even when many candidate jumps cluster.
        const where=stills.findIndex(a=>Math.abs(a.frame-r.frame)<4)
        if(where===-1||rank>stills[where].rank){
          if(where>=0)stills.splice(where,1)
          stills.push({frame:r.frame,rank,reasons,before:jpeg(prev),during:image.toDataURL('image/jpeg',.96)})
          stills.sort((a,b)=>b.rank-a.rank)
          stills.length=Math.min(10,stills.length)
        }
      }
    }
    // Keep the previous colour view until the next score is known.
    // The recorder reuses its buffer immediately after this callback.
    if(pixels)snap.rgb=data.slice()
    prev2=prev;prev=snap;last={probes:anchors,r}
  }
}
// A copied World query follows the player launch parser, including local
// time, weather, stand and cockpit. Never fall back to an unrelated flight
// when a requested World position is invalid. Retain old recording names.
function launch(site){
  if(!site.startsWith('?'))return {query:'?flight='+site,port:!!portOf(site.split('&')[0])}
  const params=new URLSearchParams(site)
  assert(params.has('start')&&params.has('at')&&!site.includes('#'),'Use a World query beginning with ?start= and include at=')
  const {setup,problem}=launchParameters(site)
  assert(!problem,problem)
  assert(setup.start && setup.place,'Missing World position')
  return {query:site,port:!!portOf(setup.mission)}
}
async function flight(site,n){
  const {query,port}=launch(site)
  const params={...settings,seed:settings.seed+n}
  const path=course(params)
  const key=[site.replace(site.startsWith('?')?/[^a-z0-9.,-]+/gi:/[^a-z0-9-]+/gi,'_'),profile,speed,params.seed].join('-')+(cameraMode==='default'?'':'-'+cameraMode)+(o.obstacles==='report'?'-survey':'')+(dpr===1?'':'-'+dpr+'x')+(o.passes?'-passes':timeGPU?'-gpu':'')+(handoffs?'-handoffs':'')+
    (zoomStops.length?'-zoom-'+zoomStops.map(z=>z.name).join('-'):'')+(frameProfile?'-profile-'+frameProfile:'')+(tileCounts?'-tiles':'')+(o.geometry?'-geometry':'')
  const out=join(root,key+(o.brake?'-braking':'')+(inFlight?'-queue-'+inFlight:'')+(o['trace-pacing']?'-tasks':'')+(paceVisual?'-paced':''))
  mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr})
  const errors=[]
  const counters=[]
  let baselineCpuPercent, meter
  const recorded=new Set()
  if(o.reel){
    const directory=join(out,'reel')
    mkdirSync(directory,{recursive:true})
    await page.exposeFunction('__saveFlightImage',async (index,data,png)=>{
      assert(Number.isInteger(index)&&index>=0&&index<=steps&&!recorded.has(index))
      recorded.add(index)
      const bytes=Buffer.from(data,'base64')
      const file=join(directory,String(index).padStart(5,'0')+'.jpg')
      if(png)await sharp(bytes).jpeg({quality:93}).toFile(file)
      else writeFileSync(file,bytes)
    })
  }
  if(!pixels)await page.addInitScript(observeCanvas)
  await watchRenderer(page,e=>{
    if(errors.length<12)errors.push(String(e).slice(0,500))
    if(errors.length===1)console.error('Flight error',String(e))
    // Fail fast when an exception prevents the final callback.
    page.evaluate(()=>{if(window.__telemetry)window.__telemetry.done=true}).catch(()=>{})
  })
  try{
    const cpu=(frameProfile==='cpu'||frameProfile==='launch')&&await startCpuProfile(page,o.dist,out,frameProfile)
    const workers=frameProfile==='workers'&&await startWorkers(page)
    const trace=o['trace-pacing']&&await startPacingTrace(page)
    const args=JSON.stringify({reel:o.reel,paceVisual,align,bank,cameraMode,zoomStops,handoffs,track,path,plates,warm,W,H,profile,speed,margin,obstacles,port,film:pixels&&!o.noFilm,realtime,pixels,depth,buffered})
    const hooks=(o.geometry?',geometry:('+installGeometryAudit.toString()+')()':'')+(bank?',opacity:'+cloudSample.toString():'')+
      (depth?',coverSamples:'+coverSamples.toString()+',edgeCheck:'+contactEdge.toString()+',compare:'+compareDepth.toString()+',grid:'+visibleGrids.toString():'')+
      (plates.length||handoffs||o.reel?',portrait:'+readCanvas.toString():'')+
      (pixels?',capture:'+flightCapture.toString()+',exposure:'+exposure.toString():'')+(timeGPU?',timer:'+flightTimer.toString():'')+
      (frameProfile==='cpu'?',profileTimer:'+cpuTimer.toString():frameProfile==='gpu'?',profileTimer:('+installGpuProfile.toString()+')(false,'+tileCounts+')':'')+
      (frameProfile==='launch'?',profileTimer:('+launchTimer.toString()+')()':'')+
      (frameProfile==='work'?',profileTimer:('+installWork.toString()+')()':'')+
      (frameProfile==='pacing'?',profileTimer:(engine,trace)=>('+pacingTimer.toString()+')(engine,trace,'+inFlight+')':'')+
      (o.passes?',passTimer:'+passTimer.toString()+',sections:'+JSON.stringify(sections):'')
    await page.addInitScript({content:'('+record.toString()+')({...'+args+',measureGrid:'+lensGrid.toString()+',contactGap:'+surfaceClearance.toString()+',advance:'+onCourse.toString()+',score:'+analyse.toString()+',fit:'+followSurvey.toString()+',forecast:'+routeObstacles.toString()+',dropped:'+droppedPixels.toString()+hooks+'})'+(cpu?'\n//# sourceURL=flight-recorder.js\n':'')})
    if(!pixels){
      const before=cpuMeter()
      await page.waitForTimeout(500)
      baselineCpuPercent=cpuBusy(before)
      meter=setInterval(()=>counters.push({ms:Date.now(),v:cpuMeter()}),250)
    }
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html'+query,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__telemetry?.done,null,{timeout:Math.max(o.reel?720000:300000,path.at(-1).seconds*1500+60000)}).catch(e=>{errors.push(String(e))})
    if(o.geometry)await page.evaluate(()=>window.__geometryReady())
    const report=await page.evaluate(()=>window.__telemetry)
    assert(report)
    report.host=machine(browser)
    if(!pixels){
      const {origin,submissions}=await page.evaluate(()=>({origin:performance.timeOrigin,submissions:window.__canvasFrames}))
      Object.assign(report,{baselineCpuPercent,submissions},routeCpu(report.frames,counters,origin))
    }
    report.device=await rendererDevice(page,errors)
    if(report.graphicsLosses?.length)errors.push('Graphics context lost '+report.graphicsLosses.length+' time(s)')
    if(o.reel&&recorded.size!==path.length)errors.push('Incomplete motion reel')
    if(report.captureError)errors.push(report.captureError)
    const canvas=report.submissions&&routeRate(report.frames,report.submissions)
    if(frameProfile){
      const info=report.diagnostic ??= {}
      info.mode=frameProfile
      info.instrumented=true
      if(cpu)info.cpu=await cpu().catch(e=>({unavailable:String(e)}))
      else if(workers)info.workers=await workers(report.frames).catch(e=>({unavailable:String(e)}))
      else if(frameProfile==='work')info.work=workSummary(report.frames)
      else if(frameProfile==='pacing'){
        report.rafTicks=info.ticks
        delete info.ticks
        try { info.pacing=pacingSummary(report.frames,report.rafTicks,trace&&await trace()) }
        catch(error){errors.push(String(error))}
      }
      else info.gpu=gpuSummary(report.frames)
      if(info.cpu?.unavailable)errors.push(info.cpu.unavailable)
      if(info.workers?.unavailable)errors.push(info.workers.unavailable)
      if(jobMarks&&!info.workers?.launch?.jobs&&!info.workers?.flight?.jobs)errors.push('Missing terrain job timings')
      if(info.work?.unavailable)errors.push(info.work.unavailable)
      if(info.gpu&&!info.gpu.counts.submits)errors.push('No GPU submissions in the selected route')
    }
    if(pixels&&!report.frames.every((r,i)=>i===r.frame && r.fenceByMs>=r.ms))
      errors.push('A captured frame was not delivered')
    const {frames,stills,faults,sheets}=report
    if(pixels&&!realtime)await saveStrips(report,out)
    let complete=true
    for(const [i,jpeg] of sheets.entries()){
      if(!jpeg){errors.push('Missing encoded sheet '+i);complete=false;continue}
      writeFileSync(join(out,'frames-'+i+'.jpg'),Buffer.from(jpeg.split(',')[1],'base64'))
    }
    report.sheets={total:complete?sheets.length:0,width:W,height:H,columns:8,rows:8}
    for(const plate of report.plates){
      if(!plate.png){errors.push('Failed to read plate '+plate.at);continue}
      const name='waypoint-'+plate.at+'.png'
      writeFileSync(join(out,name),Buffer.from(plate.png.split(',')[1],'base64'))
      delete plate.png
      plate.name=name
    }
    if(handoffs){
      if(!report.handoffs?.length)errors.push('No survey replacements recorded')
      if(track&&track.length!==report.handoffs?.length)errors.push('Incomplete survey replay')
      for(const pair of report.handoffs??[]){
        if(!pair.before?.png||!pair.after?.png){errors.push('Failed to read handoff '+pair.id);continue}
        for(const side of ['before','after']){
          const shot=pair[side]
          shot.name='change-'+pair.id+'-'+side+'.png'
          writeFileSync(join(out,shot.name),Buffer.from(shot.png.split(',')[1],'base64'))
          delete shot.png
        }
        const a=frames[pair.before.frame],b=frames[pair.after.frame]
        pair.matched=a.survey!==b.survey&&a.sim===b.sim&&a.at===b.at&&a.fov===b.fov&&
          ['view','projection','eye','sun'].every(key=>a[key].every((v,i)=>Math.abs(b[key][i]-v)<1e-5))
        if(track){
          const [at,x,z]=track[pair.id-1]
          if(at!==pair.at||b.surveyOrigin?.[0]!==x||b.surveyOrigin?.[1]!==z)errors.push('Survey track diverged at '+at)
        }
        if(!pair.matched){
          errors.push('Unmatched survey pose at '+pair.at)
          continue
        }
        const [prev,next]=await Promise.all([pair.before,pair.after].map(shot=>
          sharp(join(out,shot.name)).removeAlpha().raw().toBuffer({resolveWithObject:true})))
        const {width:w,height:h}=prev.info
        assert(w===next.info.width&&h===next.info.height,'Survey pictures have different resolutions')
        b.surveyChange=pair.difference=surveyDifference(prev.data,next.data,w,h,b.width,b.internalHeight)
      }
    }
    if(report.plates.length!==new Set(plates).size)errors.push('Missing requested waypoints')
    if(paceVisual){
      try{report.visualTiming=visualTiming(frames,report.path)}catch(error){errors.push(error.message)}
    }
    if (frames.at(-1)?.at !== path.length-1 || (!realtime && frames.filter(f=>f.at>=0&&!f.hold&&f.handoff!=='after').length !== path.length))
      errors.push('Flight ended before covering the complete route')
    if(o.geometry){
      const samples=frames.filter(f=>f.geometry).length
      report.diagnostic={mode:'geometry',instrumented:true,samples,
        scope:'Indexed Babylon meshes and streamed grids on the main camera, top 40. Areas from local vertices before shader deformation, without occlusion.'}
      if(!samples)errors.push('No indexed main mesh draws captured')
    }
    if(o.passes){
      if(!report.gpu?.supported)errors.push('GPU timing unavailable')
      else if(!report.gpu.boundaries)errors.push('No pass markers observed. Build the fixture with --passes.')
      else report.gpu.passes=passSummary(frames)
    }
    if(!pixels&&(!canvas||canvas.missing))errors.push('Incomplete game canvas submissions')
    const stats=delivery(frames,{pixels,port,budget:1000/target,buffered,depth,realtime,errors})
    const gpu=frames.map(f=>f.gpuMs).filter(Number.isFinite).sort((a,b)=>a-b)
    if(gpu.length)Object.assign(report.gpu,{medianMs:gpu[Math.floor(gpu.length*.5)],p95Ms:gpu[Math.floor(gpu.length*.95)]})
    const summary={key,canvas,diagnostic:report.diagnostic,delivery:stats,gpu:report.gpu,host:report.host,adapter:report.adapter,obstacles:report.obstacles,...summarise(frames),total:frames.length,travel:frames.filter(f=>f.at>=0).length,
      zoom:zoomEvidence(zoomStops,frames),
      depth:depth?depthSummary(frames,faults):undefined,
      events:faults.reduce((m,f)=>{for(const kind of f.reasons)m[kind]=(m[kind]||0)+1;return m},{}),
      worstDisplacement:Math.max(0,...frames.map(f=>f.rise??0)),errors}
    console.log(JSON.stringify(summary))
    for(const still of stills){
      const input=['before','during','after'].flatMap((key,i)=>still[key]?[{input:Buffer.from(still[key].split(',')[1],'base64'),left:W*i,top:0}]:[])
      await sharp({create:{width:W*3,height:H,channels:3,background:'#222'}}).composite(input).png().toFile(join(out,still.frame+'.png'))
      delete still.before;delete still.after;delete still.during
    }
    writeFileSync(join(out,'frames.json'),JSON.stringify({params,site,viewport:[width,height],...report,summary}))
    const failures=['coverage lost','black block','one-frame flash','terrain intersection','terrain displacement','isolated dark pixels']
    const audit=summary.obstacles
    const unsafe=obstacles==='avoid'&&(audit?.shortfall||audit?.status?.startsWith('missing'))
    if(o.strict&&!meetsFlightTarget(stats,realtime))process.exitCode=1
    if(unsafe||errors.length||failures.some(name=>summary.events[name]))process.exitCode=1
  }finally{clearInterval(meter);await page.close()}
}
try{
  const roam=+(o.roam??0)
  assert(Number.isInteger(roam)&&roam>=0&&roam<=1000)
  const points=locations(roam,settings.seed).map(site=>{
    const position=new URLSearchParams(site.slice(site.indexOf('&')+1))
    return '?start=air&at='+position.get('at')+'&day='+position.get('day')
  })
  const sites=[...positionals,...points]
  if(!sites.length)sites.push('badlands','ice','forest','snowport&stand=F1','dustport&stand=C4')
  for(let i=0;i<repeat;i++)for(const site of sites)await flight(site,i)
}finally{
  await browser.close()
  await server.close()
  if(!o.noFilm&&pixels)replayIndex(root)
}
