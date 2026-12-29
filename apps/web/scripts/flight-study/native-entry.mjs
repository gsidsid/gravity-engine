// Node 24, from apps/web. Use a renderer-fixture build, not the public bundle.
// node scripts/flight-study/native-entry.mjs BUILD forest NEW_DIRECTORY --headed --session UUID
// Optional city --crosswind changes the initial flight heading only.
// One checkpoint establishes the entry. Every flight tick, camera response and
// worker delay after that belongs to the game. This is a coast, not a rail.
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { horizonPose, installed } from '../../src/sandbox/flightdeck/regulation.ts'
import { bodyOf, goTo, RADIUS, spin } from '../../src/sandbox/simulation/body.ts'
import { add, cross, scale, unit } from '../../src/sandbox/simulation/frames.ts'
import { validSave } from '../../src/sandbox/simulation/schema.ts'
import { directionOn, seatOf, vectorOn } from '../../src/sandbox/simulation/stations.ts'
import { routeObstacles } from '../flight-paths.mjs'
import { planRoute } from './route-plan.mjs'
import { terrainWarm } from './route-page.mjs'
import { liveEvidence, observePilot, pilotEvidence } from './wall-live.mjs'

// Both live CLIs use these host-side stamps, outside the browser measurements.
// Older standalone runner copies may lack the paired scorer or a built fixture.
const sources=['native-entry.mjs','native-rate.mjs','suite-capacity.mjs','suite-pressure.mjs','suite-reference.mjs','wall-route.mjs','wall-live.mjs','wall-clock.mjs',
  'suite-live.mjs','suite-identity.mjs','foreground.mjs','route-page.mjs','route-plan.mjs','route.mjs','route-street.mjs','../flight-paths.mjs']
export function liveScorerIdentity(){
  const hash=createHash('sha256')
  for(const file of sources){
    const url=new URL(file,import.meta.url)
    if(!existsSync(url))return null
    const data=readFileSync(url)
    hash.update(JSON.stringify([file,data.length])+'\n').update(data)
  }
  return hash.digest('hex')
}
export const sessionId=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
export async function liveStamp(build,browser,{session=null,headed=false}={}){
  if(session!==null&&!sessionId.test(session))throw Error('Use one UUIDv4 --session per recording block')
  const startedAt=Date.now(),scorerId=liveScorerIdentity()
  if(!scorerId||!existsSync(join(build,'sandbox.html')))return null
  const {buildIdentity}=await import('./suite-identity.mjs')
  const preload=globalThis[Symbol.for('gravity.flight.foreground')]===true
  return {runId:randomUUID(),browser,startedAt,buildId:buildIdentity(resolve(build)),scorerId,
    session,headed:headed||preload,preload}
}
export function finishLive(host,log){
  const {runId,browser,startedAt,buildId,scorerId,session,headed,preload}=host
  host.endedAt=Date.now()
  log.provenance={runId,browser,startedAt,buildId,scorerId,endedAt:host.endedAt,session,headed,preload}
}

// Only for stamped live measurements. Sample trusted inputs, window changes
// and the final boundary. No polling or per-frame callbacks. A brief switch
// away from the window between two submitted frames must remain visible.
export async function watchForeground(page){
  await page.addInitScript(()=>{
    function record(e){
      const l=window.__live
      if(!l?.armed||l.done)return
      if(e.type==='keydown'){
        if(e.code!=='KeyP'||!e.isTrusted)return
        l.foreground??={events:[]}
      }
      l.foreground?.events.push({kind:e.type,stamp:e.timeStamp,ms:performance.now(),
        visible:document.visibilityState==='visible',focused:document.hasFocus()})
    }
    for(const k of ['keydown','wheel'])addEventListener(k,record,true)
    for(const k of ['focus','blur','pagehide'])addEventListener(k,record)
    document.addEventListener('visibilitychange',record)
  })
  return ()=>page.evaluate(()=>{
    const w=window.__live?.foreground
    if(w)w.end={ms:performance.now(),visible:document.visibilityState==='visible',focused:document.hasFocus()}
  })
}

