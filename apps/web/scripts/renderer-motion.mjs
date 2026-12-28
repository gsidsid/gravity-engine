// Trace consecutive rendered frames, including the incomplete ones. Run
// against renderer-fixture.mjs output, never a build shipped to players.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve,join } from 'node:path'
import { mkdirSync,writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Console } from 'node:console'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {replayIndex} from './renderer-report.mjs'
import { visibleGrids } from './flight-grid.mjs'
import { flightTimings, timingSummary } from './flight-timings.mjs'
import { flightWorkload, workloadSummary, regionSummary } from './flight-workload.mjs'
import { flightCapture } from './flight-capture.mjs'
import { compareDepth, depthReader, depthSummary } from './flight-depth.mjs'
import { surveyDifference, contactEdge, flightTimer, lensGrid, surfaceClearance, course, onCourse, meetsFlightTarget, delivery, analyse, followSurvey, routeObstacles, droppedPixels, locations, summarise } from './flight-paths.mjs'
import { equipment } from '../src/sandbox/avionics/vehicle.ts'
import { portOf } from '../src/sandbox/simulation/worlds.ts'

const str={type:'string'}
const {values:o,positionals}=parseArgs({allowPositionals:true,allowNegative:true,options:{
  depth:{type:'boolean'},buffered:{type:'boolean'},strict:{type:'boolean'},
  workload:{type:'boolean'},'count-only':{type:'boolean'},'freeze-probe':{type:'boolean'},
  'pass-times':{type:'boolean'},omit:str,
  timings:{type:'boolean'},gpu:{type:'boolean'},handoffs:{type:'boolean'},'survey-track':str,dpr:str,camera:str,plates:str,seed:str,profile:str,steps:str,dist:str,out:str,speed:str,rate:str,width:str,warm:str,repeat:str,roam:str,margin:str,obstacles:str,noFilm:{type:"boolean"},realtime:{type:"boolean"},telemetry:{type:"boolean"},target:str
}})
const width=+(o.width??1280),height=Math.round(width*9/16)
const dpr=+(o.dpr??1),timings=!!o.timings,timeGPU=!!o.gpu||timings
assert(dpr>=.5&&dpr<=4,'Use --dpr between 0.5 and 4')
const root=resolve(o.out||'artifacts/motion')
const speed=+(o.speed||equipment('kestrel').airControl.disengageAboveMps)
const rate=+(o.rate||30),steps=+(o.steps||300)
const profile=o.profile||'sweep'
const margin=+(o.margin??(profile==='hold'?0:150))
// Report-only preserves the historical survey-only route for comparisons
// and deliberate collision probes. A zero margin still means raw motion.
const obstacles=o.obstacles??(margin?'avoid':'report')
assert(obstacles==='report'||(obstacles==='avoid'&&margin>0),'Use --obstacles avoid with a positive margin, or --obstacles report for historical paths')
const repeat=+(o.repeat??1)
const warm=+(o.warm??0),realtime=!!o.realtime,pixels=!o.telemetry,target=+(o.target??30)
// Fixed-step films include signed-depth evidence unless --no-depth is set.
// Explicit --depth on realtime pictures makes this a visual diagnostic:
// readback waits for the GPU and can itself change the recorded cadence.
const buffered=!!o.buffered
const passTimes=!!o['pass-times'],omit=o.omit
const countOnly=!!o['count-only'],workload=!!o.workload||countOnly||passTimes||!!omit
const freezeProbe=!!o['freeze-probe']
assert(!passTimes||!(timeGPU||countOnly||omit||o.strict),'--pass-times needs its own diagnostic GPU query run')
assert(omit===undefined||['all','cube','terrain','canopy','hull','terminal','opaque-other','trace','denoise','shade','transparent','resolve','finish'].includes(omit),'Unknown --omit group')
assert(!omit||!(countOnly||freezeProbe||o.strict||realtime),'--omit is a fixed-course diagnostic only')
assert(!freezeProbe||!pixels,'--freeze-probe leaves stale reflections and requires --telemetry')
assert(!workload||!pixels,'Use --workload, --pass-times, --omit or --count-only with --telemetry')
assert(!countOnly||!(timeGPU||realtime||o.strict),'--count-only suppresses WebGL draws and cannot measure performance')
assert(!timings||!pixels,'Use --timings with --telemetry to avoid capture stalls')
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
assert(['default','chase'].includes(cameraMode),'Use --camera default or --camera chase')
const settings={cameraMode,handoffs,track,dpr,timeGPU,timings,workload,countOnly,freezeProbe,passTimes,omit,warm,realtime,pixels,depth,buffered,plates,target,seed:+(o.seed||68341),speed,rate,steps,profile,margin,obstacles}
assert(Number.isFinite(margin)&&margin>=0&&Number.isInteger(repeat)&&repeat>0&&repeat<=100)
assert(Number.isInteger(settings.seed)&&Number.isInteger(width)&&width>=256&&width<=3840)
assert(!(profile==='return'&&steps%2),'Use an even step count for the mirrored path')
assert(Number.isInteger(steps)&&steps>=3&&steps<=12000&&speed>0&&rate>0)
assert(['sweep','climb','entry','orbit','hold','cloud','return'].includes(profile))
assert(o.dist)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(o.dist)},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({
  ...(process.env.GRAVITY_CHROME?{executablePath:process.env.GRAVITY_CHROME}:{channel:process.env.GRAVITY_BROWSER||'chromium'}),
  args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[],
})
const W=256,H=144

