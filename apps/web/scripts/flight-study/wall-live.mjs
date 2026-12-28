// Native worker and controls. Never set the flight sample, lens, time or hold
// flag. The browser logs event arrival, so automation delay stays observable.
import { deadlines } from './wall-clock.mjs'
import { setTimeout as wait } from 'node:timers/promises'

// Only installed on the native-input page. The game permits a single pilot
// request in flight. Observe its reply before the client can send a queued
// command. A landing hint is not a reply. Do not retain any worker payload.
export function observePilot(){
  const proto=Worker.prototype,post=proto.postMessage
  let worker,pending
  proto.postMessage=function(q,...rest){
    const p=window.__live
    if(q?.kind==='pilot' && q.dt>0 && p?.start!=null && !p.done){
      if(!worker){
        worker=this
        worker.addEventListener('message',({data})=>{
          if(p.done||data.kind==='landing')return
          if(data.kind==='error'){p.errors.push('Flight worker failed during pilot measurement');return}
          if(!pending)return // A systems refresh can return the same tick again.
          if(data.kind!=='tick'){p.errors.push('Unexpected reply to pilot');return}
          pending.replyMs=performance.now()
          pending.nextFrame=p.frames.length
          pending.t=data.tick?.craft?.state?.time_s
          pending=undefined
        },true)
      }
      if(this!==worker||pending)p.errors.push('Overlapping or multiple pilot workers')
      pending={dt:q.dt,frame:p.frames.length,sentMs:performance.now()}
      p.pilot.push(pending)
    }
    return post.call(this,q,...rest)
  }
}

// These are main-thread post-to-message durations. They include worker queue,
// compute, transit and main-thread dispatch. The last request can be in flight
// at the deadline. Keep its elapsed time separate from completed latencies.
export function pilotEvidence({pilot,frames,before,start,errors},duration){
  const end=start+duration
  if(!pilot?.length){errors.push('No native pilot posts captured');return}
  let t=before.t,free=start,i=0
  for(const q of pilot){
    const posted=frames[q.frame]
    if(!(q.dt>0&&q.dt<=.2&&q.sentMs>=free&&q.sentMs>=(frames[q.frame-1]?.ms??start)&&
      q.sentMs<=posted?.ms&&Number.isInteger(q.frame))){
      errors.push('Invalid or overlapping pilot post');return
    }
    if(q.replyMs==null && q===pilot.at(-1) && q.nextFrame==null && q.t==null)break
    if(!(q.replyMs>=q.sentMs&&q.nextFrame>q.frame&&Number.isInteger(q.nextFrame)&&
      q.replyMs>=frames[q.nextFrame-1]?.ms&&q.replyMs<=frames[q.nextFrame]?.ms&&
      Math.abs(q.t-(t+q.dt))<1e-7)){
      errors.push('Missing, stale or mistimed pilot tick');return
    }
    free=q.replyMs
    t=q.t
  }
  t=before.t
  for(const [j,f] of frames.entries()){
    while(pilot[i]?.nextFrame===j)t=pilot[i++].t
    if(f.t!==t){errors.push('Pilot reply and submitted clock differ');return}
  }
  const posted=pilot.filter(q=>q.sentMs<=end),done=posted.filter(q=>q.replyMs<=end)
  if(!done.length){errors.push('No native pilot reply before deadline');return}
  const times=done.map(q=>q.replyMs-q.sentMs).sort((a,b)=>a-b)
  const sum=times.reduce((a,b)=>a+b,0)
  const pending=posted.length-done.length
  const pendingMs=pending?end-posted.at(-1).sentMs:0
  const count=frames.filter(f=>f.ms<=end).length
  return {posted:posted.length,completed:done.length,pending,pendingMs,
    firstPostMs:posted[0].sentMs-start,simSecondsDelivered:done.at(-1).t-before.t,
    roundTripMs:{mean:sum/times.length,p50:times[Math.ceil(times.length*.5)-1],
      p95:times[Math.ceil(times.length*.95)-1],max:times.at(-1)},
    inFlightMs:sum+pendingMs,
    laterFramesWaiting:posted.reduce((n,q)=>n+Math.max(0,Math.min(count,q.nextFrame??count)-q.frame-1),0)}
}