const queries={forest:'forest&day=7',city:'spaceport'}
const duration=4000
// The default city coast drifts across its launch heading in the wind.
// Fixed before the trial from independent pilot replay, never steered in
// flight. The survey, camera heading and ±10 m corridor stay unchanged.
export const crosswindDeg=2
function entryVelocity(place,position,rotation,yaw,crosswind){
  const bearing=crosswind?yaw+crosswindDeg*Math.PI/180:yaw
  return add(cross([0,0,rotation],position),vectorOn(place,[160*Math.cos(bearing),0,160*Math.sin(bearing)]))
}
export function entryHeading(host,log){
  if(!host.options?.crosswind&&log.crosswindDeg===undefined)return 0
  if(host.options?.crosswind!==true||log.crosswindDeg!==crosswindDeg||log.site!=='city'||host.site!=='city'||
    log.query!=='spaceport'||log.launch?.mission!=='spaceport')throw Error('Mismatched crosswind entry')
  const {route,restore,launch,before}=log
  const {radius_m,spin_rad_s}=bodyOf({globe:true})
  // An offline reader may currently be on a different planet. Derive the
  // seat direction using the entry's radius without changing that state.
  const seat=seatOf(launch.place)
  const radial=add(scale(seat.up,radius_m),add(scale(seat.east,route.x),scale(seat.north,-route.z)))
  const position=scale(unit(radial),radius_m+restore.altitude)
  const expected=entryVelocity(launch.place,position,spin_rad_s,route.yaw,true)
  if(!expected.every((v,i)=>Math.abs(v-before.velocity?.[i])<.001))throw Error('Wrong crosswind velocity')
  return crosswindDeg
}

export function checkpoint(save,site,route,treeTop,crosswind=false){
  if(typeof crosswind!=='boolean'||crosswind&&(site!=='city'||!save.globe))throw Error('Crosswind entry requires city')
  if(!validSave(save)||save.vehicle!=='kestrel'||save.craft.time_s!==0||!save.air||save.air.failed||
     save.mission!==queries[site]?.split('&')[0])throw Error('Expected paused launch checkpoint')
  const {x,z,yaw,points,evidence}=route,dx=Math.cos(yaw),dz=Math.sin(yaw)
  if(!(site==='forest'?evidence.roots>0&&Number.isFinite(treeTop):evidence.addresses>0&&evidence.ward)||
     route.length!==640||points.length!==121||!points.every((p,i)=>
       Math.hypot(p.east-x-dx*i*160/30,p.south-z-dz*i*160/30)<.001&&
       p.altitude>=Math.max(p.ground,p.roof??-Infinity)+route.margin-1e-5))
    throw Error('Invalid high course')
  // The pilot holds altitude. Start above the highest planned point and
  // allow wing clearance above surveyed trees along the centreline.
  const altitude=Math.max(...points.map(p=>p.altitude),site==='forest'?treeTop+10:0)
  goTo(save)
  const position_m=scale(directionOn(save.place,x,z),RADIUS+altitude)
  const velocity_m_s=entryVelocity(save.place,position_m,spin,yaw,crosswind)
  const craft={...save.craft,position_m,velocity_m_s}
  // Discard readings at the old location. The native restore computes the
  // new atmosphere, terrain, collision and hardware state at zero elapsed time.
  const {ground_m,environment,airframe,...air}=save.air
  const next={...save,craft,pose:horizonPose(craft),systems:installed(save.vehicle,true,false),
    complete:false,air:{...air,state:craft,crashed:false,landed:false}}
  if(!validSave(next))throw Error('Invalid entry checkpoint')
  return {save:next,altitude}
}

// Install only after the stock Save button has run. Restore the original
// postMessage (including the pilot observer) before the single native request.
export function restoreOnce({save,altitude}){
  const p=window.__live,proto=Worker.prototype,post=proto.postMessage
  proto.postMessage=function(q,...rest){
    if(q?.kind!=='restore')return post.call(this,q,...rest)
    proto.postMessage=post
    if(p.restore||q.save.mission!==save.mission||q.save.craft.time_s!==0||p.armed)
      throw Error('Unexpected restore')
    p.restore={sent:performance.now(),altitude}
    const ack=({data})=>{
      if(data.kind==='landing')return
      this.removeEventListener('message',ack,true)
      const tick=data.tick
      if(data.kind!=='tick'||tick?.setup?.mission!==save.mission||
         !['position_m','velocity_m_s'].every(k=>save.craft[k].every((v,i)=>
            Math.abs(tick?.craft?.state?.[k]?.[i]-v)<.001)))p.errors.push('Native restore did not accept entry')
      else p.restore.received=performance.now()
    }
    this.addEventListener('message',ack,true)
    return post.call(this,{...q,save},...rest)
  }
}