function record({edgeCheck,timer,split,counter,countOnly,freezeProbe,passTimes,omit,handoffs,track,cameraMode,measureGrid,path,plates,warm,W,H,contactGap,score,dropped,fit,advance,realtime,pixels,speed,margin,film,forecast,obstacles,port,depth,readDepth,compare,buffered,capture,grid}){
  const frames=[],stills=[],faults=[]
  let inspect,holding=false,waited=0
  if(track){
    window.__surveyTrack=track
    window.__surveyAt=-1
  }
  let gpuTime,preflight,frameBeganMs,clock,pose,leg,travelled=0,prev,prev2,last,origin,corridor,at=-1,quiet=0,started=false
  const image=document.createElement('canvas')
  image.width=W;image.height=H
  const screen=image.getContext('2d',{willReadFrequently:true,alpha:false})
  const sheets=[],encodes=[]
  const atlas=document.createElement('canvas')
  atlas.width=W*8;atlas.height=H*8
  const contact=atlas.getContext('2d',{alpha:false})
  const telemetry=window.__telemetry={frames,stills,faults,sheets,plates:[],devicePixelRatio:window.devicePixelRatio}
  let work
  if(freezeProbe)telemetry.frozenFrames=0
  if(counter)window.__flightContext=(engine,Mesh)=>{
    const gl=engine._gl
    let regions
    if(passTimes||omit){
      if(passTimes)regions=timer(gl,telemetry.gpu={},256)
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      telemetry.renderer=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
      if(passTimes)telemetry.gpu.renderer=telemetry.renderer
    }
    work=counter(engine,Mesh,countOnly,regions,omit)
  }
  if(counter||split)window.__flightStage=name=>{
    work?.mark(name)
    gpuTime?.mark?.(name)
  }
  // A restored device can resume submitting apparently healthy frames.
  // Charge the interruption to the picture that was still on display.
  addEventListener('webglcontextlost',e=>{
    const held=frames.at(-1)
    if(held)held.graphicsLost=true
    const losses=telemetry.graphicsLosses??=[]
    losses.push({ms:performance.now(),frame:held?.frame??null,message:e.statusMessage})
  },true)
  function saveSheet(){
    // Snapshot the atlas before clearing. Synchronous whole-sheet JPEG
    // compression would manufacture a stall on every 64th picture.
    const slot = encodes.length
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
  window.__beforeFlightFrame=(sample,{ctrl,radius,spin,directionOn,vectorOn,offsetOn,sounding,soundingAt,readers})=>{
    // Include the CPU work that built this exact picture. A short queue
    // delay alone cannot certify a long-running frame.
    frameBeganMs=performance.now()
    if(cameraMode==='chase')ctrl.camera='chase'
    // A city has hundreds of thousands of possible obstacles. Run the
    // diagnostic envelope scan once behind the initial cover. Its elapsed
    // time stays in startup. Never give its results to the game scheduler.
    if(!started){
      if(!preflight&&sounding?.site&&readers&&Object.values(readers).every(x=>typeof x==='function')){
        const offset=offsetOn(sample.setup.place,sample.craft.state)
        const begin=performance.now()
        const route=forecast(path,offset,sounding.site,readers)
        preflight={site:sounding.site,offset,route,ms:performance.now()-begin}
      }
      return
    }
    if(at>=path.length-1)return
    if(freezeProbe)window.__freezeFlightProbe=true
    gpuTime?.begin()
    work?.begin()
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
        path=fit(path,survey,origin.altitude,speed,margin,audit.accounted?corridor.roofs:undefined)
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
    const a=path[leg-1],b=path[leg]
    const dt=b.seconds-a.seconds
    const previousPoint=pose??path[0]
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
  let terrain,read,submitted,recorder,finished=false
  window.__probeLand=({focus,observer,low,active,chart,survey,sampleLand,patches,aperture,radius,grain})=>{
    const on=low&&active&&focus.every(Number.isFinite)
    const probes=on&&String(submitted?.r.chart)===String(chart)
      ? (submitted?.anchors??[]).map(([x,z])=>sampleLand(x,z)[0]) : []
    const anchors=[]
    if(on)for(let i=0;i<9;i++){
      const x=focus[0]+(i%3-1)*128,z=focus[1]+(Math.floor(i/3)-1)*128
      anchors.push([x,z,sampleLand(x,z)[0]])
    }
    const sampleGrid=on&&depth&&patches?grid(patches,aperture,radius,grain):undefined
    // Match the camera position passed to the live tile scheduler. The
    // active chart may have changed since positioning the ship.
    const below=on&&observer?sampleLand(observer[0],observer[2])[0]:undefined
    terrain={probes,anchors,survey,sampleGrid,aperture:on&&depth?aperture?.slice():undefined,observer,below,ground:on?sampleLand(...focus):[]}
  }
  window.__afterFlightFrame=f=>{
    if(telemetry.done||finished)return
    const {canvas,planetScene:scene,lumen,focus,low,elev,camera}=f
    if(canvas.dataset.state!=='ready'){
      work?.end()
      return gpuTime?.end()
    }
    if(window.__flatGround)telemetry.flatGround=true
    if(counter&&!work)throw Error('Rebuild renderer-fixture.mjs with --timings for workload counts')
    if(timer&&!passTimes&&!telemetry.gpu){
      const engine=f.scene.getEngine(),gl=engine._gl
      gpuTime=timer(gl,telemetry.gpu={})
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      telemetry.gpu.renderer=telemetry.renderer??gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
      if(split)gpuTime=split(gpuTime,{draws:()=>engine._drawCalls?.current})
    }
    const r={}
    gpuTime?.end(r)
    work?.end(r)
    const tiles=scene?.auditTiles
    if(!started){
      quiet=scene?.whole&&(!tiles||tiles.settled)&&lumen.web.ready?quiet+1:0
      if(!warm||quiet>=warm){started=true;clock=performance.now()}
    }
    const now=performance.now()
    if(!holding&&!inspect&&plates.includes(at))telemetry.plates.push({at,frame:frames.length,png:canvas.toDataURL('image/png')})
    if(!terrain)throw Error('Use a renderer fixture with pre-render terrain capture')
    const {probes,anchors,ground,survey}=terrain
    // The new survey commits after drawing. The canvas still contains
    // the exact last view from the retiring ground. Capture it now, then
    // repeat only this pose with the new chart on the next animation turn.
    if(handoffs&&at>=0&&at<path.length-1){
      const pairs=telemetry.handoffs??=[]
      const switching=scene?.ground?.isDisposed()
      if(inspect||switching&&pairs.length<4){
        const side=inspect?'after':'before'
        const pair=inspect??{at,id:pairs.length+1}
        pair[side]={frame:frames.length,survey,png:canvas.toDataURL('image/png')}
        r.handoff=side
        if(inspect){pairs.push(pair);inspect=undefined}
        else inspect=pair
      }
    }
    r.surveyOrigin=scene?.auditCentre
    r.surveyNext=scene?.auditNext
    r.surveyStage=scene?.auditStage
    if(terrain.observer&&r.surveyOrigin)r.surveyOffset=Math.max(
      Math.abs(terrain.observer[0]-r.surveyOrigin[0]),Math.abs(terrain.observer[2]-r.surveyOrigin[1]))
    if(holding)r.hold=true
    const clearance=contactGap(elev,ground[0])
    const {height,required}=measureGrid(terrain.observer,terrain.below,f.viewHeight,ground[0],
      f.detailGrain||6*Math.tan(camera.fov*.5)/canvas.height,tiles?.metres)
    Object.assign(r,{frame:frames.length,at,ms:now,frameBeganMs,t:f.t,sim:pose?.seconds??null,alt:elev,low,focus,ground,clearance,rawClearance:clearance===null?null:elev-ground[0],
      metresTravelled:travelled,lighting:!!lumen.web.usable&&canvas.dataset.shadows==='ready',
      lightComplete:lumen.web.complete,lightReady:lumen.web.ready,
      revision:lumen.web.revision,staticRevision:lumen.web.staticRevision,
      cameraHeight:height,cameraGround:terrain.below,fov:camera.fov,output:canvas.height,outputWidth:canvas.width,
      sun:lumen.frame.sunward.asArray(),sunTiles:lumen.sunTile,site:!!lumen.frame.site,preparingSite:!!lumen.frame.incoming,
      requiredMetres:required,
      height:f.viewHeight,share:f.share,mapped:f.mapped,portShare:f.portShare,
      detail:canvas.dataset.detail,whole:!!scene?.whole,
      survey,active:scene?.auditActive,port:scene?.auditPort,sketch:scene?.auditSketch,chart:scene?.auditChart,coming:scene?.auditComing,
      width:lumen.targets?.w,internalHeight:lumen.targets?.h,tiles,mesh:f.scene.meshes.length,draws:f.scene.getEngine()._drawCalls?.current,
      rays:lumen.web.triangles,shadow:lumen.mapped,cloud:scene?.weather?.cloud,eye:camera.globalPosition.asArray(),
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
    const groundMatrix=depth&&r.active&&scene?.ground?.getWorldMatrix().m
    if(groundMatrix){
      r.depthEye=r.eye.map((p,i)=>p-groundMatrix[i+12])
      r.aperture=terrain.aperture
    }
    if(buffered){
      const broken=reason=>{
        window.__holdFlight=true
        telemetry.captureError=String(reason)
        telemetry.done=true
      }
      recorder??=capture(canvas.getContext('webgl2'),W,H,processFrame,broken)
      const target=groundMatrix?lumen.targets?.image?.[lumen.count & 1]:undefined
      if(groundMatrix&&!target)return broken('Missing active depth at frame '+r.frame)
      recorder.enqueue(item,target)
    }else{
      if(pixels)screen.drawImage(canvas,0,0,W,H)
      const start=performance.now()
      if(groundMatrix)read??=readDepth(canvas.getContext('webgl2'),W,H)
      const heights=groundMatrix?read(lumen):undefined
      processFrame(item,undefined,heights,performance.now()-start)
    }
    if(at===path.length-1||(!realtime&&frames.length>=path.length+1800)){
      finished=true
      telemetry.end=f.describe()
      window.__holdFlight=true
      const end=count=>{
        if(count!==frames.length)telemetry.captureError='Missing pictures in flight sequence'
        if(film&&frames.length%64)saveSheet()
        Promise.all(encodes).then(async results=>{
          // The last query cannot be available on its own browser turn.
          // Hold the scene and poll only after the final recorded interval.
          const deadline=performance.now()+10000
          while((gpuTime?.poll()||work?.poll())&&performance.now()<deadline)
            await new Promise(resolve=>setTimeout(resolve,16))
          gpuTime?.close()
          work?.close()
          const error=results.find(Boolean)
          if(error)telemetry.captureError=error
          telemetry.done=true
        })
      }
      if(recorder)recorder.finish(end)
      else end(frames.length)
    }
  }
  function processFrame({r,anchors,probes,sampleGrid},data,heights,readMs=0){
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
    if(depth){
      const begin=performance.now()
      snap.depth=heights
      if(sampleGrid)r.grid=sampleGrid(r,heights,W,H)
      if(r.aperture)r.contactEdge=edgeCheck(r,data,heights,W,H)
      const evidence=prev?compare({frame:last.r,gray:prev.gray,depth:prev.depth},
        {frame:r,gray,depth:snap.depth},W,H):{unavailable:'first frame'}
      r.depth={...evidence,ms:performance.now()-begin+readMs}
    }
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
async function flight(site,n){
  const params={...settings,seed:settings.seed+n}
  const path=course(params)
  const key=[site.replace(/[^a-z0-9-]+/gi,'_'),profile,speed,params.seed].join('-')+(cameraMode==='chase'?'-chase':'')+(o.obstacles==='report'?'-survey':'')+(dpr===1?'':'-'+dpr+'x')+(timings?'-timings':timeGPU?'-gpu':'')+(handoffs?'-handoffs':'')+
    (countOnly?'-count-only':workload?'-workload':'')+(freezeProbe?'-frozen':'')+(passTimes?'-pass-times':'')+(omit?'-omit-'+omit:'')
  const out=join(root,key)
  mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr})
  const errors=[]
  page.on('pageerror',e=>{
    if(errors.length<12)errors.push(String(e).slice(0,500))
    if(errors.length===1)console.error('Flight error',String(e))
    // Fail fast when an exception prevents the final callback.
    page.evaluate(()=>{if(window.__telemetry)window.__telemetry.done=true}).catch(()=>{})
  })
  page.on('console',m=>{if(errors.length<12&&(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text())))errors.push(m.text().slice(0,500))})
  try{
    const port=!!portOf(site.split('&')[0])
    const args=JSON.stringify({cameraMode,handoffs,track,path,plates,warm,W,H,speed,margin,obstacles,port,film:pixels&&!o.noFilm,realtime,pixels,depth,buffered,countOnly,freezeProbe,passTimes,omit})
    const hooks=(depth?',edgeCheck:'+contactEdge.toString()+',readDepth:'+depthReader.toString()+',compare:'+compareDepth.toString()+',grid:'+visibleGrids.toString():'')+
      (buffered?',capture:'+flightCapture.toString():'')+(timeGPU||passTimes?',timer:'+flightTimer.toString():'')+
      (timings?',split:'+flightTimings.toString():'')+
      (workload?',counter:'+flightWorkload.toString():'')
    await page.addInitScript({content:'('+record.toString()+')({...'+args+',measureGrid:'+lensGrid.toString()+',contactGap:'+surfaceClearance.toString()+',advance:'+onCourse.toString()+',score:'+analyse.toString()+',fit:'+followSurvey.toString()+',forecast:'+routeObstacles.toString()+',dropped:'+droppedPixels.toString()+hooks+'})'})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+site,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__telemetry?.done,null,{timeout:Math.max(countOnly?600000:300000,path.at(-1).seconds*1500+60000)}).catch(e=>{errors.push(String(e))})
    const report=await page.evaluate(timings=>{
      const data=window.__telemetry
      if(timings&&data&&!data.done){
        const canvas=document.querySelector('#space')
        if(canvas)data.lastCanvas={width:canvas.width,height:canvas.height,...canvas.dataset}
      }
      return data
    },timings||workload)
    assert(report)
    if(report.graphicsLosses?.length)errors.push('Graphics context lost '+report.graphicsLosses.length+' time(s)')
    if(report.captureError)errors.push(report.captureError)
    if(buffered&&!report.frames.every((r,i)=>i===r.frame && r.fenceByMs>=r.ms))
      errors.push('A buffered frame was not delivered')
    const {frames,stills,faults,sheets}=report
    for(const [i,jpeg] of sheets.entries())writeFileSync(join(out,'frames-'+i+'.jpg'),Buffer.from(jpeg.split(',')[1],'base64'))
    report.sheets={total:sheets.length,width:W,height:H,columns:8,rows:8}
    for(const plate of report.plates){
      const name='waypoint-'+plate.at+'.png'
      writeFileSync(join(out,name),Buffer.from(plate.png.split(',')[1],'base64'))
      delete plate.png
      plate.name=name
    }
    if(handoffs){
      if(!report.handoffs?.length)errors.push('No survey replacements recorded')
      if(track&&track.length!==report.handoffs?.length)errors.push('Incomplete survey replay')
      for(const pair of report.handoffs??[]){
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
    if (frames.at(-1)?.at !== path.length-1 || (!realtime && frames.filter(f=>f.at>=0&&!f.hold&&f.handoff!=='after').length !== path.length))
      errors.push('Flight ended before covering the complete route')
    const stats=delivery(frames,{pixels,port,budget:1000/target,buffered,depth,realtime,errors})
    const gpu=frames.map(f=>f.gpuMs).filter(Number.isFinite).sort((a,b)=>a-b)
    if(gpu.length&&!timings&&!passTimes)Object.assign(report.gpu,{medianMs:gpu[Math.floor(gpu.length*.5)],p95Ms:gpu[Math.floor(gpu.length*.95)]})
    const summary={key,delivery:countOnly?undefined:stats,flatGround:report.flatGround,gpu:report.gpu,obstacles:report.obstacles,...(countOnly?{}:summarise(frames)),total:frames.length,travel:frames.filter(f=>f.at>=0).length,
      depth:depth?depthSummary(frames,faults):undefined,
      events:faults.reduce((m,f)=>{for(const kind of f.reasons)m[kind]=(m[kind]||0)+1;return m},{}),
      worstDisplacement:Math.max(0,...frames.map(f=>f.rise??0)),errors}
    if(report.flatGround)console.error(site,'Diagnostic flat ground shader enabled')
    if(freezeProbe){
      summary.frozenFrames=report.frozenFrames
      if(!report.frozenFrames)errors.push('No reflection updates frozen. Check --timings fixture and camera')
      console.error(site,'Reflection cube held for',report.frozenFrames,'frames')
    }
    if(workload){
      const work=summary.workload=workloadSummary(frames,countOnly)
      if(!work.samples||work.missing)errors.push('Missing WebGL workload samples')
      const log=new Console(process.stderr)
      if(passTimes){
        const regions=summary.regions=regionSummary(frames)
        if(!report.gpu?.supported)errors.push('EXT_disjoint_timer_query_webgl2 unavailable')
        else if(!Object.values(regions).some(s=>s.samples))errors.push('No completed GPU region samples')
        log.log(site,report.gpu?.renderer,'diagnostic GPU regions in ms, only when active')
        log.table(regions)
      }
      if(omit){
        const skipped=frames.reduce((n,f)=>n+(f.work?.omitted??0),0)
        summary.omission={name:omit,skipped,renderer:report.renderer}
        if(!skipped)errors.push('No matching draws for --omit '+omit)
        log.log(site,'INCOMPLETE PICTURE, diagnostic only, skipped',skipped,omit,'draws, counts include requests')
      }
      log.log(site,countOnly?'DRAW CALLS SUPPRESSED, no performance data':'WebGL draws',work.samples,'frames')
      log.log('Output',work.output,'scene',work.internal,'scene warnings on',work.flagged,'frames')
      log.log('Draws',work.draws,'triangles',work.triangles,'means by cube directions drawn')
      log.table(work.byFaces)
      const top=Object.entries(work.perFrame).slice(0,12)
      const display=n=>n>0&&n<.01?'<0.01':+n.toFixed(2)
      log.table(Object.fromEntries(top.map(([name,row])=>[name,{
        draws:display(row.draws),instances:display(row.instances),triangles:display(row.triangles),
      }])))
      if(!timings&&errors.length)log.error(site,errors,report.lastCanvas)
    }
    if(timings){
      const t=summary.timings=timingSummary(frames)
      // measured counts all queries, but frame percentiles must use only
      // complete-frame queries and the same nearest ranks as the table.
      if(report.gpu)Object.assign(report.gpu,{frameSamples:t.gpu.samples,medianMs:t.gpu.p50Ms,p95Ms:t.gpu.p95Ms})
      if(!Object.keys(t.stages).length)errors.push('No complete flight timing samples')
      // Keep stdout machine-readable. Make the comparison visible even
      // when the detailed reports are redirected to a file.
      const log=new Console(process.stderr)
      const ms=n=>Number.isFinite(n)?n.toFixed(2):'—'
      if(report.lastCanvas){
        t.lastCanvas=report.lastCanvas
        log.log(site,'last canvas state',t.lastCanvas)
      }
      if(errors.length)log.error(site,errors)
      if(t.output.length){
        log.log(site,report.gpu?.renderer, 'output',t.output.join(', '),'scene',t.internal.join(', '))
        log.log(ms(stats?.rawFps),'submissions/s, p95 interval',ms(stats?.p95Ms),'ms, incomplete timings',t.incomplete)
        log.log('Between submission and next update, p50',ms(t.gap.p50Ms),'ms, p95',ms(t.gap.p95Ms),'ms')
        if(t.worst)log.log('Longest interval',ms(t.worst.intervalMs),'ms at',t.worst.at,
          'including',ms(t.worst.gapMs),'ms before update and',ms(t.worst.wallMs),'ms updating and submitting')
        if(stats?.incomplete)log.log('Scene warnings on',stats.incomplete,'of',stats.frames,'frames',Object.keys(stats.problems))
        log.table(Object.fromEntries(Object.entries({frame:t,...t.stages}).map(([name,s])=>[name,{
          'wall p50 ms':ms(s.wall.p50Ms),'wall p95 ms':ms(s.wall.p95Ms),'GPU p50 ms':ms(s.gpu.p50Ms),
          'GPU p95 ms':ms(s.gpu.p95Ms),'GPU samples':s.gpu.samples,'draws p50':s.draws?.p50??'—',
        }])))
      }
    }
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
  }finally{await page.close()}
}
try{
  const roam=+(o.roam??0)
  assert(Number.isInteger(roam)&&roam>=0&&roam<=1000)
  const sites=[...positionals,...locations(roam,settings.seed)]
  if(!sites.length)sites.push('badlands','ice','forest','snowport&stand=F1','dustport&stand=C4')
  for(let i=0;i<repeat;i++)for(const site of sites)await flight(site,i)
}finally{
  await browser.close()
  await server.close()
  if(!o.noFilm&&pixels)replayIndex(root)
}