function observe({duration,warm,probe}){
  const p=window.__live={origin:performance.timeOrigin,errors:[],events:[],frames:[],pilot:[],ready:0}
  if(probe)p.plans=[]
  let state
  addEventListener('webglcontextlost',()=>p.errors.push('WebGL context lost'),true)
  for(const kind of ['keydown','wheel'])addEventListener(kind,e=>{
    if(!p.armed||p.done)return
    const ms=performance.now()
    if(e.code==='KeyP')p.start=ms
    p.events.push({kind,code:e.code,dy:e.deltaY,ms,stamp:e.timeStamp,trusted:e.isTrusted,target:e.target.id,
      level:state.route.level,dest:state.route.destination})
  },true)
  window.__beforeFlightFrame=(_,ctx)=>{state=ctx}
  window.__afterFlightFrame=({canvas,scene,planetScene:land,t,dt,sample,focus,lens,camera,lumen,elev,portShare})=>{
    const ms=performance.now()
    if(p.done||canvas.dataset.state!=='ready')return
    const {route,ctrl}=state,tiles=land?.auditTiles
    const {status,view,camera:cam,mission,rate}=document.querySelector('main').dataset
    const row={ms,t,dt,focus,mission,view,status,cam,rate,running:ctrl.running,altitude:elev,
      level:route.level,dest:route.destination,range:lens.range,fov:camera.fov,eye:lens.view.eye.asArray(),
      output:[canvas.width,canvas.height],render:[lumen.targets?.w,lumen.targets?.h],
      active:land?.auditActive,whole:land?.whole,port:land?.auditPort,portShare,
      covered:tiles?.covered,lensReady:tiles?.lensReady,metres:tiles?.metres,
      lighting:!!lumen.web.usable&&canvas.dataset.shadows==='ready',calls:scene.getEngine()._drawCalls?.current}
    if(p.start==null){
      if(!land?.whole||!tiles?.covered)return
      if(++p.ready===warm){
        const gl=scene.getEngine()._gl,ext=gl.getExtension('WEBGL_debug_renderer_info')
        p.gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
        p.launch={mission:sample.setup.mission,place:sample.setup.place,seed:sample.setup.seed}
        p.armed=true
      }
      p.before=row
      return
    }
    p.frames.push(row)
    if(ms>=p.start+duration)p.done=true
  }
}

export function liveEvidence(log,duration,mission){
  const {before,frames,start,events,errors}=log
  const inside=frames.filter(f=>f.ms<=start+duration),last=inside.at(-1)
  if(!log.done||!last||!before||before.status!=='Paused'||before.running||
    before.mission!==mission||log.launch?.mission!==mission||
    !(last.t>before.t)||!last.running||last.status==='Ended'||
    frames.some((r,i)=>r.view!=='flight'||r.mission!==mission||r.cam!=='track'||!(r.calls>0)||
      !(r.ms>(frames[i-1]?.ms??start))||!(r.t>=(frames[i-1]??before).t)||!r.focus?.every(Number.isFinite))){
    errors.push('Incomplete or inactive native flight')
    return
  }
  const [key,out,back]=events
  if(events.length!==3||key.code!=='KeyP'||!(out.dy>0&&back.dy<0)||events.some(e=>!e.trusted))
    errors.push('Missing trusted play and zoom inputs')
  const wheel=events.slice(1).map((e,i)=>{
    const until=events[i+2]?.ms??start+duration
    const sign=Math.sign(e.dy)
    const prior=inside.findLast(f=>f.ms<e.ms)??before
    const response=inside.find(f=>f.ms>=e.ms&&f.ms<until&&
      sign*(f.dest-e.dest)>0&&sign*(f.level-e.level)>0&&sign*(f.range-prior.range)>0)
    if(!response)errors.push('No submitted native zoom response for input '+i)
    return {dy:e.dy,receivedMs:e.ms-start,queueMs:e.ms-e.stamp,responseMs:response?response.ms-e.ms:null}
  })
  const metres=Math.hypot(...last.focus.map((x,i)=>x-before.focus[i]))
  return {durationMs:duration,updates:inside.length,updatesPerSecond:inside.length*1000/duration,
    deadline30:deadlines(frames,start,duration,30),deadline60:deadlines(frames,start,duration,60),
    maxGapMs:Math.max(...frames.map((r,i)=>r.ms-(frames[i-1]?.ms??start))),
    overrunMs:frames.at(-1).ms-start-duration,simSeconds:last.t-before.t,simPerRealSecond:(last.t-before.t)*1000/duration,
    displacementM:metres,netMetresPerSecond:metres*1000/duration,wheel,
    at125msCap:inside.filter(f=>f.dt===.125).length,
    advancingUpdates:inside.filter((f,i)=>f.t>(inside[i-1]??before).t).length,
    pending:inside.filter(f=>!f.lensReady).length,incomplete:inside.filter(f=>!f.whole||!f.lighting||!f.covered).length}
}