// The forecast simulator has one request in flight, independently of the
// pilot. A paused plan may still be outstanding when the key arrives. Keep
// counts and clocks, never the forecast, snapshot, path or worker payload.
export function observePlans(){
  const proto=Worker.prototype,post=proto.postMessage,workers=new WeakMap()
  proto.postMessage=function(q,...rest){
    const p=window.__live
    if(q?.kind==='plan'&&q.snapshot&&p&&!p.done){
      let holder=workers.get(this)
      if(!holder){
        workers.set(this,holder={})
        this.addEventListener('message',({data})=>{
          const r=holder.plan
          if(!r||p.done||data.kind==='landing')return
          r.replyMs=performance.now()
          r.result=data.kind
          r.returnedRevision=data.revision
          r.knots=data.track?.coast?.length
          holder.plan=undefined
        },true)
      }
      if(holder.plan)p.errors.push('Overlapping forecast plans')
      holder.plan={sentMs:performance.now(),revision:q.revision,scope:q.spec.scope,
        t:q.snapshot.craft.state.time_s,frame:p.frames.length}
      p.plans.push(holder.plan)
    }
    return post.call(this,q,...rest)
  }
}

export function plansDuring({plans,start}){
  const end=start+duration
  const active=plans.filter(q=>q.sentMs<=end&&(q.replyMs??Infinity)>=start)
  const replies=active.filter(q=>q.replyMs<=end)
  return {posted:active.filter(q=>q.sentMs>=start).length,alreadyInFlight:active.filter(q=>q.sentMs<start).length,
    returned:replies.length,forecasts:replies.filter(q=>q.result==='forecast').length,
    pending:active.length-replies.length,knots:replies.reduce((n,q)=>n+(q.knots??0),0),
    outstandingMs:active.reduce((n,q)=>n+Math.min(end,q.replyMs??end)-Math.max(start,q.sentMs),0)}
}

function observe({site,warm,duration},plan,obstacles,settled){
  const p=window.__live={origin:performance.timeOrigin,errors:[],events:[],frames:[],pilot:[],plans:[],residence:{frames:0,consecutive:0,minimum:warm}}
  let state,ready=0,cityExample,cityMs
  addEventListener('webglcontextlost',()=>p.errors.push('WebGL context lost'),true)
  for(const kind of ['keydown','wheel'])addEventListener(kind,e=>{
    if(!p.armed||p.done)return
    const ms=performance.now()
    if(e.code==='KeyP')p.start=ms
    p.events.push({kind,code:e.code,dy:e.deltaY,ms,stamp:e.timeStamp,trusted:e.isTrusted,target:e.target.id,
      level:state.route.level,dest:state.route.destination})
  },true)
  window.__beforeFlightFrame=(_,ctx)=>{state=ctx;cityExample=undefined;cityMs=0}
  window.__afterFlightFrame=f=>{
    const ms=performance.now()
    if(p.done||p.errors.length||f.canvas.dataset.state!=='ready')return
    const {canvas,scene,planetScene:land,t,dt,sample,focus,lens,camera,lumen,elev,portShare}=f
    const {route,ctrl}=state,tiles=land?.auditTiles
    try{
      if(!p.route){
        if(!land?.whole||!tiles?.covered||++ready<6)return
        const plants=land.auditPlants
        p.route=plan({site,steps:120,speed:160,rate:30},state,plants,obstacles)
        if(site==='forest'){
          const {x,z,length}=p.route
          for(const {trees:a} of plants)for(let i=0;i<a.length;i+=8)
            if(Math.abs(a[i]-x)<=28&&a[i+2]>=z-28&&a[i+2]<=z+length+28)
              p.treeTop=Math.max(p.treeTop??-Infinity,a[i+1]+a[i+3])
        }
        const gl=scene.getEngine()._gl,ext=gl.getExtension('WEBGL_debug_renderer_info')
        p.gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
        p.launch={mission:sample.setup.mission,place:sample.setup.place,seed:sample.setup.seed}
        // Bounded search for an active instance, not a census. Do this
        // before Babylon can retire meshes from its active list.
        if(site==='city'){
          let cursor=0
          const phase=scene.onAfterActiveMeshesEvaluationObservable??scene.onBeforeDrawPhaseObservable
          phase.add(()=>{
            if(p.done||!p.aimed||scene.activeCamera!==camera)return
            const began=performance.now()
            const active=scene.getActiveMeshes()
            for(let i=0;i<Math.min(128,active.length);i++){
              if(cursor>=active.length)cursor=0
              const mesh=active.data[cursor]
              if(mesh.metadata?.city&&mesh.isVisible&&mesh.thinInstanceCount>0){
                cityExample=mesh.thinInstanceCount
                break
              }
              cursor++
            }
            cityMs+=performance.now()-began
          })
        }
        return
      }
      if(!p.restore?.received)return
      if(!p.aimed){
        if(Math.hypot(focus[0]-p.route.x,focus[1]-p.route.z)>.1)return
        if(ctrl.running||t!==0)throw Error('Entry started before aim')
        camera.alpha=Math.PI+p.route.yaw
        camera.beta=Math.PI/2-p.route.pitch
        camera.inertialAlphaOffset=camera.inertialBetaOffset=0
        p.aimed=ms
        return
      }
      if(p.start==null&&!p.armed&&(!settled(p.residence,f,site==='city')||p.residence.frames<warm))return
      const {status,view,camera:cam,mission,rate}=document.querySelector('main').dataset
      const {air,craft}=sample
      const row={ms,t,dt,focus,mission,view,status,cam,rate,running:ctrl.running,altitude:elev,
        ground:air?.ground_m,impact:!!(craft.impact||air?.crashed||air?.landed||air?.failed||sample.hardware?.failed),
        offset:state.offsetOn(sample.setup.place,craft.state),velocity:craft.state.velocity_m_s,
        level:route.level,dest:route.destination,range:lens.range,fov:camera.fov,eye:lens.view.eye.asArray(),
        alpha:camera.alpha,beta:camera.beta,sight:Array.from(camera.getViewMatrix().m),
        projection:Array.from(camera.getProjectionMatrix().m),output:[canvas.width,canvas.height],
        render:[lumen.targets?.w,lumen.targets?.h],active:land?.auditActive,whole:land?.whole,
        port:land?.auditPort,portShare,covered:tiles?.covered,lensReady:tiles?.lensReady,metres:tiles?.metres,
        cityExample,trees:window.__woods?.drawn,branches:window.__woods?.branches,
        lighting:!!lumen.web.usable&&canvas.dataset.shadows==='ready',calls:scene.getEngine()._drawCalls?.current}
      if(p.start==null){p.before=row;p.armed=true;return}
      p.frames.push(row)
      if(ms>=p.start+duration)p.done=true
      row.observerMs=performance.now()-ms+cityMs
    }catch(e){p.errors.push(String(e.stack||e))}
  }
}

export function checkEntry({route,before,restore,errors}){
  const {x,z,yaw}=route
  if(!(restore?.received>=restore?.sent&&before.t===0&&Math.hypot(before.focus[0]-x,before.focus[1]-z)<.1&&
      Math.abs(before.altitude-restore.altitude)<.01&&Math.cos(before.alpha-Math.PI-yaw)>.9999&&
      Math.abs(before.beta-Math.PI/2+route.pitch)<.001))errors.push('Wrong initial entry pose')
  if(before.status!=='Paused'||before.running||before.cam!=='track'||before.view!=='flight'||before.impact||
     !(before.altitude>before.ground&&before.calls>0&&before.covered&&before.lensReady&&before.lighting&&before.whole))
    errors.push('Incomplete paused entry')
}