export async function runLive({page,url,site,duration,timeout,warm,probe,terminal,onArmed,onDone}){
  const query={forest:'forest&day=7',city:'spaceport',dune:'dune'}[site]
  const errors=[],fail=e=>{if(errors.length<16)errors.push(String(e).slice(0,400))}
  // A reset may stop the rendering observer permanently. Preserve the
  // original failure, then proceed to the next independent launch.
  const until=async key=>{
    await page.waitForFunction(k=>window.__live[k]||window.__live.errors.length,key,{timeout})
    if(!await page.evaluate(k=>!!window.__live[k]&&!window.__live.errors.length,key))throw Error('Failed before '+key)
  }
  page.on('pageerror',fail)
  page.on('console',m=>{if(m.type()==='error'||/INVALID_|CONTEXT_LOST_WEBGL/i.test(m.text()))fail(m.text())})
  try{
    await page.addInitScript(observe,{duration,warm,probe})
    await page.addInitScript(observePilot)
    if(terminal){
      if(site!=='city'||probe)throw Error('Terminal trial requires an isolated city page')
      const {installTerminal}=await import('./terminal-opaque.mjs')
      await installTerminal(page,terminal,warm)
    }
    if(probe){
      const {recordCuts}=await import('./ablate-page.mjs')
      const {observePlans}=await import('./native-entry.mjs')
      await page.addInitScript(observePlans)
      await page.addInitScript({content:'('+recordCuts.toString()+')('+JSON.stringify([probe])+',{native:true})'})
    }
    await page.goto(url+'/sandbox.html?flight='+query,{waitUntil:'domcontentloaded',timeout})
    await until('armed')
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
  }catch(e){fail(e)}
  const data=await page.evaluate(()=>window.__live).catch(fail)
  const log={mode:'live',clock:'wall / native physics and browser inputs / submission',site,query,duration,...data,
    errors:[...errors,...data?.errors??[]]}
  if(Array.isArray(data?.frames))log.wall=liveEvidence(log,duration,query.split('&')[0])
  if(log.wall)log.wall.pilot=pilotEvidence(log,duration)
  if(terminal){
    log.mode='terminal'
    log.clock='diagnostic only / native inputs / symmetric linked program replacement'
    log.trace=await page.evaluate(()=>window.__cityBound).catch(fail)
    const {terminalEvidence}=await import('./terminal-opaque.mjs')
    log.terminal=terminalEvidence(log,log.trace,terminal)
  }
  if(probe){
    log.mode='spawn-cost'
    log.arm=probe
    log.clock='diagnostic only / native inputs / instrumented'
    log.trace=await page.evaluate(()=>window.__cuts).catch(fail)
    const {spawnCost}=await import('./spawn-cost.mjs')
    log.cost=spawnCost(log)
  }
  if(!data)log.errors.push('No live observer')
  return log
}