export function courseEvidence({route,before,frames,start,errors}){
  const {x,z,yaw,points,length}=route,dx=Math.cos(yaw),dz=Math.sin(yaw)
  const rows=[before,...frames.filter(f=>f.ms<=start+duration)]
  let previous=-.01
  for(const f of rows){
    const [a,b]=f.focus,u=a-x,v=b-z
    f.along=u*dx+v*dz
    f.across=v*dx-u*dz
    const nearest=points[Math.max(0,Math.min(points.length-1,Math.round(f.along*(points.length-1)/length)))]
    f.altitudeDelta=f.altitude-nearest.altitude
    f.clearance=f.altitude-f.ground
    if(!(f.along>=previous-.01&&f.along<=length+.1&&Math.abs(f.across)<=10&&f.clearance>0&&!f.impact&&
       Math.hypot(f.offset[0]-a,f.offset[1]-b)<.1&&Number.isFinite(f.altitudeDelta))){
      errors.push('Invalid or off-course native frame at '+f.ms)
      return
    }
    previous=f.along
  }
  const last=rows.at(-1)
  if(!(last.along>0&&last.t>0))errors.push('No forward progress')
  return {plannedM:length,alongM:last.along,progress:last.along/length,
    metresPerSimSecond:last.along/last.t,metresPerWallSecond:last.along*1000/duration,
    maxAcrossM:Math.max(...rows.map(f=>Math.abs(f.across))),
    maxAltitudeDeltaM:Math.max(...rows.map(f=>Math.abs(f.altitudeDelta))),
    minClearanceM:Math.min(...rows.map(f=>f.clearance))}
}

export async function runEntry(page,url,site,warm,timeout,restoreOnly,{onArmed,onDone,crosswind=false}={}){
  if(typeof crosswind!=='boolean'||crosswind&&site!=='city')throw Error('Crosswind entry requires city')
  const query=queries[site],errors=[],fail=e=>{if(errors.length<16)errors.push(String(e).slice(0,400))}
  page.on('pageerror',fail)
  page.on('console',m=>{if(m.type()==='error'||/INVALID_|CONTEXT_LOST_WEBGL/i.test(m.text()))fail(m.text())})
  // At smoke-test sizes the bottom of the vertical menu lies below the
  // canvas. Enter on a focused button uses its native activation behavior.
  const click=name=>{
    const button=page.getByRole('button',{name,exact:true})
    return page.viewportSize().height<380?button.press('Enter',{timeout}):button.click({timeout})
  }
  const until=async key=>{
    await page.waitForFunction(k=>window.__live[k]||window.__live.errors.length,key,{timeout})
    if(!await page.evaluate(k=>!!window.__live[k],key))throw Error('Failed before '+key)
  }
  try{
    await page.addInitScript({content:'('+observe+')('+JSON.stringify({site,warm,duration})+','+planRoute+','+
      routeObstacles+','+terrainWarm+');('+observePilot+')();('+observePlans+')()'})
    await page.goto(url+'/sandbox.html?'+(process.env.RENDER_LAB?'renderLab='+encodeURIComponent(process.env.RENDER_LAB)+'&':'')+'flight='+query,{waitUntil:'domcontentloaded',timeout})
    await until('route')
    await click('Instruments')
    await click('Save checkpoint')
    const {save,route,treeTop}=await page.evaluate(()=>({
      save:JSON.parse(localStorage.getItem('gravity.sandbox.kestrel.v1')),route:window.__live.route,treeTop:window.__live.treeTop}))
    await page.evaluate(restoreOnce,checkpoint(save,site,route,treeTop,crosswind))
    await click('Instruments')
    await click('Restore checkpoint')
    await until('armed')
    if(!restoreOnly){
      await page.mouse.move(...await page.evaluate(()=>[innerWidth/2,innerHeight/2]))
      if(onArmed)await onArmed()
      await page.keyboard.press('KeyP')
      const base=performance.now()
      for(const [fraction,dy] of [[.15,160],[.55,-160]]){
        await wait(Math.max(0,fraction*duration-(performance.now()-base)))
        await page.mouse.wheel(0,dy)
      }
      await until('done')
      if(onDone)await onDone()
    }
  }catch(e){fail(e)}
  const data=await page.evaluate(()=>window.__live).catch(fail)
  const log={mode:restoreOnly?'restore-only':'native-entry',clock:restoreOnly?'untimed':'wall / native coast / submission',
    site,query,duration:restoreOnly?0:duration,...data,...(crosswind?{crosswindDeg}:{}),
    errors:[...errors,...data?.errors??[]]}
  if(data?.armed&&data.before)checkEntry(log)
  else log.errors.push('No restored entry')
  if(crosswind&&data?.before){
    try{entryHeading({site,options:{crosswind}},log)}
    catch(e){log.errors.push(e.message)}
  }
  if(restoreOnly){
    if(data?.start!=null||data?.frames.length)log.errors.push('Unexpected input in restore-only run')
    return log
  }
  if(data?.before&&data?.done){
    log.course=courseEvidence(log)
    log.wall=liveEvidence(log,duration,query.split('&')[0])
    if(log.wall)log.wall.pilot=pilotEvidence(log,duration)
    const rows=log.frames.filter(f=>f.ms<=log.start+duration)
    log.planSummary=plansDuring(log)
    const costs=rows.map(f=>f.observerMs).sort((a,b)=>a-b)
    if(costs.length)log.observerMs={mean:costs.reduce((s,n)=>s+n,0)/costs.length,
      p95:costs[Math.ceil(.95*costs.length)-1],max:costs.at(-1)}
    if(!rows.some(f=>site==='forest'?f.trees>0||f.branches>0:f.port&&f.cityExample>0))
      log.errors.push('No active '+site+' evidence')
  }else log.errors.push('Incomplete native course')
  return log
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const arg={type:'string'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    headed:{type:'boolean'},session:arg,capacity:{type:'boolean'},software:{type:'boolean'},crosswind:{type:'boolean'},'restore-only':{type:'boolean'},width:arg,channel:arg,timeout:arg,warm:arg}})
  if(v.crosswind&&site!=='city')throw Error('--crosswind requires city')
  const restoreOnly=!!v['restore-only']
  if(restoreOnly&&!v.software)throw Error('--restore-only requires --software')
  const width=Number(v.width??1280),warm=Number(v.warm??45),timeout=Number(v.timeout??240000)
  if(!out||!Object.hasOwn(queries,site)||!Number.isInteger(width)||width<320||width>4096||
    !Number.isInteger(warm)||warm<1||!Number.isInteger(timeout)||timeout<=0)
    throw Error('Expected BUILD forest|city NEW_DIRECTORY [--software --width 480]')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const stamp=restoreOnly?null:await liveStamp(build,v.channel||'chromium',v)
  mkdirSync(out)
  const finish=v.capacity?await (await import('./suite-capacity.mjs')).startCapacity(out,stamp,{maxRetry:5,align:!restoreOnly}):undefined
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data))
  const viewport={width,height:Math.round(width*9/16)}
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args,...(v.headed?{headless:false}:{})})
    await finish?.attach(browser)
    const host={...stamp,cpu:cpus()[0]?.model,cores:cpus().length,ram:totalmem(),platform:process.platform,
      version:browser.version(),args,build,site,viewport,options:v,warm,duration:restoreOnly?0:duration}
    save('host',host)
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    const onDone=stamp?await watchForeground(page):undefined
    const onArmed=finish?()=>finish.align(page):undefined
    const log=await runEntry(page,'http://127.0.0.1:'+server.httpServer.address().port,site,warm,timeout,restoreOnly,{crosswind:v.crosswind,onDone,onArmed})
    if(stamp){finishLive(host,log);save('host',host)}
    save(restoreOnly?'restore':'entry',log)
    console.log(site,JSON.stringify({mode:log.mode,crosswindDeg:log.crosswindDeg,gpu:log.gpu,errors:log.errors,restore:log.restore,course:log.course,
      wall:log.wall,observerMs:log.observerMs,plans:log.planSummary}))
    if(log.errors.length)process.exitCode=1
  }finally{try{await finish?.freeze(browser);await browser?.close();await server.close()}finally{await finish?.()}}
}
